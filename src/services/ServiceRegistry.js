/**
 * Service Registry
 * Manages service discovery, registration, and health monitoring
 */

const EventEmitter = require('events');
const axios = require('axios');

class ServiceRegistry extends EventEmitter {
  constructor(config = {}) {
    super();
    this.services = new Map();
    this.config = {
      healthCheckInterval: config.healthCheckInterval || 30000,
      healthCheckTimeout: config.healthCheckTimeout || 5000,
      maxRetries: config.maxRetries || 3,
      ...config
    };
    this.healthCheckTimer = null;
    this.isMonitoring = false;
  }

  /**
   * Register a service
   */
  register(name, serviceConfig) {
    const service = {
      name,
      id: serviceConfig.id || `${name}-${Date.now()}`,
      endpoint: serviceConfig.endpoint,
      healthCheck: serviceConfig.healthCheck || (() => this.defaultHealthCheck(serviceConfig.endpoint)),
      status: 'registered',
      lastCheck: null,
      consecutiveFailures: 0,
      metadata: serviceConfig.metadata || {},
      process: serviceConfig.process || null,
      registeredAt: new Date(),
      ...serviceConfig
    };

    this.services.set(name, service);
    this.emit('service:registered', { name, service });

    // Start health monitoring if this is the first service
    if (!this.isMonitoring) {
      this.startHealthMonitoring();
    }

    return service.id;
  }

  /**
   * Unregister a service
   */
  unregister(name) {
    const service = this.services.get(name);
    if (service) {
      this.services.delete(name);
      this.emit('service:unregistered', { name, service });
      
      // Stop monitoring if no services left
      if (this.services.size === 0 && this.isMonitoring) {
        this.stopHealthMonitoring();
      }
      
      return true;
    }
    return false;
  }

  /**
   * Get service by name
   */
  get(name) {
    return this.services.get(name);
  }

  /**
   * Get all services
   */
  getAll() {
    return Array.from(this.services.entries()).map(([name, service]) => ({
      name,
      ...service
    }));
  }

  /**
   * Get healthy services only
   */
  getHealthy() {
    return this.getAll().filter(service => service.status === 'healthy');
  }

  /**
   * Get services by status
   */
  getByStatus(status) {
    return this.getAll().filter(service => service.status === status);
  }

  /**
   * Update service status
   */
  updateStatus(name, status, metadata = {}) {
    const service = this.services.get(name);
    if (service) {
      const oldStatus = service.status;
      service.status = status;
      service.lastCheck = new Date();
      service.metadata = { ...service.metadata, ...metadata };

      if (oldStatus !== status) {
        this.emit('service:status-changed', { name, oldStatus, newStatus: status, service });
      }

      return true;
    }
    return false;
  }

  /**
   * Default health check implementation
   */
  async defaultHealthCheck(endpoint) {
    try {
      if (!endpoint) return false;
      
      const response = await axios.get(`${endpoint}/health`, {
        timeout: this.config.healthCheckTimeout,
        validateStatus: (status) => status < 500
      });
      
      return response.status >= 200 && response.status < 300;
    } catch (error) {
      return false;
    }
  }

  /**
   * Perform health check on a specific service
   */
  async performHealthCheck(name) {
    const service = this.services.get(name);
    if (!service) {
      throw new Error(`Service ${name} not found`);
    }

    try {
      const isHealthy = await service.healthCheck();
      
      if (isHealthy) {
        service.consecutiveFailures = 0;
        this.updateStatus(name, 'healthy', { lastSuccessfulCheck: new Date() });
      } else {
        service.consecutiveFailures++;
        const status = service.consecutiveFailures >= this.config.maxRetries ? 'unhealthy' : 'degraded';
        this.updateStatus(name, status, { 
          consecutiveFailures: service.consecutiveFailures,
          lastFailure: new Date()
        });
      }

      return isHealthy;
    } catch (error) {
      service.consecutiveFailures++;
      const status = service.consecutiveFailures >= this.config.maxRetries ? 'unhealthy' : 'degraded';
      this.updateStatus(name, status, { 
        error: error.message,
        consecutiveFailures: service.consecutiveFailures,
        lastFailure: new Date()
      });
      
      return false;
    }
  }

  /**
   * Perform health checks on all services
   */
  async performAllHealthChecks() {
    const results = new Map();
    const promises = Array.from(this.services.keys()).map(async (name) => {
      try {
        const result = await this.performHealthCheck(name);
        results.set(name, { success: true, healthy: result });
      } catch (error) {
        results.set(name, { success: false, error: error.message });
      }
    });

    await Promise.all(promises);
    return results;
  }

  /**
   * Start health monitoring
   */
  startHealthMonitoring() {
    if (this.isMonitoring) return;

    this.isMonitoring = true;
    this.emit('monitoring:started');

    this.healthCheckTimer = setInterval(async () => {
      try {
        await this.performAllHealthChecks();
        this.emit('monitoring:check-completed', { timestamp: new Date() });
      } catch (error) {
        this.emit('monitoring:error', { error: error.message, timestamp: new Date() });
      }
    }, this.config.healthCheckInterval);
  }

  /**
   * Stop health monitoring
   */
  stopHealthMonitoring() {
    if (!this.isMonitoring) return;

    this.isMonitoring = false;
    
    if (this.healthCheckTimer) {
      clearInterval(this.healthCheckTimer);
      this.healthCheckTimer = null;
    }

    this.emit('monitoring:stopped');
  }

  /**
   * Get overall system health
   */
  getSystemHealth() {
    const services = this.getAll();
    const healthy = services.filter(s => s.status === 'healthy').length;
    const degraded = services.filter(s => s.status === 'degraded').length;
    const unhealthy = services.filter(s => s.status === 'unhealthy').length;
    const total = services.length;

    let overall = 'healthy';
    if (unhealthy > 0) {
      overall = 'unhealthy';
    } else if (degraded > 0) {
      overall = 'degraded';
    }

    return {
      overall,
      services: {
        total,
        healthy,
        degraded,
        unhealthy
      },
      timestamp: new Date(),
      details: services.map(service => ({
        name: service.name,
        status: service.status,
        lastCheck: service.lastCheck,
        consecutiveFailures: service.consecutiveFailures,
        endpoint: service.endpoint
      }))
    };
  }

  /**
   * Find service by capabilities
   */
  findByCapabilities(capabilities) {
    return this.getHealthy().filter(service => {
      if (!service.metadata.capabilities) return false;
      return capabilities.every(cap => service.metadata.capabilities.includes(cap));
    });
  }

  /**
   * Load balance service selection
   */
  selectService(name, strategy = 'round-robin') {
    const services = this.getHealthy().filter(service => service.name.startsWith(name));
    
    if (services.length === 0) return null;
    if (services.length === 1) return services[0];

    switch (strategy) {
      case 'round-robin':
        // Simple round-robin implementation
        const index = (Date.now() / 1000) % services.length;
        return services[Math.floor(index)];
        
      case 'random':
        return services[Math.floor(Math.random() * services.length)];
        
      case 'least-connections':
        // Return service with least connections (if tracked)
        return services.reduce((min, service) => 
          (service.metadata.connections || 0) < (min.metadata.connections || 0) ? service : min
        );
        
      default:
        return services[0];
    }
  }

  /**
   * Get service statistics
   */
  getStatistics() {
    const services = this.getAll();
    const now = new Date();
    
    return {
      total: services.length,
      byStatus: {
        healthy: services.filter(s => s.status === 'healthy').length,
        degraded: services.filter(s => s.status === 'degraded').length,
        unhealthy: services.filter(s => s.status === 'unhealthy').length,
        registered: services.filter(s => s.status === 'registered').length
      },
      uptime: services.map(service => ({
        name: service.name,
        uptime: service.registeredAt ? now - service.registeredAt : 0,
        consecutiveFailures: service.consecutiveFailures
      })),
      monitoring: {
        isActive: this.isMonitoring,
        interval: this.config.healthCheckInterval,
        timeout: this.config.healthCheckTimeout
      }
    };
  }

  /**
   * Export service configuration
   */
  export() {
    return {
      services: Array.from(this.services.entries()).map(([name, service]) => ({
        name,
        endpoint: service.endpoint,
        status: service.status,
        metadata: service.metadata,
        registeredAt: service.registeredAt,
        lastCheck: service.lastCheck
      })),
      config: this.config,
      monitoring: this.isMonitoring
    };
  }

  /**
   * Import service configuration
   */
  import(data) {
    // Clear existing services
    this.services.clear();
    
    // Import services
    if (data.services) {
      data.services.forEach(serviceData => {
        this.register(serviceData.name, {
          endpoint: serviceData.endpoint,
          metadata: serviceData.metadata
        });
      });
    }
    
    // Update config
    if (data.config) {
      this.config = { ...this.config, ...data.config };
    }
    
    // Start monitoring if it was active
    if (data.monitoring && !this.isMonitoring) {
      this.startHealthMonitoring();
    }
  }

  /**
   * Cleanup and shutdown
   */
  async shutdown() {
    this.stopHealthMonitoring();
    
    // Emit shutdown events for all services
    for (const [name, service] of this.services) {
      this.emit('service:shutdown', { name, service });
    }
    
    this.services.clear();
    this.removeAllListeners();
  }
}

module.exports = ServiceRegistry;