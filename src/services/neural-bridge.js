/**
 * Neural Bridge Service
 * Connects Node.js orchestrator with Python neural processor
 */

const axios = require('axios');
const EventEmitter = require('events');

class NeuralBridge extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.config = {
            apiUrl: options.apiUrl || process.env.NEURAL_API_URL || 'http://localhost:8001',
            timeout: options.timeout || 30000,
            retryAttempts: options.retryAttempts || 3,
            retryDelay: options.retryDelay || 1000
        };
        
        this.client = axios.create({
            baseURL: this.config.apiUrl,
            timeout: this.config.timeout,
            headers: {
                'Content-Type': 'application/json'
            }
        });
        
        this.isConnected = false;
        this.stats = {
            requestCount: 0,
            successCount: 0,
            errorCount: 0,
            averageResponseTime: 0
        };
    }
    
    /**
     * Initialize connection to neural processor
     */
    async initialize() {
        try {
            const health = await this.checkHealth();
            if (health.status === 'healthy') {
                this.isConnected = true;
                this.emit('connected', health);
                console.log('✅ Connected to Neural Processing API');
                return true;
            }
            throw new Error('Neural API unhealthy');
        } catch (error) {
            console.error('❌ Failed to connect to Neural API:', error.message);
            this.isConnected = false;
            return false;
        }
    }
    
    /**
     * Check health of neural API
     */
    async checkHealth() {
        try {
            const response = await this.client.get('/health');
            return response.data;
        } catch (error) {
            throw new Error(`Health check failed: ${error.message}`);
        }
    }
    
    /**
     * Process text through neural engine
     */
    async processText(text, options = {}) {
        const startTime = Date.now();
        
        try {
            this.stats.requestCount++;
            
            const response = await this.client.post('/process', {
                text,
                options,
                source_type: options.sourceType || 'text'
            });
            
            this.stats.successCount++;
            this.updateAverageResponseTime(Date.now() - startTime);
            
            this.emit('processed', {
                text: text.substring(0, 100),
                result: response.data
            });
            
            return response.data;
        } catch (error) {
            this.stats.errorCount++;
            this.emit('error', { 
                action: 'processText', 
                error: error.message 
            });
            throw error;
        }
    }
    
    /**
     * Analyze text with entity extraction
     */
    async analyzeText(text, depth = 'medium') {
        try {
            const response = await this.client.post('/analyze', {
                text,
                depth,
                include_pathways: true,
                include_entities: true,
                include_relationships: true
            });
            
            return response.data;
        } catch (error) {
            this.emit('error', { 
                action: 'analyzeText', 
                error: error.message 
            });
            throw error;
        }
    }
    
    /**
     * Manage neural pathways
     */
    async managePathway(action, pathwayId, params = {}) {
        try {
            const response = await this.client.post(`/pathways/${action}`, {
                pathway_id: pathwayId,
                action,
                params
            });
            
            return response.data;
        } catch (error) {
            this.emit('error', { 
                action: 'managePathway', 
                error: error.message 
            });
            throw error;
        }
    }
    
    /**
     * List neural pathways
     */
    async listPathways(limit = 100, activeOnly = true) {
        try {
            const response = await this.client.get('/pathways', {
                params: { limit, active_only: activeOnly }
            });
            
            return response.data;
        } catch (error) {
            this.emit('error', { 
                action: 'listPathways', 
                error: error.message 
            });
            throw error;
        }
    }
    
    /**
     * Query knowledge graph
     */
    async queryKnowledge(query, limit = 10) {
        try {
            const response = await this.client.post('/knowledge/query', {
                query,
                limit
            });
            
            return response.data;
        } catch (error) {
            this.emit('error', { 
                action: 'queryKnowledge', 
                error: error.message 
            });
            throw error;
        }
    }
    
    /**
     * Get system statistics
     */
    async getStats() {
        try {
            const response = await this.client.get('/stats');
            return {
                ...response.data,
                bridge: this.stats
            };
        } catch (error) {
            return {
                bridge: this.stats,
                error: error.message
            };
        }
    }
    
    /**
     * Update average response time
     */
    updateAverageResponseTime(responseTime) {
        const totalTime = this.stats.averageResponseTime * (this.stats.successCount - 1);
        this.stats.averageResponseTime = (totalTime + responseTime) / this.stats.successCount;
    }
    
    /**
     * Retry failed requests
     */
    async retryRequest(fn, ...args) {
        let lastError;
        
        for (let i = 0; i < this.config.retryAttempts; i++) {
            try {
                return await fn.apply(this, args);
            } catch (error) {
                lastError = error;
                if (i < this.config.retryAttempts - 1) {
                    await new Promise(resolve => 
                        setTimeout(resolve, this.config.retryDelay * Math.pow(2, i))
                    );
                }
            }
        }
        
        throw lastError;
    }
}

// Singleton instance
let bridgeInstance = null;

/**
 * Get or create neural bridge instance
 */
function getNeuralBridge(options) {
    if (!bridgeInstance) {
        bridgeInstance = new NeuralBridge(options);
    }
    return bridgeInstance;
}

module.exports = {
    NeuralBridge,
    getNeuralBridge
};