/**
 * High-performance canvas-based graph renderer
 * Handles efficient rendering of 1000+ nodes at 60fps
 */
export class GraphRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.node().getContext('2d');
    this.options = options;
    
    // Transform state
    this.transform = { x: 0, y: 0, k: 1 };
    
    // Color palette - neural-inspired colors
    this.colors = {
      neuron: '#00d4ff',      // Cyan - active neurons
      synapse: '#ff6b6b',     // Red - connections
      dendrite: '#4ecdc4',    // Teal - branching
      axon: '#45b7d1',        // Blue - pathways
      nucleus: '#f9ca24',     // Yellow - core
      decay: '#95a5a6',       // Gray - fading
      active: '#2ecc71',      // Green - active state
      inactive: '#34495e',    // Dark gray - inactive
      background: '#1a1a1a'   // Dark background
    };
    
    // Rendering quality levels
    this.qualityLevel = 3; // 1-5, higher = better quality
  }

  /**
   * Set transform for zoom/pan
   */
  setTransform(transform) {
    this.transform = transform;
  }

  /**
   * Render all edges with appropriate styles
   */
  renderEdges(edges, ctx = this.ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    
    // Apply transform
    ctx.translate(this.transform.x, this.transform.y);
    ctx.scale(this.transform.k, this.transform.k);
    
    // Group edges by type for efficient rendering
    const edgesByType = new Map();
    
    edges.forEach(edge => {
      const type = edge.type || 'default';
      if (!edgesByType.has(type)) {
        edgesByType.set(type, []);
      }
      edgesByType.get(type).push(edge);
    });
    
    // Render each type with optimized batching
    edgesByType.forEach((typeEdges, type) => {
      this.renderEdgeType(typeEdges, type, ctx);
    });
    
    ctx.restore();
  }

  /**
   * Render edges of a specific type
   */
  renderEdgeType(edges, type, ctx) {
    const style = this.getEdgeStyle(type);
    
    ctx.save();
    ctx.strokeStyle = style.color;
    ctx.lineWidth = style.width;
    ctx.globalAlpha = style.opacity;
    
    if (style.pattern) {
      ctx.setLineDash(style.pattern);
    }
    
    ctx.beginPath();
    
    edges.forEach(edge => {
      const source = edge.source;
      const target = edge.target;
      
      if (source && target) {
        if (style.curved) {
          this.drawCurvedEdge(source, target, style, ctx);
        } else {
          ctx.moveTo(source.x, source.y);
          ctx.lineTo(target.x, target.y);
        }
        
        // Draw arrow if directed
        if (style.directed) {
          this.drawArrow(source, target, style, ctx);
        }
      }
    });
    
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw curved edge using quadratic curve
   */
  drawCurvedEdge(source, target, style, ctx) {
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const dr = Math.sqrt(dx * dx + dy * dy);
    
    // Control point for curve
    const cp = {
      x: (source.x + target.x) / 2 + (dy * style.curvature),
      y: (source.y + target.y) / 2 - (dx * style.curvature)
    };
    
    ctx.moveTo(source.x, source.y);
    ctx.quadraticCurveTo(cp.x, cp.y, target.x, target.y);
  }

  /**
   * Draw arrow head for directed edges
   */
  drawArrow(source, target, style, ctx) {
    const dx = target.x - source.x;
    const dy = target.y - source.y;
    const angle = Math.atan2(dy, dx);
    const length = style.arrowSize || 8;
    const width = length * 0.6;
    
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.rotate(angle);
    
    ctx.beginPath();
    ctx.moveTo(-length, -width);
    ctx.lineTo(0, 0);
    ctx.lineTo(-length, width);
    ctx.strokeStyle = style.color;
    ctx.stroke();
    
    ctx.restore();
  }

  /**
   * Get edge style configuration for type
   */
  getEdgeStyle(type) {
    const styles = {
      hierarchical: {
        color: this.colors.axon,
        width: 2,
        opacity: 0.8,
        directed: true,
        curved: false
      },
      semantic: {
        color: this.colors.synapse,
        width: 1.5,
        opacity: 0.6,
        directed: false,
        curved: true,
        curvature: 0.1
      },
      temporal: {
        color: this.colors.dendrite,
        width: 1,
        opacity: 0.7,
        directed: true,
        pattern: [5, 5]
      },
      causal: {
        color: this.colors.neuron,
        width: 2.5,
        opacity: 0.9,
        directed: true,
        curved: false
      },
      referential: {
        color: this.colors.nucleus,
        width: 1,
        opacity: 0.5,
        directed: true,
        pattern: [3, 3]
      },
      associative: {
        color: this.colors.active,
        width: 1,
        opacity: 0.4,
        directed: false,
        curved: true,
        curvature: 0.05
      },
      compositional: {
        color: this.colors.synapse,
        width: 2,
        opacity: 0.7,
        directed: true,
        curved: false
      },
      comparative: {
        color: '#e74c3c',
        width: 1,
        opacity: 0.6,
        directed: false,
        pattern: [2, 4]
      },
      functional: {
        color: '#9b59b6',
        width: 1.5,
        opacity: 0.7,
        directed: true,
        curved: true,
        curvature: 0.08
      },
      contextual: {
        color: this.colors.inactive,
        width: 0.8,
        opacity: 0.3,
        directed: false,
        curved: false
      },
      neural: {
        color: this.colors.neuron,
        width: 3,
        opacity: 1.0,
        directed: true,
        curved: false,
        glow: true
      },
      default: {
        color: this.colors.inactive,
        width: 1,
        opacity: 0.5,
        directed: false,
        curved: false
      }
    };
    
    return styles[type] || styles.default;
  }

  /**
   * Render all nodes with appropriate styles
   */
  renderNodes(nodes, ctx = this.ctx) {
    ctx.save();
    
    // Apply transform
    ctx.translate(this.transform.x, this.transform.y);
    ctx.scale(this.transform.k, this.transform.k);
    
    // Group nodes by type for efficient rendering
    const nodesByType = new Map();
    
    nodes.forEach(node => {
      const type = node.type || 'default';
      if (!nodesByType.has(type)) {
        nodesByType.set(type, []);
      }
      nodesByType.get(type).push(node);
    });
    
    // Render background nodes first
    ['entity', 'concept'].forEach(type => {
      if (nodesByType.has(type)) {
        this.renderNodeType(nodesByType.get(type), type, ctx);
      }
    });
    
    // Render foreground nodes
    ['document'].forEach(type => {
      if (nodesByType.has(type)) {
        this.renderNodeType(nodesByType.get(type), type, ctx);
      }
    });
    
    ctx.restore();
  }

  /**
   * Render nodes of a specific type
   */
  renderNodeType(nodes, type, ctx) {
    const style = this.getNodeStyle(type);
    
    nodes.forEach(node => {
      this.renderSingleNode(node, style, ctx);
    });
  }

  /**
   * Render a single node
   */
  renderSingleNode(node, style, ctx) {
    const x = node.x;
    const y = node.y;
    const radius = this.getNodeRadius(node, style);
    
    ctx.save();
    
    // Apply decay effect
    const decayFactor = 1 - (node.decay || 0);
    ctx.globalAlpha = style.opacity * decayFactor;
    
    // Draw glow effect for special nodes
    if (style.glow) {
      this.drawNodeGlow(x, y, radius, style, ctx);
    }
    
    // Draw main node shape
    ctx.beginPath();
    
    if (style.shape === 'circle') {
      ctx.arc(x, y, radius, 0, 2 * Math.PI);
    } else if (style.shape === 'square') {
      ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
    } else if (style.shape === 'diamond') {
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.closePath();
    }
    
    // Fill
    ctx.fillStyle = style.color;
    ctx.fill();
    
    // Stroke
    if (style.stroke) {
      ctx.strokeStyle = style.strokeColor;
      ctx.lineWidth = style.strokeWidth;
      ctx.stroke();
    }
    
    // Draw label if zoom level is appropriate
    if (this.transform.k > 0.5 && node.label && this.qualityLevel >= 3) {
      this.drawNodeLabel(node, x, y, radius, style, ctx);
    }
    
    // Draw selection indicator
    if (node.selected) {
      this.drawSelectionRing(x, y, radius, ctx);
    }
    
    // Draw hover indicator
    if (node.hovered) {
      this.drawHoverRing(x, y, radius, ctx);
    }
    
    ctx.restore();
  }

  /**
   * Draw glow effect around node
   */
  drawNodeGlow(x, y, radius, style, ctx) {
    const gradient = ctx.createRadialGradient(x, y, radius, x, y, radius * 2);
    gradient.addColorStop(0, style.glowColor || style.color);
    gradient.addColorStop(1, 'transparent');
    
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, y, radius * 2, 0, 2 * Math.PI);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draw node label
   */
  drawNodeLabel(node, x, y, radius, style, ctx) {
    ctx.save();
    ctx.fillStyle = style.labelColor || '#ffffff';
    ctx.font = `${style.fontSize || 12}px ${style.fontFamily || 'Arial'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Draw background for better readability
    const text = node.label;
    const metrics = ctx.measureText(text);
    const padding = 4;
    
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(
      x - metrics.width / 2 - padding,
      y + radius + 5,
      metrics.width + padding * 2,
      style.fontSize + padding
    );
    
    // Draw text
    ctx.fillStyle = style.labelColor || '#ffffff';
    ctx.fillText(text, x, y + radius + 5 + (style.fontSize / 2));
    
    ctx.restore();
  }

  /**
   * Draw selection ring
   */
  drawSelectionRing(x, y, radius, ctx) {
    ctx.save();
    ctx.strokeStyle = this.colors.neuron;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    ctx.arc(x, y, radius + 5, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draw hover ring
   */
  drawHoverRing(x, y, radius, ctx) {
    ctx.save();
    ctx.strokeStyle = this.colors.active;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(x, y, radius + 3, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Get node radius based on properties
   */
  getNodeRadius(node, style) {
    const baseRadius = style.baseRadius;
    const weight = node.weight || 1;
    const scaleFactor = Math.sqrt(weight) / 2;
    
    return Math.max(baseRadius * scaleFactor, style.minRadius);
  }

  /**
   * Get node style configuration for type
   */
  getNodeStyle(type) {
    const styles = {
      document: {
        shape: 'circle',
        color: this.colors.nucleus,
        baseRadius: 12,
        minRadius: 8,
        opacity: 0.9,
        stroke: true,
        strokeColor: this.colors.neuron,
        strokeWidth: 2,
        glow: true,
        glowColor: this.colors.nucleus,
        labelColor: '#ffffff',
        fontSize: 14,
        fontFamily: 'Arial, sans-serif'
      },
      entity: {
        shape: 'circle',
        color: this.colors.dendrite,
        baseRadius: 6,
        minRadius: 4,
        opacity: 0.8,
        stroke: false,
        labelColor: '#ffffff',
        fontSize: 10
      },
      concept: {
        shape: 'circle',
        color: this.colors.synapse,
        baseRadius: 8,
        minRadius: 5,
        opacity: 0.7,
        stroke: true,
        strokeColor: this.colors.active,
        strokeWidth: 1,
        glow: true,
        glowColor: this.colors.synapse,
        labelColor: '#ffffff',
        fontSize: 12
      },
      topic: {
        shape: 'square',
        color: this.colors.axon,
        baseRadius: 10,
        minRadius: 6,
        opacity: 0.8,
        stroke: true,
        strokeColor: this.colors.neuron,
        strokeWidth: 1.5,
        labelColor: '#ffffff',
        fontSize: 12
      },
      theme: {
        shape: 'diamond',
        color: '#e67e22',
        baseRadius: 9,
        minRadius: 6,
        opacity: 0.8,
        stroke: true,
        strokeColor: '#d35400',
        strokeWidth: 1.5,
        labelColor: '#ffffff',
        fontSize: 11
      },
      term: {
        shape: 'circle',
        color: this.colors.inactive,
        baseRadius: 4,
        minRadius: 3,
        opacity: 0.6,
        stroke: false,
        labelColor: '#cccccc',
        fontSize: 9
      },
      default: {
        shape: 'circle',
        color: this.colors.inactive,
        baseRadius: 5,
        minRadius: 3,
        opacity: 0.5,
        stroke: false,
        labelColor: '#ffffff',
        fontSize: 10
      }
    };
    
    return styles[type] || styles.default;
  }

  /**
   * Set rendering quality level
   */
  setQuality(level) {
    this.qualityLevel = Math.max(1, Math.min(5, level));
  }

  /**
   * Clear the canvas
   */
  clear() {
    this.ctx.clearRect(0, 0, this.canvas.attr('width'), this.canvas.attr('height'));
  }
}
