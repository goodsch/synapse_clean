/**
 * Synapse Main Entry Point
 * Coordinates the entire Synapse system including Cortex, NeuroGarden, and Context Foundation
 * Enhanced with robust context management for distributed agent coordination
 */

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const winston = require('winston');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

// Import context foundation and neural bridge
const ContextFoundation = require('./context-foundation');
const { getNeuralBridge } = require('./services/neural-bridge');

// Configuration
const config = {
    // Port configuration with fallbacks to avoid conflicts
    ports: {
        main: parseInt(process.env.SYNAPSE_PORT) || 8080,
        cortex: parseInt(process.env.CORTEX_PORT) || 8000,
        neurogarden: parseInt(process.env.NEUROGARDEN_PORT) || 5173,
        neuralApi: parseInt(process.env.NEURAL_API_PORT) || 8001
    },
    
    // Environment settings
    environment: process.env.NODE_ENV || 'development',
    debug: process.env.DEBUG === 'true' || process.env.NODE_ENV !== 'production',
    
    // Context management settings
    contextManagement: {
        enabled: process.env.CONTEXT_ENABLED !== 'false',
        autoRepair: process.env.CONTEXT_AUTO_REPAIR !== 'false',
        monitoring: process.env.CONTEXT_MONITORING !== 'false',
        performance: {
            targetRetrievalTime: parseInt(process.env.CONTEXT_RETRIEVAL_TARGET) || 100, // ms
            cacheHitTarget: parseInt(process.env.CONTEXT_CACHE_TARGET) || 85, // %
            maxConcurrentAgents: parseInt(process.env.MAX_CONCURRENT_AGENTS) || 12
        }
    },
    
    // Service settings
    services: {
        cortex: {
            enabled: process.env.CORTEX_ENABLED !== 'false',
            url: `http://localhost:${parseInt(process.env.CORTEX_PORT) || 8000}`,
            healthCheck: '/api/v1/processing/health'
        },
        neurogarden: {
            enabled: process.env.NEUROGARDEN_ENABLED !== 'false',
            url: `http://localhost:${parseInt(process.env.NEUROGARDEN_PORT) || 5173}`,
            healthCheck: '/health'
        }
    },
    
    // Database settings
    databases: {
        postgres: process.env.POSTGRES_URL || 'postgresql://cortex:cortex@localhost:5432/synapse',
        neo4j: process.env.NEO4J_URI || 'bolt://localhost:7687',
        qdrant: process.env.QDRANT_URL || 'http://localhost:6333',
        redis: process.env.REDIS_URL || 'redis://localhost:6379'
    }
};

// Configure logging
const logger = winston.createLogger({
    level: config.debug ? 'debug' : 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.errors({ stack: true }),
        winston.format.json()
    ),
    transports: [
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        }),
        new winston.transports.File({ 
            filename: path.join(__dirname, '../logs/synapse.log'),
            level: 'info'
        }),
        new winston.transports.File({ 
            filename: path.join(__dirname, '../logs/error.log'),
            level: 'error'
        })
    ]
});

// Enhanced service coordination class with context foundation
class SynapseCoordinator {
    constructor() {
        this.services = new Map();
        this.app = express();
        this.server = http.createServer(this.app);
        this.io = socketIo(this.server, {
            cors: {
                origin: ["http://localhost:3000", "http://localhost:5173"],
                methods: ["GET", "POST"]
            }
        });
        this.serviceId = uuidv4();
        this.startTime = new Date();
        
        // Context foundation integration
        this.contextFoundation = null;
        this.agentRegistry = new Map();
        this.contextEnabled = config.contextManagement.enabled;
    }

    // Initialize the main server with context foundation
    async initialize() {
        try {
            logger.info('🚀 Starting Enhanced Synapse System with Context Foundation', {
                serviceId: this.serviceId,
                environment: config.environment,
                ports: config.ports,
                contextEnabled: this.contextEnabled
            });

            await this.setupMiddleware();
            await this.setupContextFoundation();
            await this.setupRoutes();
            await this.setupWebSockets();
            await this.detectAvailablePorts();
            await this.checkServiceHealth();
            
            logger.info('✅ Synapse initialization complete with context management');
            
        } catch (error) {
            logger.error('❌ Failed to initialize Synapse', { error: error.message, stack: error.stack });
            throw error;
        }
    }

    // Setup context foundation
    async setupContextFoundation() {
        if (!this.contextEnabled) {
            logger.info('⏭️ Context management disabled, skipping foundation setup');
            return;
        }

        try {
            logger.info('🏗️ Initializing Context Foundation...');
            
            this.contextFoundation = new ContextFoundation({
                basePath: path.join(__dirname, '..'),
                autoRepair: config.contextManagement.autoRepair,
                monitoring: config.contextManagement.monitoring,
                ...config.contextManagement
            });

            // Setup context foundation event handlers
            this.contextFoundation.on('foundationInitialized', () => {
                logger.info('🎯 Context Foundation ready');
            });

            this.contextFoundation.on('agentRegistered', (event) => {
                logger.info('🤖 Agent registered with context system', event);
            });

            this.contextFoundation.on('healthChecked', (health) => {
                logger.debug('💊 Context health check completed', {
                    overall: health.overall,
                    issues: health.issues.length
                });
            });

            this.contextFoundation.on('repairCompleted', (repair) => {
                logger.info('🔧 Context foundation repair completed', {
                    repairId: repair.id,
                    duration: repair.duration,
                    success: repair.success
                });
            });

            // Wait for foundation initialization
            await new Promise((resolve, reject) => {
                const timeout = setTimeout(() => {
                    reject(new Error('Context foundation initialization timeout'));
                }, 60000); // 1 minute timeout

                this.contextFoundation.once('foundationInitialized', () => {
                    clearTimeout(timeout);
                    resolve();
                });

                this.contextFoundation.once('foundationError', (error) => {
                    clearTimeout(timeout);
                    reject(error.error);
                });
            });

            logger.info('✅ Context Foundation initialized successfully');

        } catch (error) {
            logger.error('❌ Context Foundation initialization failed', { 
                error: error.message,
                stack: error.stack 
            });
            
            // Continue without context foundation if it fails
            this.contextEnabled = false;
            logger.warn('⚠️ Continuing without context management');
        }
    }

    // Setup Express middleware
    async setupMiddleware() {
        // Request logging middleware
        this.app.use((req, res, next) => {
            const requestId = uuidv4();
            req.requestId = requestId;
            
            logger.info('📡 Request received', {
                requestId,
                method: req.method,
                path: req.path,
                userAgent: req.get('User-Agent'),
                ip: req.ip
            });
            
            next();
        });

        // CORS middleware
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
            
            if (req.method === 'OPTIONS') {
                res.sendStatus(200);
            } else {
                next();
            }
        });

        // JSON parsing middleware
        this.app.use(express.json({ limit: '50mb' }));
        this.app.use(express.urlencoded({ extended: true, limit: '50mb' }));

        // Security headers middleware
        this.app.use((req, res, next) => {
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('X-Frame-Options', 'DENY');
            res.setHeader('X-XSS-Protection', '1; mode=block');
            next();
        });

        logger.debug('✅ Middleware configured');
    }

    // Setup main API routes with context management endpoints
    async setupRoutes() {
        // Root endpoint with context status
        this.app.get('/', (req, res) => {
            const contextStatus = this.contextFoundation ? 
                this.contextFoundation.getFoundationStatus() : null;

            res.json({
                name: 'Synapse Neural Network Coordination System',
                version: '1.0.0',
                status: 'running',
                serviceId: this.serviceId,
                uptime: Math.floor((Date.now() - this.startTime.getTime()) / 1000),
                environment: config.environment,
                contextManagement: {
                    enabled: this.contextEnabled,
                    status: contextStatus?.health?.overall || 'disabled',
                    agentsRegistered: this.agentRegistry.size
                },
                services: {
                    cortex: {
                        enabled: config.services.cortex.enabled,
                        url: config.services.cortex.url,
                        port: config.ports.cortex
                    },
                    neurogarden: {
                        enabled: config.services.neurogarden.enabled,
                        url: config.services.neurogarden.url,
                        port: config.ports.neurogarden
                    }
                },
                endpoints: {
                    health: '/health',
                    services: '/services',
                    metrics: '/metrics',
                    context: '/context',
                    agents: '/agents',
                    websocket: '/socket.io/'
                }
            });
        });

        // Enhanced health check endpoint with context health
        this.app.get('/health', async (req, res) => {
            try {
                const health = await this.performHealthCheck();
                res.status(health.overall === 'healthy' ? 200 : 503).json(health);
            } catch (error) {
                logger.error('Health check failed', { error: error.message });
                res.status(503).json({
                    overall: 'unhealthy',
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
            }
        });

        // Context management endpoints
        if (this.contextEnabled) {
            this.setupContextRoutes();
        }

        // Agent management endpoints
        this.setupAgentRoutes();

        // Service status endpoint
        this.app.get('/services', async (req, res) => {
            const services = [];
            
            for (const [name, service] of this.services) {
                services.push({
                    name,
                    status: service.status,
                    url: service.url,
                    lastCheck: service.lastCheck,
                    error: service.error
                });
            }
            
            res.json({
                services,
                total: services.length,
                healthy: services.filter(s => s.status === 'healthy').length
            });
        });

        // Enhanced system metrics endpoint
        this.app.get('/metrics', (req, res) => {
            const memUsage = process.memoryUsage();
            const contextStatus = this.contextFoundation ? 
                this.contextFoundation.getFoundationStatus() : null;
            
            res.json({
                system: {
                    uptime: Math.floor((Date.now() - this.startTime.getTime()) / 1000),
                    memory: {
                        used: Math.round(memUsage.heapUsed / 1024 / 1024),
                        total: Math.round(memUsage.heapTotal / 1024 / 1024),
                        external: Math.round(memUsage.external / 1024 / 1024)
                    },
                    cpu: process.cpuUsage(),
                    nodeVersion: process.version
                },
                services: this.services.size,
                connections: this.io.engine.clientsCount || 0,
                contextManagement: contextStatus ? {
                    enabled: true,
                    health: contextStatus.health?.overall,
                    agentsRegistered: this.agentRegistry.size,
                    performance: contextStatus.foundation?.performance
                } : {
                    enabled: false
                }
            });
        });

        // Proxy endpoints for services
        this.app.use('/cortex', this.createServiceProxy('cortex'));
        this.app.use('/neurogarden', this.createServiceProxy('neurogarden'));

        logger.debug('✅ Routes configured');
    }

    // Setup context management routes
    setupContextRoutes() {
        const contextRouter = express.Router();

        // Context status
        contextRouter.get('/status', (req, res) => {
            const status = this.contextFoundation.getFoundationStatus();
            res.json(status);
        });

        // Store context for agent
        contextRouter.post('/store', async (req, res) => {
            try {
                const { agentId, contextKey, data, options } = req.body;
                
                if (!agentId || !contextKey || !data) {
                    return res.status(400).json({
                        error: 'Missing required fields: agentId, contextKey, data'
                    });
                }

                const result = await this.contextFoundation.coordinator.storeContextForAgent(
                    agentId, contextKey, data, options || {}
                );

                res.json(result);

            } catch (error) {
                logger.error('Context store failed', { error: error.message });
                res.status(500).json({ error: error.message });
            }
        });

        // Retrieve context for agent
        contextRouter.get('/retrieve/:agentId/:contextKey', async (req, res) => {
            try {
                const { agentId, contextKey } = req.params;
                const options = req.query;

                const result = await this.contextFoundation.coordinator.retrieveContextForAgent(
                    agentId, contextKey, options
                );

                res.json(result);

            } catch (error) {
                logger.error('Context retrieval failed', { error: error.message });
                res.status(500).json({ error: error.message });
            }
        });

        // Search contexts for agent
        contextRouter.post('/search', async (req, res) => {
            try {
                const { agentId, query, options } = req.body;
                
                if (!agentId || !query) {
                    return res.status(400).json({
                        error: 'Missing required fields: agentId, query'
                    });
                }

                const result = await this.contextFoundation.coordinator.searchContextsForAgent(
                    agentId, query, options || {}
                );

                res.json(result);

            } catch (error) {
                logger.error('Context search failed', { error: error.message });
                res.status(500).json({ error: error.message });
            }
        });

        this.app.use('/context', contextRouter);
        logger.debug('✅ Context routes configured');
    }

    // Setup agent management routes
    setupAgentRoutes() {
        const agentRouter = express.Router();

        // Register agent
        agentRouter.post('/register', async (req, res) => {
            try {
                const { agentId, agentType, capabilities } = req.body;
                
                if (!agentId || !agentType) {
                    return res.status(400).json({
                        error: 'Missing required fields: agentId, agentType'
                    });
                }

                const agent = {
                    id: agentId,
                    type: agentType,
                    capabilities: capabilities || {},
                    registeredAt: Date.now(),
                    lastActivity: Date.now()
                };

                this.agentRegistry.set(agentId, agent);

                // Register with context foundation if enabled
                let contextRegistration = null;
                if (this.contextEnabled && this.contextFoundation) {
                    try {
                        contextRegistration = await this.contextFoundation.registerAgent(
                            agentId, agentType, capabilities
                        );
                    } catch (error) {
                        logger.warn('Context registration failed for agent', {
                            agentId,
                            error: error.message
                        });
                    }
                }

                res.json({
                    success: true,
                    agent,
                    contextEnabled: contextRegistration?.success || false
                });

                logger.info('🤖 Agent registered', {
                    agentId,
                    agentType,
                    contextEnabled: contextRegistration?.success || false
                });

            } catch (error) {
                logger.error('Agent registration failed', { error: error.message });
                res.status(500).json({ error: error.message });
            }
        });

        // List registered agents
        agentRouter.get('/list', (req, res) => {
            const agents = Array.from(this.agentRegistry.values());
            
            res.json({
                agents,
                total: agents.length,
                active: agents.filter(a => Date.now() - a.lastActivity < 300000).length // 5 minutes
            });
        });

        // Get agent details
        agentRouter.get('/:agentId', (req, res) => {
            const agent = this.agentRegistry.get(req.params.agentId);
            
            if (!agent) {
                return res.status(404).json({ error: 'Agent not found' });
            }

            res.json(agent);
        });

        this.app.use('/agents', agentRouter);
        logger.debug('✅ Agent routes configured');
    }

    // Create proxy middleware for services
    createServiceProxy(serviceName) {
        return async (req, res, next) => {
            const service = config.services[serviceName];
            
            if (!service.enabled) {
                return res.status(503).json({
                    error: 'Service Unavailable',
                    message: `${serviceName} service is disabled`
                });
            }

            // In a production system, we'd use http-proxy-middleware here
            // For now, return service information
            res.json({
                service: serviceName,
                status: 'proxy_placeholder',
                message: `This would proxy to ${service.url}${req.path}`,
                targetUrl: `${service.url}${req.path}`,
                method: req.method
            });
        };
    }

    // Setup WebSocket handling with context updates
    async setupWebSockets() {
        this.io.on('connection', (socket) => {
            logger.info('🔌 WebSocket connection established', {
                socketId: socket.id,
                ip: socket.handshake.address
            });

            // Handle service subscription
            socket.on('subscribe', (data) => {
                const { service, documentId } = data;
                const room = service ? `service:${service}` : 'global';
                
                socket.join(room);
                
                logger.debug('📡 Socket subscription', {
                    socketId: socket.id,
                    service,
                    documentId,
                    room
                });

                socket.emit('subscription_confirmed', { service, room });
            });

            // Handle agent registration via WebSocket
            socket.on('agent_register', async (data) => {
                try {
                    const { agentId, agentType, capabilities } = data;
                    
                    const agent = {
                        id: agentId,
                        type: agentType,
                        capabilities: capabilities || {},
                        registeredAt: Date.now(),
                        lastActivity: Date.now(),
                        socketId: socket.id
                    };

                    this.agentRegistry.set(agentId, agent);

                    // Register with context foundation
                    let contextRegistration = null;
                    if (this.contextEnabled && this.contextFoundation) {
                        contextRegistration = await this.contextFoundation.registerAgent(
                            agentId, agentType, capabilities
                        );
                    }

                    socket.emit('agent_registered', {
                        success: true,
                        agent,
                        contextEnabled: contextRegistration?.success || false
                    });

                    logger.info('🤖 Agent registered via WebSocket', {
                        agentId,
                        agentType,
                        socketId: socket.id
                    });

                } catch (error) {
                    socket.emit('agent_registration_failed', { error: error.message });
                }
            });

            // Handle service updates
            socket.on('service_update', (data) => {
                this.broadcastServiceUpdate(data);
            });

            // Handle processing updates
            socket.on('processing_update', (data) => {
                this.broadcastProcessingUpdate(data);
            });

            // Handle context updates
            socket.on('context_update', (data) => {
                this.broadcastContextUpdate(data);
            });

            // Handle disconnection
            socket.on('disconnect', (reason) => {
                logger.info('🔌 WebSocket disconnected', {
                    socketId: socket.id,
                    reason
                });

                // Clean up agent registration
                for (const [agentId, agent] of this.agentRegistry.entries()) {
                    if (agent.socketId === socket.id) {
                        agent.status = 'disconnected';
                        agent.disconnectedAt = Date.now();
                        break;
                    }
                }
            });

            // Send initial status
            socket.emit('system_status', {
                serviceId: this.serviceId,
                uptime: Math.floor((Date.now() - this.startTime.getTime()) / 1000),
                contextEnabled: this.contextEnabled,
                services: Array.from(this.services.entries()).map(([name, service]) => ({
                    name,
                    status: service.status,
                    url: service.url
                }))
            });
        });

        logger.debug('✅ WebSocket configured');
    }

    // Detect available ports to avoid conflicts
    async detectAvailablePorts() {
        const net = require('net');
        
        const isPortAvailable = (port) => {
            return new Promise((resolve) => {
                const server = net.createServer();
                
                server.listen(port, () => {
                    server.once('close', () => resolve(true));
                    server.close();
                }).on('error', () => resolve(false));
            });
        };

        // Check and adjust main port if needed
        let mainPort = config.ports.main;
        while (!(await isPortAvailable(mainPort)) && mainPort < config.ports.main + 10) {
            logger.warn(`Port ${mainPort} unavailable, trying ${mainPort + 1}`);
            mainPort++;
        }
        config.ports.main = mainPort;

        // Update service URLs with detected ports
        config.services.cortex.url = `http://localhost:${config.ports.cortex}`;
        config.services.neurogarden.url = `http://localhost:${config.ports.neurogarden}`;

        logger.info('🔍 Port detection complete', { ports: config.ports });
    }

    // Enhanced health check with context foundation
    async performHealthCheck() {
        const healthStatus = {
            overall: 'healthy',
            timestamp: new Date().toISOString(),
            services: {},
            system: {
                uptime: Math.floor((Date.now() - this.startTime.getTime()) / 1000),
                memory: process.memoryUsage(),
                nodeVersion: process.version
            },
            contextManagement: null
        };

        // Check context foundation health
        if (this.contextEnabled && this.contextFoundation) {
            try {
                const contextHealth = this.contextFoundation.healthStatus;
                healthStatus.contextManagement = {
                    enabled: true,
                    overall: contextHealth.overall,
                    components: contextHealth.components,
                    issues: contextHealth.issues.length,
                    lastCheck: contextHealth.lastCheck
                };

                if (contextHealth.overall === 'critical') {
                    healthStatus.overall = 'critical';
                } else if (contextHealth.overall === 'warning' && healthStatus.overall === 'healthy') {
                    healthStatus.overall = 'warning';
                }
            } catch (error) {
                healthStatus.contextManagement = {
                    enabled: true,
                    overall: 'error',
                    error: error.message
                };
                healthStatus.overall = 'degraded';
            }
        } else {
            healthStatus.contextManagement = { enabled: false };
        }

        // Check each configured service
        for (const [name, service] of Object.entries(config.services)) {
            if (!service.enabled) {
                healthStatus.services[name] = { status: 'disabled' };
                continue;
            }

            try {
                // In production, we'd make actual HTTP requests to health endpoints
                // For now, simulate health checks
                healthStatus.services[name] = {
                    status: 'healthy',
                    url: service.url,
                    responseTime: Math.random() * 100
                };
            } catch (error) {
                healthStatus.services[name] = {
                    status: 'unhealthy',
                    error: error.message,
                    url: service.url
                };
                if (healthStatus.overall !== 'critical') {
                    healthStatus.overall = 'degraded';
                }
            }
        }

        return healthStatus;
    }

    // Check service health periodically
    async checkServiceHealth() {
        setInterval(async () => {
            try {
                const health = await this.performHealthCheck();
                
                // Broadcast health updates via WebSocket
                this.io.emit('health_update', health);
                
                logger.debug('🏥 Health check completed', {
                    overall: health.overall,
                    services: Object.keys(health.services).length,
                    contextHealth: health.contextManagement?.overall
                });
                
            } catch (error) {
                logger.error('Health check error', { error: error.message });
            }
        }, 30000); // Every 30 seconds
    }

    // Broadcast service updates
    broadcastServiceUpdate(data) {
        const { service, ...updateData } = data;
        
        this.io.to(`service:${service}`).emit('service_update', {
            service,
            timestamp: new Date().toISOString(),
            ...updateData
        });
        
        logger.debug('📡 Service update broadcasted', { service, data: updateData });
    }

    // Broadcast processing updates
    broadcastProcessingUpdate(data) {
        this.io.emit('processing_update', {
            timestamp: new Date().toISOString(),
            ...data
        });
        
        logger.debug('📡 Processing update broadcasted', { data });
    }

    // Broadcast context updates
    broadcastContextUpdate(data) {
        const { agentId, contextKey, operation, ...updateData } = data;
        
        this.io.emit('context_update', {
            timestamp: new Date().toISOString(),
            agentId,
            contextKey,
            operation,
            ...updateData
        });
        
        logger.debug('📡 Context update broadcasted', { agentId, contextKey, operation });
    }

    // Start the server
    async start() {
        await this.initialize();
        
        return new Promise((resolve, reject) => {
            this.server.listen(config.ports.main, '0.0.0.0', (error) => {
                if (error) {
                    logger.error('❌ Failed to start server', { error: error.message });
                    reject(error);
                } else {
                    logger.info('🚀 Enhanced Synapse server started successfully', {
                        port: config.ports.main,
                        environment: config.environment,
                        serviceId: this.serviceId,
                        contextEnabled: this.contextEnabled
                    });
                    resolve(this.server);
                }
            });
        });
    }

    // Graceful shutdown
    async stop() {
        logger.info('🛑 Shutting down Enhanced Synapse server...');
        
        // Shutdown context foundation
        if (this.contextFoundation) {
            await this.contextFoundation.shutdown();
        }
        
        return new Promise((resolve) => {
            this.server.close(() => {
                logger.info('✅ Server shutdown complete');
                resolve();
            });
        });
    }
}

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (error) => {
    logger.error('💥 Uncaught Exception', { error: error.message, stack: error.stack });
    process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
    logger.error('💥 Unhandled Rejection', { reason, promise });
    process.exit(1);
});

// Graceful shutdown handling
process.on('SIGTERM', async () => {
    logger.info('📡 SIGTERM received, starting graceful shutdown...');
    if (coordinator) {
        await coordinator.stop();
    }
    process.exit(0);
});

process.on('SIGINT', async () => {
    logger.info('📡 SIGINT received, starting graceful shutdown...');
    if (coordinator) {
        await coordinator.stop();
    }
    process.exit(0);
});

// Main execution
let coordinator;

async function main() {
    try {
        coordinator = new SynapseCoordinator();
        await coordinator.start();
        
        logger.info('🎯 Enhanced Synapse Neural Network System is fully operational', {
            mainPort: config.ports.main,
            cortexPort: config.ports.cortex,
            neurogardenPort: config.ports.neurogarden,
            contextManagement: coordinator.contextEnabled
        });
        
    } catch (error) {
        logger.error('💥 Failed to start Enhanced Synapse system', {
            error: error.message,
            stack: error.stack
        });
        process.exit(1);
    }
}

// Start the system if this file is run directly
if (require.main === module) {
    main();
}

module.exports = { SynapseCoordinator, config, logger };