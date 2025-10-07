import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface ProcessingDocument {
  id: string;
  name: string;
  type: 'pdf' | 'text' | 'web' | 'image' | 'audio';
  size: number;
  status: 'queued' | 'processing' | 'completed' | 'error' | 'paused';
  progress: number;
  stages: {
    [key: string]: {
      status: 'pending' | 'processing' | 'completed' | 'error';
      progress: number;
      duration?: number;
      neuronsEngaged?: number;
    };
  };
  results?: {
    conceptsExtracted: number;
    relationshipsFormed: number;
    memoriesConsolidated: number;
    neuralPathways: number;
  };
  metrics?: {
    processingTime: number;
    tokenCount: number;
    complexityScore: number;
    confidenceLevel: number;
  };
  timestamp: string;
}

interface DocumentProcessingDashboardProps {
  onDocumentSelect?: (document: ProcessingDocument) => void;
  onProcessingStart?: (documentId: string) => void;
  onProcessingStop?: (documentId: string) => void;
}

export const DocumentProcessingDashboard: React.FC<DocumentProcessingDashboardProps> = ({
  onDocumentSelect,
  onProcessingStart,
  onProcessingStop
}) => {
  const [documents, setDocuments] = useState<ProcessingDocument[]>([]);
  const [selectedDocument, setSelectedDocument] = useState<ProcessingDocument | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'processing' | 'completed' | 'error'>('all');
  const [sortBy, setSortBy] = useState<'timestamp' | 'name' | 'progress' | 'size'>('timestamp');
  const [stats, setStats] = useState({
    totalDocuments: 0,
    processing: 0,
    completed: 0,
    errors: 0,
    queueLength: 0,
    averageProcessingTime: 0,
    throughput: 0
  });

  // Sample documents for demonstration
  useEffect(() => {
    const sampleDocuments: ProcessingDocument[] = [
      {
        id: 'doc1',
        name: 'Neural Networks Research Paper.pdf',
        type: 'pdf',
        size: 2.4 * 1024 * 1024,
        status: 'completed',
        progress: 100,
        stages: {
          ingestion: { status: 'completed', progress: 100, duration: 1200, neuronsEngaged: 850 },
          tokenization: { status: 'completed', progress: 100, duration: 800, neuronsEngaged: 450 },
          embedding: { status: 'completed', progress: 100, duration: 3200, neuronsEngaged: 1200 },
          conceptExtraction: { status: 'completed', progress: 100, duration: 2100, neuronsEngaged: 920 },
          relationshipMapping: { status: 'completed', progress: 100, duration: 1800, neuronsEngaged: 670 },
          memoryConsolidation: { status: 'completed', progress: 100, duration: 1500, neuronsEngaged: 540 }
        },
        results: {
          conceptsExtracted: 127,
          relationshipsFormed: 89,
          memoriesConsolidated: 156,
          neuralPathways: 43
        },
        metrics: {
          processingTime: 11600,
          tokenCount: 15420,
          complexityScore: 0.87,
          confidenceLevel: 0.92
        },
        timestamp: '2024-01-20T10:30:00Z'
      },
      {
        id: 'doc2',
        name: 'Machine Learning Fundamentals.txt',
        type: 'text',
        size: 850 * 1024,
        status: 'processing',
        progress: 65,
        stages: {
          ingestion: { status: 'completed', progress: 100, duration: 600, neuronsEngaged: 420 },
          tokenization: { status: 'completed', progress: 100, duration: 400, neuronsEngaged: 280 },
          embedding: { status: 'completed', progress: 100, duration: 1800, neuronsEngaged: 680 },
          conceptExtraction: { status: 'processing', progress: 80, neuronsEngaged: 590 },
          relationshipMapping: { status: 'pending', progress: 0 },
          memoryConsolidation: { status: 'pending', progress: 0 }
        },
        timestamp: '2024-01-20T11:15:00Z'
      },
      {
        id: 'doc3',
        name: 'AI Ethics Blog Post',
        type: 'web',
        size: 150 * 1024,
        status: 'queued',
        progress: 0,
        stages: {
          ingestion: { status: 'pending', progress: 0 },
          tokenization: { status: 'pending', progress: 0 },
          embedding: { status: 'pending', progress: 0 },
          conceptExtraction: { status: 'pending', progress: 0 },
          relationshipMapping: { status: 'pending', progress: 0 },
          memoryConsolidation: { status: 'pending', progress: 0 }
        },
        timestamp: '2024-01-20T11:45:00Z'
      },
      {
        id: 'doc4',
        name: 'Deep Learning Architecture.pdf',
        type: 'pdf',
        size: 3.2 * 1024 * 1024,
        status: 'error',
        progress: 25,
        stages: {
          ingestion: { status: 'completed', progress: 100, duration: 1500 },
          tokenization: { status: 'error', progress: 45 },
          embedding: { status: 'pending', progress: 0 },
          conceptExtraction: { status: 'pending', progress: 0 },
          relationshipMapping: { status: 'pending', progress: 0 },
          memoryConsolidation: { status: 'pending', progress: 0 }
        },
        timestamp: '2024-01-20T09:20:00Z'
      }
    ];

    setDocuments(sampleDocuments);
    
    // Update stats
    setStats({
      totalDocuments: sampleDocuments.length,
      processing: sampleDocuments.filter(d => d.status === 'processing').length,
      completed: sampleDocuments.filter(d => d.status === 'completed').length,
      errors: sampleDocuments.filter(d => d.status === 'error').length,
      queueLength: sampleDocuments.filter(d => d.status === 'queued').length,
      averageProcessingTime: 8500,
      throughput: 12.5
    });
  }, []);

  // Simulate processing updates
  useEffect(() => {
    const interval = setInterval(() => {
      setDocuments(prevDocs => 
        prevDocs.map(doc => {
          if (doc.status === 'processing') {
            const currentStage = Object.entries(doc.stages).find(([_, stage]) => stage.status === 'processing');
            if (currentStage) {
              const [stageName, stage] = currentStage;
              const newProgress = Math.min(100, stage.progress + Math.random() * 5);
              
              const updatedStages = {
                ...doc.stages,
                [stageName]: {
                  ...stage,
                  progress: newProgress,
                  neuronsEngaged: Math.floor(Math.random() * 1000) + 200
                }
              };

              // Move to next stage if current is complete
              if (newProgress >= 100) {
                const stageNames = Object.keys(doc.stages);
                const currentIndex = stageNames.indexOf(stageName);
                if (currentIndex < stageNames.length - 1) {
                  const nextStageName = stageNames[currentIndex + 1];
                  updatedStages[nextStageName] = {
                    ...doc.stages[nextStageName],
                    status: 'processing'
                  };
                  updatedStages[stageName] = {
                    ...updatedStages[stageName],
                    status: 'completed'
                  };
                }
              }

              const overallProgress = Object.values(updatedStages).reduce((sum, stage) => sum + stage.progress, 0) / Object.keys(updatedStages).length;

              return {
                ...doc,
                stages: updatedStages,
                progress: overallProgress,
                status: overallProgress >= 100 ? 'completed' : 'processing'
              };
            }
          }
          return doc;
        })
      );
    }, 2000);

    return () => clearInterval(interval);
  }, []);

  const getStatusColor = (status: ProcessingDocument['status']) => {
    switch (status) {
      case 'queued': return 'bg-yellow-500';
      case 'processing': return 'bg-blue-500';
      case 'completed': return 'bg-green-500';
      case 'error': return 'bg-red-500';
      case 'paused': return 'bg-gray-500';
      default: return 'bg-gray-400';
    }
  };

  const getTypeIcon = (type: ProcessingDocument['type']) => {
    switch (type) {
      case 'pdf': return '📄';
      case 'text': return '📝';
      case 'web': return '🌐';
      case 'image': return '🖼️';
      case 'audio': return '🎵';
      default: return '📄';
    }
  };

  const formatFileSize = (bytes: number) => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  const filteredDocuments = documents
    .filter(doc => filter === 'all' || doc.status === filter)
    .sort((a, b) => {
      switch (sortBy) {
        case 'name': return a.name.localeCompare(b.name);
        case 'progress': return b.progress - a.progress;
        case 'size': return b.size - a.size;
        case 'timestamp':
        default: return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      }
    });

  const handleDocumentClick = (doc: ProcessingDocument) => {
    setSelectedDocument(doc);
    onDocumentSelect?.(doc);
  };

  const handleStartProcessing = (docId: string) => {
    onProcessingStart?.(docId);
    setDocuments(prev => 
      prev.map(doc => 
        doc.id === docId 
          ? { ...doc, status: 'processing', progress: 0 }
          : doc
      )
    );
  };

  const handleStopProcessing = (docId: string) => {
    onProcessingStop?.(docId);
    setDocuments(prev => 
      prev.map(doc => 
        doc.id === docId 
          ? { ...doc, status: 'paused' }
          : doc
      )
    );
  };

  return (
    <div className="document-processing-dashboard bg-gray-900 text-white p-6 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-green-400">
          📚 Document Processing Dashboard
        </h2>
        <div className="flex gap-4">
          <button className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors">
            Add Document
          </button>
          <button className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors">
            Batch Process
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-4 mb-6">
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-400">{stats.totalDocuments}</div>
          <div className="text-xs text-gray-400">Total</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-yellow-400">{stats.queueLength}</div>
          <div className="text-xs text-gray-400">Queued</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-400">{stats.processing}</div>
          <div className="text-xs text-gray-400">Processing</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-400">{stats.completed}</div>
          <div className="text-xs text-gray-400">Completed</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-red-400">{stats.errors}</div>
          <div className="text-xs text-gray-400">Errors</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-400">{stats.averageProcessingTime.toLocaleString()}</div>
          <div className="text-xs text-gray-400">Avg Time (ms)</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-orange-400">{stats.throughput}</div>
          <div className="text-xs text-gray-400">Docs/Hour</div>
        </div>
      </div>

      {/* Filters and Controls */}
      <div className="flex flex-wrap gap-4 mb-6">
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as any)}
          className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg focus:outline-none focus:border-green-400"
        >
          <option value="all">All Status</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="error">Errors</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as any)}
          className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg focus:outline-none focus:border-green-400"
        >
          <option value="timestamp">Sort by Time</option>
          <option value="name">Sort by Name</option>
          <option value="progress">Sort by Progress</option>
          <option value="size">Sort by Size</option>
        </select>
      </div>

      {/* Documents List */}
      <div className="space-y-4">
        <AnimatePresence>
          {filteredDocuments.map((doc, index) => (
            <motion.div
              key={doc.id}
              layout
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              transition={{ delay: index * 0.05 }}
              className={`
                bg-gray-800 p-4 rounded-lg border-l-4 cursor-pointer transition-all duration-300
                ${getStatusColor(doc.status)} border-l-current
                ${selectedDocument?.id === doc.id ? 'ring-2 ring-green-400' : ''}
                hover:bg-gray-750 hover:scale-[1.02]
              `}
              onClick={() => handleDocumentClick(doc)}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <span className="text-2xl">{getTypeIcon(doc.type)}</span>
                    <div>
                      <h3 className="font-semibold text-white">{doc.name}</h3>
                      <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span>{formatFileSize(doc.size)}</span>
                        <span className="capitalize">{doc.status}</span>
                        <span>{new Date(doc.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-gray-300">Progress</span>
                      <span className="text-sm text-green-400">{Math.round(doc.progress)}%</span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2">
                      <motion.div
                        className={`h-2 rounded-full ${getStatusColor(doc.status)}`}
                        initial={{ width: 0 }}
                        animate={{ width: `${doc.progress}%` }}
                        transition={{ duration: 0.5 }}
                      />
                    </div>
                  </div>

                  {/* Stage Progress */}
                  {doc.status === 'processing' && (
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(doc.stages).map(([stageName, stage]) => (
                        <div
                          key={stageName}
                          className={`
                            px-2 py-1 rounded-full text-xs font-medium
                            ${stage.status === 'completed' ? 'bg-green-600 text-white' :
                              stage.status === 'processing' ? 'bg-blue-600 text-white' :
                              stage.status === 'error' ? 'bg-red-600 text-white' :
                              'bg-gray-600 text-gray-300'}
                          `}
                        >
                          {stageName.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                          {stage.status === 'processing' && stage.neuronsEngaged && (
                            <span className="ml-1">({stage.neuronsEngaged} 🧠)</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Results Summary */}
                  {doc.results && (
                    <div className="mt-3 flex flex-wrap gap-4 text-sm">
                      <span className="text-blue-400">🧠 {doc.results.conceptsExtracted} concepts</span>
                      <span className="text-purple-400">🔗 {doc.results.relationshipsFormed} relations</span>
                      <span className="text-green-400">💾 {doc.results.memoriesConsolidated} memories</span>
                      <span className="text-yellow-400">🛤️ {doc.results.neuralPathways} pathways</span>
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col gap-2 ml-4">
                  {doc.status === 'queued' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartProcessing(doc.id);
                      }}
                      className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs font-medium"
                    >
                      Start
                    </button>
                  )}
                  {doc.status === 'processing' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStopProcessing(doc.id);
                      }}
                      className="px-3 py-1 bg-orange-600 hover:bg-orange-700 rounded text-xs font-medium"
                    >
                      Pause
                    </button>
                  )}
                  {doc.status === 'error' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartProcessing(doc.id);
                      }}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 rounded text-xs font-medium"
                    >
                      Retry
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      console.log('View details for', doc.id);
                    }}
                    className="px-3 py-1 bg-gray-600 hover:bg-gray-700 rounded text-xs font-medium"
                  >
                    Details
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Document Details Panel */}
      {selectedDocument && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50"
          onClick={() => setSelectedDocument(null)}
        >
          <div
            className="bg-gray-800 p-6 rounded-lg max-w-2xl max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-white">{selectedDocument.name}</h3>
              <button
                onClick={() => setSelectedDocument(null)}
                className="text-gray-400 hover:text-white text-xl"
              >
                ×
              </button>
            </div>

            {/* Detailed Information */}
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-gray-400 text-sm">Type</label>
                  <div className="text-white">{selectedDocument.type}</div>
                </div>
                <div>
                  <label className="text-gray-400 text-sm">Size</label>
                  <div className="text-white">{formatFileSize(selectedDocument.size)}</div>
                </div>
                <div>
                  <label className="text-gray-400 text-sm">Status</label>
                  <div className="text-white capitalize">{selectedDocument.status}</div>
                </div>
                <div>
                  <label className="text-gray-400 text-sm">Progress</label>
                  <div className="text-white">{Math.round(selectedDocument.progress)}%</div>
                </div>
              </div>

              {selectedDocument.metrics && (
                <div>
                  <h4 className="text-lg font-semibold text-white mb-2">Metrics</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-gray-400 text-sm">Processing Time</label>
                      <div className="text-white">{selectedDocument.metrics.processingTime}ms</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Token Count</label>
                      <div className="text-white">{selectedDocument.metrics.tokenCount.toLocaleString()}</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Complexity Score</label>
                      <div className="text-white">{(selectedDocument.metrics.complexityScore * 100).toFixed(1)}%</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Confidence Level</label>
                      <div className="text-white">{(selectedDocument.metrics.confidenceLevel * 100).toFixed(1)}%</div>
                    </div>
                  </div>
                </div>
              )}

              {selectedDocument.results && (
                <div>
                  <h4 className="text-lg font-semibold text-white mb-2">Results</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-gray-400 text-sm">Concepts Extracted</label>
                      <div className="text-blue-400">{selectedDocument.results.conceptsExtracted}</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Relationships Formed</label>
                      <div className="text-purple-400">{selectedDocument.results.relationshipsFormed}</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Memories Consolidated</label>
                      <div className="text-green-400">{selectedDocument.results.memoriesConsolidated}</div>
                    </div>
                    <div>
                      <label className="text-gray-400 text-sm">Neural Pathways</label>
                      <div className="text-yellow-400">{selectedDocument.results.neuralPathways}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default DocumentProcessingDashboard;