/**
 * ProcessingReader Component
 * Main reader interface combining Readest foundation with Synapse neural processing
 * Based on the minimal processing reader mockup
 */

import React, { useState, useEffect, useRef } from 'react';
import { ProcessingPipeline } from '../ProcessingPipeline/ProcessingPipeline';
import { ActivityFeed } from '../ActivityFeed/ActivityFeed';
import { NeuralOverlay } from '../NeuralOverlay/NeuralOverlay';
import { SynapseAPI } from '../../services/synapseAPI';
import type { 
  ProcessedDocument, 
  NeuralEntity, 
  OverlayConfig 
} from '../../types/neural';
import styles from './ProcessingReader.module.css';

interface ProcessingReaderProps {
  documentId?: string;
  documentTitle?: string;
  documentContent?: string;
  documentType?: string;
  onUpload?: () => void;
}

interface PipelineStage {
  id: number;
  title: string;
  description: string;
  status: 'pending' | 'active' | 'completed';
  progress: number;
}

interface ActivityItem {
  id: string;
  timestamp: number;
  title: string;
  description: string;
  status: 'processing' | 'completed' | 'error';
}

export const ProcessingReader: React.FC<ProcessingReaderProps> = ({
  documentId,
  documentTitle = 'Neural Network Architectures for Autonomous Systems',
  documentContent,
  documentType = 'Research Paper',
  onUpload
}) => {
  // Pipeline stages matching the mockup
  const [pipelineStages, setPipelineStages] = useState<PipelineStage[]>([
    { id: 1, title: 'Document Ingestion', description: 'PDF parsed and validated', status: 'pending', progress: 0 },
    { id: 2, title: 'Text Extraction', description: 'Content structured and cleaned', status: 'pending', progress: 0 },
    { id: 3, title: 'Semantic Analysis', description: 'Extracting key concepts...', status: 'pending', progress: 0 },
    { id: 4, title: 'Knowledge Mapping', description: 'Building concept relationships', status: 'pending', progress: 0 },
    { id: 5, title: 'Integration', description: 'Merging with knowledge base', status: 'pending', progress: 0 }
  ]);

  const [activityFeed, setActivityFeed] = useState<ActivityItem[]>([]);
  const [processedData, setProcessedData] = useState<ProcessedDocument | null>(null);
  const [selectedEntity, setSelectedEntity] = useState<NeuralEntity | null>(null);
  const [overlayConfig, setOverlayConfig] = useState<OverlayConfig>({
    enabled: true,
    opacity: 0.8,
    showEntities: true,
    showRelationships: true,
    showDecay: false,
    showPathways: false,
    entityTypes: new Set(['PERSON', 'CONCEPT', 'ORGANIZATION', 'TERM']),
    minConfidence: 0.5,
    colorScheme: 'type'
  });

  const synapseAPI = useRef(new SynapseAPI({}));
  const processingIntervalRef = useRef<NodeJS.Timeout>();

  // Simulate processing pipeline
  useEffect(() => {
    if (documentContent) {
      startProcessing();
    }
    
    return () => {
      if (processingIntervalRef.current) {
        clearInterval(processingIntervalRef.current);
      }
    };
  }, [documentContent]);

  const startProcessing = async () => {
    // Add initial activity
    addActivity('Document Upload', `${documentTitle}`, 'completed');
    
    // Start processing stages
    let currentStage = 0;
    
    processingIntervalRef.current = setInterval(async () => {
      if (currentStage >= pipelineStages.length) {
        clearInterval(processingIntervalRef.current!);
        return;
      }

      const stages = [...pipelineStages];
      
      // Update current stage
      if (stages[currentStage].status === 'pending') {
        stages[currentStage].status = 'active';
        stages[currentStage].progress = 5;
        setPipelineStages(stages);
        
        // Add activity for stage start
        addActivity(stages[currentStage].title, 'Processing started...', 'processing');
        
        // Process with Synapse API if on semantic analysis stage
        if (currentStage === 2 && documentContent) {
          const processed = await synapseAPI.current.processText(documentContent, {
            documentId,
            pageNumber: 1
          });
          setProcessedData(processed);
          
          if (processed.entities.length > 0) {
            addActivity('Entity Recognition', `Identified ${processed.entities.length} entities`, 'completed');
          }
        }
      } else if (stages[currentStage].status === 'active') {
        // Increment progress
        stages[currentStage].progress = Math.min(stages[currentStage].progress + Math.random() * 20 + 10, 100);
        
        if (stages[currentStage].progress >= 100) {
          stages[currentStage].status = 'completed';
          addActivity(stages[currentStage].title, 'Completed successfully', 'completed');
          currentStage++;
        }
        
        setPipelineStages(stages);
      }
    }, 2000);
  };

  const addActivity = (title: string, description: string, status: 'processing' | 'completed' | 'error') => {
    const newActivity: ActivityItem = {
      id: `activity-${Date.now()}`,
      timestamp: Date.now(),
      title,
      description,
      status
    };
    
    setActivityFeed(prev => [newActivity, ...prev].slice(0, 10));
  };

  const formatTime = (timestamp: number): string => {
    const seconds = Math.floor((Date.now() - timestamp) / 1000);
    if (seconds < 60) return `${seconds} sec ago`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    return `${Math.floor(minutes / 60)} hr ago`;
  };

  const handleEntityClick = (entity: NeuralEntity) => {
    setSelectedEntity(entity);
    addActivity('Entity Selected', `Viewing details for: ${entity.text}`, 'completed');
  };

  return (
    <div className={styles.mainContainer}>
      {/* Processing Pipeline - Left Column */}
      <div className={styles.processingPipeline}>
        <div className={styles.pipelineHeader}>
          <h2 className={styles.pipelineTitle}>Processing Pipeline</h2>
          <p className={styles.pipelineSubtitle}>Document Analysis</p>
        </div>
        
        {pipelineStages.map(stage => (
          <div 
            key={stage.id} 
            className={`${styles.pipelineStage} ${styles[stage.status]}`}
            tabIndex={0}
          >
            <div className={styles.stageIndicator}>
              <div className={styles.stageNumber}>{stage.id}</div>
              <div className={styles.stageTitle}>{stage.title}</div>
            </div>
            <div className={styles.stageDescription}>{stage.description}</div>
            <div className={styles.progressIndicator}>
              <div 
                className={styles.progressFill} 
                style={{ width: `${stage.progress}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Reading Area - Center Column */}
      <div className={styles.readingArea}>
        <div className={styles.documentHeader}>
          <h1 className={styles.docTitle}>{documentTitle}</h1>
          <div className={styles.docMeta}>
            <div className={styles.metaItem}>
              <span>📄</span>
              <span>{documentType}</span>
            </div>
            <div className={styles.metaItem}>
              <span>🔬</span>
              <span>AI/ML</span>
            </div>
            <div className={styles.metaItem}>
              <span>⏱️</span>
              <span>15 min read</span>
            </div>
            <div className={styles.metaItem}>
              <span className={`${styles.statusBadge} ${styles.statusProcessing}`}>
                Processing
              </span>
            </div>
          </div>
        </div>
        
        <div className={styles.docContent}>
          {documentContent ? (
            <div className={styles.contentWrapper}>
              {/* Render document content */}
              <div dangerouslySetInnerHTML={{ __html: documentContent }} />
              
              {/* Neural Overlay */}
              {overlayConfig.enabled && processedData && (
                <NeuralOverlay
                  content={documentContent}
                  documentId={documentId}
                  config={overlayConfig}
                  onEntityClick={handleEntityClick}
                  className={styles.neuralOverlay}
                />
              )}
            </div>
          ) : (
            <div className={styles.contentSection}>
              <h3>Abstract</h3>
              <p>
                This paper presents a comprehensive analysis of <span className={styles.highlight}>neural network architectures</span> specifically 
                designed for autonomous systems. We explore the integration of <span className={styles.highlight}>deep learning models</span> with 
                real-time decision-making processes, focusing on efficiency and adaptability in dynamic environments.
              </p>
              
              <p>
                The research addresses fundamental challenges in autonomous system design, including computational constraints, 
                real-time performance requirements, and the need for robust operation in uncertain conditions.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Activity Feed - Right Column */}
      <div className={styles.activityFeed}>
        <div className={styles.feedHeader}>
          <h2 className={styles.feedTitle}>Activity Feed</h2>
          <p className={styles.feedSubtitle}>Processing Updates</p>
        </div>
        
        {activityFeed.map(activity => (
          <div 
            key={activity.id}
            className={`${styles.activityItem} ${styles[activity.status]}`}
            tabIndex={0}
          >
            <div className={styles.activityIndicator} />
            <div className={styles.activityTime}>{formatTime(activity.timestamp)}</div>
            <div className={styles.activityTitle}>{activity.title}</div>
            <div className={styles.activityDescription}>{activity.description}</div>
          </div>
        ))}
        
        {activityFeed.length === 0 && (
          <div className={styles.emptyFeed}>
            No activity yet. Upload a document to begin processing.
          </div>
        )}
      </div>

      {/* Upload Button */}
      <button 
        className={styles.uploadButton}
        onClick={onUpload}
        title="Upload New Document"
        tabIndex={0}
      >
        <span>+</span>
      </button>
    </div>
  );
};

export default ProcessingReader;