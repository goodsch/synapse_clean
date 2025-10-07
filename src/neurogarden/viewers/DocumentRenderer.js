/**
 * Document Renderer - Handles PDF, EPUB, and text rendering
 * Supports zoom, pan, and lazy loading for large documents
 */

import EventEmitter from 'events';

export class DocumentRenderer extends EventEmitter {
  constructor(container, options = {}) {
    super();
    
    this.container = container;
    this.options = {
      lazyLoading: true,
      maxZoomLevel: 3.0,
      minZoomLevel: 0.5,
      chunkSize: 1000, // Characters per chunk for text documents
      renderBuffer: 2, // Pages to render before/after current view
      ...options
    };

    this.state = {
      currentDocument: null,
      currentPage: 1,
      zoomLevel: 1.0,
      renderedPages: new Map(),
      visibleBounds: { top: 0, bottom: 0, left: 0, right: 0 },
      isDragging: false,
      dragStart: { x: 0, y: 0 },
      panOffset: { x: 0, y: 0 }
    };

    this.init();
  }

  init() {
    this.setupContainer();
    this.setupEventListeners();
  }

  setupContainer() {
    this.container.className = 'document-renderer';
    this.container.innerHTML = `
      <div class="document-viewport" id="viewport">
        <div class="document-content" id="content"></div>
        <div class="loading-indicator" id="loading" style="display: none;">
          <div class="neural-spinner"></div>
          <span>Processing document...</span>
        </div>
      </div>
    `;

    // Apply renderer-specific styles
    this.applyStyles();
  }

  setupEventListeners() {
    const viewport = document.getElementById('viewport');
    
    // Mouse wheel zoom
    viewport.addEventListener('wheel', (e) => this.handleWheel(e), { passive: false });
    
    // Pan functionality
    viewport.addEventListener('mousedown', (e) => this.handleMouseDown(e));
    viewport.addEventListener('mousemove', (e) => this.handleMouseMove(e));
    viewport.addEventListener('mouseup', (e) => this.handleMouseUp(e));
    viewport.addEventListener('mouseleave', (e) => this.handleMouseUp(e));
    
    // Touch events for mobile
    viewport.addEventListener('touchstart', (e) => this.handleTouchStart(e));
    viewport.addEventListener('touchmove', (e) => this.handleTouchMove(e));
    viewport.addEventListener('touchend', (e) => this.handleTouchEnd(e));
    
    // Scroll events for lazy loading
    viewport.addEventListener('scroll', () => this.handleScroll());
    
    // Resize handling
    window.addEventListener('resize', () => this.handleResize());
  }

  /**
   * Render a document
   */
  async render(document, page = 1) {
    try {
      this.state.currentDocument = document;
      this.state.currentPage = page;
      this.showLoading(true);

      // Clear previous content
      this.clearContent();

      // Render based on document type
      switch (document.type) {
        case 'pdf':
          await this.renderPDF(document, page);
          break;
        case 'epub':
          await this.renderEPUB(document, page);
          break;
        case 'text':
        case 'markdown':
          await this.renderText(document);
          break;
        default:
          throw new Error(`Unsupported document type: ${document.type}`);
      }

      this.showLoading(false);
      this.emit('page:rendered', { document, page });

    } catch (error) {
      this.showLoading(false);
      this.showError(`Failed to render document: ${error.message}`);
      this.emit('error', error);
    }
  }

  /**
   * Render PDF document
   */
  async renderPDF(document, page) {
    if (typeof window.pdfjsLib === 'undefined') {
      // Dynamically load PDF.js if not available
      await this.loadPDFJS();
    }

    const loadingTask = pdfjsLib.getDocument({
      url: document.url,
      cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
      cMapPacked: true
    });

    const pdf = await loadingTask.promise;
    const pdfPage = await pdf.getPage(page);

    // Calculate scale based on container width and zoom
    const viewport = pdfPage.getViewport({ scale: 1.0 });
    const containerWidth = this.container.clientWidth;
    const scale = (containerWidth / viewport.width) * this.state.zoomLevel * 0.9; // 0.9 for padding

    const scaledViewport = pdfPage.getViewport({ scale });

    // Create canvas for rendering
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = scaledViewport.height;
    canvas.width = scaledViewport.width;

    // Add canvas to content
    const content = document.getElementById('content');
    content.appendChild(canvas);

    // Render PDF page
    const renderContext = {
      canvasContext: context,
      viewport: scaledViewport
    };

    await pdfPage.render(renderContext).promise;

    // Extract text content for overlays
    const textContent = await pdfPage.getTextContent();
    this.extractTextPositions(textContent, scaledViewport);

    // Store rendered page
    this.state.renderedPages.set(page, {
      canvas,
      viewport: scaledViewport,
      textContent
    });

    // Lazy load adjacent pages if enabled
    if (this.options.lazyLoading) {
      this.preloadAdjacentPages(pdf, page);
    }
  }

  /**
   * Render EPUB document
   */
  async renderEPUB(document, page) {
    if (typeof ePub === 'undefined') {
      await this.loadEpubJS();
    }

    const book = ePub(document.url);
    const rendition = book.renderTo(document.getElementById('content'), {
      width: '100%',
      height: '100%',
      flow: 'paginated'
    });

    // Navigate to specific page/chapter
    if (page > 1) {
      const location = await book.locations.cfiFromPercentage((page - 1) / document.totalPages);
      await rendition.display(location);
    } else {
      await rendition.display();
    }

    // Apply zoom
    rendition.themes.fontSize(`${this.state.zoomLevel * 100}%`);

    // Extract text for neural processing
    const contents = await rendition.getContents();
    this.extractEPUBText(contents);

    this.emit('epub:rendered', { book, rendition, page });
  }

  /**
   * Render text/markdown document
   */
  async renderText(document) {
    const content = document.content || await this.fetchDocumentContent(document.url);
    const contentDiv = document.getElementById('content');

    if (document.type === 'markdown') {
      // Convert markdown to HTML (simple implementation)
      const htmlContent = this.markdownToHTML(content);
      contentDiv.innerHTML = htmlContent;
    } else {
      // Render as plain text with syntax highlighting if applicable
      const preElement = document.createElement('pre');
      preElement.textContent = content;
      preElement.className = 'text-content';
      contentDiv.appendChild(preElement);
    }

    // Apply zoom to text content
    contentDiv.style.fontSize = `${this.state.zoomLevel}em`;

    // Extract text positions for overlays
    this.extractTextElementPositions(contentDiv);
  }

  /**
   * Set zoom level and re-render if necessary
   */
  setZoom(zoomLevel) {
    this.state.zoomLevel = zoomLevel;

    if (this.state.currentDocument) {
      // Re-render current page with new zoom
      this.render(this.state.currentDocument, this.state.currentPage);
    }
  }

  /**
   * Handle mouse wheel for zooming
   */
  handleWheel(event) {
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      
      const delta = event.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.max(
        this.options.minZoomLevel,
        Math.min(this.options.maxZoomLevel, this.state.zoomLevel * delta)
      );
      
      if (newZoom !== this.state.zoomLevel) {
        this.setZoom(newZoom);
        this.emit('zoom:changed', newZoom);
      }
    }
  }

  /**
   * Handle mouse down for panning
   */
  handleMouseDown(event) {
    if (event.button === 0) { // Left mouse button
      this.state.isDragging = true;
      this.state.dragStart.x = event.clientX - this.state.panOffset.x;
      this.state.dragStart.y = event.clientY - this.state.panOffset.y;
      event.preventDefault();
    }
  }

  /**
   * Handle mouse move for panning
   */
  handleMouseMove(event) {
    if (this.state.isDragging) {
      this.state.panOffset.x = event.clientX - this.state.dragStart.x;
      this.state.panOffset.y = event.clientY - this.state.dragStart.y;
      
      const content = document.getElementById('content');
      content.style.transform = `translate(${this.state.panOffset.x}px, ${this.state.panOffset.y}px)`;
      
      event.preventDefault();
    }
  }

  /**
   * Handle mouse up to stop panning
   */
  handleMouseUp(event) {
    this.state.isDragging = false;
  }

  /**
   * Handle touch events for mobile panning and zooming
   */
  handleTouchStart(event) {
    if (event.touches.length === 1) {
      // Single touch - start panning
      const touch = event.touches[0];
      this.state.isDragging = true;
      this.state.dragStart.x = touch.clientX - this.state.panOffset.x;
      this.state.dragStart.y = touch.clientY - this.state.panOffset.y;
    }
    event.preventDefault();
  }

  handleTouchMove(event) {
    if (event.touches.length === 1 && this.state.isDragging) {
      // Single touch - panning
      const touch = event.touches[0];
      this.state.panOffset.x = touch.clientX - this.state.dragStart.x;
      this.state.panOffset.y = touch.clientY - this.state.dragStart.y;
      
      const content = document.getElementById('content');
      content.style.transform = `translate(${this.state.panOffset.x}px, ${this.state.panOffset.y}px)`;
    } else if (event.touches.length === 2) {
      // Pinch zoom (simplified implementation)
      event.preventDefault();
    }
  }

  handleTouchEnd(event) {
    this.state.isDragging = false;
  }

  /**
   * Handle scroll for lazy loading
   */
  handleScroll() {
    if (this.options.lazyLoading && this.state.currentDocument?.type === 'pdf') {
      this.updateVisibleBounds();
      this.checkLazyLoad();
    }
  }

  /**
   * Handle window resize
   */
  handleResize() {
    if (this.state.currentDocument) {
      // Re-render to fit new container size
      setTimeout(() => {
        this.render(this.state.currentDocument, this.state.currentPage);
      }, 100);
    }
  }

  /**
   * Utility methods
   */
  showLoading(show) {
    const loading = document.getElementById('loading');
    loading.style.display = show ? 'flex' : 'none';
  }

  clearContent() {
    const content = document.getElementById('content');
    content.innerHTML = '';
    this.state.renderedPages.clear();
    this.state.panOffset = { x: 0, y: 0 };
    content.style.transform = '';
  }

  showError(message) {
    const content = document.getElementById('content');
    content.innerHTML = `
      <div class="error-message">
        <div class="error-icon">⚠️</div>
        <div class="error-text">${message}</div>
      </div>
    `;
  }

  async loadPDFJS() {
    // Load PDF.js library dynamically
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
    document.head.appendChild(script);
    
    return new Promise((resolve) => {
      script.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 
          'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
        resolve();
      };
    });
  }

  async loadEpubJS() {
    // Load Epub.js library dynamically
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/epubjs@0.3.93/dist/epub.min.js';
    document.head.appendChild(script);
    
    return new Promise((resolve) => {
      script.onload = resolve;
    });
  }

  async fetchDocumentContent(url) {
    const response = await fetch(url);
    return await response.text();
  }

  markdownToHTML(markdown) {
    // Simple markdown to HTML conversion
    return markdown
      .replace(/^### (.*$)/gim, '<h3>$1</h3>')
      .replace(/^## (.*$)/gim, '<h2>$1</h2>')
      .replace(/^# (.*$)/gim, '<h1>$1</h1>')
      .replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>')
      .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
      .replace(/\*(.*)\*/gim, '<em>$1</em>')
      .replace(/\`(.*)\`/gim, '<code>$1</code>')
      .replace(/\n$/gim, '<br>');
  }

  extractTextPositions(textContent, viewport) {
    // Extract text positions for neural overlay rendering
    const textItems = textContent.items;
    const positions = [];

    textItems.forEach((item, index) => {
      const transform = item.transform;
      const x = transform[4];
      const y = viewport.height - transform[5]; // Flip Y coordinate
      
      positions.push({
        text: item.str,
        x: x,
        y: y,
        width: item.width,
        height: item.height,
        fontName: item.fontName,
        fontSize: Math.abs(transform[0])
      });
    });

    this.emit('text:extracted', positions);
    return positions;
  }

  extractEPUBText(contents) {
    // Extract text from EPUB contents for neural processing
    const textContent = contents.map(content => content.textContent || '').join(' ');
    this.emit('text:extracted', textContent);
    return textContent;
  }

  extractTextElementPositions(container) {
    // Extract positions of text elements in HTML content
    const walker = document.createTreeWalker(
      container,
      NodeFilter.SHOW_TEXT,
      null,
      false
    );

    const positions = [];
    let node;

    while (node = walker.nextNode()) {
      if (node.textContent.trim()) {
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        const containerRect = container.getBoundingClientRect();

        positions.push({
          text: node.textContent,
          x: rect.left - containerRect.left,
          y: rect.top - containerRect.top,
          width: rect.width,
          height: rect.height,
          element: node.parentElement
        });
      }
    }

    this.emit('text:extracted', positions);
    return positions;
  }

  preloadAdjacentPages(pdf, currentPage) {
    // Preload pages within render buffer
    const startPage = Math.max(1, currentPage - this.options.renderBuffer);
    const endPage = Math.min(pdf.numPages, currentPage + this.options.renderBuffer);

    for (let page = startPage; page <= endPage; page++) {
      if (page !== currentPage && !this.state.renderedPages.has(page)) {
        this.renderPageToCache(pdf, page);
      }
    }
  }

  async renderPageToCache(pdf, pageNum) {
    try {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 0.5 }); // Lower scale for cache
      
      const canvas = document.createElement('canvas');
      const context = canvas.getContext('2d');
      canvas.height = viewport.height;
      canvas.width = viewport.width;

      await page.render({
        canvasContext: context,
        viewport: viewport
      }).promise;

      this.state.renderedPages.set(pageNum, {
        canvas,
        viewport,
        cached: true
      });

    } catch (error) {
      console.error(`Failed to cache page ${pageNum}:`, error);
    }
  }

  updateVisibleBounds() {
    const viewport = document.getElementById('viewport');
    const rect = viewport.getBoundingClientRect();
    
    this.state.visibleBounds = {
      top: viewport.scrollTop,
      bottom: viewport.scrollTop + rect.height,
      left: viewport.scrollLeft,
      right: viewport.scrollLeft + rect.width
    };
  }

  checkLazyLoad() {
    // Check if we need to load more content based on scroll position
    const viewport = document.getElementById('viewport');
    const scrollRatio = viewport.scrollTop / (viewport.scrollHeight - viewport.clientHeight);
    
    if (scrollRatio > 0.8) {
      this.emit('lazy:load:next');
    } else if (scrollRatio < 0.2) {
      this.emit('lazy:load:previous');
    }
  }

  applyStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .document-renderer {
        width: 100%;
        height: 100%;
        position: relative;
        overflow: hidden;
      }

      .document-viewport {
        width: 100%;
        height: 100%;
        overflow: auto;
        cursor: grab;
        position: relative;
      }

      .document-viewport:active {
        cursor: grabbing;
      }

      .document-content {
        position: relative;
        transition: transform 0.1s ease-out;
      }

      .document-content canvas {
        display: block;
        margin: 20px auto;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        border: 1px solid rgba(116, 185, 255, 0.2);
        border-radius: 4px;
      }

      .text-content {
        padding: 20px;
        line-height: 1.6;
        color: #e4e6ea;
        background: rgba(255, 255, 255, 0.02);
        border-radius: 8px;
        margin: 20px;
        white-space: pre-wrap;
        font-family: 'JetBrains Mono', 'Fira Code', monospace;
      }

      .loading-indicator {
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 16px;
        color: #74b9ff;
        font-size: 14px;
        z-index: 10;
      }

      .neural-spinner {
        width: 40px;
        height: 40px;
        border: 3px solid rgba(116, 185, 255, 0.2);
        border-top: 3px solid #74b9ff;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      }

      @keyframes spin {
        0% { transform: rotate(0deg); }
        100% { transform: rotate(360deg); }
      }

      .error-message {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 200px;
        color: #ff6b6b;
        font-size: 16px;
      }

      .error-icon {
        font-size: 48px;
        margin-bottom: 16px;
      }

      /* Text selection styling */
      ::selection {
        background: rgba(74, 144, 226, 0.3);
        color: white;
      }

      ::-moz-selection {
        background: rgba(74, 144, 226, 0.3);
        color: white;
      }

      /* Scrollbar styling */
      .document-viewport::-webkit-scrollbar {
        width: 8px;
        height: 8px;
      }

      .document-viewport::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.05);
      }

      .document-viewport::-webkit-scrollbar-thumb {
        background: rgba(116, 185, 255, 0.3);
        border-radius: 4px;
      }

      .document-viewport::-webkit-scrollbar-thumb:hover {
        background: rgba(116, 185, 255, 0.5);
      }
    `;
    
    document.head.appendChild(style);
  }

  destroy() {
    this.clearContent();
    this.removeAllListeners();
  }
}

export default DocumentRenderer;