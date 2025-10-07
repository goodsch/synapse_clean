/**
 * Synapse Service Orchestrator
 * Manages service lifecycle, health monitoring, and inter-service communication
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');
const { databaseManager } = require('../config/database');

class ServiceOrchestrator extends EventEmitter {
  constructor() {
    super();
    this.services = new Map();
    this.healthChecks = new Map();
    this.status = 'initializing';
    this.startTime = Date.now();
    this.sessionId = uuidv4();
  }

  /**
   * Register a service with the orchestrator
   */
  registerService(serviceConfig) {
    const {
      name,
      type,
      port,
      healthEndpoint = '/health',
      dependencies = [],
      autoStart = true,
      retryCount = 3,
      retryDelay = 5000
    } = serviceConfig;

    const service = {
      id: uuidv4(),
      name,
      type,
      port,
      healthEndpoint,
      dependencies,
      autoStart,
      retryCount,
      retryDelay,
      status: 'registered',
      lastHealthCheck: null,
      healthyCount: 0,
      errorCount: 0,
      restartCount: 0,
      registeredAt: new Date().toISOString()
    };

    this.services.set(name, service);
    this.emit('service:registered', { service: name, config: service });
    
    return service.id;
  }

  /**
   * Start a specific service
   */
  async startService(serviceName) {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Service ${serviceName} not found`);
    }

    if (service.status === 'running') {
      return { status: 'already_running', service: serviceName };
    }

    // Check dependencies first
    for (const dependency of service.dependencies) {
      const depService = this.services.get(dependency);
      if (!depService || depService.status !== 'running') {
        throw new Error(`Dependency ${dependency} for service ${serviceName} is not running`);
      }
    }

    try {
      service.status = 'starting';
      this.emit('service:starting', { service: serviceName });

      // For placeholder implementation, we simulate service startup
      await this.simulateServiceStart(service);

      service.status = 'running';
      service.startedAt = new Date().toISOString();
      
      // Start health monitoring
      this.startHealthMonitoring(serviceName);
      
      this.emit('service:started', { service: serviceName });
      
      return { status: 'started', service: serviceName };
      
    } catch (error) {
      service.status = 'failed';
      service.lastError = error.message;
      this.emit('service:failed', { service: serviceName, error: error.message });
      throw error;
    }
  }

  /**
   * Stop a specific service
   */
  async stopService(serviceName) {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Service ${serviceName} not found`);
    }

    if (service.status !== 'running') {
      return { status: 'not_running', service: serviceName };
    }

    try {
      service.status = 'stopping';
      this.emit('service:stopping', { service: serviceName });

      // Stop health monitoring
      this.stopHealthMonitoring(serviceName);

      // Simulate graceful shutdown
      await this.simulateServiceStop(service);

      service.status = 'stopped';
      service.stoppedAt = new Date().toISOString();
      
      this.emit('service:stopped', { service: serviceName });
      
      return { status: 'stopped', service: serviceName };
      
    } catch (error) {
      service.status = 'error';
      service.lastError = error.message;
      this.emit('service:error', { service: serviceName, error: error.message });
      throw error;
    }
  }

  /**
   * Restart a service
   */
  async restartService(serviceName) {
    const service = this.services.get(serviceName);
    if (!service) {
      throw new Error(`Service ${serviceName} not found`);
    }

    try {
      if (service.status === 'running') {
        await this.stopService(serviceName);
      }
      
      // Wait a moment before restarting
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      await this.startService(serviceName);
      service.restartCount++;
      
      this.emit('service:restarted', { service: serviceName, restartCount: service.restartCount });
      
      return { status: 'restarted', service: serviceName };
      
    } catch (error) {
      this.emit('service:restart_failed', { service: serviceName, error: error.message });
      throw error;
    }
  }

  /**
   * Start all registered services
   */
  async startAllServices() {
    const results = [];
    
    // Sort services by dependencies (basic topological sort)
    const sortedServices = this.topologicalSort();
    
    for (const serviceName of sortedServices) {
      const service = this.services.get(serviceName);
      if (service.autoStart) {
        try {
          const result = await this.startService(serviceName);
          results.push(result);
        } catch (error) {
          results.push({ 
            status: 'failed', 
            service: serviceName, 
            error: error.message 
          });
        }
      }
    }
    
    return results;
  }

  /**
   * Stop all running services
   */
  async stopAllServices() {
    const results = [];
    const runningServices = Array.from(this.services.entries())
      .filter(([, service]) => service.status === 'running')
      .map(([name]) => name)
      .reverse(); // Stop in reverse order

    for (const serviceName of runningServices) {
      try {
        const result = await this.stopService(serviceName);
        results.push(result);
      } catch (error) {
        results.push({ 
          status: 'failed', 
          service: serviceName, 
          error: error.message 
        });
      }
    }
    
    return results;
  }

  /**
   * Get status of all services
   */
  getServicesStatus() {
    const services = {};
    
    for (const [name, service] of this.services) {
      services[name] = {
        id: service.id,
        status: service.status,
        type: service.type,
        port: service.port,
        uptime: service.startedAt ? Date.now() - new Date(service.startedAt).getTime() : 0,
        healthyCount: service.healthyCount,
        errorCount: service.errorCount,
        restartCount: service.restartCount,
        lastHealthCheck: service.lastHealthCheck,
        lastError: service.lastError
      };
    }

    return {
      orchestrator: {
        status: this.status,
        uptime: Date.now() - this.startTime,
        sessionId: this.sessionId,
        servicesCount: this.services.size
      },
      services
    };
  }

  /**
   * Health monitoring for services
   */
  startHealthMonitoring(serviceName) {
    const service = this.services.get(serviceName);
    if (!service || this.healthChecks.has(serviceName)) {
      return;
    }

    const healthCheck = setInterval(async () => {
      try {
        // Simulate health check
        const isHealthy = await this.performHealthCheck(service);
        
        if (isHealthy) {
          service.healthyCount++;
          service.lastHealthCheck = new Date().toISOString();
          
          if (service.status === 'unhealthy') {
            service.status = 'running';
            this.emit('service:recovered', { service: serviceName });
          }
        } else {
          service.errorCount++;
          service.status = 'unhealthy';
          this.emit('service:unhealthy', { service: serviceName });
          
          // Auto-restart if configured
          if (service.restartCount < service.retryCount) {
            setTimeout(() => {
              this.restartService(serviceName).catch(error => {
                this.emit('service:restart_failed', { 
                  service: serviceName, 
                  error: error.message 
                });
              });
            }, service.retryDelay);
          }
        }
        
      } catch (error) {
        service.errorCount++;
        this.emit('service:health_check_failed', { 
          service: serviceName, 
          error: error.message 
        });
      }
    }, 30000); // Check every 30 seconds

    this.healthChecks.set(serviceName, healthCheck);
  }

  stopHealthMonitoring(serviceName) {
    const healthCheck = this.healthChecks.get(serviceName);
    if (healthCheck) {
      clearInterval(healthCheck);
      this.healthChecks.delete(serviceName);
    }
  }

  /**
   * Perform actual health check on service
   */
  async performHealthCheck(service) {
    // For placeholder implementation, simulate health check
    return new Promise((resolve) => {
      // Simulate 95% success rate
      const isHealthy = Math.random() > 0.05;
      setTimeout(() => resolve(isHealthy), Math.random() * 1000);
    });
  }

  /**
   * Simple topological sort for service dependencies
   */
  topologicalSort() {
    const sorted = [];
    const visited = new Set();
    const visiting = new Set();

    const visit = (serviceName) => {
      if (visiting.has(serviceName)) {
        throw new Error(`Circular dependency detected involving ${serviceName}`);
      }
      
      if (visited.has(serviceName)) {
        return;
      }

      visiting.add(serviceName);
      
      const service = this.services.get(serviceName);
      if (service) {
        for (const dependency of service.dependencies) {
          visit(dependency);
        }
      }
      
      visiting.delete(serviceName);
      visited.add(serviceName);
      sorted.push(serviceName);
    };

    for (const serviceName of this.services.keys()) {
      visit(serviceName);
    }

    return sorted;
  }

  /**
   * Simulate service startup (placeholder)
   */
  async simulateServiceStart(service) {
    // Simulate startup time
    await new Promise(resolve => setTimeout(resolve, Math.random() * 2000 + 1000));
    
    // Store service start info in database if available
    try {
      if (databaseManager.isReady()) {
        const connection = databaseManager.getConnection();
        await connection.create('service_events', uuidv4(), {
          serviceName: service.name,
          eventType: 'start',
          data: { port: service.port, type: service.type }
        });
      }
    } catch (error) {
      // Database not required for service startup
      console.warn('Could not log service start event:', error.message);
    }
  }

  /**
   * Simulate service shutdown (placeholder)
   */
  async simulateServiceStop(service) {
    // Simulate graceful shutdown time
    await new Promise(resolve => setTimeout(resolve, Math.random() * 1000 + 500));
    
    // Store service stop info in database if available
    try {
      if (databaseManager.isReady()) {
        const connection = databaseManager.getConnection();
        await connection.create('service_events', uuidv4(), {
          serviceName: service.name,
          eventType: 'stop',
          data: { uptime: service.startedAt ? Date.now() - new Date(service.startedAt).getTime() : 0 }
        });
      }
    } catch (error) {
      // Database not required for service shutdown
      console.warn('Could not log service stop event:', error.message);
    }
  }

  /**
   * Initialize the orchestrator
   */
  async initialize() {
    try {
      this.status = 'initializing';
      
      // Initialize database connection
      try {
        await databaseManager.connect();
      } catch (error) {
        console.warn('Database connection failed, continuing without database:', error.message);
      }
      
      this.status = 'ready';
      this.emit('orchestrator:ready');
      
    } catch (error) {
      this.status = 'failed';
      this.emit('orchestrator:failed', { error: error.message });
      throw error;
    }
  }

  /**
   * Shutdown the orchestrator
   */
  async shutdown() {
    this.status = 'shutting_down';
    this.emit('orchestrator:shutting_down');
    
    // Stop all health checks
    for (const serviceName of this.healthChecks.keys()) {
      this.stopHealthMonitoring(serviceName);
    }
    
    // Stop all services
    await this.stopAllServices();
    
    // Close database connection
    try {
      await databaseManager.disconnect();
    } catch (error) {
      console.warn('Database disconnection failed:', error.message);
    }
    
    this.status = 'shutdown';
    this.emit('orchestrator:shutdown');
  }
}

module.exports = ServiceOrchestrator;