import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface PipelineStage {
  id: string;
  name: string;
  status: 'waiting' | 'processing' | 'completed' | 'error';
  progress: number;
  processingTime?: number;
  neuronsActive?: number;
  synapseStrength?: number;
}

interface NeuralPipelineVisualizerProps {
  documentId?: string;
  onStageClick?: (stage: PipelineStage) => void;
}

const PIPELINE_STAGES: PipelineStage[] = [
  { id: 'ingestion', name: 'Document Ingestion', status: 'waiting', progress: 0 },
  { id: 'tokenization', name: 'Neural Tokenization', status: 'waiting', progress: 0 },
  { id: 'embedding', name: 'Semantic Embedding', status: 'waiting', progress: 0 },
  { id: 'concept-extraction', name: 'Concept Extraction', status: 'waiting', progress: 0 },
  { id: 'relationship-mapping', name: 'Relationship Mapping', status: 'waiting', progress: 0 },
  { id: 'hierarchy-formation', name: 'Hierarchy Formation', status: 'waiting', progress: 0 },
  { id: 'memory-consolidation', name: 'Memory Consolidation', status: 'waiting', progress: 0 },
  { id: 'pattern-recognition', name: 'Pattern Recognition', status: 'waiting', progress: 0 },
  { id: 'context-integration', name: 'Context Integration', status: 'waiting', progress: 0 },
  { id: 'knowledge-synthesis', name: 'Knowledge Synthesis', status: 'waiting', progress: 0 },
  { id: 'decay-initialization', name: 'Memory Decay Init', status: 'waiting', progress: 0 },
  { id: 'pathway-optimization', name: 'Pathway Optimization', status: 'waiting', progress: 0 },
  { id: 'synapse-strengthening', name: 'Synapse Strengthening', status: 'waiting', progress: 0 },
  { id: 'neural-indexing', name: 'Neural Indexing', status: 'waiting', progress: 0 },
  { id: 'output-generation', name: 'Output Generation', status: 'waiting', progress: 0 }
];

export const NeuralPipelineVisualizer: React.FC<NeuralPipelineVisualizerProps> = ({
  documentId,
  onStageClick
}) => {
  const [stages, setStages] = useState<PipelineStage[]>(PIPELINE_STAGES);
  const [activeStage, setActiveStage] = useState<number>(-1);
  const [isProcessing, setIsProcessing] = useState(false);
  const [overallProgress, setOverallProgress] = useState(0);
  const [processingStats, setProcessingStats] = useState({
    totalNeurons: 0,
    activeNeurons: 0,
    synapsesFired: 0,
    memoryBits: 0
  });

  // Simulate neural processing pipeline
  const simulateProcessing = useCallback(async () => {
    if (isProcessing) return;
    
    setIsProcessing(true);
    setActiveStage(0);

    for (let i = 0; i < stages.length; i++) {
      setActiveStage(i);
      
      // Update current stage to processing
      setStages(prevStages => 
        prevStages.map((stage, index) => ({
          ...stage,
          status: index === i ? 'processing' : index < i ? 'completed' : 'waiting',
          progress: index === i ? 0 : index < i ? 100 : 0,
          neuronsActive: index === i ? Math.floor(Math.random() * 1000) + 100 : stage.neuronsActive,
          synapseStrength: index === i ? Math.random() * 0.8 + 0.2 : stage.synapseStrength
        }))
      );

      // Simulate processing with progress updates
      for (let progress = 0; progress <= 100; progress += 10) {
        await new Promise(resolve => setTimeout(resolve, 150));
        
        setStages(prevStages => 
          prevStages.map((stage, index) => 
            index === i 
              ? { 
                  ...stage, 
                  progress,
                  processingTime: performance.now(),
                  neuronsActive: Math.floor(Math.random() * 1000) + 100,
                  synapseStrength: Math.random() * 0.8 + 0.2
                }
              : stage
          )
        );

        setProcessingStats(prev => ({
          totalNeurons: prev.totalNeurons + Math.floor(Math.random() * 50),
          activeNeurons: Math.floor(Math.random() * 500) + 100,
          synapsesFired: prev.synapsesFired + Math.floor(Math.random() * 100),
          memoryBits: prev.memoryBits + Math.floor(Math.random() * 1024)
        }));

        setOverallProgress((i * 100 + progress) / stages.length);
      }

      // Mark stage as completed
      setStages(prevStages => 
        prevStages.map((stage, index) => 
          index === i ? { ...stage, status: 'completed' } : stage
        )
      );
    }

    setActiveStage(-1);
    setIsProcessing(false);
  }, [stages.length, isProcessing]);

  // Reset pipeline
  const resetPipeline = useCallback(() => {
    setStages(PIPELINE_STAGES);
    setActiveStage(-1);
    setIsProcessing(false);
    setOverallProgress(0);
    setProcessingStats({
      totalNeurons: 0,
      activeNeurons: 0,
      synapsesFired: 0,
      memoryBits: 0
    });
  }, []);

  const getStageColor = (status: PipelineStage['status']) => {
    switch (status) {
      case 'waiting': return 'bg-gray-200 text-gray-600';
      case 'processing': return 'bg-blue-500 text-white';
      case 'completed': return 'bg-green-500 text-white';
      case 'error': return 'bg-red-500 text-white';
      default: return 'bg-gray-200 text-gray-600';
    }
  };

  const getNeuronPulse = (isActive: boolean, strength: number = 0.5) => {
    if (!isActive) return {};
    
    return {
      boxShadow: `0 0 ${20 * strength}px rgba(59, 130, 246, ${strength})`,
      filter: `brightness(${1 + strength * 0.5})`
    };
  };

  return (
    <div className="neural-pipeline-visualizer bg-gray-900 text-white p-6 rounded-lg">
      {/* Header Controls */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-blue-400">
          🧠 Neural Processing Pipeline
        </h2>
        <div className="flex gap-4">
          <button
            onClick={simulateProcessing}
            disabled={isProcessing}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 rounded-lg font-medium transition-colors"
          >
            {isProcessing ? 'Processing...' : 'Start Processing'}
          </button>
          <button
            onClick={resetPipeline}
            disabled={isProcessing}
            className="px-4 py-2 bg-gray-600 hover:bg-gray-700 disabled:bg-gray-800 rounded-lg font-medium transition-colors"
          >
            Reset
          </button>
        </div>
      </div>

      {/* Overall Progress */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-gray-300">Overall Progress</span>
          <span className="text-sm text-blue-400">{Math.round(overallProgress)}%</span>
        </div>
        <div className="w-full bg-gray-700 rounded-full h-3">
          <motion.div
            className="bg-gradient-to-r from-blue-500 to-purple-600 h-3 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${overallProgress}%` }}
            transition={{ duration: 0.3 }}
          />
        </div>
      </div>

      {/* Processing Stats */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-400">
            {processingStats.totalNeurons.toLocaleString()}
          </div>
          <div className="text-xs text-gray-400">Total Neurons</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-400">
            {processingStats.activeNeurons.toLocaleString()}
          </div>
          <div className="text-xs text-gray-400">Active Neurons</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-400">
            {processingStats.synapsesFired.toLocaleString()}
          </div>
          <div className="text-xs text-gray-400">Synapses Fired</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-yellow-400">
            {processingStats.memoryBits.toLocaleString()}
          </div>
          <div className="text-xs text-gray-400">Memory Bits</div>
        </div>
      </div>

      {/* Pipeline Stages */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <AnimatePresence>
          {stages.map((stage, index) => (
            <motion.div
              key={stage.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ 
                opacity: 1, 
                y: 0,
                scale: activeStage === index ? 1.05 : 1
              }}
              exit={{ opacity: 0, y: -20 }}
              style={getNeuronPulse(
                stage.status === 'processing', 
                stage.synapseStrength
              )}
              className={`
                relative p-4 rounded-lg cursor-pointer transition-all duration-300 border-2
                ${getStageColor(stage.status)}
                ${activeStage === index ? 'border-blue-400' : 'border-transparent'}
                hover:scale-105 hover:shadow-lg
              `}
              onClick={() => onStageClick?.(stage)}
            >
              {/* Stage Number */}
              <div className="absolute -top-2 -left-2 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-xs font-bold">
                {index + 1}
              </div>

              {/* Stage Name */}
              <h3 className="font-semibold mb-2 pr-8">{stage.name}</h3>

              {/* Progress Bar */}
              {stage.status === 'processing' && (
                <div className="mb-2">
                  <div className="w-full bg-gray-300 bg-opacity-30 rounded-full h-2">
                    <motion.div
                      className="bg-white h-2 rounded-full"
                      initial={{ width: 0 }}
                      animate={{ width: `${stage.progress}%` }}
                      transition={{ duration: 0.3 }}
                    />
                  </div>
                  <div className="text-xs mt-1 opacity-90">
                    {stage.progress}% complete
                  </div>
                </div>
              )}

              {/* Neural Activity Indicators */}
              {stage.status === 'processing' && (
                <div className="space-y-1 text-xs opacity-90">
                  <div>🔥 {stage.neuronsActive} neurons active</div>
                  <div>⚡ Synapse: {((stage.synapseStrength || 0) * 100).toFixed(1)}%</div>
                </div>
              )}

              {/* Status Indicator */}
              <div className="flex items-center justify-between text-xs">
                <span className="opacity-90">
                  {stage.status === 'waiting' && '⏳ Waiting'}
                  {stage.status === 'processing' && '🔄 Processing'}
                  {stage.status === 'completed' && '✅ Completed'}
                  {stage.status === 'error' && '❌ Error'}
                </span>
                
                {stage.status === 'completed' && stage.processingTime && (
                  <span className="opacity-70">
                    {Math.round(stage.processingTime)}ms
                  </span>
                )}
              </div>

              {/* Processing Animation */}
              {stage.status === 'processing' && (
                <motion.div
                  className="absolute inset-0 border-2 border-blue-400 rounded-lg"
                  animate={{
                    opacity: [0.3, 1, 0.3],
                    scale: [1, 1.02, 1]
                  }}
                  transition={{
                    duration: 1.5,
                    repeat: Infinity,
                    ease: "easeInOut"
                  }}
                />
              )}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Neural Network Visualization */}
      {isProcessing && (
        <div className="mt-6 p-4 bg-gray-800 rounded-lg">
          <h3 className="text-lg font-semibold mb-4 text-blue-400">
            🕸️ Neural Network Activity
          </h3>
          <div className="grid grid-cols-8 gap-1">
            {Array.from({ length: 64 }).map((_, i) => (
              <motion.div
                key={i}
                className="w-4 h-4 rounded-full"
                animate={{
                  backgroundColor: [
                    'rgba(59, 130, 246, 0.3)',
                    'rgba(59, 130, 246, 1)',
                    'rgba(59, 130, 246, 0.3)'
                  ],
                  scale: [1, 1.2, 1]
                }}
                transition={{
                  duration: Math.random() * 2 + 1,
                  repeat: Infinity,
                  delay: Math.random() * 2
                }}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default NeuralPipelineVisualizer;