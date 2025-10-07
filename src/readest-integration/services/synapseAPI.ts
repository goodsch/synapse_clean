/**
 * Synapse API Client for Readest Integration
 * Connects the Readest reader to Synapse's neural processing backend
 */

import type { 
  ProcessedDocument, 
  NeuralEntity, 
  Relationship, 
  PathwayData,
  DecayStatus 
} from '../types/neural';

export class SynapseAPI {
  private baseURL: string;
  private apiKey?: string;
  private cache: Map<string, ProcessedDocument>;

  constructor(config: { baseURL?: string; apiKey?: string }) {
    this.baseURL = config.baseURL || process.env.NEXT_PUBLIC_SYNAPSE_API_URL || 'http://localhost:8080';
    this.apiKey = config.apiKey;
    this.cache = new Map();
  }

  /**
   * Process a document or text selection through neural pipeline
   */
  async processText(text: string, options?: {
    documentId?: string;
    chapterIndex?: number;
    pageNumber?: number;
  }): Promise<ProcessedDocument> {
    const cacheKey = `${options?.documentId || 'text'}_${text.substring(0, 50)}`;
    
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    try {
      const response = await fetch(`${this.baseURL}/api/neural/process`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        body: JSON.stringify({
          text,
          metadata: options
        })
      });

      if (!response.ok) {
        throw new Error(`Neural processing failed: ${response.statusText}`);
      }

      const processed = await response.json();
      this.cache.set(cacheKey, processed);
      
      return processed;
    } catch (error) {
      console.error('Synapse API error:', error);
      // Return minimal processed document on error
      return {
        text,
        entities: [],
        relationships: [],
        pathways: [],
        summary: null,
        processingTime: 0
      };
    }
  }

  /**
   * Get entities from processed text
   */
  async extractEntities(text: string): Promise<NeuralEntity[]> {
    const processed = await this.processText(text);
    return processed.entities;
  }

  /**
   * Get relationships between concepts
   */
  async getRelationships(entityIds: string[]): Promise<Relationship[]> {
    try {
      const response = await fetch(`${this.baseURL}/api/knowledge/relationships`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        body: JSON.stringify({ entityIds })
      });

      if (!response.ok) {
        throw new Error(`Failed to get relationships: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get relationships:', error);
      return [];
    }
  }

  /**
   * Get decay status for concepts
   */
  async getDecayStatus(conceptIds: string[]): Promise<DecayStatus[]> {
    try {
      const response = await fetch(`${this.baseURL}/api/neural/decay-status`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        body: JSON.stringify({ conceptIds })
      });

      if (!response.ok) {
        throw new Error(`Failed to get decay status: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get decay status:', error);
      return conceptIds.map(id => ({
        conceptId: id,
        strength: 1.0,
        lastAccessed: Date.now(),
        decayRate: 0.01
      }));
    }
  }

  /**
   * Strengthen a neural pathway when user interacts with content
   */
  async strengthenPathway(pathwayId: string, interactionType: 'read' | 'highlight' | 'note'): Promise<void> {
    try {
      await fetch(`${this.baseURL}/api/neural/strengthen`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        body: JSON.stringify({
          pathwayId,
          interactionType,
          timestamp: Date.now()
        })
      });
    } catch (error) {
      console.error('Failed to strengthen pathway:', error);
    }
  }

  /**
   * Get related documents from knowledge graph
   */
  async getRelatedDocuments(documentId: string, limit: number = 5): Promise<any[]> {
    try {
      const response = await fetch(
        `${this.baseURL}/api/knowledge/related?documentId=${documentId}&limit=${limit}`,
        {
          headers: {
            ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
          }
        }
      );

      if (!response.ok) {
        throw new Error(`Failed to get related documents: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Failed to get related documents:', error);
      return [];
    }
  }

  /**
   * Search knowledge graph
   */
  async searchKnowledge(query: string, filters?: {
    documentIds?: string[];
    entityTypes?: string[];
    minStrength?: number;
  }): Promise<any> {
    try {
      const params = new URLSearchParams({
        q: query,
        ...(filters?.documentIds && { documents: filters.documentIds.join(',') }),
        ...(filters?.entityTypes && { types: filters.entityTypes.join(',') }),
        ...(filters?.minStrength && { strength: filters.minStrength.toString() })
      });

      const response = await fetch(`${this.baseURL}/api/knowledge/search?${params}`, {
        headers: {
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        }
      });

      if (!response.ok) {
        throw new Error(`Search failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Knowledge search failed:', error);
      return { results: [], total: 0 };
    }
  }

  /**
   * Store reading session data
   */
  async saveReadingSession(session: {
    documentId: string;
    startTime: number;
    endTime: number;
    pagesRead: number[];
    annotations: any[];
  }): Promise<void> {
    try {
      await fetch(`${this.baseURL}/api/sessions/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'Authorization': `Bearer ${this.apiKey}` })
        },
        body: JSON.stringify(session)
      });
    } catch (error) {
      console.error('Failed to save reading session:', error);
    }
  }

  /**
   * Clear cache
   */
  clearCache(): void {
    this.cache.clear();
  }
}