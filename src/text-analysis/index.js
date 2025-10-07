/**
 * Synapse Brain-Like Text Analysis System
 * 
 * Main entry point for the neural pathway-like text processing system
 * implementing the 6-core passes with knowledge graph integration
 */

const { DocumentProcessor } = require('./core/document-processor');
const { SemanticPipeline } = require('./core/semantic-pipeline');
const { KnowledgeGraph } = require('./graph/knowledge-graph');
const { ContextAssembler } = require('./context/context-assembler');
const { ReasoningEngine } = require('./reasoning/reasoning-engine');
const { TaxonomyManager } = require('./taxonomy/taxonomy-manager');
const { StorageManager } = require('./storage/storage-manager');
const logger = require('../utils/logger');

/**
 * Main Text Analysis System
 * Orchestrates the complete brain-like text processing workflow
 */
class TextAnalysisSystem {
  constructor(config = {}) {
    this.config = {
      enableParallelProcessing: true,
      maxConcurrency: 4,
      cacheResults: true,
      neuralTraining: true,
      ...config
    };
    
    this.components = {};
    this.initialized = false;
    this.processingStats = {
      documentsProcessed: 0,
      relationshipsDiscovered: 0,
      conceptsExtracted: 0,
      averageProcessingTime: 0
    };
  }

  /**
   * Initialize all system components
   */
  async initialize() {
    try {
      logger.info('Initializing Synapse Text Analysis System...');

      // Initialize storage first
      this.components.storage = new StorageManager(this.config.storage);
      await this.components.storage.initialize();

      // Initialize taxonomy management
      this.components.taxonomy = new TaxonomyManager(this.config.taxonomy);
      await this.components.taxonomy.initialize();

      // Initialize knowledge graph
      this.components.knowledgeGraph = new KnowledgeGraph({
        storage: this.components.storage,
        taxonomy: this.components.taxonomy
      });
      await this.components.knowledgeGraph.initialize();

      // Initialize document processor
      this.components.documentProcessor = new DocumentProcessor({
        supportedFormats: ['pdf', 'epub', 'html', 'md', 'txt', 'json'],
        chunkingStrategy: 'semantic',
        preserveProvenance: true
      });

      // Initialize semantic pipeline (6 core passes)
      this.components.semanticPipeline = new SemanticPipeline({
        knowledgeGraph: this.components.knowledgeGraph,
        taxonomy: this.components.taxonomy,
        parallelProcessing: this.config.enableParallelProcessing
      });

      // Initialize context assembler
      this.components.contextAssembler = new ContextAssembler({
        knowledgeGraph: this.components.knowledgeGraph,
        maxContextSize: this.config.maxContextSize || 10000
      });

      // Initialize reasoning engine
      this.components.reasoningEngine = new ReasoningEngine({
        knowledgeGraph: this.components.knowledgeGraph,
        contextAssembler: this.components.contextAssembler
      });

      this.initialized = true;
      logger.info('Text Analysis System initialized successfully');

    } catch (error) {
      logger.error('Failed to initialize Text Analysis System:', error);
      throw error;
    }
  }

  /**
   * Process a document through the complete neural pipeline
   * @param {Object} document - Document to process
   * @param {Object} options - Processing options
   * @returns {Object} Processing results
   */
  async processDocument(document, options = {}) {
    if (!this.initialized) {
      throw new Error('System not initialized. Call initialize() first.');
    }

    const startTime = Date.now();
    const processingId = `proc_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    try {
      logger.info(`Starting document processing: ${processingId}`, {
        documentId: document.id,
        title: document.title,
        modality: document.modality
      });

      // Phase 1: Document ingestion and normalization
      const normalizedDoc = await this.components.documentProcessor.normalize(document);
      
      // Phase 2: Chunking and structural extraction
      const chunks = await this.components.documentProcessor.chunk(normalizedDoc);
      
      // Phase 3: 6-Core semantic passes
      const enrichedChunks = await this.components.semanticPipeline.processChunks(chunks, {
        processingId,
        ...options
      });

      // Phase 4: Knowledge graph integration
      const graphResults = await this.components.knowledgeGraph.integrateDocument(
        normalizedDoc, 
        enrichedChunks
      );

      // Phase 5: Hierarchical classification
      const classifications = await this.components.taxonomy.classifyDocument(
        normalizedDoc, 
        enrichedChunks
      );

      // Update processing stats
      this.updateProcessingStats(startTime, graphResults, enrichedChunks);

      const result = {
        processingId,
        documentId: normalizedDoc.id,
        processingTime: Date.now() - startTime,
        chunks: enrichedChunks,
        graphResults,
        classifications,
        stats: {
          chunksProcessed: chunks.length,
          entitiesExtracted: graphResults.entities.length,
          relationshipsDiscovered: graphResults.relationships.length,
          conceptsClassified: classifications.concepts.length
        }
      };

      logger.info(`Document processing completed: ${processingId}`, result.stats);
      return result;

    } catch (error) {
      logger.error(`Document processing failed: ${processingId}`, error);
      throw error;
    }
  }

  /**
   * Query the knowledge base with context assembly and reasoning
   * @param {String} query - Natural language query
   * @param {Object} options - Query options
   * @returns {Object} Query results with context and reasoning
   */
  async query(query, options = {}) {
    if (!this.initialized) {
      throw new Error('System not initialized. Call initialize() first.');
    }

    try {
      // Assemble relevant context based on query
      const contextPack = await this.components.contextAssembler.assembleContext(query, options);
      
      // Apply reasoning to generate response
      const reasoning = await this.components.reasoningEngine.reason(query, contextPack);
      
      return {
        query,
        contextPack,
        reasoning,
        metadata: {
          contextSize: contextPack.chunks.length,
          confidenceScore: reasoning.confidence,
          processingTime: reasoning.processingTime,
          sourceDocuments: contextPack.sources.length
        }
      };

    } catch (error) {
      logger.error('Query processing failed:', error);
      throw error;
    }
  }

  /**
   * Get system statistics and health
   */
  getSystemStats() {
    return {
      initialized: this.initialized,
      components: Object.keys(this.components),
      processingStats: this.processingStats,
      graphStats: this.components.knowledgeGraph ? 
        this.components.knowledgeGraph.getStats() : null,
      taxonomyStats: this.components.taxonomy ? 
        this.components.taxonomy.getStats() : null
    };
  }

  /**
   * Update processing statistics
   */
  updateProcessingStats(startTime, graphResults, chunks) {
    const processingTime = Date.now() - startTime;
    
    this.processingStats.documentsProcessed++;
    this.processingStats.relationshipsDiscovered += graphResults.relationships.length;
    this.processingStats.conceptsExtracted += chunks.reduce(
      (acc, chunk) => acc + (chunk.concepts ? chunk.concepts.length : 0), 0
    );
    
    // Update rolling average
    const totalTime = this.processingStats.averageProcessingTime * 
      (this.processingStats.documentsProcessed - 1) + processingTime;
    this.processingStats.averageProcessingTime = 
      totalTime / this.processingStats.documentsProcessed;
  }

  /**
   * Shutdown the system gracefully
   */
  async shutdown() {
    logger.info('Shutting down Text Analysis System...');
    
    if (this.components.storage) {
      await this.components.storage.close();
    }
    
    if (this.components.knowledgeGraph) {
      await this.components.knowledgeGraph.close();
    }
    
    this.initialized = false;
    logger.info('Text Analysis System shutdown complete');
  }
}

module.exports = { TextAnalysisSystem };