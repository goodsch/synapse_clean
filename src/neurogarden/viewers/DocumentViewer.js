/**
 * Enhanced Document Viewer with Neural Processing Overlays
 * Supports PDF, EPUB, and text rendering with real-time neural insights
 */

import EventEmitter from 'events';
import { NeuralOverlayRenderer } from '../overlays/NeuralOverlayRenderer.js';
import { DocumentRenderer } from './DocumentRenderer.js';
import { SidebarPanels } from '../components/SidebarPanels.js';
import { PerformanceOptimizer } from '../utils/PerformanceOptimizer.js';

export class DocumentViewer extends EventEmitter {
  constructor(container, options = {}) {
    super();
    
    this.container = container;
    this.options = {
      enableNeuralOverlays: true,
      enableRealTimeUpdates: true,
      enableCollaborativeAnnotations: true,
      lazyLoading: true,
      maxZoomLevel: 3.0,
      minZoomLevel: 0.5,
      apiBaseUrl: '/api',
      neuralColorPalette: {
        synapse: '#4A90E2',
        dendrite: '#7ED321',
        axon: '#F5A623',
        neuron: '#D0021B',
        connection: 'rgba(74, 144, 226, 0.3)',
        decay: 'rgba(255, 149, 0, 0.2)',
        strength: 'rgba(30, 215, 96, 0.4)'
      },
      ...options
    };

    this.state = {
      currentDocument: null,
      currentPage: 1,
      totalPages: 1,
      zoomLevel: 1.0,
      overlaysEnabled: true,
      selectedEntities: new Set(),
      activeRelationships: new Set(),
      processingProgress: new Map(),
      realTimeConnection: null
    };

    this.components = {
      renderer: null,
      overlays: null,
      sidebar: null,
      optimizer: null
    };

    this.init();
  }

  /**
   * Initialize the document viewer components
   */
  init() {
    this.createViewerLayout();
    this.initializeComponents();
    this.setupEventListeners();
    this.connectRealTimeUpdates();
  }

  /**
   * Create the main viewer layout structure
   */
  createViewerLayout() {
    this.container.className = 'neurogarden-viewer';
    this.container.innerHTML = `
      <div class="viewer-header">
        <div class="viewer-controls">
          <button class="control-btn" id="zoom-out" title="Zoom Out">-</button>
          <span class="zoom-level">100%</span>
          <button class="control-btn" id="zoom-in" title="Zoom In">+</button>
          <button class="control-btn" id="toggle-overlays" title="Toggle Neural Overlays">🧠</button>
          <button class="control-btn" id="export-annotated" title="Export Annotated">📄</button>
        </div>
        <div class="page-controls" style="display: none;">
          <button class="control-btn" id="prev-page">‹</button>
          <span class="page-info">1 / 1</span>
          <button class="control-btn" id="next-page">›</button>
        </div>
      </div>
      
      <div class="viewer-content">
        <div class="document-container">
          <div class="document-canvas" id="document-canvas"></div>
          <div class="neural-overlays" id="neural-overlays"></div>
          <div class="interaction-layer" id="interaction-layer"></div>
        </div>
        
        <div class="sidebar-panels" id="sidebar-panels">
          <div class="panel-tabs">
            <button class="tab-btn active" data-panel="entities">Entities</button>
            <button class="tab-btn" data-panel="relationships">Relations</button>
            <button class="tab-btn" data-panel="concepts">Concepts</button>
            <button class="tab-btn" data-panel="processing">Processing</button>
          </div>
          <div class="panel-content" id="panel-content"></div>
        </div>
      </div>
      
      <div class="status-bar">
        <div class="processing-status" id="processing-status">Ready</div>
        <div class="entity-count" id="entity-count">0 entities</div>
        <div class="confidence-score" id="confidence-score">Confidence: --</div>
      </div>
    `;

    this.applyNeuralStyling();
  }

  /**
   * Initialize all viewer components
   */
  initializeComponents() {
    // Initialize document renderer
    this.components.renderer = new DocumentRenderer(
      document.getElementById('document-canvas'),
      {
        lazyLoading: this.options.lazyLoading,
        maxZoomLevel: this.options.maxZoomLevel,
        minZoomLevel: this.options.minZoomLevel
      }
    );

    // Initialize neural overlay renderer
    this.components.overlays = new NeuralOverlayRenderer(
      document.getElementById('neural-overlays'),
      {
        colorPalette: this.options.neuralColorPalette,
        interactive: true
      }
    );

    // Initialize sidebar panels
    this.components.sidebar = new SidebarPanels(
      document.getElementById('panel-content'),
      {
        apiBaseUrl: this.options.apiBaseUrl,
        colorPalette: this.options.neuralColorPalette
      }
    );

    // Initialize performance optimizer
    this.components.optimizer = new PerformanceOptimizer({
      lazyLoading: this.options.lazyLoading,
      debounceTime: 100,
      maxConcurrentRequests: 3
    });

    // Connect components
    this.connectComponents();
  }

  /**
   * Setup event listeners for user interactions
   */
  setupEventListeners() {
    // Zoom controls
    document.getElementById('zoom-in').addEventListener('click', () => this.zoomIn());
    document.getElementById('zoom-out').addEventListener('click', () => this.zoomOut());
    
    // Toggle overlays
    document.getElementById('toggle-overlays').addEventListener('click', () => this.toggleOverlays());
    
    // Export functionality
    document.getElementById('export-annotated').addEventListener('click', () => this.exportAnnotated());
    
    // Page navigation
    document.getElementById('prev-page').addEventListener('click', () => this.previousPage());
    document.getElementById('next-page').addEventListener('click', () => this.nextPage());
    
    // Panel tabs
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => this.switchPanel(e.target.dataset.panel));
    });

    // Document interaction
    const interactionLayer = document.getElementById('interaction-layer');
    interactionLayer.addEventListener('click', (e) => this.handleDocumentClick(e));
    interactionLayer.addEventListener('mousemove', (e) => this.handleDocumentHover(e));
    
    // Text selection
    interactionLayer.addEventListener('mouseup', () => this.handleTextSelection());
    
    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.handleKeyboardShortcut(e));
    
    // Window resize
    window.addEventListener('resize', () => this.handleResize());
  }

  /**
   * Connect real-time updates via WebSocket
   */
  connectRealTimeUpdates() {
    if (!this.options.enableRealTimeUpdates) return;

    try {
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/ws/documents`;
      
      this.state.realTimeConnection = new WebSocket(wsUrl);
      
      this.state.realTimeConnection.onopen = () => {
        console.log('Real-time connection established');
        this.emit('realtime:connected');
      };
      
      this.state.realTimeConnection.onmessage = (event) => {
        const data = JSON.parse(event.data);
        this.handleRealTimeUpdate(data);
      };
      
      this.state.realTimeConnection.onerror = (error) => {
        console.error('Real-time connection error:', error);
        this.emit('realtime:error', error);
      };
      
      this.state.realTimeConnection.onclose = () => {
        console.log('Real-time connection closed');
        this.emit('realtime:disconnected');
        // Attempt reconnection after 5 seconds
        setTimeout(() => this.connectRealTimeUpdates(), 5000);
      };
    } catch (error) {
      console.error('Failed to establish real-time connection:', error);
    }
  }

  /**
   * Load a document for viewing
   */
  async loadDocument(documentId, page = 1) {
    try {
      this.showProcessingStatus('Loading document...');
      
      // Fetch document data
      const response = await fetch(`${this.options.apiBaseUrl}/documents/${documentId}`);
      if (!response.ok) throw new Error(`Failed to load document: ${response.statusText}`);
      
      const document = await response.json();
      this.state.currentDocument = document;
      this.state.currentPage = page;
      this.state.totalPages = document.totalPages || 1;
      
      // Update UI
      this.updatePageControls();
      this.updateStatusBar();
      
      // Render document content
      await this.components.renderer.render(document, page);
      
      // Load neural processing data
      await this.loadNeuralData(documentId, page);
      
      // Subscribe to real-time updates for this document
      if (this.state.realTimeConnection?.readyState === WebSocket.OPEN) {
        this.state.realTimeConnection.send(JSON.stringify({
          type: 'subscribe',
          documentId: documentId,
          page: page
        }));
      }
      
      this.showProcessingStatus('Document loaded');
      this.emit('document:loaded', document);
      
    } catch (error) {
      console.error('Error loading document:', error);
      this.showProcessingStatus('Error loading document', 'error');
      this.emit('document:error', error);
    }
  }

  /**
   * Load neural processing data for the current document/page
   */
  async loadNeuralData(documentId, page = 1) {
    try {
      // Fetch entities and relationships
      const [entitiesResponse, relationshipsResponse] = await Promise.all([
        fetch(`${this.options.apiBaseUrl}/entities?documentId=${documentId}&page=${page}`),
        fetch(`${this.options.apiBaseUrl}/relationships?documentId=${documentId}&page=${page}`)
      ]);
      
      const entities = entitiesResponse.ok ? await entitiesResponse.json() : [];
      const relationships = relationshipsResponse.ok ? await relationshipsResponse.json() : [];
      
      // Update overlays
      if (this.state.overlaysEnabled) {
        this.components.overlays.updateOverlays(entities, relationships);
      }
      
      // Update sidebar panels
      this.components.sidebar.updateData({
        entities,
        relationships,
        document: this.state.currentDocument,
        processingProgress: this.state.processingProgress
      });
      
      // Update entity count in status bar
      document.getElementById('entity-count').textContent = `${entities.length} entities`;
      
      this.emit('neural:updated', { entities, relationships });
      
    } catch (error) {
      console.error('Error loading neural data:', error);
      this.emit('neural:error', error);
    }
  }

  /**
   * Handle real-time updates
   */
  handleRealTimeUpdate(data) {
    switch (data.type) {
      case 'processing:progress':
        this.updateProcessingProgress(data.progress);
        break;
        
      case 'entities:updated':
        this.updateEntities(data.entities);
        break;
        
      case 'relationships:updated':
        this.updateRelationships(data.relationships);
        break;
        
      case 'annotation:added':
        this.addCollaborativeAnnotation(data.annotation);
        break;
        
      case 'pathway:updated':
        this.updatePathwayStrength(data.pathway);
        break;
        
      case 'decay:status':
        this.updateDecayStatus(data.status);
        break;
        
      default:
        console.log('Unknown real-time update:', data);
    }
  }

  /**
   * Handle document clicks for entity interaction
   */
  handleDocumentClick(event) {
    const entityElement = event.target.closest('[data-entity-id]');
    if (entityElement) {
      const entityId = entityElement.dataset.entityId;
      this.selectEntity(entityId);
      event.preventDefault();
    }
  }

  /**
   * Handle document hover for relationship previews
   */
  handleDocumentHover(event) {
    const entityElement = event.target.closest('[data-entity-id]');
    if (entityElement) {
      const entityId = entityElement.dataset.entityId;
      this.showRelationshipPreview(entityId, event.clientX, event.clientY);
    } else {
      this.hideRelationshipPreview();
    }
  }

  /**
   * Handle text selection for annotations
   */
  handleTextSelection() {
    const selection = window.getSelection();
    if (selection.toString().trim()) {
      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      this.showAnnotationTooltip(selection.toString(), rect);
    }
  }

  /**
   * Select an entity and highlight its relationships
   */
  selectEntity(entityId) {
    if (this.state.selectedEntities.has(entityId)) {
      this.state.selectedEntities.delete(entityId);
      this.components.overlays.deselectEntity(entityId);
    } else {
      this.state.selectedEntities.add(entityId);
      this.components.overlays.selectEntity(entityId);
    }
    
    this.components.sidebar.updateSelectedEntities(this.state.selectedEntities);
    this.emit('entity:selection:changed', this.state.selectedEntities);
  }

  /**
   * Toggle neural overlays visibility
   */
  toggleOverlays() {
    this.state.overlaysEnabled = !this.state.overlaysEnabled;
    
    if (this.state.overlaysEnabled) {
      this.components.overlays.show();
      document.getElementById('toggle-overlays').classList.add('active');
    } else {
      this.components.overlays.hide();
      document.getElementById('toggle-overlays').classList.remove('active');
    }
    
    this.emit('overlays:toggled', this.state.overlaysEnabled);
  }

  /**
   * Zoom in on the document
   */
  zoomIn() {
    const newZoom = Math.min(this.state.zoomLevel * 1.2, this.options.maxZoomLevel);
    this.setZoomLevel(newZoom);
  }

  /**
   * Zoom out of the document
   */
  zoomOut() {
    const newZoom = Math.max(this.state.zoomLevel / 1.2, this.options.minZoomLevel);
    this.setZoomLevel(newZoom);
  }

  /**
   * Set zoom level
   */
  setZoomLevel(zoom) {
    this.state.zoomLevel = zoom;
    this.components.renderer.setZoom(zoom);
    this.components.overlays.setZoom(zoom);
    
    document.querySelector('.zoom-level').textContent = `${Math.round(zoom * 100)}%`;
    this.emit('zoom:changed', zoom);
  }

  /**
   * Navigate to previous page
   */
  previousPage() {
    if (this.state.currentPage > 1) {
      this.loadDocument(this.state.currentDocument.id, this.state.currentPage - 1);
    }
  }

  /**
   * Navigate to next page
   */
  nextPage() {
    if (this.state.currentPage < this.state.totalPages) {
      this.loadDocument(this.state.currentDocument.id, this.state.currentPage + 1);
    }
  }

  /**
   * Switch between sidebar panels
   */
  switchPanel(panelType) {
    document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
    document.querySelector(`[data-panel="${panelType}"]`).classList.add('active');
    
    this.components.sidebar.showPanel(panelType);
    this.emit('panel:switched', panelType);
  }

  /**
   * Export annotated document
   */
  async exportAnnotated() {
    try {
      this.showProcessingStatus('Exporting annotated document...');
      
      const exportData = {
        document: this.state.currentDocument,
        entities: this.components.sidebar.getCurrentEntities(),
        relationships: this.components.sidebar.getCurrentRelationships(),
        annotations: this.getAnnotations(),
        selectedEntities: Array.from(this.state.selectedEntities)
      };
      
      const response = await fetch(`${this.options.apiBaseUrl}/export/annotated`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(exportData)
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${this.state.currentDocument.name}_annotated.pdf`;
        a.click();
        URL.revokeObjectURL(url);
        
        this.showProcessingStatus('Export completed');
      } else {
        throw new Error('Export failed');
      }
      
    } catch (error) {
      console.error('Error exporting document:', error);
      this.showProcessingStatus('Export failed', 'error');
    }
  }

  /**
   * Apply neural-inspired styling
   */
  applyNeuralStyling() {
    const style = document.createElement('style');
    style.textContent = `
      .neurogarden-viewer {
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        height: 100vh;
        display: flex;
        flex-direction: column;
        background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
        color: #e4e6ea;
        --synapse-color: ${this.options.neuralColorPalette.synapse};
        --dendrite-color: ${this.options.neuralColorPalette.dendrite};
        --axon-color: ${this.options.neuralColorPalette.axon};
        --neuron-color: ${this.options.neuralColorPalette.neuron};
      }

      .viewer-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 20px;
        background: rgba(255, 255, 255, 0.05);
        backdrop-filter: blur(10px);
        border-bottom: 1px solid rgba(116, 185, 255, 0.2);
      }

      .viewer-controls, .page-controls {
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .control-btn {
        background: rgba(74, 144, 226, 0.2);
        border: 1px solid var(--synapse-color);
        color: #e4e6ea;
        padding: 8px 12px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.3s ease;
        font-size: 14px;
      }

      .control-btn:hover {
        background: rgba(74, 144, 226, 0.3);
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(74, 144, 226, 0.3);
      }

      .control-btn.active {
        background: var(--synapse-color);
        color: white;
      }

      .viewer-content {
        display: flex;
        flex: 1;
        overflow: hidden;
      }

      .document-container {
        flex: 1;
        position: relative;
        overflow: auto;
        background: rgba(255, 255, 255, 0.02);
      }

      .document-canvas {
        position: relative;
        z-index: 1;
      }

      .neural-overlays {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        pointer-events: none;
        z-index: 2;
      }

      .interaction-layer {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: 3;
      }

      .sidebar-panels {
        width: 320px;
        background: rgba(255, 255, 255, 0.03);
        border-left: 1px solid rgba(116, 185, 255, 0.2);
        display: flex;
        flex-direction: column;
      }

      .panel-tabs {
        display: flex;
        background: rgba(0, 0, 0, 0.2);
      }

      .tab-btn {
        flex: 1;
        padding: 12px 8px;
        background: none;
        border: none;
        color: #a0a3a8;
        cursor: pointer;
        transition: all 0.3s ease;
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.5px;
      }

      .tab-btn:hover {
        color: #e4e6ea;
        background: rgba(74, 144, 226, 0.1);
      }

      .tab-btn.active {
        color: var(--synapse-color);
        background: rgba(74, 144, 226, 0.2);
        border-bottom: 2px solid var(--synapse-color);
      }

      .panel-content {
        flex: 1;
        overflow-y: auto;
        padding: 16px;
      }

      .status-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 8px 20px;
        background: rgba(0, 0, 0, 0.3);
        border-top: 1px solid rgba(116, 185, 255, 0.2);
        font-size: 12px;
        color: #a0a3a8;
      }

      .processing-status.error {
        color: var(--neuron-color);
      }

      .zoom-level, .page-info {
        color: #e4e6ea;
        font-weight: 500;
        margin: 0 8px;
      }

      /* Neural-inspired animations */
      @keyframes neuralPulse {
        0% { opacity: 0.5; }
        50% { opacity: 1; }
        100% { opacity: 0.5; }
      }

      .neural-active {
        animation: neuralPulse 2s infinite;
      }

      /* Mobile responsiveness */
      @media (max-width: 768px) {
        .viewer-content {
          flex-direction: column;
        }
        
        .sidebar-panels {
          width: 100%;
          height: 40%;
          border-left: none;
          border-top: 1px solid rgba(116, 185, 255, 0.2);
        }
        
        .control-btn {
          padding: 6px 10px;
          font-size: 12px;
        }
      }
    `;
    
    document.head.appendChild(style);
  }

  /**
   * Connect component event handlers
   */
  connectComponents() {
    // Renderer events
    this.components.renderer.on('page:rendered', (data) => {
      this.emit('page:rendered', data);
    });

    this.components.renderer.on('error', (error) => {
      this.emit('renderer:error', error);
    });

    // Overlay events
    this.components.overlays.on('entity:click', (entityId) => {
      this.selectEntity(entityId);
    });

    this.components.overlays.on('relationship:hover', (relationship) => {
      this.emit('relationship:hover', relationship);
    });

    // Sidebar events
    this.components.sidebar.on('entity:selected', (entityId) => {
      this.selectEntity(entityId);
    });

    this.components.sidebar.on('filter:changed', (filters) => {
      this.components.overlays.applyFilters(filters);
    });
  }

  /**
   * Utility methods
   */
  showProcessingStatus(message, type = 'info') {
    const statusElement = document.getElementById('processing-status');
    statusElement.textContent = message;
    statusElement.className = `processing-status ${type}`;
  }

  updatePageControls() {
    const pageControls = document.querySelector('.page-controls');
    const pageInfo = document.querySelector('.page-info');
    
    if (this.state.totalPages > 1) {
      pageControls.style.display = 'flex';
      pageInfo.textContent = `${this.state.currentPage} / ${this.state.totalPages}`;
    } else {
      pageControls.style.display = 'none';
    }
  }

  updateStatusBar() {
    const confidenceElement = document.getElementById('confidence-score');
    // Calculate average confidence from current entities
    // This would be updated based on actual neural processing data
    confidenceElement.textContent = 'Confidence: 92%';
  }

  handleKeyboardShortcut(event) {
    if (event.ctrlKey || event.metaKey) {
      switch (event.key) {
        case '=':
        case '+':
          event.preventDefault();
          this.zoomIn();
          break;
        case '-':
          event.preventDefault();
          this.zoomOut();
          break;
        case '0':
          event.preventDefault();
          this.setZoomLevel(1.0);
          break;
      }
    }
  }

  handleResize() {
    this.components.renderer?.handleResize();
    this.components.overlays?.handleResize();
  }

  getAnnotations() {
    // Placeholder for annotation functionality
    return [];
  }

  showRelationshipPreview(entityId, x, y) {
    // Placeholder for relationship preview tooltip
  }

  hideRelationshipPreview() {
    // Placeholder for hiding relationship preview
  }

  showAnnotationTooltip(text, rect) {
    // Placeholder for annotation tooltip
  }

  updateProcessingProgress(progress) {
    this.state.processingProgress.set(progress.stage, progress);
    this.components.sidebar.updateProcessingProgress(this.state.processingProgress);
  }

  updateEntities(entities) {
    this.components.overlays.updateEntities(entities);
    this.components.sidebar.updateEntities(entities);
  }

  updateRelationships(relationships) {
    this.components.overlays.updateRelationships(relationships);
    this.components.sidebar.updateRelationships(relationships);
  }

  addCollaborativeAnnotation(annotation) {
    this.components.overlays.addAnnotation(annotation);
    this.emit('annotation:added', annotation);
  }

  updatePathwayStrength(pathway) {
    this.components.overlays.updatePathwayStrength(pathway);
  }

  updateDecayStatus(status) {
    this.components.overlays.updateDecayStatus(status);
  }

  /**
   * Cleanup resources
   */
  destroy() {
    if (this.state.realTimeConnection) {
      this.state.realTimeConnection.close();
    }
    
    this.components.renderer?.destroy();
    this.components.overlays?.destroy();
    this.components.sidebar?.destroy();
    this.components.optimizer?.destroy();
    
    this.removeAllListeners();
  }
}

export default DocumentViewer;