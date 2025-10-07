/**
 * Event Bus for Workflow Orchestration
 * Provides decoupled event-driven communication between workflow components
 * Supports event sourcing, filtering, routing, and reliable delivery
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');

/**
 * Event Bus Implementation
 * Handles event publishing, subscription, routing, and persistence
 */
class EventBus extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.id = uuidv4();
        this.config = {
            maxListeners: options.maxListeners || 100,
            retryPolicy: {
                maxRetries: options.retryPolicy?.maxRetries || 3,
                backoffMultiplier: options.retryPolicy?.backoffMultiplier || 2,
                initialDelay: options.retryPolicy?.initialDelay || 1000,
                maxDelay: options.retryPolicy?.maxDelay || 30000
            },
            persistence: {
                enabled: options.persistence?.enabled !== false,
                maxEvents: options.persistence?.maxEvents || 10000,
                cleanupInterval: options.persistence?.cleanupInterval || 300000 // 5 minutes
            },
            routing: {
                enabled: options.routing?.enabled !== false,
                defaultRoutes: options.routing?.defaultRoutes || [],
                routingTable: new Map()
            },
            deadLetter: {
                enabled: options.deadLetter?.enabled !== false,
                maxSize: options.deadLetter?.maxSize || 1000,
                retentionTime: options.deadLetter?.retentionTime || 86400000 // 24 hours
            },
            performance: {
                enableMetrics: options.performance?.enableMetrics !== false,
                slowEventThreshold: options.performance?.slowEventThreshold || 5000, // 5 seconds
                maxConcurrentEvents: options.performance?.maxConcurrentEvents || 50
            }
        };

        // Event storage and management
        this.eventStore = [];
        this.eventHandlers = new Map();
        this.subscriptions = new Map();
        this.eventFilters = new Map();
        this.eventRoutes = new Map();
        
        // Dead letter queue for failed events
        this.deadLetterQueue = [];
        
        // Event processing state
        this.processingQueue = [];
        this.activeProcessing = new Map();
        this.isProcessing = false;
        
        // Metrics and monitoring
        this.metrics = {
            totalEvents: 0,
            processedEvents: 0,
            failedEvents: 0,
            retryAttempts: 0,
            deadLetterEvents: 0,
            averageProcessingTime: 0,
            subscriptionCounts: {},
            eventTypeCounts: {},
            lastReset: Date.now()
        };

        // Performance tracking
        this.processingTimes = [];
        this.errorRates = [];
        
        this.initialize();
    }

    /**
     * Initialize event bus
     */
    initialize() {
        // Set max listeners to prevent memory warnings
        this.setMaxListeners(this.config.maxListeners);
        
        // Start event processing
        this.startEventProcessor();
        
        // Start cleanup tasks
        if (this.config.persistence.enabled) {
            this.startCleanupTask();
        }
        
        // Setup performance monitoring
        if (this.config.performance.enableMetrics) {
            this.startMetricsCollection();
        }
        
        this.emit('busInitialized', {
            busId: this.id,
            config: this.config,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Publish an event to the bus
     */
    async publish(eventType, data = {}, options = {}) {
        const eventId = uuidv4();
        const event = {
            id: eventId,
            type: eventType,
            data,
            timestamp: new Date().toISOString(),
            source: options.source || 'unknown',
            correlation: options.correlation || eventId,
            priority: options.priority || 'normal',
            metadata: {
                publishedAt: Date.now(),
                retryCount: 0,
                processedBy: [],
                routes: [],
                ...options.metadata
            }
        };

        // Store event if persistence is enabled
        if (this.config.persistence.enabled) {
            this.storeEvent(event);
        }

        // Update metrics
        this.metrics.totalEvents++;
        this.metrics.eventTypeCounts[eventType] = (this.metrics.eventTypeCounts[eventType] || 0) + 1;

        try {
            // Add to processing queue
            this.processingQueue.push(event);
            
            // Trigger processing if not already running
            if (!this.isProcessing) {
                this.processEventQueue();
            }

            this.emit('eventPublished', {
                eventId,
                eventType,
                source: event.source,
                timestamp: event.timestamp
            });

            return { eventId, status: 'queued' };

        } catch (error) {
            this.metrics.failedEvents++;
            
            this.emit('publishFailed', {
                eventId,
                eventType,
                error: error.message,
                timestamp: new Date().toISOString()
            });

            throw error;
        }
    }

    /**
     * Subscribe to events with pattern matching
     */
    subscribe(pattern, handler, options = {}) {
        const subscriptionId = uuidv4();
        const subscription = {
            id: subscriptionId,
            pattern,
            handler,
            options: {
                priority: options.priority || 'normal',
                filter: options.filter,
                route: options.route,
                retryPolicy: options.retryPolicy || this.config.retryPolicy,
                timeout: options.timeout || 30000,
                ...options
            },
            metadata: {
                subscribedAt: new Date().toISOString(),
                processedEvents: 0,
                failedEvents: 0,
                lastProcessed: null
            }
        };

        // Store subscription
        if (!this.subscriptions.has(pattern)) {
            this.subscriptions.set(pattern, new Map());
        }
        this.subscriptions.get(pattern).set(subscriptionId, subscription);

        // Update metrics
        this.metrics.subscriptionCounts[pattern] = 
            (this.metrics.subscriptionCounts[pattern] || 0) + 1;

        // Setup event filter if provided
        if (options.filter) {
            this.eventFilters.set(subscriptionId, options.filter);
        }

        // Setup event route if provided
        if (options.route) {
            this.eventRoutes.set(subscriptionId, options.route);
        }

        this.emit('subscriptionCreated', {
            subscriptionId,
            pattern,
            options: subscription.options,
            timestamp: subscription.metadata.subscribedAt
        });

        // Return unsubscribe function
        return () => this.unsubscribe(subscriptionId);
    }

    /**
     * Unsubscribe from events
     */
    unsubscribe(subscriptionId) {
        let found = false;
        
        for (const [pattern, subscriptions] of this.subscriptions.entries()) {
            if (subscriptions.has(subscriptionId)) {
                const subscription = subscriptions.get(subscriptionId);
                subscriptions.delete(subscriptionId);
                
                // Clean up pattern if no more subscriptions
                if (subscriptions.size === 0) {
                    this.subscriptions.delete(pattern);
                }
                
                // Clean up filters and routes
                this.eventFilters.delete(subscriptionId);
                this.eventRoutes.delete(subscriptionId);
                
                // Update metrics
                this.metrics.subscriptionCounts[pattern]--;
                
                this.emit('subscriptionRemoved', {
                    subscriptionId,
                    pattern,
                    processedEvents: subscription.metadata.processedEvents,
                    timestamp: new Date().toISOString()
                });
                
                found = true;
                break;
            }
        }
        
        return found;
    }

    /**
     * Process event queue
     */
    async processEventQueue() {
        if (this.isProcessing) return;
        
        this.isProcessing = true;
        
        while (this.processingQueue.length > 0) {
            // Check concurrent processing limit
            if (this.activeProcessing.size >= this.config.performance.maxConcurrentEvents) {
                await this.waitForProcessingSlot();
            }
            
            const event = this.processingQueue.shift();
            this.processEventAsync(event);
        }
        
        // Wait for all active processing to complete
        while (this.activeProcessing.size > 0) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        this.isProcessing = false;
    }

    /**
     * Process single event asynchronously
     */
    async processEventAsync(event) {
        const processingId = uuidv4();
        const startTime = Date.now();
        
        this.activeProcessing.set(processingId, event);
        
        try {
            await this.processEvent(event);
            
            // Update metrics
            const processingTime = Date.now() - startTime;
            this.metrics.processedEvents++;
            this.updateProcessingTime(processingTime);
            
            // Check for slow events
            if (processingTime > this.config.performance.slowEventThreshold) {
                this.emit('slowEventDetected', {
                    eventId: event.id,
                    eventType: event.type,
                    processingTime,
                    timestamp: new Date().toISOString()
                });
            }

        } catch (error) {
            this.metrics.failedEvents++;
            await this.handleEventProcessingError(event, error);
            
        } finally {
            this.activeProcessing.delete(processingId);
        }
    }

    /**
     * Process individual event
     */
    async processEvent(event) {
        const matchingSubscriptions = this.findMatchingSubscriptions(event);
        
        if (matchingSubscriptions.length === 0) {
            this.emit('noSubscribers', {
                eventId: event.id,
                eventType: event.type,
                timestamp: new Date().toISOString()
            });
            return;
        }

        // Process subscriptions based on priority
        const prioritizedSubscriptions = this.prioritizeSubscriptions(matchingSubscriptions);
        
        for (const subscription of prioritizedSubscriptions) {
            try {
                // Apply filters
                if (!this.passesFilters(event, subscription)) {
                    continue;
                }
                
                // Apply routing
                if (!this.passesRouting(event, subscription)) {
                    continue;
                }
                
                // Execute handler with timeout
                await this.executeHandler(event, subscription);
                
                // Update subscription metrics
                subscription.metadata.processedEvents++;
                subscription.metadata.lastProcessed = new Date().toISOString();
                
                // Record processing
                event.metadata.processedBy.push(subscription.id);

            } catch (error) {
                subscription.metadata.failedEvents++;
                await this.handleSubscriptionError(event, subscription, error);
            }
        }

        this.emit('eventProcessed', {
            eventId: event.id,
            eventType: event.type,
            subscriptionsProcessed: prioritizedSubscriptions.length,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Find subscriptions matching event
     */
    findMatchingSubscriptions(event) {
        const matchingSubscriptions = [];
        
        for (const [pattern, subscriptions] of this.subscriptions.entries()) {
            if (this.matchesPattern(event.type, pattern)) {
                for (const subscription of subscriptions.values()) {
                    matchingSubscriptions.push(subscription);
                }
            }
        }
        
        return matchingSubscriptions;
    }

    /**
     * Check if event type matches subscription pattern
     */
    matchesPattern(eventType, pattern) {
        // Support wildcards and regex patterns
        if (pattern === '*') {
            return true;
        }
        
        if (pattern.includes('*')) {
            const regexPattern = pattern
                .replace(/\*/g, '.*')
                .replace(/\?/g, '.');
            return new RegExp(`^${regexPattern}$`).test(eventType);
        }
        
        return eventType === pattern;
    }

    /**
     * Prioritize subscriptions for processing
     */
    prioritizeSubscriptions(subscriptions) {
        const priorityOrder = { high: 3, normal: 2, low: 1 };
        
        return subscriptions.sort((a, b) => {
            const aPriority = priorityOrder[a.options.priority] || 2;
            const bPriority = priorityOrder[b.options.priority] || 2;
            return bPriority - aPriority;
        });
    }

    /**
     * Check if event passes filters
     */
    passesFilters(event, subscription) {
        const filter = this.eventFilters.get(subscription.id);
        if (!filter) return true;
        
        try {
            if (typeof filter === 'function') {
                return filter(event);
            }
            
            if (typeof filter === 'object') {
                return this.evaluateFilterObject(event, filter);
            }
            
            return true;
            
        } catch (error) {
            this.emit('filterError', {
                subscriptionId: subscription.id,
                eventId: event.id,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            return false;
        }
    }

    /**
     * Evaluate filter object against event
     */
    evaluateFilterObject(event, filter) {
        for (const [key, value] of Object.entries(filter)) {
            const eventValue = this.getNestedValue(event, key);
            
            if (Array.isArray(value)) {
                if (!value.includes(eventValue)) return false;
            } else if (typeof value === 'object' && value.regex) {
                if (!new RegExp(value.regex).test(eventValue)) return false;
            } else if (eventValue !== value) {
                return false;
            }
        }
        
        return true;
    }

    /**
     * Check if event passes routing
     */
    passesRouting(event, subscription) {
        const route = this.eventRoutes.get(subscription.id);
        if (!route) return true;
        
        try {
            if (typeof route === 'function') {
                return route(event);
            }
            
            if (typeof route === 'string') {
                return event.source === route;
            }
            
            if (typeof route === 'object') {
                return this.evaluateRouteObject(event, route);
            }
            
            return true;
            
        } catch (error) {
            this.emit('routingError', {
                subscriptionId: subscription.id,
                eventId: event.id,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            return false;
        }
    }

    /**
     * Evaluate route object against event
     */
    evaluateRouteObject(event, route) {
        if (route.sources && !route.sources.includes(event.source)) {
            return false;
        }
        
        if (route.types && !route.types.includes(event.type)) {
            return false;
        }
        
        if (route.condition) {
            return this.evaluateCondition(route.condition, event);
        }
        
        return true;
    }

    /**
     * Execute subscription handler with timeout and retry
     */
    async executeHandler(event, subscription) {
        const { handler, options } = subscription;
        const timeout = options.timeout || 30000;
        
        const executeWithTimeout = async () => {
            return new Promise(async (resolve, reject) => {
                const timeoutId = setTimeout(() => {
                    reject(new Error(`Handler timeout after ${timeout}ms`));
                }, timeout);
                
                try {
                    const result = await handler(event);
                    clearTimeout(timeoutId);
                    resolve(result);
                } catch (error) {
                    clearTimeout(timeoutId);
                    reject(error);
                }
            });
        };

        // Execute with retry policy
        let lastError;
        const retryPolicy = options.retryPolicy || this.config.retryPolicy;
        
        for (let attempt = 0; attempt <= retryPolicy.maxRetries; attempt++) {
            try {
                return await executeWithTimeout();
                
            } catch (error) {
                lastError = error;
                
                if (attempt < retryPolicy.maxRetries) {
                    const delay = Math.min(
                        retryPolicy.initialDelay * Math.pow(retryPolicy.backoffMultiplier, attempt),
                        retryPolicy.maxDelay || 30000
                    );
                    
                    await new Promise(resolve => setTimeout(resolve, delay));
                    this.metrics.retryAttempts++;
                } else {
                    throw lastError;
                }
            }
        }
    }

    /**
     * Handle event processing error
     */
    async handleEventProcessingError(event, error) {
        this.emit('eventFailed', {
            eventId: event.id,
            eventType: event.type,
            error: error.message,
            retryCount: event.metadata.retryCount,
            timestamp: new Date().toISOString()
        });

        // Increment retry count
        event.metadata.retryCount++;

        // Check if should retry or send to dead letter queue
        if (event.metadata.retryCount <= this.config.retryPolicy.maxRetries) {
            // Add back to queue for retry
            setTimeout(() => {
                this.processingQueue.push(event);
                if (!this.isProcessing) {
                    this.processEventQueue();
                }
            }, this.calculateRetryDelay(event.metadata.retryCount));
            
        } else {
            // Send to dead letter queue
            await this.sendToDeadLetterQueue(event, error);
        }
    }

    /**
     * Handle subscription error
     */
    async handleSubscriptionError(event, subscription, error) {
        this.emit('subscriptionError', {
            subscriptionId: subscription.id,
            eventId: event.id,
            eventType: event.type,
            error: error.message,
            timestamp: new Date().toISOString()
        });

        // Could implement subscription-specific retry logic here
    }

    /**
     * Send event to dead letter queue
     */
    async sendToDeadLetterQueue(event, error) {
        if (!this.config.deadLetter.enabled) return;
        
        const deadLetterEvent = {
            ...event,
            deadLetterInfo: {
                reason: error.message,
                originalTimestamp: event.timestamp,
                failedAt: new Date().toISOString(),
                retryCount: event.metadata.retryCount
            }
        };
        
        this.deadLetterQueue.push(deadLetterEvent);
        this.metrics.deadLetterEvents++;
        
        // Limit dead letter queue size
        if (this.deadLetterQueue.length > this.config.deadLetter.maxSize) {
            this.deadLetterQueue.shift();
        }
        
        this.emit('deadLetterEvent', {
            eventId: event.id,
            eventType: event.type,
            reason: error.message,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Store event in event store
     */
    storeEvent(event) {
        this.eventStore.push(event);
        
        // Limit event store size
        if (this.eventStore.length > this.config.persistence.maxEvents) {
            this.eventStore.shift();
        }
    }

    /**
     * Calculate retry delay with exponential backoff
     */
    calculateRetryDelay(retryCount) {
        const { initialDelay, backoffMultiplier, maxDelay } = this.config.retryPolicy;
        return Math.min(
            initialDelay * Math.pow(backoffMultiplier, retryCount - 1),
            maxDelay
        );
    }

    /**
     * Wait for processing slot to become available
     */
    async waitForProcessingSlot() {
        return new Promise(resolve => {
            const checkSlot = () => {
                if (this.activeProcessing.size < this.config.performance.maxConcurrentEvents) {
                    resolve();
                } else {
                    setTimeout(checkSlot, 100);
                }
            };
            checkSlot();
        });
    }

    /**
     * Update processing time metrics
     */
    updateProcessingTime(processingTime) {
        this.processingTimes.push(processingTime);
        
        // Keep only last 1000 measurements
        if (this.processingTimes.length > 1000) {
            this.processingTimes.shift();
        }
        
        // Update average
        this.metrics.averageProcessingTime = 
            this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length;
    }

    /**
     * Start event processor
     */
    startEventProcessor() {
        // Processor is triggered by events, no continuous polling needed
        this.emit('processorStarted', {
            busId: this.id,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Start cleanup task for old events
     */
    startCleanupTask() {
        setInterval(() => {
            this.cleanupOldEvents();
            this.cleanupDeadLetterQueue();
        }, this.config.persistence.cleanupInterval);
    }

    /**
     * Clean up old events from store
     */
    cleanupOldEvents() {
        const cutoffTime = Date.now() - (24 * 60 * 60 * 1000); // 24 hours ago
        
        this.eventStore = this.eventStore.filter(event => {
            return event.metadata.publishedAt > cutoffTime;
        });
        
        this.emit('eventsCleanedUp', {
            remainingEvents: this.eventStore.length,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Clean up old dead letter events
     */
    cleanupDeadLetterQueue() {
        const cutoffTime = Date.now() - this.config.deadLetter.retentionTime;
        
        this.deadLetterQueue = this.deadLetterQueue.filter(event => {
            const failedAt = new Date(event.deadLetterInfo.failedAt).getTime();
            return failedAt > cutoffTime;
        });
    }

    /**
     * Start metrics collection
     */
    startMetricsCollection() {
        setInterval(() => {
            this.collectMetrics();
        }, 60000); // Every minute
    }

    /**
     * Collect and emit metrics
     */
    collectMetrics() {
        const currentTime = Date.now();
        const timeSinceLastReset = currentTime - this.metrics.lastReset;
        
        const metrics = {
            ...this.metrics,
            throughput: {
                eventsPerSecond: this.metrics.processedEvents / (timeSinceLastReset / 1000),
                eventsPerMinute: this.metrics.processedEvents / (timeSinceLastReset / (1000 * 60))
            },
            errorRate: this.metrics.totalEvents > 0 ? 
                this.metrics.failedEvents / this.metrics.totalEvents : 0,
            retryRate: this.metrics.totalEvents > 0 ? 
                this.metrics.retryAttempts / this.metrics.totalEvents : 0,
            activeSubscriptions: this.getTotalSubscriptions(),
            queueDepth: this.processingQueue.length,
            activeProcessing: this.activeProcessing.size,
            deadLetterQueueSize: this.deadLetterQueue.length
        };
        
        this.emit('metricsCollected', {
            busId: this.id,
            metrics,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Utility methods
     */
    getTotalSubscriptions() {
        let total = 0;
        for (const subscriptions of this.subscriptions.values()) {
            total += subscriptions.size;
        }
        return total;
    }

    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : undefined;
        }, obj);
    }

    evaluateCondition(condition, context) {
        try {
            if (typeof condition === 'string') {
                const fn = new Function('context', `return ${condition}`);
                return fn(context);
            }
            return Boolean(condition);
        } catch (error) {
            return false;
        }
    }

    /**
     * Query methods
     */
    getEvents(filter = {}) {
        return this.eventStore.filter(event => {
            if (filter.type && event.type !== filter.type) return false;
            if (filter.source && event.source !== filter.source) return false;
            if (filter.since && new Date(event.timestamp).getTime() < filter.since) return false;
            if (filter.until && new Date(event.timestamp).getTime() > filter.until) return false;
            return true;
        });
    }

    getDeadLetterEvents(filter = {}) {
        return this.deadLetterQueue.filter(event => {
            if (filter.type && event.type !== filter.type) return false;
            if (filter.reason && !event.deadLetterInfo.reason.includes(filter.reason)) return false;
            return true;
        });
    }

    getSubscriptions() {
        const allSubscriptions = [];
        for (const [pattern, subscriptions] of this.subscriptions.entries()) {
            for (const subscription of subscriptions.values()) {
                allSubscriptions.push({
                    pattern,
                    ...subscription
                });
            }
        }
        return allSubscriptions;
    }

    /**
     * Event replay functionality
     */
    async replay(filter = {}, options = {}) {
        const events = this.getEvents(filter);
        const replaySpeed = options.speed || 1; // 1x normal speed
        
        this.emit('replayStarted', {
            eventCount: events.length,
            filter,
            options,
            timestamp: new Date().toISOString()
        });
        
        for (const event of events) {
            // Create replay event
            const replayEvent = {
                ...event,
                id: uuidv4(), // New ID for replay
                metadata: {
                    ...event.metadata,
                    isReplay: true,
                    originalEventId: event.id,
                    replayedAt: new Date().toISOString()
                }
            };
            
            // Add to processing queue
            this.processingQueue.push(replayEvent);
            
            // Add delay based on replay speed
            if (replaySpeed < Infinity) {
                const delay = 1000 / replaySpeed; // Delay between events
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        
        // Trigger processing
        if (!this.isProcessing) {
            this.processEventQueue();
        }
        
        this.emit('replayCompleted', {
            eventCount: events.length,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Get bus metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            activeSubscriptions: this.getTotalSubscriptions(),
            queueDepth: this.processingQueue.length,
            activeProcessing: this.activeProcessing.size,
            eventStoreSize: this.eventStore.length,
            deadLetterQueueSize: this.deadLetterQueue.length,
            processingTimes: {
                average: this.metrics.averageProcessingTime,
                min: Math.min(...this.processingTimes) || 0,
                max: Math.max(...this.processingTimes) || 0,
                p95: this.calculatePercentile(this.processingTimes, 0.95)
            }
        };
    }

    calculatePercentile(values, percentile) {
        if (values.length === 0) return 0;
        const sorted = [...values].sort((a, b) => a - b);
        const index = Math.ceil(sorted.length * percentile) - 1;
        return sorted[index];
    }

    /**
     * Shutdown event bus
     */
    async shutdown() {
        this.emit('busShutdown', {
            busId: this.id,
            timestamp: new Date().toISOString()
        });
        
        // Wait for active processing to complete
        while (this.activeProcessing.size > 0) {
            await new Promise(resolve => setTimeout(resolve, 100));
        }
        
        // Clear all data
        this.eventStore.length = 0;
        this.processingQueue.length = 0;
        this.deadLetterQueue.length = 0;
        this.subscriptions.clear();
        this.eventFilters.clear();
        this.eventRoutes.clear();
        this.activeProcessing.clear();
        
        // Remove all listeners
        this.removeAllListeners();
    }
}

module.exports = EventBus;