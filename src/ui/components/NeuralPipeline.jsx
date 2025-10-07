/**
 * NeuralPipeline.jsx - 15-stage neural processing visualization
 * Shows real-time progress through the neural pathway processing pipeline
 */

import React, { useState, useEffect, useRef } from 'react';
import { useNeuralProcessing } from '../hooks/useNeuralProcessing';
import { formatDuration, getStageColor } from '../utils/formatters';

const PIPELINE_STAGES = [
  { id: 'input', name: 'Input Processing', description: 'Text normalization and tokenization' },
  { id: 'lexical', name: 'Lexical Analysis', description: 'Word and phrase extraction' },
  { id: 'syntactic', name: 'Syntactic Parsing', description: 'Grammar structure analysis' },
  { id: 'semantic', name: 'Semantic Analysis', description: 'Meaning extraction' },
  { id: 'entity', name: 'Entity Recognition', description: 'Named entity identification' },
  { id: 'concept', name: 'Concept Extraction', description: 'Abstract concept identification' },
  { id: 'taxonomy', name: 'Taxonomy Mapping', description: 'Hierarchical classification' },
  { id: 'relation', name: 'Relation Detection', description: 'Entity relationship analysis' },
  { id: 'pathway', name: 'Pathway Generation', description: 'Neural pathway creation' },
  { id: 'strength', name: 'Strength Calculation', description: 'Connection strength analysis' },
  { id: 'decay', name: 'Decay Modeling', description: 'Temporal decay prediction' },
  { id: 'clustering', name: 'Concept Clustering', description: 'Semantic grouping' },
  { id: 'integration', name: 'Knowledge Integration', description: 'Graph database integration' },
  { id: 'optimization', name: 'Performance Optimization', description: 'Query and index optimization' },
  { id: 'output', name: 'Output Generation', description: 'Result formatting and delivery' }
];

export const NeuralPipeline = ({
  documentId = null,
  processingId = null,
  showMetrics = true,
  className = '',
  onStageComplete = null,
  onPipelineComplete = null
}) => {
  const {
    processingStatus,
    currentStage,
    stageProgress,
    metrics,
    error,
    startProcessing,
    stopProcessing
  } = useNeuralProcessing({ documentId, processingId });

  const [expandedStage, setExpandedStage] = useState(null);
  const [animationSpeed, setAnimationSpeed] = useState(1);
  const progressRef = useRef(null);

  // Auto-scroll to current stage
  useEffect(() => {
    if (currentStage && progressRef.current) {
      const currentElement = progressRef.current.querySelector(`[data-stage="${currentStage}"]`);
      if (currentElement) {
        currentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }
  }, [currentStage]);

  // Handle stage completion callbacks
  useEffect(() => {
    if (onStageComplete && currentStage) {
      const currentStageIndex = PIPELINE_STAGES.findIndex(s => s.id === currentStage);
      if (currentStageIndex > 0) {
        const previousStage = PIPELINE_STAGES[currentStageIndex - 1];
        onStageComplete(previousStage.id, metrics);
      }
    }
  }, [currentStage, onStageComplete, metrics]);

  // Handle pipeline completion
  useEffect(() => {
    if (onPipelineComplete && processingStatus === 'completed') {
      onPipelineComplete(metrics);
    }
  }, [processingStatus, onPipelineComplete, metrics]);

  const getStageStatus = (stageId) => {
    const currentIndex = PIPELINE_STAGES.findIndex(s => s.id === currentStage);
    const stageIndex = PIPELINE_STAGES.findIndex(s => s.id === stageId);
    
    if (stageIndex < currentIndex) return 'completed';
    if (stageIndex === currentIndex) return 'active';
    return 'pending';
  };

  const getStageProgress = (stageId) => {
    if (stageId === currentStage) return stageProgress;
    if (getStageStatus(stageId) === 'completed') return 100;
    return 0;
  };

  const handleStageClick = (stageId) => {
    setExpandedStage(expandedStage === stageId ? null : stageId);
  };

  const renderStage = (stage, index) => {
    const status = getStageStatus(stage.id);
    const progress = getStageProgress(stage.id);
    const isExpanded = expandedStage === stage.id;
    const color = getStageColor(status);

    return (
      <div
        key={stage.id}
        data-stage={stage.id}
        className={`neural-stage neural-stage--${status} ${isExpanded ? 'neural-stage--expanded' : ''}`}
        onClick={() => handleStageClick(stage.id)}
        style={{
          '--stage-color': color,
          '--animation-delay': `${index * 0.1 / animationSpeed}s`
        }}
      >
        <div className="neural-stage__header">
          <div className="neural-stage__indicator">
            <div className="neural-stage__progress" style={{ width: `${progress}%` }} />
            {status === 'completed' && (
              <svg className="neural-stage__check" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
            )}
            {status === 'active' && (
              <div className="neural-stage__pulse" />
            )}
          </div>
          
          <div className="neural-stage__info">
            <h3 className="neural-stage__title">{stage.name}</h3>
            <p className="neural-stage__description">{stage.description}</p>
            {status === 'active' && (
              <div className="neural-stage__progress-text">
                {Math.round(progress)}% complete
              </div>
            )}
          </div>
          
          <div className="neural-stage__number">
            {index + 1}
          </div>
        </div>
        
        {isExpanded && (
          <div className="neural-stage__details">
            <div className="neural-stage__metrics">
              {metrics?.[stage.id] && (
                <div className="metrics-grid">
                  <div className="metric">
                    <span className="metric__label">Processing Time</span>
                    <span className="metric__value">{formatDuration(metrics[stage.id].duration)}</span>
                  </div>
                  <div className="metric">
                    <span className="metric__label">Items Processed</span>
                    <span className="metric__value">{metrics[stage.id].itemsProcessed || 0}</span>
                  </div>
                  <div className="metric">
                    <span className="metric__label">Memory Usage</span>
                    <span className="metric__value">{metrics[stage.id].memoryMB || 0}MB</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        
        {index < PIPELINE_STAGES.length - 1 && (
          <div className={`neural-stage__connector neural-stage__connector--${status}`} />
        )}
      </div>
    );
  };

  return (
    <div className={`neural-pipeline ${className}`}>
      <div className="neural-pipeline__header">
        <h2 className="neural-pipeline__title">Neural Processing Pipeline</h2>
        
        <div className="neural-pipeline__controls">
          <div className="neural-pipeline__status">
            <span className={`status-indicator status-indicator--${processingStatus}`}>
              {processingStatus}
            </span>
            {processingStatus === 'running' && (
              <span className="neural-pipeline__stage-info">
                Stage {PIPELINE_STAGES.findIndex(s => s.id === currentStage) + 1} of {PIPELINE_STAGES.length}
              </span>
            )}
          </div>
          
          <div className="neural-pipeline__actions">
            <label className="speed-control">
              Speed:
              <select 
                value={animationSpeed} 
                onChange={(e) => setAnimationSpeed(Number(e.target.value))}
              >
                <option value={0.5}>0.5x</option>
                <option value={1}>1x</option>
                <option value={2}>2x</option>
                <option value={4}>4x</option>
              </select>
            </label>
            
            {processingStatus === 'idle' && (
              <button 
                className="btn btn--primary" 
                onClick={startProcessing}
                disabled={!documentId}
              >
                Start Processing
              </button>
            )}
            
            {processingStatus === 'running' && (
              <button 
                className="btn btn--secondary" 
                onClick={stopProcessing}
              >
                Stop
              </button>
            )}
          </div>
        </div>
      </div>
      
      {error && (
        <div className="neural-pipeline__error">
          <strong>Error:</strong> {error}
        </div>
      )}
      
      <div className="neural-pipeline__stages" ref={progressRef}>
        {PIPELINE_STAGES.map((stage, index) => renderStage(stage, index))}
      </div>
      
      {showMetrics && metrics && (
        <div className="neural-pipeline__summary">
          <h3>Pipeline Metrics</h3>
          <div className="metrics-summary">
            <div className="metric">
              <span className="metric__label">Total Processing Time</span>
              <span className="metric__value">{formatDuration(metrics.totalDuration)}</span>
            </div>
            <div className="metric">
              <span className="metric__label">Concepts Extracted</span>
              <span className="metric__value">{metrics.conceptCount || 0}</span>
            </div>
            <div className="metric">
              <span className="metric__label">Pathways Generated</span>
              <span className="metric__value">{metrics.pathwayCount || 0}</span>
            </div>
            <div className="metric">
              <span className="metric__label">Peak Memory Usage</span>
              <span className="metric__value">{metrics.peakMemoryMB || 0}MB</span>
            </div>
          </div>
        </div>
      )}
      
      <style jsx>{`
        .neural-pipeline {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          border-radius: 16px;
          padding: 24px;
          color: white;
          position: relative;
          overflow: hidden;
        }
        
        .neural-pipeline__header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 32px;
          flex-wrap: wrap;
          gap: 16px;
        }
        
        .neural-pipeline__title {
          font-size: 24px;
          font-weight: 600;
          margin: 0;
          text-shadow: 0 2px 4px rgba(0,0,0,0.2);
        }
        
        .neural-pipeline__controls {
          display: flex;
          align-items: center;
          gap: 16px;
          flex-wrap: wrap;
        }
        
        .neural-pipeline__status {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        
        .status-indicator {
          padding: 4px 12px;
          border-radius: 20px;
          font-size: 12px;
          font-weight: 500;
          text-transform: uppercase;
        }
        
        .status-indicator--idle { background: rgba(255,255,255,0.2); }
        .status-indicator--running { background: #10b981; animation: pulse 2s infinite; }
        .status-indicator--completed { background: #059669; }
        .status-indicator--failed { background: #ef4444; }
        
        .neural-pipeline__stage-info {
          font-size: 14px;
          opacity: 0.8;
        }
        
        .neural-pipeline__actions {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        
        .speed-control {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
        }
        
        .speed-control select {
          background: rgba(255,255,255,0.2);
          border: 1px solid rgba(255,255,255,0.3);
          border-radius: 4px;
          padding: 4px 8px;
          color: white;
        }
        
        .btn {
          padding: 8px 16px;
          border-radius: 6px;
          border: none;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.2s ease;
        }
        
        .btn--primary {
          background: #3b82f6;
          color: white;
        }
        
        .btn--secondary {
          background: rgba(255,255,255,0.2);
          color: white;
        }
        
        .btn:hover {
          transform: translateY(-1px);
          box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        }
        
        .neural-pipeline__error {
          background: rgba(239, 68, 68, 0.2);
          border: 1px solid rgba(239, 68, 68, 0.3);
          border-radius: 8px;
          padding: 12px 16px;
          margin-bottom: 24px;
          color: #fecaca;
        }
        
        .neural-pipeline__stages {
          max-height: 600px;
          overflow-y: auto;
          padding-right: 8px;
        }
        
        .neural-stage {
          position: relative;
          background: rgba(255,255,255,0.1);
          border-radius: 12px;
          margin-bottom: 16px;
          cursor: pointer;
          transition: all 0.3s ease;
          animation: slideInLeft var(--animation-delay, 0s) ease-out;
        }
        
        .neural-stage:hover {
          background: rgba(255,255,255,0.15);
          transform: translateX(4px);
        }
        
        .neural-stage--active {
          background: rgba(16, 185, 129, 0.2);
          border: 2px solid #10b981;
          box-shadow: 0 0 20px rgba(16, 185, 129, 0.3);
        }
        
        .neural-stage--completed {
          background: rgba(5, 150, 105, 0.2);
          border: 1px solid #059669;
        }
        
        .neural-stage__header {
          display: flex;
          align-items: center;
          padding: 16px;
          gap: 16px;
        }
        
        .neural-stage__indicator {
          position: relative;
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: rgba(255,255,255,0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
        }
        
        .neural-stage__progress {
          position: absolute;
          bottom: 0;
          left: 0;
          height: 100%;
          background: var(--stage-color, #10b981);
          transition: width 0.5s ease;
          border-radius: 50%;
        }
        
        .neural-stage__check {
          width: 20px;
          height: 20px;
          color: #059669;
          z-index: 1;
        }
        
        .neural-stage__pulse {
          width: 12px;
          height: 12px;
          background: #10b981;
          border-radius: 50%;
          animation: pulse 2s infinite;
          z-index: 1;
        }
        
        .neural-stage__info {
          flex: 1;
        }
        
        .neural-stage__title {
          font-size: 18px;
          font-weight: 600;
          margin: 0 0 4px 0;
        }
        
        .neural-stage__description {
          font-size: 14px;
          opacity: 0.8;
          margin: 0 0 4px 0;
        }
        
        .neural-stage__progress-text {
          font-size: 12px;
          color: #10b981;
          font-weight: 500;
        }
        
        .neural-stage__number {
          background: rgba(255,255,255,0.2);
          width: 32px;
          height: 32px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 600;
          font-size: 14px;
        }
        
        .neural-stage__connector {
          position: absolute;
          right: 16px;
          bottom: -16px;
          width: 2px;
          height: 16px;
          background: rgba(255,255,255,0.2);
          transition: background-color 0.3s ease;
        }
        
        .neural-stage__connector--completed {
          background: #059669;
        }
        
        .neural-stage__connector--active {
          background: #10b981;
        }
        
        .neural-stage__details {
          border-top: 1px solid rgba(255,255,255,0.1);
          padding: 16px;
          animation: fadeIn 0.3s ease;
        }
        
        .metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        
        .metric {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 8px 0;
        }
        
        .metric__label {
          font-size: 14px;
          opacity: 0.8;
        }
        
        .metric__value {
          font-weight: 600;
          color: #10b981;
        }
        
        .neural-pipeline__summary {
          margin-top: 24px;
          padding-top: 24px;
          border-top: 1px solid rgba(255,255,255,0.2);
        }
        
        .neural-pipeline__summary h3 {
          margin: 0 0 16px 0;
          font-size: 18px;
        }
        
        .metrics-summary {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        
        @keyframes pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.7; transform: scale(1.1); }
        }
        
        @keyframes slideInLeft {
          from {
            transform: translateX(-50px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        
        @keyframes fadeIn {
          from { opacity: 0; height: 0; }
          to { opacity: 1; height: auto; }
        }
        
        @media (max-width: 768px) {
          .neural-pipeline {
            padding: 16px;
          }
          
          .neural-pipeline__header {
            flex-direction: column;
            align-items: stretch;
            text-align: center;
          }
          
          .neural-pipeline__controls {
            justify-content: center;
          }
          
          .neural-stage__header {
            padding: 12px;
          }
          
          .neural-stage__title {
            font-size: 16px;
          }
          
          .metrics-grid,
          .metrics-summary {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};

export default NeuralPipeline;