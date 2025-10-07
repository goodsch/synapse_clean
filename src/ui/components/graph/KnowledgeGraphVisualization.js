import * as d3 from 'd3';
import { GraphRenderer } from './GraphRenderer.js';
import { InteractionManager } from './InteractionManager.js';
import { NodeTypeManager } from './NodeTypeManager.js';
import { EdgeStyleManager } from './EdgeStyleManager.js';
import { PerformanceOptimizer } from './PerformanceOptimizer.js';
import { NeuralAnimationEngine } from './NeuralAnimationEngine.js';
import { WebSocketManager } from '../utils/WebSocketManager.js';

/**
 * Interactive Knowledge Graph Visualization Component
 * Centerpiece of Synapse's UI - handles 1000+ nodes at 60fps
 */
export class KnowledgeGraphVisualization {
  constructor(container, options = {}) {
    this.container = d3.select(container);
    this.options = {
      width: options.width || 1200,
      height: options.height || 800,
      nodeLimit: options.nodeLimit || 1000,
      targetFPS: options.targetFPS || 60,
      enableRealtime: options.enableRealtime !== false,
      apiEndpoint: options.apiEndpoint || '/api/graph',
      wsEndpoint: options.wsEndpoint || '/ws/graph',
      ...options
    };

    // Core components
    this.renderer = null;
    this.interactions = null;
    this.nodeTypes = null;
    this.edgeStyles = null;
    this.optimizer = null;
    this.animations = null;
    this.websocket = null;

    // Graph data
    this.nodes = new Map();
    this.edges = new Map();
    this.selectedNodes = new Set();
    this.hoveredNode = null;

    // Performance tracking
    this.frameTime = 0;
    this.lastFrameTime = 0;
    this.fpsCounter = 0;

    // Initialize
    this.init();
  }

  /**
   * Initialize the visualization components
   */
  async init() {
    try {
      // Create canvas and SVG layers
      this.setupCanvas();
      
      // Initialize core components
      this.renderer = new GraphRenderer(this.canvas, this.options);
      this.interactions = new InteractionManager(this.container, this);
      this.nodeTypes = new NodeTypeManager();
      this.edgeStyles = new EdgeStyleManager();
      this.optimizer = new PerformanceOptimizer(this.options);
      this.animations = new NeuralAnimationEngine(this);
      
      // Setup real-time updates if enabled
      if (this.options.enableRealtime) {
        this.websocket = new WebSocketManager(this.options.wsEndpoint);
        this.setupWebSocketHandlers();
      }

      // Load initial graph data
      await this.loadGraphData();
      
      // Start render loop
      this.startRenderLoop();
      
      console.log('Knowledge Graph Visualization initialized successfully');
    } catch (error) {
      console.error('Failed to initialize Knowledge Graph:', error);
      throw error;
    }
  }

  /**
   * Setup canvas and SVG layers for optimal performance
   */
  setupCanvas() {
    const container = this.container
      .style('position', 'relative')
      .style('width', `${this.options.width}px`)
      .style('height', `${this.options.height}px`);

    // Canvas for high-performance rendering
    this.canvas = container
      .append('canvas')
      .attr('width', this.options.width)
      .attr('height', this.options.height)
      .style('position', 'absolute')
      .style('top', 0)
      .style('left', 0)
      .style('pointer-events', 'none');

    this.ctx = this.canvas.node().getContext('2d');
    
    // Enable high DPI rendering
    const dpr = window.devicePixelRatio || 1;
    this.canvas
      .attr('width', this.options.width * dpr)
      .attr('height', this.options.height * dpr)
      .style('width', `${this.options.width}px`)
      .style('height', `${this.options.height}px`);
    
    this.ctx.scale(dpr, dpr);

    // SVG overlay for interactions
    this.svg = container
      .append('svg')
      .attr('width', this.options.width)
      .attr('height', this.options.height)
      .style('position', 'absolute')
      .style('top', 0)
      .style('left', 0)
      .style('pointer-events', 'all');

    // Create zoom behavior
    this.zoom = d3.zoom()
      .scaleExtent([0.1, 10])
      .on('zoom', (event) => this.handleZoom(event));
    
    this.svg.call(this.zoom);

    // Transform groups
    this.g = this.svg.append('g');
  }

  /**
   * Load graph data from API endpoint
   */
  async loadGraphData() {
    try {
      const response = await fetch(this.options.apiEndpoint);
      const data = await response.json();
      
      this.setGraphData(data.nodes, data.edges);
    } catch (error) {
      console.error('Failed to load graph data:', error);
      // Use mock data for development
      this.generateMockData();
    }
  }

  /**
   * Set graph data and initialize layout
   */
  setGraphData(nodes, edges) {
    // Clear existing data
    this.nodes.clear();
    this.edges.clear();
    
    // Process nodes
    nodes.forEach(node => {
      const processedNode = this.nodeTypes.processNode(node);
      this.nodes.set(node.id, processedNode);
    });
    
    // Process edges
    edges.forEach(edge => {
      const processedEdge = this.edgeStyles.processEdge(edge);
      this.edges.set(edge.id, processedEdge);
    });
    
    // Initialize force simulation
    this.initializeSimulation();
    
    console.log(`Loaded ${this.nodes.size} nodes and ${this.edges.size} edges`);
  }

  /**
   * Initialize D3 force simulation
   */
  initializeSimulation() {
    const nodes = Array.from(this.nodes.values());
    const edges = Array.from(this.edges.values());
    
    this.simulation = d3.forceSimulation(nodes)
      .force('link', d3.forceLink(edges)
        .id(d => d.id)
        .distance(d => this.edgeStyles.getLinkDistance(d))
        .strength(d => this.edgeStyles.getLinkStrength(d))
      )
      .force('charge', d3.forceManyBody()
        .strength(d => this.nodeTypes.getChargeStrength(d))
      )
      .force('center', d3.forceCenter(
        this.options.width / 2,
        this.options.height / 2
      ))
      .force('collision', d3.forceCollide()
        .radius(d => this.nodeTypes.getCollisionRadius(d))
      )
      .force('cluster', this.createClusterForce())
      .on('tick', () => this.onSimulationTick());
    
    // Optimize simulation parameters for performance
    this.optimizer.optimizeSimulation(this.simulation, nodes.length);
  }

  /**
   * Create clustering force for semantic similarity
   */
  createClusterForce() {
    const strength = 0.1;
    return () => {
      const nodes = Array.from(this.nodes.values());
      
      nodes.forEach(node => {
        if (node.cluster) {
          const cluster = this.getClusterCenter(node.cluster);
          if (cluster) {
            const dx = cluster.x - node.x;
            const dy = cluster.y - node.y;
            node.vx += dx * strength;
            node.vy += dy * strength;
          }
        }
      });
    };
  }

  /**
   * Get cluster center position
   */
  getClusterCenter(clusterId) {
    const clusterNodes = Array.from(this.nodes.values())
      .filter(n => n.cluster === clusterId);
    
    if (clusterNodes.length === 0) return null;
    
    const x = d3.mean(clusterNodes, d => d.x);
    const y = d3.mean(clusterNodes, d => d.y);
    
    return { x, y };
  }

  /**
   * Handle zoom events
   */
  handleZoom(event) {
    const { transform } = event;
    
    // Update canvas transform
    this.renderer.setTransform(transform);
    
    // Update SVG transform
    this.g.attr('transform', transform);
    
    // Optimize rendering based on zoom level
    this.optimizer.updateLOD(transform.k);
  }

  /**
   * Simulation tick handler
   */
  onSimulationTick() {
    // Throttle rendering to target FPS
    if (this.shouldRender()) {
      this.render();
    }
  }

  /**
   * Check if we should render this frame
   */
  shouldRender() {
    const now = performance.now();
    const targetInterval = 1000 / this.options.targetFPS;
    
    if (now - this.lastFrameTime >= targetInterval) {
      this.frameTime = now - this.lastFrameTime;
      this.lastFrameTime = now;
      return true;
    }
    
    return false;
  }

  /**
   * Render the graph
   */
  render() {
    const visibleNodes = this.optimizer.getVisibleNodes(this.nodes);
    const visibleEdges = this.optimizer.getVisibleEdges(this.edges, visibleNodes);
    
    // Clear canvas
    this.ctx.clearRect(0, 0, this.options.width, this.options.height);
    
    // Render edges first (behind nodes)
    this.renderer.renderEdges(visibleEdges, this.ctx);
    
    // Render nodes
    this.renderer.renderNodes(visibleNodes, this.ctx);
    
    // Render neural animations
    this.animations.render(this.ctx);
    
    // Update FPS counter
    this.updateFPSCounter();
  }

  /**
   * Update FPS counter
   */
  updateFPSCounter() {
    this.fpsCounter++;
    
    if (this.fpsCounter % 60 === 0) {
      const fps = Math.round(1000 / this.frameTime);
      console.log(`Graph FPS: ${fps}`);
      
      // Adjust quality if performance drops
      if (fps < this.options.targetFPS * 0.8) {
        this.optimizer.decreaseQuality();
      } else if (fps > this.options.targetFPS * 0.95) {
        this.optimizer.increaseQuality();
      }
    }
  }

  /**
   * Start the render loop
   */
  startRenderLoop() {
    const animate = () => {
      this.render();
      requestAnimationFrame(animate);
    };
    
    animate();
  }

  /**
   * Setup WebSocket handlers for real-time updates
   */
  setupWebSocketHandlers() {
    this.websocket.on('nodeAdded', (node) => {
      const processedNode = this.nodeTypes.processNode(node);
      this.nodes.set(node.id, processedNode);
      this.simulation.nodes(Array.from(this.nodes.values()));
      this.simulation.alpha(0.3).restart();
    });
    
    this.websocket.on('nodeUpdated', (node) => {
      if (this.nodes.has(node.id)) {
        const existing = this.nodes.get(node.id);
        Object.assign(existing, node);
        this.nodeTypes.updateNode(existing);
      }
    });
    
    this.websocket.on('nodeRemoved', (nodeId) => {
      if (this.nodes.has(nodeId)) {
        this.nodes.delete(nodeId);
        // Remove associated edges
        const edgesToRemove = Array.from(this.edges.values())
          .filter(e => e.source.id === nodeId || e.target.id === nodeId);
        edgesToRemove.forEach(e => this.edges.delete(e.id));
        
        this.simulation.nodes(Array.from(this.nodes.values()));
        this.simulation.force('link').links(Array.from(this.edges.values()));
        this.simulation.alpha(0.3).restart();
      }
    });
    
    this.websocket.on('edgeAdded', (edge) => {
      const processedEdge = this.edgeStyles.processEdge(edge);
      this.edges.set(edge.id, processedEdge);
      this.simulation.force('link').links(Array.from(this.edges.values()));
      this.simulation.alpha(0.3).restart();
    });
  }

  /**
   * Generate mock data for development
   */
  generateMockData() {
    const nodes = [];
    const edges = [];
    
    // Generate nodes of different types
    for (let i = 0; i < 100; i++) {
      nodes.push({
        id: `node_${i}`,
        type: ['document', 'entity', 'concept'][Math.floor(Math.random() * 3)],
        label: `Node ${i}`,
        cluster: Math.floor(i / 20),
        weight: Math.random() * 10 + 1,
        decay: Math.random()
      });
    }
    
    // Generate edges of different types
    const edgeTypes = ['hierarchical', 'semantic', 'temporal', 'causal', 'referential', 
                      'associative', 'compositional', 'comparative', 'functional', 
                      'contextual', 'neural'];
    
    for (let i = 0; i < 150; i++) {
      const source = Math.floor(Math.random() * nodes.length);
      let target = Math.floor(Math.random() * nodes.length);
      while (target === source) {
        target = Math.floor(Math.random() * nodes.length);
      }
      
      edges.push({
        id: `edge_${i}`,
        source: nodes[source].id,
        target: nodes[target].id,
        type: edgeTypes[Math.floor(Math.random() * edgeTypes.length)],
        strength: Math.random() * 0.8 + 0.2,
        decay: Math.random()
      });
    }
    
    this.setGraphData(nodes, edges);
  }

  /**
   * Public API methods
   */
  
  selectNode(nodeId) {
    this.selectedNodes.add(nodeId);
    this.interactions.onNodeSelected(nodeId);
  }
  
  deselectNode(nodeId) {
    this.selectedNodes.delete(nodeId);
    this.interactions.onNodeDeselected(nodeId);
  }
  
  clearSelection() {
    this.selectedNodes.clear();
    this.interactions.onSelectionCleared();
  }
  
  focusNode(nodeId) {
    const node = this.nodes.get(nodeId);
    if (node) {
      const transform = d3.zoomIdentity
        .translate(this.options.width / 2 - node.x, this.options.height / 2 - node.y)
        .scale(1.5);
      
      this.svg.transition()
        .duration(750)
        .call(this.zoom.transform, transform);
    }
  }
  
  getNodeAt(x, y) {
    const visibleNodes = this.optimizer.getVisibleNodes(this.nodes);
    
    for (const node of visibleNodes) {
      const radius = this.nodeTypes.getVisualRadius(node);
      const dx = x - node.x;
      const dy = y - node.y;
      
      if (dx * dx + dy * dy <= radius * radius) {
        return node;
      }
    }
    
    return null;
  }
  
  destroy() {
    if (this.simulation) {
      this.simulation.stop();
    }
    
    if (this.websocket) {
      this.websocket.disconnect();
    }
    
    this.container.selectAll('*').remove();
  }
}
