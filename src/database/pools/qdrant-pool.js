/**
 * Qdrant Client Configuration
 * Manages Qdrant vector database client for semantic search
 */

const { QdrantClient } = require('@qdrant/qdrant-js');
const EventEmitter = require('events');

class QdrantPool extends EventEmitter {
  constructor(config = {}) {
    super();

    this.config = {
      url: config.url || process.env.QDRANT_URL || 'http://localhost:6335',
      apiKey: config.apiKey || process.env.QDRANT_API_KEY || undefined,
      collection: config.collection || process.env.QDRANT_COLLECTION || 'synapse_embeddings',
      vectorSize: config.vectorSize || parseInt(process.env.QDRANT_VECTOR_SIZE) || 768,
      distance: config.distance || 'Cosine',
      timeout: config.timeout || 30000,
    };

    this.client = null;
    this.isConnected = false;
    this.collectionExists = false;
    this.metrics = {
      searches: 0,
      inserts: 0,
      updates: 0,
      deletes: 0,
      errors: 0,
    };
  }

  /**
   * Initialize the Qdrant client
   */
  async initialize() {
    if (this.client) {
      return this.client;
    }

    try {
      this.client = new QdrantClient({
        url: this.config.url,
        apiKey: this.config.apiKey,
        timeout: this.config.timeout,
      });

      // Test connection
      await this.client.getCollections();

      // Ensure collection exists
      await this.ensureCollection();

      this.isConnected = true;
      this.emit('ready');

      console.log(`Qdrant client initialized: ${this.config.url}`);
      return this.client;
    } catch (error) {
      console.error('Failed to initialize Qdrant client:', error);
      throw error;
    }
  }

  /**
   * Ensure the collection exists
   */
  async ensureCollection() {
    try {
      const collections = await this.client.getCollections();
      const exists = collections.collections.some(c => c.name === this.config.collection);

      if (!exists) {
        await this.client.createCollection(this.config.collection, {
          vectors: {
            size: this.config.vectorSize,
            distance: this.config.distance,
          },
        });
        console.log(`Created Qdrant collection: ${this.config.collection}`);
      }

      this.collectionExists = true;
      return true;
    } catch (error) {
      console.error('Failed to ensure Qdrant collection:', error);
      throw error;
    }
  }

  /**
   * Upsert points (insert or update)
   */
  async upsert(points) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      this.metrics.inserts += points.length;

      const response = await this.client.upsert(this.config.collection, {
        wait: true,
        points: points,
      });

      return response;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Search for similar vectors
   */
  async search(vector, options = {}) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      this.metrics.searches++;

      const response = await this.client.search(this.config.collection, {
        vector,
        limit: options.limit || 10,
        score_threshold: options.scoreThreshold || 0.7,
        with_payload: options.withPayload !== undefined ? options.withPayload : true,
        with_vector: options.withVector !== undefined ? options.withVector : false,
        filter: options.filter,
      });

      return response;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Get a point by ID
   */
  async get(id) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      const response = await this.client.retrieve(this.config.collection, {
        ids: [id],
        with_payload: true,
        with_vector: true,
      });

      return response[0] || null;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Delete points by IDs
   */
  async delete(ids) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      this.metrics.deletes += ids.length;

      const response = await this.client.delete(this.config.collection, {
        wait: true,
        points: ids,
      });

      return response;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Scroll through points
   */
  async scroll(options = {}) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      const response = await this.client.scroll(this.config.collection, {
        limit: options.limit || 100,
        offset: options.offset,
        with_payload: options.withPayload !== undefined ? options.withPayload : true,
        with_vector: options.withVector !== undefined ? options.withVector : false,
        filter: options.filter,
      });

      return response;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Count points in collection
   */
  async count(filter = null) {
    if (!this.client) {
      throw new Error('Qdrant client not initialized. Call initialize() first.');
    }

    try {
      const response = await this.client.count(this.config.collection, {
        filter,
        exact: true,
      });

      return response.count;
    } catch (error) {
      this.metrics.errors++;
      throw error;
    }
  }

  /**
   * Health check
   */
  async healthCheck() {
    try {
      const startTime = Date.now();
      const collections = await this.client.getCollections();
      const responseTime = Date.now() - startTime;

      const collectionInfo = await this.client.getCollection(this.config.collection);

      return {
        status: 'healthy',
        connected: this.isConnected,
        responseTime,
        collection: this.config.collection,
        pointsCount: collectionInfo.points_count,
        vectorsCount: collectionInfo.vectors_count,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
        error: error.message,
      };
    }
  }

  /**
   * Get pool statistics
   */
  getStats() {
    return {
      config: {
        url: this.config.url,
        collection: this.config.collection,
        vectorSize: this.config.vectorSize,
        distance: this.config.distance,
      },
      metrics: this.metrics,
      isConnected: this.isConnected,
      collectionExists: this.collectionExists,
    };
  }

  /**
   * Close the client (no-op for Qdrant REST client)
   */
  async close() {
    if (this.client) {
      this.isConnected = false;
      this.client = null;
      this.emit('closed');
      console.log('Qdrant client closed');
    }
  }
}

module.exports = QdrantPool;