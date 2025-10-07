/**
 * ContextPanel Component
 * Sidebar panel showing neural processing results and related information
 */

import React, { useEffect, useState } from 'react';
import { SynapseAPI } from '../../services/synapseAPI';
import type { 
  ContextPanelData, 
  NeuralEntity, 
  DecayStatus 
} from '../../types/neural';
import styles from './ContextPanel.module.css';

interface ContextPanelProps {
  selectedText?: string;
  entities: NeuralEntity[];
  documentId?: string;
  onEntityClick?: (entity: NeuralEntity) => void;
  onDocumentClick?: (documentId: string) => void;
  className?: string;
}

export const ContextPanel: React.FC<ContextPanelProps> = ({
  selectedText,
  entities,
  documentId,
  onEntityClick,
  onDocumentClick,
  className
}) => {
  const [contextData, setContextData] = useState<ContextPanelData | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'entities' | 'relationships' | 'memory' | 'related'>('entities');
  
  const synapseAPI = new SynapseAPI({});

  useEffect(() => {
    if (!entities.length && !selectedText) return;

    const loadContextData = async () => {
      setLoading(true);
      
      try {
        // Get decay status for entities
        const entityIds = entities.map(e => e.id);
        const decayStatuses = await synapseAPI.getDecayStatus(entityIds);
        
        // Get relationships
        const relationships = await synapseAPI.getRelationships(entityIds);
        
        // Get related documents
        const relatedDocs = documentId 
          ? await synapseAPI.getRelatedDocuments(documentId)
          : [];

        setContextData({
          selectedText,
          entities,
          relationships,
          relatedDocuments: relatedDocs,
          pathways: [], // Will be populated from processedData
          decayStatus: decayStatuses,
          summary: null,
          insights: []
        });
      } catch (error) {
        console.error('Failed to load context data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadContextData();
  }, [entities, selectedText, documentId]);

  const getDecayColor = (status: DecayStatus): string => {
    if (status.strength > 0.7) return '#00FF88'; // green
    if (status.strength > 0.4) return '#FFB800'; // yellow
    if (status.strength > 0.2) return '#FF8800'; // orange
    return '#FF3366'; // red
  };

  const getDecayLabel = (status: DecayStatus): string => {
    if (status.strength > 0.7) return 'Strong';
    if (status.strength > 0.4) return 'Moderate';
    if (status.strength > 0.2) return 'Weak';
    return 'Critical';
  };

  if (loading && !contextData) {
    return (
      <div className={`${styles.panel} ${className}`}>
        <div className={styles.loading}>Loading neural data...</div>
      </div>
    );
  }

  return (
    <div className={`${styles.panel} ${className}`}>
      {/* Header */}
      <div className={styles.header}>
        <h3>Neural Context</h3>
        {selectedText && (
          <div className={styles.selectedText}>
            "{selectedText.substring(0, 50)}..."
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className={styles.tabs}>
        <button
          className={`${styles.tab} ${activeTab === 'entities' ? styles.active : ''}`}
          onClick={() => setActiveTab('entities')}
        >
          Entities ({entities.length})
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'relationships' ? styles.active : ''}`}
          onClick={() => setActiveTab('relationships')}
        >
          Relations
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'memory' ? styles.active : ''}`}
          onClick={() => setActiveTab('memory')}
        >
          Memory
        </button>
        <button
          className={`${styles.tab} ${activeTab === 'related' ? styles.active : ''}`}
          onClick={() => setActiveTab('related')}
        >
          Related
        </button>
      </div>

      {/* Tab Content */}
      <div className={styles.content}>
        {/* Entities Tab */}
        {activeTab === 'entities' && (
          <div className={styles.entities}>
            {entities.map(entity => {
              const decay = contextData?.decayStatus.find(d => d.conceptId === entity.id);
              
              return (
                <div
                  key={entity.id}
                  className={styles.entity}
                  onClick={() => onEntityClick?.(entity)}
                >
                  <div className={styles.entityHeader}>
                    <span className={styles.entityType}>{entity.type}</span>
                    <span className={styles.entityConfidence}>
                      {Math.round(entity.confidence * 100)}%
                    </span>
                  </div>
                  <div className={styles.entityText}>{entity.text}</div>
                  {decay && (
                    <div className={styles.decayBar}>
                      <div 
                        className={styles.decayFill}
                        style={{
                          width: `${decay.strength * 100}%`,
                          backgroundColor: getDecayColor(decay)
                        }}
                      />
                      <span className={styles.decayLabel}>
                        {getDecayLabel(decay)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Relationships Tab */}
        {activeTab === 'relationships' && contextData && (
          <div className={styles.relationships}>
            {contextData.relationships.length === 0 ? (
              <div className={styles.empty}>No relationships found</div>
            ) : (
              contextData.relationships.map(rel => (
                <div key={rel.id} className={styles.relationship}>
                  <div className={styles.relType}>{rel.type}</div>
                  <div className={styles.relEntities}>
                    <span>{entities.find(e => e.id === rel.sourceId)?.text || 'Unknown'}</span>
                    <span className={styles.relArrow}>
                      {rel.bidirectional ? '↔' : '→'}
                    </span>
                    <span>{entities.find(e => e.id === rel.targetId)?.text || 'Unknown'}</span>
                  </div>
                  <div className={styles.relStrength}>
                    Strength: {Math.round(rel.strength * 100)}%
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Memory Tab */}
        {activeTab === 'memory' && contextData && (
          <div className={styles.memory}>
            <div className={styles.memoryStats}>
              <h4>Memory Status</h4>
              {contextData.decayStatus.map(decay => {
                const entity = entities.find(e => e.id === decay.conceptId);
                if (!entity) return null;
                
                return (
                  <div key={decay.conceptId} className={styles.memoryItem}>
                    <div className={styles.memoryEntity}>{entity.text}</div>
                    <div className={styles.memoryStrength}>
                      <div className={styles.strengthBar}>
                        <div
                          className={styles.strengthFill}
                          style={{
                            width: `${decay.strength * 100}%`,
                            backgroundColor: getDecayColor(decay)
                          }}
                        />
                      </div>
                      <span className={styles.strengthLabel}>
                        {Math.round(decay.strength * 100)}%
                      </span>
                    </div>
                    {decay.daysUntilForgotten && (
                      <div className={styles.forgottenTime}>
                        Forgotten in {decay.daysUntilForgotten} days
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {contextData.pathways.length > 0 && (
              <div className={styles.pathways}>
                <h4>Neural Pathways</h4>
                {contextData.pathways.map(pathway => (
                  <div key={pathway.id} className={styles.pathway}>
                    <div className={styles.pathwayStrength}>
                      Strength: {Math.round(pathway.strength * 100)}%
                    </div>
                    <div className={styles.pathwayAccess}>
                      Accessed {pathway.accessCount} times
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Related Documents Tab */}
        {activeTab === 'related' && contextData && (
          <div className={styles.related}>
            {contextData.relatedDocuments.length === 0 ? (
              <div className={styles.empty}>No related documents</div>
            ) : (
              contextData.relatedDocuments.map(doc => (
                <div
                  key={doc.id}
                  className={styles.relatedDoc}
                  onClick={() => onDocumentClick?.(doc.id)}
                >
                  <div className={styles.docTitle}>{doc.title}</div>
                  <div className={styles.docRelevance}>
                    {Math.round(doc.relevance * 100)}% relevant
                  </div>
                  {doc.excerpt && (
                    <div className={styles.docExcerpt}>{doc.excerpt}</div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* AI Insights */}
      {contextData?.insights && contextData.insights.length > 0 && (
        <div className={styles.insights}>
          <h4>AI Insights</h4>
          {contextData.insights.map((insight, index) => (
            <div key={index} className={styles.insight}>
              {insight}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default ContextPanel;