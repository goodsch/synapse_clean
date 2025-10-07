import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion } from 'framer-motion';

interface GraphNode {
  id: string;
  label: string;
  type: 'concept' | 'entity' | 'topic' | 'memory' | 'synapse';
  x: number;
  y: number;
  strength: number;
  connections: number;
  decayLevel: number;
  size: number;
  color: string;
  metadata?: {
    created: string;
    lastAccessed: string;
    accessCount: number;
    importance: number;
  };
}

interface GraphEdge {
  id: string;
  source: string;
  target: string;
  weight: number;
  type: 'semantic' | 'causal' | 'temporal' | 'hierarchical';
  strength: number;
  decayRate: number;
}

interface KnowledgeGraphExplorerProps {
  width?: number;
  height?: number;
  onNodeClick?: (node: GraphNode) => void;
  onEdgeClick?: (edge: GraphEdge) => void;
}

export const KnowledgeGraphExplorer: React.FC<KnowledgeGraphExplorerProps> = ({
  width = 800,
  height = 600,
  onNodeClick,
  onEdgeClick
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [isSimulating, setIsSimulating] = useState(false);
  const [viewMode, setViewMode] = useState<'standard' | 'decay' | 'strength' | 'activity'>('standard');

  // Initialize sample knowledge graph
  useEffect(() => {
    const sampleNodes: GraphNode[] = [
      {
        id: 'neural-networks',
        label: 'Neural Networks',
        type: 'concept',
        x: width * 0.5,
        y: height * 0.3,
        strength: 0.9,
        connections: 8,
        decayLevel: 0.1,
        size: 40,
        color: '#3B82F6',
        metadata: {
          created: '2024-01-15',
          lastAccessed: '2024-01-20',
          accessCount: 45,
          importance: 0.95
        }
      },
      {
        id: 'machine-learning',
        label: 'Machine Learning',
        type: 'concept',
        x: width * 0.3,
        y: height * 0.2,
        strength: 0.85,
        connections: 12,
        decayLevel: 0.15,
        size: 35,
        color: '#10B981',
        metadata: {
          created: '2024-01-10',
          lastAccessed: '2024-01-19',
          accessCount: 78,
          importance: 0.88
        }
      },
      {
        id: 'deep-learning',
        label: 'Deep Learning',
        type: 'concept',
        x: width * 0.7,
        y: height * 0.25,
        strength: 0.92,
        connections: 6,
        decayLevel: 0.08,
        size: 38,
        color: '#8B5CF6',
        metadata: {
          created: '2024-01-12',
          lastAccessed: '2024-01-20',
          accessCount: 34,
          importance: 0.92
        }
      },
      {
        id: 'attention-mechanism',
        label: 'Attention Mechanism',
        type: 'entity',
        x: width * 0.6,
        y: height * 0.45,
        strength: 0.78,
        connections: 4,
        decayLevel: 0.22,
        size: 28,
        color: '#F59E0B',
        metadata: {
          created: '2024-01-18',
          lastAccessed: '2024-01-18',
          accessCount: 12,
          importance: 0.78
        }
      },
      {
        id: 'transformers',
        label: 'Transformers',
        type: 'entity',
        x: width * 0.4,
        y: height * 0.5,
        strength: 0.88,
        connections: 7,
        decayLevel: 0.12,
        size: 32,
        color: '#EF4444',
        metadata: {
          created: '2024-01-14',
          lastAccessed: '2024-01-19',
          accessCount: 28,
          importance: 0.85
        }
      },
      {
        id: 'backpropagation',
        label: 'Backpropagation',
        type: 'topic',
        x: width * 0.2,
        y: height * 0.4,
        strength: 0.75,
        connections: 3,
        decayLevel: 0.25,
        size: 25,
        color: '#06B6D4',
        metadata: {
          created: '2024-01-11',
          lastAccessed: '2024-01-17',
          accessCount: 15,
          importance: 0.72
        }
      },
      {
        id: 'gradient-descent',
        label: 'Gradient Descent',
        type: 'topic',
        x: width * 0.15,
        y: height * 0.6,
        strength: 0.70,
        connections: 5,
        decayLevel: 0.30,
        size: 22,
        color: '#84CC16',
        metadata: {
          created: '2024-01-09',
          lastAccessed: '2024-01-16',
          accessCount: 22,
          importance: 0.68
        }
      },
      {
        id: 'memory-decay',
        label: 'Memory Decay',
        type: 'memory',
        x: width * 0.8,
        y: height * 0.5,
        strength: 0.45,
        connections: 2,
        decayLevel: 0.55,
        size: 18,
        color: '#94A3B8',
        metadata: {
          created: '2024-01-05',
          lastAccessed: '2024-01-10',
          accessCount: 5,
          importance: 0.45
        }
      }
    ];

    const sampleEdges: GraphEdge[] = [
      {
        id: 'e1',
        source: 'neural-networks',
        target: 'machine-learning',
        weight: 0.8,
        type: 'hierarchical',
        strength: 0.85,
        decayRate: 0.02
      },
      {
        id: 'e2',
        source: 'neural-networks',
        target: 'deep-learning',
        weight: 0.9,
        type: 'semantic',
        strength: 0.92,
        decayRate: 0.01
      },
      {
        id: 'e3',
        source: 'deep-learning',
        target: 'attention-mechanism',
        weight: 0.7,
        type: 'semantic',
        strength: 0.78,
        decayRate: 0.03
      },
      {
        id: 'e4',
        source: 'attention-mechanism',
        target: 'transformers',
        weight: 0.95,
        type: 'causal',
        strength: 0.95,
        decayRate: 0.005
      },
      {
        id: 'e5',
        source: 'machine-learning',
        target: 'backpropagation',
        weight: 0.6,
        type: 'semantic',
        strength: 0.68,
        decayRate: 0.04
      },
      {
        id: 'e6',
        source: 'backpropagation',
        target: 'gradient-descent',
        weight: 0.85,
        type: 'causal',
        strength: 0.82,
        decayRate: 0.02
      },
      {
        id: 'e7',
        source: 'neural-networks',
        target: 'memory-decay',
        weight: 0.4,
        type: 'temporal',
        strength: 0.35,
        decayRate: 0.08
      }
    ];

    setNodes(sampleNodes);
    setEdges(sampleEdges);
  }, [width, height]);

  // Simulate memory decay and neural strengthening
  const simulateNeuralActivity = useCallback(() => {
    setIsSimulating(true);
    
    const interval = setInterval(() => {
      setNodes(prevNodes => 
        prevNodes.map(node => ({
          ...node,
          decayLevel: Math.min(0.9, node.decayLevel + Math.random() * 0.02),
          strength: Math.max(0.1, node.strength - Math.random() * 0.01),
          size: Math.max(15, node.size * (1 - node.decayLevel * 0.1))
        }))
      );

      setEdges(prevEdges => 
        prevEdges.map(edge => ({
          ...edge,
          strength: Math.max(0.1, edge.strength - edge.decayRate * Math.random()),
          weight: Math.max(0.1, edge.weight - edge.decayRate * Math.random() * 0.5)
        }))
      );
    }, 1000);

    setTimeout(() => {
      clearInterval(interval);
      setIsSimulating(false);
    }, 10000);
  }, []);

  // Handle node interactions
  const handleNodeClick = useCallback((node: GraphNode) => {
    setSelectedNode(node);
    onNodeClick?.(node);
    
    // Simulate strengthening when accessed
    setNodes(prevNodes =>
      prevNodes.map(n =>
        n.id === node.id
          ? {
              ...n,
              strength: Math.min(1, n.strength + 0.1),
              decayLevel: Math.max(0, n.decayLevel - 0.1),
              size: Math.min(50, n.size + 5),
              metadata: n.metadata ? {
                ...n.metadata,
                lastAccessed: new Date().toISOString().split('T')[0],
                accessCount: n.metadata.accessCount + 1
              } : n.metadata
            }
          : n
      )
    );
  }, [onNodeClick]);

  // Filter nodes based on search and type
  const filteredNodes = nodes.filter(node => {
    const matchesSearch = node.label.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || node.type === filterType;
    return matchesSearch && matchesType;
  });

  // Get node color based on view mode
  const getNodeColor = (node: GraphNode) => {
    switch (viewMode) {
      case 'decay':
        const decayIntensity = node.decayLevel;
        return `rgb(${255 * decayIntensity}, ${100 * (1 - decayIntensity)}, ${100 * (1 - decayIntensity)})`;
      case 'strength':
        const strengthIntensity = node.strength;
        return `rgb(${100 * (1 - strengthIntensity)}, ${255 * strengthIntensity}, ${150 * strengthIntensity})`;
      case 'activity':
        const activity = node.metadata?.accessCount || 0;
        const activityLevel = Math.min(1, activity / 50);
        return `rgb(${255 * activityLevel}, ${200 * activityLevel}, ${50})`;
      default:
        return node.color;
    }
  };

  // Get edge opacity based on strength
  const getEdgeOpacity = (edge: GraphEdge) => {
    return Math.max(0.1, edge.strength);
  };

  return (
    <div className="knowledge-graph-explorer bg-gray-900 p-6 rounded-lg">
      {/* Header Controls */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl font-bold text-purple-400">
          🕸️ Knowledge Graph Explorer
        </h2>
        <div className="flex gap-4">
          <button
            onClick={simulateNeuralActivity}
            disabled={isSimulating}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 rounded-lg font-medium text-white transition-colors"
          >
            {isSimulating ? 'Simulating...' : 'Simulate Decay'}
          </button>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-4 mb-4">
        <input
          type="text"
          placeholder="Search nodes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="px-3 py-2 bg-gray-800 text-white border border-gray-600 rounded-lg focus:outline-none focus:border-purple-400"
        />
        
        <select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          className="px-3 py-2 bg-gray-800 text-white border border-gray-600 rounded-lg focus:outline-none focus:border-purple-400"
        >
          <option value="all">All Types</option>
          <option value="concept">Concepts</option>
          <option value="entity">Entities</option>
          <option value="topic">Topics</option>
          <option value="memory">Memory</option>
          <option value="synapse">Synapses</option>
        </select>

        <select
          value={viewMode}
          onChange={(e) => setViewMode(e.target.value as any)}
          className="px-3 py-2 bg-gray-800 text-white border border-gray-600 rounded-lg focus:outline-none focus:border-purple-400"
        >
          <option value="standard">Standard View</option>
          <option value="decay">Memory Decay</option>
          <option value="strength">Connection Strength</option>
          <option value="activity">Activity Level</option>
        </select>
      </div>

      {/* Graph Visualization */}
      <div className="relative bg-black rounded-lg overflow-hidden">
        <svg
          ref={svgRef}
          width={width}
          height={height}
          className="border border-gray-700"
        >
          {/* Background Grid */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#374151" strokeWidth="0.5" opacity="0.3"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* Edges */}
          {edges.map(edge => {
            const sourceNode = nodes.find(n => n.id === edge.source);
            const targetNode = nodes.find(n => n.id === edge.target);
            
            if (!sourceNode || !targetNode) return null;

            return (
              <motion.line
                key={edge.id}
                x1={sourceNode.x}
                y1={sourceNode.y}
                x2={targetNode.x}
                y2={targetNode.y}
                stroke={
                  edge.type === 'semantic' ? '#3B82F6' :
                  edge.type === 'causal' ? '#EF4444' :
                  edge.type === 'temporal' ? '#10B981' :
                  '#8B5CF6'
                }
                strokeWidth={Math.max(1, edge.weight * 4)}
                strokeOpacity={getEdgeOpacity(edge)}
                strokeDasharray={edge.type === 'temporal' ? '5,5' : undefined}
                className="cursor-pointer"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1, delay: 0.5 }}
                onClick={() => onEdgeClick?.(edge)}
              >
                <title>{`${edge.type} connection (strength: ${edge.strength.toFixed(2)})`}</title>
              </motion.line>
            );
          })}

          {/* Nodes */}
          {filteredNodes.map((node, index) => (
            <motion.g
              key={node.id}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: index * 0.1 }}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredNode(node)}
              onMouseLeave={() => setHoveredNode(null)}
              onClick={() => handleNodeClick(node)}
            >
              {/* Node Circle */}
              <motion.circle
                cx={node.x}
                cy={node.y}
                r={node.size}
                fill={getNodeColor(node)}
                stroke={selectedNode?.id === node.id ? '#FFFFFF' : 'transparent'}
                strokeWidth={3}
                animate={{
                  r: hoveredNode?.id === node.id ? node.size + 5 : node.size,
                  opacity: viewMode === 'decay' ? 1 - node.decayLevel * 0.5 : 1
                }}
                transition={{ duration: 0.2 }}
              />
              
              {/* Connection Strength Indicator */}
              {viewMode === 'strength' && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  r={node.size + 8}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2}
                  strokeOpacity={node.strength}
                  strokeDasharray="4,4"
                />
              )}

              {/* Node Label */}
              <text
                x={node.x}
                y={node.y + node.size + 15}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="12"
                fontWeight="500"
                opacity={0.9}
              >
                {node.label}
              </text>

              {/* Type Badge */}
              <text
                x={node.x}
                y={node.y - node.size - 5}
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="10"
                opacity={0.7}
              >
                {node.type}
              </text>
            </motion.g>
          ))}
        </svg>

        {/* Node Details Panel */}
        {selectedNode && (
          <div className="absolute top-4 right-4 bg-gray-800 p-4 rounded-lg border border-gray-600 max-w-xs">
            <h3 className="font-bold text-white mb-2">{selectedNode.label}</h3>
            <div className="space-y-2 text-sm text-gray-300">
              <div>Type: <span className="text-blue-400">{selectedNode.type}</span></div>
              <div>Strength: <span className="text-green-400">{(selectedNode.strength * 100).toFixed(1)}%</span></div>
              <div>Connections: <span className="text-purple-400">{selectedNode.connections}</span></div>
              <div>Decay Level: <span className="text-red-400">{(selectedNode.decayLevel * 100).toFixed(1)}%</span></div>
              {selectedNode.metadata && (
                <>
                  <div>Created: <span className="text-yellow-400">{selectedNode.metadata.created}</span></div>
                  <div>Last Accessed: <span className="text-yellow-400">{selectedNode.metadata.lastAccessed}</span></div>
                  <div>Access Count: <span className="text-orange-400">{selectedNode.metadata.accessCount}</span></div>
                  <div>Importance: <span className="text-pink-400">{(selectedNode.metadata.importance * 100).toFixed(1)}%</span></div>
                </>
              )}
            </div>
            <button
              onClick={() => setSelectedNode(null)}
              className="mt-3 px-3 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded text-xs"
            >
              Close
            </button>
          </div>
        )}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2">
          <div className="w-4 h-1 bg-blue-500"></div>
          <span className="text-gray-300">Semantic</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-1 bg-red-500"></div>
          <span className="text-gray-300">Causal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-1 bg-green-500 opacity-50" style={{strokeDasharray: '2,2'}}></div>
          <span className="text-gray-300">Temporal</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-1 bg-purple-500"></div>
          <span className="text-gray-300">Hierarchical</span>
        </div>
      </div>
    </div>
  );
};

export default KnowledgeGraphExplorer;