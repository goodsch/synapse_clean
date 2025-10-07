/**
 * Manages all user interactions with the knowledge graph
 * Handles click, hover, drag, zoom, and multi-select operations
 */
export class InteractionManager {
  constructor(container, graphInstance) {
    this.container = container;
    this.graph = graphInstance;
    
    // Interaction state
    this.isMouseDown = false;
    this.isDragging = false;
    this.dragNode = null;
    this.lastMousePos = { x: 0, y: 0 };
    this.mouseDownTime = 0;
    
    // Multi-select state
    this.isMultiSelect = false;
    this.selectionBox = null;
    this.selectionStart = null;
    
    // Hover state
    this.hoverTimeout = null;
    this.hoverDelay = 300; // ms
    
    // Context menu
    this.contextMenu = null;
    
    this.setupEventListeners();
  }

  /**
   * Setup all event listeners
   */
  setupEventListeners() {
    const svg = this.graph.svg;
    const canvas = this.graph.canvas;
    
    // Mouse events on SVG (for interactions)
    svg
      .on('mousedown', (event) => this.onMouseDown(event))
      .on('mousemove', (event) => this.onMouseMove(event))
      .on('mouseup', (event) => this.onMouseUp(event))
      .on('click', (event) => this.onClick(event))
      .on('dblclick', (event) => this.onDoubleClick(event))
      .on('contextmenu', (event) => this.onContextMenu(event));
    
    // Keyboard events
    document.addEventListener('keydown', (event) => this.onKeyDown(event));
    document.addEventListener('keyup', (event) => this.onKeyUp(event));
    
    // Prevent default context menu
    svg.node().addEventListener('contextmenu', (event) => {
      event.preventDefault();
    });
    
    // Mouse wheel for zoom (handled by d3.zoom)
    // Touch events for mobile support
    svg
      .on('touchstart', (event) => this.onTouchStart(event))
      .on('touchmove', (event) => this.onTouchMove(event))
      .on('touchend', (event) => this.onTouchEnd(event));
  }

  /**
   * Mouse down handler
   */
  onMouseDown(event) {
    this.isMouseDown = true;
    this.mouseDownTime = Date.now();
    this.lastMousePos = this.getMousePosition(event);
    
    const node = this.getNodeAtPosition(this.lastMousePos.x, this.lastMousePos.y);
    
    if (node) {
      // Start dragging node
      this.dragNode = node;
      this.graph.simulation.alphaTarget(0.3).restart();
      
      // Fix node position during drag
      node.fx = node.x;
      node.fy = node.y;
      
      event.stopPropagation();
    } else if (event.ctrlKey || event.metaKey) {
      // Start multi-select
      this.startMultiSelect(this.lastMousePos);
    }
  }

  /**
   * Mouse move handler
   */
  onMouseMove(event) {
    const currentPos = this.getMousePosition(event);
    
    if (this.isMouseDown) {
      const dx = currentPos.x - this.lastMousePos.x;
      const dy = currentPos.y - this.lastMousePos.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance > 3) {
        this.isDragging = true;
      }
      
      if (this.dragNode) {
        // Drag node
        this.dragNode.fx = currentPos.x;
        this.dragNode.fy = currentPos.y;
      } else if (this.isMultiSelect) {
        // Update selection box
        this.updateSelectionBox(currentPos);
      }
    } else {
      // Handle hover
      this.handleHover(currentPos);
    }
    
    this.lastMousePos = currentPos;
  }

  /**
   * Mouse up handler
   */
  onMouseUp(event) {
    const clickDuration = Date.now() - this.mouseDownTime;
    const isQuickClick = clickDuration < 200 && !this.isDragging;
    
    if (this.dragNode) {
      // Stop dragging
      this.dragNode.fx = null;
      this.dragNode.fy = null;
      this.dragNode = null;
      this.graph.simulation.alphaTarget(0);
    }
    
    if (this.isMultiSelect) {
      // Finish multi-select
      this.finishMultiSelect();
    }
    
    this.isMouseDown = false;
    this.isDragging = false;
  }

  /**
   * Click handler
   */
  onClick(event) {
    const pos = this.getMousePosition(event);
    const node = this.getNodeAtPosition(pos.x, pos.y);
    
    if (node) {
      if (event.ctrlKey || event.metaKey) {
        // Toggle selection
        this.toggleNodeSelection(node);
      } else if (event.shiftKey) {
        // Add to selection
        this.addNodeToSelection(node);
      } else {
        // Single select
        this.selectNode(node);
      }
    } else {
      // Clear selection
      if (!event.ctrlKey && !event.metaKey) {
        this.clearSelection();
      }
    }
  }

  /**
   * Double click handler
   */
  onDoubleClick(event) {
    const pos = this.getMousePosition(event);
    const node = this.getNodeAtPosition(pos.x, pos.y);
    
    if (node) {
      // Focus on node
      this.graph.focusNode(node.id);
      
      // Trigger node expansion/collapse if applicable
      this.toggleNodeExpansion(node);
    }
  }

  /**
   * Context menu handler
   */
  onContextMenu(event) {
    event.preventDefault();
    
    const pos = this.getMousePosition(event);
    const node = this.getNodeAtPosition(pos.x, pos.y);
    
    this.showContextMenu(event.pageX, event.pageY, node);
  }

  /**
   * Key down handler
   */
  onKeyDown(event) {
    switch (event.key) {
      case 'Delete':
      case 'Backspace':
        this.deleteSelectedNodes();
        break;
      case 'Escape':
        this.clearSelection();
        this.hideContextMenu();
        break;
      case 'a':
      case 'A':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.selectAllNodes();
        }
        break;
      case 'f':
      case 'F':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.focusOnSelection();
        }
        break;
      case '+':
      case '=':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.zoomIn();
        }
        break;
      case '-':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.zoomOut();
        }
        break;
      case '0':
        if (event.ctrlKey || event.metaKey) {
          event.preventDefault();
          this.resetZoom();
        }
        break;
    }
  }

  /**
   * Key up handler
   */
  onKeyUp(event) {
    // Handle key releases if needed
  }

  /**
   * Touch start handler
   */
  onTouchStart(event) {
    if (event.touches.length === 1) {
      // Single touch - treat as mouse down
      const touch = event.touches[0];
      this.onMouseDown({
        clientX: touch.clientX,
        clientY: touch.clientY
      });
    } else if (event.touches.length === 2) {
      // Two-finger touch - prepare for pinch zoom
      this.handlePinchStart(event);
    }
  }

  /**
   * Touch move handler
   */
  onTouchMove(event) {
    event.preventDefault();
    
    if (event.touches.length === 1) {
      const touch = event.touches[0];
      this.onMouseMove({
        clientX: touch.clientX,
        clientY: touch.clientY
      });
    } else if (event.touches.length === 2) {
      this.handlePinchMove(event);
    }
  }

  /**
   * Touch end handler
   */
  onTouchEnd(event) {
    if (event.touches.length === 0) {
      this.onMouseUp(event);
    }
  }

  /**
   * Handle hover effects
   */
  handleHover(pos) {
    const node = this.getNodeAtPosition(pos.x, pos.y);
    
    if (node !== this.graph.hoveredNode) {
      // Clear previous hover
      if (this.graph.hoveredNode) {
        this.graph.hoveredNode.hovered = false;
        this.hideTooltip();
      }
      
      // Set new hover
      this.graph.hoveredNode = node;
      
      if (node) {
        node.hovered = true;
        
        // Show tooltip after delay
        clearTimeout(this.hoverTimeout);
        this.hoverTimeout = setTimeout(() => {
          this.showTooltip(node, pos);
        }, this.hoverDelay);
      }
    }
  }

  /**
   * Start multi-select operation
   */
  startMultiSelect(startPos) {
    this.isMultiSelect = true;
    this.selectionStart = startPos;
    
    // Create selection box SVG element
    this.selectionBox = this.graph.g
      .append('rect')
      .attr('class', 'selection-box')
      .attr('x', startPos.x)
      .attr('y', startPos.y)
      .attr('width', 0)
      .attr('height', 0)
      .style('fill', 'rgba(0, 212, 255, 0.1)')
      .style('stroke', '#00d4ff')
      .style('stroke-width', 1)
      .style('stroke-dasharray', '3,3');
  }

  /**
   * Update selection box during drag
   */
  updateSelectionBox(currentPos) {
    if (!this.selectionBox || !this.selectionStart) return;
    
    const x = Math.min(this.selectionStart.x, currentPos.x);
    const y = Math.min(this.selectionStart.y, currentPos.y);
    const width = Math.abs(currentPos.x - this.selectionStart.x);
    const height = Math.abs(currentPos.y - this.selectionStart.y);
    
    this.selectionBox
      .attr('x', x)
      .attr('y', y)
      .attr('width', width)
      .attr('height', height);
  }

  /**
   * Finish multi-select operation
   */
  finishMultiSelect() {
    if (!this.selectionBox || !this.selectionStart) return;
    
    const box = this.selectionBox.node().getBBox();
    const selectedNodes = [];
    
    // Find nodes within selection box
    this.graph.nodes.forEach((node, id) => {
      if (node.x >= box.x && node.x <= box.x + box.width &&
          node.y >= box.y && node.y <= box.y + box.height) {
        selectedNodes.push(node);
      }
    });
    
    // Update selection
    selectedNodes.forEach(node => {
      this.addNodeToSelection(node);
    });
    
    // Cleanup
    this.selectionBox.remove();
    this.selectionBox = null;
    this.selectionStart = null;
    this.isMultiSelect = false;
  }

  /**
   * Select a single node
   */
  selectNode(node) {
    this.clearSelection();
    this.addNodeToSelection(node);
  }

  /**
   * Add node to selection
   */
  addNodeToSelection(node) {
    node.selected = true;
    this.graph.selectedNodes.add(node.id);
    this.onSelectionChange();
  }

  /**
   * Remove node from selection
   */
  removeNodeFromSelection(node) {
    node.selected = false;
    this.graph.selectedNodes.delete(node.id);
    this.onSelectionChange();
  }

  /**
   * Toggle node selection
   */
  toggleNodeSelection(node) {
    if (node.selected) {
      this.removeNodeFromSelection(node);
    } else {
      this.addNodeToSelection(node);
    }
  }

  /**
   * Clear all selections
   */
  clearSelection() {
    this.graph.selectedNodes.forEach(nodeId => {
      const node = this.graph.nodes.get(nodeId);
      if (node) {
        node.selected = false;
      }
    });
    
    this.graph.selectedNodes.clear();
    this.onSelectionChange();
  }

  /**
   * Select all visible nodes
   */
  selectAllNodes() {
    const visibleNodes = this.graph.optimizer.getVisibleNodes(this.graph.nodes);
    
    visibleNodes.forEach(node => {
      this.addNodeToSelection(node);
    });
  }

  /**
   * Delete selected nodes
   */
  deleteSelectedNodes() {
    if (this.graph.selectedNodes.size === 0) return;
    
    const nodeIds = Array.from(this.graph.selectedNodes);
    
    // Confirm deletion
    if (confirm(`Delete ${nodeIds.length} selected node(s)?`)) {
      nodeIds.forEach(nodeId => {
        this.graph.nodes.delete(nodeId);
        
        // Remove associated edges
        const edgesToRemove = Array.from(this.graph.edges.values())
          .filter(e => e.source.id === nodeId || e.target.id === nodeId);
        
        edgesToRemove.forEach(e => this.graph.edges.delete(e.id));
      });
      
      // Update simulation
      this.graph.simulation.nodes(Array.from(this.graph.nodes.values()));
      this.graph.simulation.force('link').links(Array.from(this.graph.edges.values()));
      this.graph.simulation.alpha(0.3).restart();
      
      this.clearSelection();
    }
  }

  /**
   * Focus on selected nodes
   */
  focusOnSelection() {
    if (this.graph.selectedNodes.size === 0) return;
    
    const selectedNodes = Array.from(this.graph.selectedNodes)
      .map(id => this.graph.nodes.get(id))
      .filter(node => node);
    
    if (selectedNodes.length === 1) {
      this.graph.focusNode(selectedNodes[0].id);
    } else {
      // Focus on bounding box of selected nodes
      const bounds = this.getNodesBounds(selectedNodes);
      this.fitToBounds(bounds);
    }
  }

  /**
   * Get bounding box of nodes
   */
  getNodesBounds(nodes) {
    let minX = Infinity, minY = Infinity;
    let maxX = -Infinity, maxY = -Infinity;
    
    nodes.forEach(node => {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x);
      maxY = Math.max(maxY, node.y);
    });
    
    return { minX, minY, maxX, maxY };
  }

  /**
   * Fit viewport to bounds
   */
  fitToBounds(bounds) {
    const padding = 50;
    const width = bounds.maxX - bounds.minX + padding * 2;
    const height = bounds.maxY - bounds.minY + padding * 2;
    
    const scale = Math.min(
      this.graph.options.width / width,
      this.graph.options.height / height
    ) * 0.9;
    
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    
    const transform = d3.zoomIdentity
      .translate(
        this.graph.options.width / 2 - centerX * scale,
        this.graph.options.height / 2 - centerY * scale
      )
      .scale(scale);
    
    this.graph.svg.transition()
      .duration(750)
      .call(this.graph.zoom.transform, transform);
  }

  /**
   * Zoom in
   */
  zoomIn() {
    this.graph.svg.transition()
      .duration(200)
      .call(this.graph.zoom.scaleBy, 1.5);
  }

  /**
   * Zoom out
   */
  zoomOut() {
    this.graph.svg.transition()
      .duration(200)
      .call(this.graph.zoom.scaleBy, 1 / 1.5);
  }

  /**
   * Reset zoom
   */
  resetZoom() {
    this.graph.svg.transition()
      .duration(500)
      .call(this.graph.zoom.transform, d3.zoomIdentity);
  }

  /**
   * Show context menu
   */
  showContextMenu(x, y, node) {
    this.hideContextMenu();
    
    const menu = d3.select('body')
      .append('div')
      .attr('class', 'graph-context-menu')
      .style('position', 'absolute')
      .style('left', `${x}px`)
      .style('top', `${y}px`)
      .style('background', '#2c3e50')
      .style('border', '1px solid #34495e')
      .style('border-radius', '4px')
      .style('padding', '8px 0')
      .style('box-shadow', '0 4px 12px rgba(0,0,0,0.3)')
      .style('z-index', '1000')
      .style('min-width', '150px');
    
    const menuItems = this.getContextMenuItems(node);
    
    menuItems.forEach(item => {
      const menuItem = menu
        .append('div')
        .attr('class', 'menu-item')
        .style('padding', '8px 16px')
        .style('cursor', 'pointer')
        .style('color', '#ecf0f1')
        .style('font-size', '14px')
        .text(item.label)
        .on('click', () => {
          item.action();
          this.hideContextMenu();
        })
        .on('mouseover', function() {
          d3.select(this).style('background', '#3498db');
        })
        .on('mouseout', function() {
          d3.select(this).style('background', 'transparent');
        });
      
      if (item.disabled) {
        menuItem
          .style('color', '#7f8c8d')
          .style('cursor', 'default')
          .on('click', null)
          .on('mouseover', null);
      }
    });
    
    this.contextMenu = menu;
    
    // Hide menu when clicking elsewhere
    setTimeout(() => {
      document.addEventListener('click', this.hideContextMenu.bind(this), { once: true });
    }, 0);
  }

  /**
   * Get context menu items
   */
  getContextMenuItems(node) {
    const items = [];
    
    if (node) {
      items.push(
        { label: 'Select', action: () => this.selectNode(node) },
        { label: 'Focus', action: () => this.graph.focusNode(node.id) },
        { label: 'Expand', action: () => this.toggleNodeExpansion(node) },
        { label: 'Hide', action: () => this.hideNode(node) },
        { label: '—', disabled: true },
        { label: 'Delete', action: () => this.deleteNode(node) }
      );
    } else {
      items.push(
        { label: 'Select All', action: () => this.selectAllNodes() },
        { label: 'Clear Selection', action: () => this.clearSelection() },
        { label: '—', disabled: true },
        { label: 'Reset Zoom', action: () => this.resetZoom() },
        { label: 'Fit to Screen', action: () => this.fitToScreen() }
      );
    }
    
    return items;
  }

  /**
   * Hide context menu
   */
  hideContextMenu() {
    if (this.contextMenu) {
      this.contextMenu.remove();
      this.contextMenu = null;
    }
  }

  /**
   * Show tooltip
   */
  showTooltip(node, pos) {
    this.hideTooltip();
    
    const tooltip = d3.select('body')
      .append('div')
      .attr('class', 'graph-tooltip')
      .style('position', 'absolute')
      .style('background', 'rgba(0, 0, 0, 0.9)')
      .style('color', '#fff')
      .style('padding', '8px 12px')
      .style('border-radius', '4px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('z-index', '1001')
      .style('opacity', 0);
    
    // Add tooltip content
    tooltip.append('div')
      .style('font-weight', 'bold')
      .text(node.label || node.id);
    
    if (node.type) {
      tooltip.append('div')
        .style('color', '#bdc3c7')
        .text(`Type: ${node.type}`);
    }
    
    if (node.weight) {
      tooltip.append('div')
        .style('color', '#bdc3c7')
        .text(`Weight: ${node.weight.toFixed(2)}`);
    }
    
    // Position tooltip
    const rect = tooltip.node().getBoundingClientRect();
    const x = pos.x + 10;
    const y = pos.y - rect.height - 10;
    
    tooltip
      .style('left', `${x}px`)
      .style('top', `${y}px`)
      .transition()
      .duration(200)
      .style('opacity', 1);
    
    this.tooltip = tooltip;
  }

  /**
   * Hide tooltip
   */
  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.remove();
      this.tooltip = null;
    }
  }

  /**
   * Get mouse position relative to SVG
   */
  getMousePosition(event) {
    const rect = this.graph.svg.node().getBoundingClientRect();
    const transform = this.graph.zoom.transform || d3.zoomIdentity;
    
    const x = (event.clientX - rect.left - transform.x) / transform.k;
    const y = (event.clientY - rect.top - transform.y) / transform.k;
    
    return { x, y };
  }

  /**
   * Get node at position
   */
  getNodeAtPosition(x, y) {
    return this.graph.getNodeAt(x, y);
  }

  /**
   * Toggle node expansion
   */
  toggleNodeExpansion(node) {
    // Implementation depends on data structure
    console.log('Toggle expansion for node:', node.id);
  }

  /**
   * Hide node
   */
  hideNode(node) {
    node.hidden = true;
    // Update simulation
    this.graph.simulation.alpha(0.1).restart();
  }

  /**
   * Delete single node
   */
  deleteNode(node) {
    if (confirm(`Delete node "${node.label || node.id}"?`)) {
      this.graph.nodes.delete(node.id);
      
      // Remove associated edges
      const edgesToRemove = Array.from(this.graph.edges.values())
        .filter(e => e.source.id === node.id || e.target.id === node.id);
      
      edgesToRemove.forEach(e => this.graph.edges.delete(e.id));
      
      // Update simulation
      this.graph.simulation.nodes(Array.from(this.graph.nodes.values()));
      this.graph.simulation.force('link').links(Array.from(this.graph.edges.values()));
      this.graph.simulation.alpha(0.3).restart();
    }
  }

  /**
   * Fit graph to screen
   */
  fitToScreen() {
    const nodes = Array.from(this.graph.nodes.values());
    if (nodes.length === 0) return;
    
    const bounds = this.getNodesBounds(nodes);
    this.fitToBounds(bounds);
  }

  /**
   * Handle selection change
   */
  onSelectionChange() {
    // Emit custom event for external listeners
    const event = new CustomEvent('selectionchange', {
      detail: {
        selectedNodes: Array.from(this.graph.selectedNodes)
      }
    });
    
    this.graph.container.node().dispatchEvent(event);
  }

  /**
   * Node selected handler
   */
  onNodeSelected(nodeId) {
    // Override in subclass or use events
  }

  /**
   * Node deselected handler
   */
  onNodeDeselected(nodeId) {
    // Override in subclass or use events
  }

  /**
   * Selection cleared handler
   */
  onSelectionCleared() {
    // Override in subclass or use events
  }

  /**
   * Cleanup
   */
  destroy() {
    this.hideContextMenu();
    this.hideTooltip();
    
    if (this.selectionBox) {
      this.selectionBox.remove();
    }
    
    // Remove event listeners
    document.removeEventListener('keydown', this.onKeyDown);
    document.removeEventListener('keyup', this.onKeyUp);
  }
}
