/**
 * CircuitBreaker - Advanced circuit breaker implementation
 * Prevents cascading failures and provides graceful degradation
 */

class CircuitBreaker {
    constructor(name, options = {}) {
        this.name = name;
        this.options = {
            failureThreshold: options.failureThreshold || 5,
            recoveryTimeout: options.recoveryTimeout || 60000, // 1 minute
            monitoringPeriod: options.monitoringPeriod || 300000, // 5 minutes
            expectedFailureRate: options.expectedFailureRate || 0.1,
            minimumRequestVolume: options.minimumRequestVolume || 10,
            ...options
        };

        this.state = 'CLOSED'; // CLOSED, OPEN, HALF_OPEN
        this.failureCount = 0;
        this.successCount = 0;
        this.requestCount = 0;
        this.lastFailureTime = null;
        this.lastSuccessTime = null;
        this.nextAttemptTime = null;
        
        // Statistics tracking
        this.statistics = {
            totalRequests: 0,
            totalFailures: 0,
            totalSuccesses: 0,
            averageResponseTime: 0,
            lastResetTime: Date.now()
        };

        this.listeners = new Map();
        
        // Start monitoring
        this.startMonitoring();
    }

    /**
     * Execute a function with circuit breaker protection
     */
    async execute(fn, fallback = null) {
        this.requestCount++;
        this.statistics.totalRequests++;

        // Check if circuit is open
        if (this.state === 'OPEN') {
            if (Date.now() < this.nextAttemptTime) {
                console.log(`Circuit breaker ${this.name} is OPEN, using fallback`);
                if (fallback) {
                    return await this.executeFallback(fallback);
                }
                throw new Error(`Circuit breaker ${this.name} is OPEN`);
            } else {
                // Transition to half-open
                this.state = 'HALF_OPEN';
                console.log(`Circuit breaker ${this.name} transitioning to HALF_OPEN`);
                this.emit('state-change', { from: 'OPEN', to: 'HALF_OPEN' });
            }
        }

        const startTime = Date.now();
        
        try {
            const result = await fn();
            
            // Record success
            this.onSuccess(Date.now() - startTime);
            
            return result;
        } catch (error) {
            // Record failure
            this.onFailure(error);
            
            if (fallback) {
                console.log(`Circuit breaker ${this.name} executing fallback due to failure`);
                return await this.executeFallback(fallback);
            }
            
            throw error;
        }
    }

    /**
     * Record successful execution
     */
    onSuccess(responseTime) {
        this.successCount++;
        this.statistics.totalSuccesses++;
        this.lastSuccessTime = Date.now();
        
        // Update average response time
        this.updateAverageResponseTime(responseTime);

        if (this.state === 'HALF_OPEN') {
            // Reset circuit breaker
            this.reset();
        }

        this.emit('success', { responseTime });
    }

    /**
     * Record failed execution
     */
    onFailure(error) {
        this.failureCount++;
        this.statistics.totalFailures++;
        this.lastFailureTime = Date.now();

        console.log(`Circuit breaker ${this.name} recorded failure: ${error.message}`);

        if (this.shouldTrip()) {
            this.trip();
        }

        this.emit('failure', { error, failureCount: this.failureCount });
    }

    /**
     * Determine if circuit breaker should trip
     */
    shouldTrip() {
        // Don't trip if we haven't reached minimum request volume
        if (this.requestCount < this.options.minimumRequestVolume) {
            return false;
        }

        // Trip if failure count exceeds threshold
        if (this.failureCount >= this.options.failureThreshold) {
            return true;
        }

        // Trip if failure rate exceeds expected rate
        const failureRate = this.failureCount / this.requestCount;
        if (failureRate > this.options.expectedFailureRate) {
            return true;
        }

        return false;
    }

    /**
     * Trip the circuit breaker to OPEN state
     */
    trip() {
        const previousState = this.state;
        this.state = 'OPEN';
        this.nextAttemptTime = Date.now() + this.options.recoveryTimeout;
        
        console.log(`Circuit breaker ${this.name} TRIPPED to OPEN state`);
        console.log(`Will attempt recovery at ${new Date(this.nextAttemptTime).toISOString()}`);
        
        this.emit('state-change', { 
            from: previousState, 
            to: 'OPEN', 
            nextAttemptTime: this.nextAttemptTime 
        });
        
        this.emit('tripped', {
            failureCount: this.failureCount,
            failureRate: this.failureCount / this.requestCount
        });
    }

    /**
     * Reset circuit breaker to CLOSED state
     */
    reset() {
        const previousState = this.state;
        this.state = 'CLOSED';
        this.failureCount = 0;
        this.successCount = 0;
        this.requestCount = 0;
        this.nextAttemptTime = null;
        
        console.log(`Circuit breaker ${this.name} RESET to CLOSED state`);
        
        this.emit('state-change', { from: previousState, to: 'CLOSED' });
        this.emit('reset');
    }

    /**
     * Force circuit breaker to specific state
     */
    forceState(newState) {
        const previousState = this.state;
        this.state = newState;
        
        if (newState === 'OPEN') {
            this.nextAttemptTime = Date.now() + this.options.recoveryTimeout;
        } else {
            this.nextAttemptTime = null;
        }
        
        console.log(`Circuit breaker ${this.name} forced to ${newState} state`);
        this.emit('state-change', { from: previousState, to: newState, forced: true });
    }

    /**
     * Execute fallback function
     */
    async executeFallback(fallback) {
        try {
            const result = await fallback();
            this.emit('fallback-success', { result });
            return result;
        } catch (fallbackError) {
            console.error(`Fallback failed for circuit breaker ${this.name}:`, fallbackError);
            this.emit('fallback-failure', { error: fallbackError });
            throw fallbackError;
        }
    }

    /**
     * Get current circuit breaker metrics
     */
    getMetrics() {
        const now = Date.now();
        const monitoringDuration = now - this.statistics.lastResetTime;
        
        return {
            name: this.name,
            state: this.state,
            failureCount: this.failureCount,
            successCount: this.successCount,
            requestCount: this.requestCount,
            failureRate: this.requestCount > 0 ? this.failureCount / this.requestCount : 0,
            nextAttemptTime: this.nextAttemptTime,
            lastFailureTime: this.lastFailureTime,
            lastSuccessTime: this.lastSuccessTime,
            averageResponseTime: this.statistics.averageResponseTime,
            totalRequests: this.statistics.totalRequests,
            totalFailures: this.statistics.totalFailures,
            totalSuccesses: this.statistics.totalSuccesses,
            uptime: monitoringDuration,
            options: this.options
        };
    }

    /**
     * Start monitoring for automatic reset
     */
    startMonitoring() {
        this.monitoringInterval = setInterval(() => {
            this.performHealthCheck();
        }, this.options.monitoringPeriod);
    }

    /**
     * Perform periodic health check
     */
    performHealthCheck() {
        const metrics = this.getMetrics();
        
        // Auto-reset if conditions are met
        if (this.state === 'OPEN' && Date.now() >= this.nextAttemptTime) {
            this.state = 'HALF_OPEN';
            console.log(`Circuit breaker ${this.name} auto-transitioning to HALF_OPEN`);
            this.emit('state-change', { from: 'OPEN', to: 'HALF_OPEN', automatic: true });
        }

        // Reset monitoring statistics periodically
        const timeSinceReset = Date.now() - this.statistics.lastResetTime;
        if (timeSinceReset > this.options.monitoringPeriod * 4) {
            this.resetStatistics();
        }

        this.emit('health-check', metrics);
    }

    /**
     * Reset statistics while preserving current state
     */
    resetStatistics() {
        // Keep recent counts for state decisions, reset long-term stats
        this.statistics = {
            totalRequests: this.requestCount,
            totalFailures: this.failureCount,
            totalSuccesses: this.successCount,
            averageResponseTime: this.statistics.averageResponseTime,
            lastResetTime: Date.now()
        };
        
        // Don't reset short-term counters that affect state
        // this.requestCount = 0;
        // this.failureCount = 0;
        // this.successCount = 0;
    }

    /**
     * Update average response time using exponential moving average
     */
    updateAverageResponseTime(responseTime) {
        const alpha = 0.1; // Smoothing factor
        if (this.statistics.averageResponseTime === 0) {
            this.statistics.averageResponseTime = responseTime;
        } else {
            this.statistics.averageResponseTime = 
                alpha * responseTime + (1 - alpha) * this.statistics.averageResponseTime;
        }
    }

    /**
     * Event listener management
     */
    on(event, listener) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(listener);
    }

    emit(event, data) {
        if (this.listeners.has(event)) {
            this.listeners.get(event).forEach(listener => {
                try {
                    listener(data);
                } catch (error) {
                    console.error(`Error in circuit breaker ${this.name} event listener:`, error);
                }
            });
        }
    }

    /**
     * Cleanup resources
     */
    destroy() {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
        }
        this.listeners.clear();
    }
}

/**
 * Circuit Breaker Manager - Manages multiple circuit breakers
 */
class CircuitBreakerManager {
    constructor() {
        this.breakers = new Map();
        this.globalMetrics = {
            totalBreakers: 0,
            openBreakers: 0,
            halfOpenBreakers: 0,
            closedBreakers: 0
        };
    }

    /**
     * Create or get a circuit breaker
     */
    getBreaker(name, options = {}) {
        if (!this.breakers.has(name)) {
            const breaker = new CircuitBreaker(name, options);
            
            // Listen to breaker events for global metrics
            breaker.on('state-change', (data) => {
                this.updateGlobalMetrics();
            });
            
            this.breakers.set(name, breaker);
            this.globalMetrics.totalBreakers++;
        }
        
        return this.breakers.get(name);
    }

    /**
     * Remove a circuit breaker
     */
    removeBreaker(name) {
        const breaker = this.breakers.get(name);
        if (breaker) {
            breaker.destroy();
            this.breakers.delete(name);
            this.globalMetrics.totalBreakers--;
            this.updateGlobalMetrics();
        }
    }

    /**
     * Get all circuit breaker metrics
     */
    getAllMetrics() {
        const breakerMetrics = Array.from(this.breakers.values()).map(b => b.getMetrics());
        
        return {
            global: this.globalMetrics,
            breakers: breakerMetrics,
            timestamp: Date.now()
        };
    }

    /**
     * Update global metrics
     */
    updateGlobalMetrics() {
        let open = 0, halfOpen = 0, closed = 0;
        
        for (const breaker of this.breakers.values()) {
            switch (breaker.state) {
                case 'OPEN': open++; break;
                case 'HALF_OPEN': halfOpen++; break;
                case 'CLOSED': closed++; break;
            }
        }
        
        this.globalMetrics = {
            totalBreakers: this.breakers.size,
            openBreakers: open,
            halfOpenBreakers: halfOpen,
            closedBreakers: closed
        };
    }

    /**
     * Reset all circuit breakers
     */
    resetAll() {
        for (const breaker of this.breakers.values()) {
            breaker.reset();
        }
    }

    /**
     * Cleanup all circuit breakers
     */
    destroy() {
        for (const breaker of this.breakers.values()) {
            breaker.destroy();
        }
        this.breakers.clear();
    }
}

module.exports = { CircuitBreaker, CircuitBreakerManager };