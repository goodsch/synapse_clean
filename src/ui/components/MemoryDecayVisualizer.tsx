import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

interface MemoryUnit {
  id: string;
  label: string;
  type: 'episodic' | 'semantic' | 'procedural' | 'working';
  strength: number;
  decayRate: number;
  lastAccessed: Date;
  accessCount: number;
  importance: number;
  connections: string[];
  x: number;
  y: number;
  size: number;
  color: string;
  isDecaying: boolean;
}

interface DecaySettings {
  baseDecayRate: number;
  accessBoost: number;
  importanceWeight: number;
  connectionStrengthFactor: number;
  timeAcceleration: number;
}

interface MemoryDecayVisualizerProps {
  width?: number;
  height?: number;
  onMemorySelect?: (memory: MemoryUnit) => void;
  realTimeUpdates?: boolean;
}

export const MemoryDecayVisualizer: React.FC<MemoryDecayVisualizerProps> = ({
  width = 800,
  height = 600,
  onMemorySelect,
  realTimeUpdates = true
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [memories, setMemories] = useState<MemoryUnit[]>([]);
  const [selectedMemory, setSelectedMemory] = useState<MemoryUnit | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState(1);
  const [viewMode, setViewMode] = useState<'strength' | 'decay' | 'activity' | 'type'>('strength');
  const [decaySettings, setDecaySettings] = useState<DecaySettings>({
    baseDecayRate: 0.01,
    accessBoost: 0.05,
    importanceWeight: 0.3,
    connectionStrengthFactor: 0.02,
    timeAcceleration: 100
  });
  const [stats, setStats] = useState({
    totalMemories: 0,
    strongMemories: 0,
    decayingMemories: 0,
    averageStrength: 0,
    oldestMemory: '',
    mostAccessed: ''
  });

  // Initialize sample memories
  useEffect(() => {
    const sampleMemories: MemoryUnit[] = [
      {
        id: 'mem1',
        label: 'Neural Network Training',
        type: 'procedural',
        strength: 0.95,
        decayRate: 0.005,
        lastAccessed: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        accessCount: 45,
        importance: 0.9,
        connections: ['mem2', 'mem3', 'mem7'],
        x: width * 0.3,
        y: height * 0.2,
        size: 40,
        color: '#3B82F6',
        isDecaying: false
      },
      {
        id: 'mem2',
        label: 'Backpropagation Algorithm',
        type: 'semantic',
        strength: 0.85,
        decayRate: 0.01,
        lastAccessed: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
        accessCount: 32,
        importance: 0.8,
        connections: ['mem1', 'mem4'],
        x: width * 0.5,
        y: height * 0.3,
        size: 35,
        color: '#10B981',
        isDecaying: false
      },
      {
        id: 'mem3',
        label: 'First Python Program',
        type: 'episodic',
        strength: 0.65,
        decayRate: 0.02,
        lastAccessed: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        accessCount: 8,
        importance: 0.4,
        connections: ['mem1'],
        x: width * 0.2,
        y: height * 0.5,
        size: 25,
        color: '#F59E0B',
        isDecaying: true
      },
      {
        id: 'mem4',
        label: 'Gradient Descent Steps',
        type: 'working',
        strength: 0.75,
        decayRate: 0.015,
        lastAccessed: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
        accessCount: 18,
        importance: 0.7,
        connections: ['mem2', 'mem5'],
        x: width * 0.7,
        y: height * 0.4,
        size: 30,
        color: '#8B5CF6',
        isDecaying: false
      },
      {
        id: 'mem5',
        label: 'Coffee Break Conversation',
        type: 'episodic',
        strength: 0.35,
        decayRate: 0.04,
        lastAccessed: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
        accessCount: 3,
        importance: 0.1,
        connections: [],
        x: width * 0.8,
        y: height * 0.7,
        size: 15,
        color: '#94A3B8',
        isDecaying: true
      },
      {
        id: 'mem6',
        label: 'Conference Keynote',
        type: 'episodic',
        strength: 0.88,
        decayRate: 0.008,
        lastAccessed: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        accessCount: 12,
        importance: 0.85,
        connections: ['mem1', 'mem7'],
        x: width * 0.6,
        y: height * 0.6,
        size: 38,
        color: '#EF4444',
        isDecaying: false
      },
      {
        id: 'mem7',
        label: 'Deep Learning Concepts',
        type: 'semantic',
        strength: 0.92,
        decayRate: 0.006,
        lastAccessed: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
        accessCount: 28,
        importance: 0.95,
        connections: ['mem1', 'mem6', 'mem8'],
        x: width * 0.4,
        y: height * 0.7,
        size: 42,
        color: '#06B6D4',
        isDecaying: false
      },
      {
        id: 'mem8',
        label: 'Old Textbook Notes',
        type: 'semantic',
        strength: 0.25,
        decayRate: 0.05,
        lastAccessed: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
        accessCount: 2,
        importance: 0.2,
        connections: ['mem7'],
        x: width * 0.1,
        y: height * 0.8,
        size: 12,
        color: '#6B7280',
        isDecaying: true
      }
    ];

    setMemories(sampleMemories);
  }, [width, height]);

  // Update statistics
  useEffect(() => {
    const strongMemories = memories.filter(m => m.strength > 0.7).length;
    const decayingMemories = memories.filter(m => m.isDecaying).length;
    const averageStrength = memories.reduce((sum, m) => sum + m.strength, 0) / memories.length;
    
    const oldestMemory = memories.reduce((oldest, current) => 
      current.lastAccessed < oldest.lastAccessed ? current : oldest
    );
    
    const mostAccessed = memories.reduce((most, current) => 
      current.accessCount > most.accessCount ? current : most
    );

    setStats({
      totalMemories: memories.length,
      strongMemories,
      decayingMemories,
      averageStrength,
      oldestMemory: oldestMemory?.label || '',
      mostAccessed: mostAccessed?.label || ''
    });
  }, [memories]);

  // Memory decay simulation
  const simulateDecay = useCallback(() => {
    setMemories(prevMemories => 
      prevMemories.map(memory => {
        const timeSinceAccess = Date.now() - memory.lastAccessed.getTime();
        const hoursSinceAccess = timeSinceAccess / (1000 * 60 * 60);
        
        // Calculate decay factor based on various parameters
        const connectionBonus = memory.connections.length * decaySettings.connectionStrengthFactor;
        const importanceBonus = memory.importance * decaySettings.importanceWeight;
        const effectiveDecayRate = memory.decayRate - connectionBonus - importanceBonus;
        
        // Apply time-based decay
        const decayAmount = effectiveDecayRate * (hoursSinceAccess / 24) * simulationSpeed * 0.01;
        const newStrength = Math.max(0.01, memory.strength - decayAmount);
        
        // Update decay status
        const isDecaying = newStrength < 0.5 || hoursSinceAccess > 168; // 7 days
        
        // Calculate new size based on strength
        const baseSize = 15;
        const maxSize = 50;
        const newSize = baseSize + (maxSize - baseSize) * newStrength;

        return {
          ...memory,
          strength: newStrength,
          isDecaying,
          size: newSize,
          color: getMemoryColor(memory, newStrength, isDecaying)
        };
      })
    );
  }, [decaySettings, simulationSpeed]);

  // Get memory color based on view mode
  const getMemoryColor = (memory: MemoryUnit, strength: number, isDecaying: boolean) => {
    switch (viewMode) {
      case 'strength':
        const intensity = Math.floor(255 * strength);
        return `rgb(${255 - intensity}, ${intensity}, 100)`;
      case 'decay':
        return isDecaying ? '#EF4444' : '#10B981';
      case 'activity':
        const activityLevel = Math.min(1, memory.accessCount / 50);
        const activityIntensity = Math.floor(255 * activityLevel);
        return `rgb(${activityIntensity}, ${activityIntensity}, 255)`;
      case 'type':
        switch (memory.type) {
          case 'episodic': return '#F59E0B';
          case 'semantic': return '#3B82F6';
          case 'procedural': return '#10B981';
          case 'working': return '#8B5CF6';
          default: return '#6B7280';
        }
      default:
        return memory.color;
    }
  };

  // Handle memory access (strengthening)
  const handleMemoryAccess = (memoryId: string) => {
    setMemories(prevMemories =>
      prevMemories.map(memory =>
        memory.id === memoryId
          ? {
              ...memory,
              strength: Math.min(1, memory.strength + decaySettings.accessBoost),
              lastAccessed: new Date(),
              accessCount: memory.accessCount + 1,
              isDecaying: false,
              size: Math.min(50, memory.size + 5)
            }
          : memory
      )
    );
  };

  // Simulation control
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(simulateDecay, 1000 / simulationSpeed);
    return () => clearInterval(interval);
  }, [isSimulating, simulateDecay, simulationSpeed]);

  // Canvas rendering
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    // Draw connections
    memories.forEach(memory => {
      memory.connections.forEach(connectionId => {
        const connectedMemory = memories.find(m => m.id === connectionId);
        if (!connectedMemory) return;

        const connectionStrength = (memory.strength + connectedMemory.strength) / 2;
        ctx.strokeStyle = `rgba(255, 255, 255, ${connectionStrength * 0.3})`;
        ctx.lineWidth = connectionStrength * 2;
        ctx.beginPath();
        ctx.moveTo(memory.x, memory.y);
        ctx.lineTo(connectedMemory.x, connectedMemory.y);
        ctx.stroke();
      });
    });

    // Draw memories
    memories.forEach(memory => {
      const color = getMemoryColor(memory, memory.strength, memory.isDecaying);
      
      // Memory node
      ctx.fillStyle = color;
      ctx.strokeStyle = selectedMemory?.id === memory.id ? '#FFFFFF' : 'transparent';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(memory.x, memory.y, memory.size, 0, 2 * Math.PI);
      ctx.fill();
      if (selectedMemory?.id === memory.id) ctx.stroke();

      // Decay indicator
      if (memory.isDecaying) {
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(memory.x, memory.y, memory.size + 5, 0, 2 * Math.PI);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Strength indicator
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        Math.round(memory.strength * 100) + '%',
        memory.x,
        memory.y + 4
      );

      // Label
      ctx.fillStyle = 'white';
      ctx.font = '14px sans-serif';
      ctx.fillText(
        memory.label.length > 15 ? memory.label.substring(0, 15) + '...' : memory.label,
        memory.x,
        memory.y + memory.size + 20
      );
    });
  }, [memories, selectedMemory, viewMode, width, height]);

  // Canvas click handler
  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const clickedMemory = memories.find(memory => {
      const distance = Math.sqrt(
        Math.pow(x - memory.x, 2) + Math.pow(y - memory.y, 2)
      );
      return distance <= memory.size;
    });

    if (clickedMemory) {
      setSelectedMemory(clickedMemory);
      onMemorySelect?.(clickedMemory);
      handleMemoryAccess(clickedMemory.id);
    }
  };

  return (
    <div className="memory-decay-visualizer bg-gray-900 text-white p-6 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-red-400">
          🧠 Memory Decay Visualization
        </h2>
        <div className="flex gap-4">
          <button
            onClick={() => setIsSimulating(!isSimulating)}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              isSimulating 
                ? 'bg-red-600 hover:bg-red-700' 
                : 'bg-green-600 hover:bg-green-700'
            }`}
          >
            {isSimulating ? 'Stop Simulation' : 'Start Simulation'}
          </button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4 mb-6">
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-blue-400">{stats.totalMemories}</div>
          <div className="text-xs text-gray-400">Total</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-green-400">{stats.strongMemories}</div>
          <div className="text-xs text-gray-400">Strong</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-red-400">{stats.decayingMemories}</div>
          <div className="text-xs text-gray-400">Decaying</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-2xl font-bold text-purple-400">
            {(stats.averageStrength * 100).toFixed(1)}%
          </div>
          <div className="text-xs text-gray-400">Avg Strength</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-lg font-bold text-yellow-400">
            {stats.oldestMemory.substring(0, 8)}...
          </div>
          <div className="text-xs text-gray-400">Oldest</div>
        </div>
        <div className="bg-gray-800 p-3 rounded-lg text-center">
          <div className="text-lg font-bold text-orange-400">
            {stats.mostAccessed.substring(0, 8)}...
          </div>
          <div className="text-xs text-gray-400">Most Active</div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 mb-6">
        <select
          value={viewMode}
          onChange={(e) => setViewMode(e.target.value as any)}
          className="px-3 py-2 bg-gray-800 border border-gray-600 rounded-lg focus:outline-none focus:border-red-400"
        >
          <option value="strength">Strength View</option>
          <option value="decay">Decay Status</option>
          <option value="activity">Activity Level</option>
          <option value="type">Memory Type</option>
        </select>

        <div className="flex items-center gap-2">
          <label className="text-sm text-gray-300">Speed:</label>
          <input
            type="range"
            min="0.1"
            max="5"
            step="0.1"
            value={simulationSpeed}
            onChange={(e) => setSimulationSpeed(parseFloat(e.target.value))}
            className="w-20"
          />
          <span className="text-sm text-gray-300">{simulationSpeed}x</span>
        </div>

        <button
          onClick={() => {
            memories.forEach(memory => handleMemoryAccess(memory.id));
          }}
          className="px-3 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg text-sm font-medium"
        >
          Strengthen All
        </button>
      </div>

      {/* Canvas */}
      <div className="relative bg-black rounded-lg overflow-hidden">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          className="border border-gray-700 cursor-pointer"
          onClick={handleCanvasClick}
        />
        
        {/* Instructions Overlay */}
        <div className="absolute top-4 left-4 bg-gray-800 bg-opacity-90 p-3 rounded text-sm max-w-xs">
          <p className="text-white mb-1">💡 <strong>Click memories to strengthen them</strong></p>
          <p className="text-gray-300 text-xs">
            Memories decay over time based on recency, connections, and importance.
          </p>
        </div>
      </div>

      {/* Memory Details Panel */}
      {selectedMemory && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-6 bg-gray-800 p-4 rounded-lg"
        >
          <div className="flex items-start justify-between">
            <div className="flex-1">
              <h3 className="text-lg font-bold text-white mb-2">{selectedMemory.label}</h3>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400">Type:</span>
                  <span className="ml-2 text-white capitalize">{selectedMemory.type}</span>
                </div>
                <div>
                  <span className="text-gray-400">Strength:</span>
                  <span className="ml-2 text-green-400">{(selectedMemory.strength * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-gray-400">Access Count:</span>
                  <span className="ml-2 text-blue-400">{selectedMemory.accessCount}</span>
                </div>
                <div>
                  <span className="text-gray-400">Importance:</span>
                  <span className="ml-2 text-purple-400">{(selectedMemory.importance * 100).toFixed(1)}%</span>
                </div>
                <div>
                  <span className="text-gray-400">Last Accessed:</span>
                  <span className="ml-2 text-yellow-400">
                    {selectedMemory.lastAccessed.toLocaleDateString()}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400">Connections:</span>
                  <span className="ml-2 text-orange-400">{selectedMemory.connections.length}</span>
                </div>
              </div>
              
              {selectedMemory.isDecaying && (
                <div className="mt-3 p-2 bg-red-900 bg-opacity-50 rounded border border-red-600">
                  <span className="text-red-400 text-sm">⚠️ This memory is decaying and may be forgotten soon</span>
                </div>
              )}
            </div>
            
            <button
              onClick={() => setSelectedMemory(null)}
              className="text-gray-400 hover:text-white text-xl ml-4"
            >
              ×
            </button>
          </div>
        </motion.div>
      )}

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-6 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-yellow-500"></div>
          <span className="text-gray-300">Episodic</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-blue-500"></div>
          <span className="text-gray-300">Semantic</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-green-500"></div>
          <span className="text-gray-300">Procedural</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full bg-purple-500"></div>
          <span className="text-gray-300">Working</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded-full border-2 border-red-500 border-dashed bg-transparent"></div>
          <span className="text-gray-300">Decaying</span>
        </div>
      </div>
    </div>
  );
};

export default MemoryDecayVisualizer;