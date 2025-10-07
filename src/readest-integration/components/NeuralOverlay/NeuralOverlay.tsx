/**
 * NeuralOverlay Component
 * Renders neural processing visualizations on top of Readest's book content
 */

import React, { useEffect, useState, useRef, useMemo } from 'react';
import { SynapseAPI } from '../../services/synapseAPI';
import { EntityHighlight } from '../EntityHighlight/EntityHighlight';
import { RelationshipLines } from '../RelationshipLines/RelationshipLines';
import { DecayIndicator } from '../DecayIndicator/DecayIndicator';
import type { 
  NeuralEntity, 
  Relationship, 
  DecayStatus, 
  OverlayConfig,
  ProcessedDocument 
} from '../../types/neural';
import styles from './NeuralOverlay.module.css';

interface NeuralOverlayProps {
  content: string;
  documentId?: string;
  pageNumber?: number;
  cfi?: string; // EPUB CFI for current location
  config: OverlayConfig;
  onEntityClick?: (entity: NeuralEntity) => void;
  onRelationshipClick?: (relationship: Relationship) => void;
  className?: string;
}

export const NeuralOverlay: React.FC<NeuralOverlayProps> = ({
  content,
  documentId,
  pageNumber,
  cfi,
  config,
  onEntityClick,
  onRelationshipClick,
  className
}) => {
  const [processedData, setProcessedData] = useState<ProcessedDocument | null>(null);
  const [decayStatuses, setDecayStatuses] = useState<DecayStatus[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const overlayRef = useRef<HTMLDivElement>(null);
  const synapseAPI = useRef(new SynapseAPI({}));

  // Process content when it changes
  useEffect(() => {
    if (!config.enabled || !content) return;

    const processContent = async () => {
      setLoading(true);
      setError(null);
      
      try {
        // Process text through neural API
        const processed = await synapseAPI.current.processText(content, {
          documentId,
          pageNumber
        });
        setProcessedData(processed);

        // Get decay status for found entities
        if (processed.entities.length > 0) {
          const conceptIds = processed.entities.map(e => e.id);
          const statuses = await synapseAPI.current.getDecayStatus(conceptIds);
          setDecayStatuses(statuses);
        }
      } catch (err) {
        console.error('Neural processing error:', err);
        setError('Failed to process content');
      } finally {
        setLoading(false);
      }
    };

    // Debounce processing to avoid too many API calls
    const timer = setTimeout(processContent, 500);
    return () => clearTimeout(timer);
  }, [content, documentId, pageNumber, config.enabled]);

  // Filter entities based on config
  const filteredEntities = useMemo(() => {
    if (!processedData) return [];
    
    return processedData.entities.filter(entity => {
      if (!config.entityTypes.has(entity.type)) return false;
      if (entity.confidence < config.minConfidence) return false;
      return true;
    });
  }, [processedData, config]);

  // Get decay status for an entity
  const getDecayStatus = (entityId: string): DecayStatus | undefined => {
    return decayStatuses.find(d => d.conceptId === entityId);
  };

  // Calculate color based on config
  const getEntityColor = (entity: NeuralEntity): string => {
    switch (config.colorScheme) {
      case 'decay': {
        const decay = getDecayStatus(entity.id);
        if (!decay) return 'var(--neural-default)';
        if (decay.strength > 0.7) return 'var(--neural-strong)';
        if (decay.strength > 0.4) return 'var(--neural-moderate)';
        if (decay.strength > 0.2) return 'var(--neural-weak)';
        return 'var(--neural-critical)';
      }
      case 'importance': {
        // Use confidence as proxy for importance
        const opacity = 0.3 + (entity.confidence * 0.7);
        return `rgba(0, 212, 255, ${opacity})`;
      }
      case 'type': {
        const typeColors: Record<string, string> = {
          PERSON: 'var(--neural-person)',
          LOCATION: 'var(--neural-location)',
          ORGANIZATION: 'var(--neural-organization)',
          CONCEPT: 'var(--neural-concept)',
          DATE: 'var(--neural-date)',
          EVENT: 'var(--neural-event)',
          TERM: 'var(--neural-term)'
        };
        return typeColors[entity.type] || 'var(--neural-default)';
      }
      default:
        return 'var(--neural-default)';
    }
  };

  if (!config.enabled) return null;
  if (loading && !processedData) {
    return (
      <div className={`${styles.overlay} ${styles.loading} ${className}`}>
        <div className={styles.spinner}>Processing...</div>
      </div>
    );
  }

  return (
    <div 
      ref={overlayRef}
      className={`${styles.overlay} ${className}`}
      style={{ opacity: config.opacity }}
    >
      {/* Entity Highlights */}
      {config.showEntities && filteredEntities.map(entity => (
        <EntityHighlight
          key={entity.id}
          entity={entity}
          color={getEntityColor(entity)}
          onClick={() => onEntityClick?.(entity)}
        />
      ))}

      {/* Relationship Lines */}
      {config.showRelationships && processedData?.relationships && (
        <RelationshipLines
          relationships={processedData.relationships}
          entities={filteredEntities}
          onClick={onRelationshipClick}
        />
      )}

      {/* Decay Indicators */}
      {config.showDecay && decayStatuses.map(decay => {
        const entity = filteredEntities.find(e => e.id === decay.conceptId);
        if (!entity) return null;
        
        return (
          <DecayIndicator
            key={decay.conceptId}
            entity={entity}
            decay={decay}
          />
        );
      })}

      {/* Pathway Visualization */}
      {config.showPathways && processedData?.pathways && (
        <div className={styles.pathways}>
          {processedData.pathways.map(pathway => (
            <div 
              key={pathway.id}
              className={styles.pathway}
              style={{
                opacity: pathway.strength,
                background: `linear-gradient(90deg, 
                  rgba(123, 63, 242, ${pathway.strength * 0.3}) 0%, 
                  transparent 100%)`
              }}
            />
          ))}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div className={styles.error}>
          {error}
        </div>
      )}
    </div>
  );
};

export default NeuralOverlay;