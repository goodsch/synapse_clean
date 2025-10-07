/**
 * NeuroGarden Reader - Integration with Editorial Reader
 * Modular integration that works with existing Editorial Reader design
 */

class NeuroGardenIntegration {
    constructor() {
        this.isIntegrated = false;
        this.originalReader = null;
        this.components = {};
        
        this.initialize();
    }

    initialize() {
        // Check if we're in the Editorial Reader context
        if (this.detectEditorialReader()) {
            this.integrateWithEditorialReader();
        } else {
            this.initializeStandalone();
        }
    }

    detectEditorialReader() {
        // Check for Editorial Reader specific elements
        return document.querySelector('.app-container') && 
               document.querySelector('.document-area') &&
               document.querySelector('.graph-panel');
    }

    integrateWithEditorialReader() {
        console.log('🔗 Integrating NeuroGarden with Editorial Reader');
        
        this.isIntegrated = true;
        this.enhanceExistingElements();
        this.addNeuroGardenFeatures();
        this.setupIntegrationBridge();
    }

    enhanceExistingElements() {
        // Enhance the existing top bar with NeuroGarden controls
        this.enhanceTopBar();
        
        // Enhance the document area with advanced features
        this.enhanceDocumentArea();
        
        // Enhance the graph panel with NeuroGarden visualization
        this.enhanceGraphPanel();
        
        // Add speed reading and focus mode overlays
        this.addReadingModeOverlays();
    }

    enhanceTopBar() {
        const topBar = document.querySelector('.top-bar-actions');
        if (!topBar) return;

        const neuroGardenActions = document.createElement('div');
        neuroGardenActions.className = 'neurogarden-actions';
        neuroGardenActions.innerHTML = `
            <button class="btn-icon neurogarden-btn" id="ng-speed-reading" title="Speed Reading Mode">
                ⚡
            </button>
            <button class="btn-icon neurogarden-btn" id="ng-focus-mode" title="Focus Mode">
                🎯
            </button>
            <button class="btn-icon neurogarden-btn" id="ng-ai-assistant" title="AI Research Assistant">
                🤖
            </button>
            <button class="btn-icon neurogarden-btn" id="ng-collaboration" title="Collaboration Tools">
                👥
            </button>
            <button class="btn-icon neurogarden-btn" id="ng-concept-map" title="Concept Map">
                🗺️
            </button>
        `;
        
        topBar.appendChild(neuroGardenActions);
        
        // Add NeuroGarden indicator
        const indicator = document.createElement('div');
        indicator.className = 'neurogarden-indicator';
        indicator.innerHTML = `
            <span class="ng-badge">NG</span>
            <span class="ng-tooltip">NeuroGarden Enhanced</span>
        `;
        topBar.appendChild(indicator);
        
        this.setupEnhancedControls();
    }

    enhanceDocumentArea() {
        const documentArea = document.querySelector('.document-area');
        if (!documentArea) return;

        // Add progress tracking overlay
        const progressOverlay = document.createElement('div');
        progressOverlay.className = 'ng-progress-overlay';
        progressOverlay.innerHTML = `
            <div class="reading-progress-bar">
                <div class="progress-fill" id="ng-reading-progress"></div>
            </div>
            <div class="reading-stats">
                <span id="ng-words-read">0</span> / <span id="ng-total-words">0</span> words
                <span class="reading-time" id="ng-reading-time">0 min</span>
                <span class="wpm-indicator" id="ng-wpm">0 WPM</span>
            </div>
        `;
        
        documentArea.insertBefore(progressOverlay, documentArea.firstChild);
        
        // Enhance document content with smart features
        this.enhanceDocumentContent();
    }

    enhanceDocumentContent() {
        const documentContent = document.querySelector('.document-content');
        if (!documentContent) return;

        // Add semantic highlighting
        this.addSemanticHighlighting(documentContent);
        
        // Add inline entity cards
        this.addInlineEntityCards(documentContent);
        
        // Add annotation layer
        this.addAnnotationLayer(documentContent);
        
        // Setup text selection for annotations
        this.setupTextSelectionHandlers(documentContent);
    }

    addSemanticHighlighting(content) {
        // Enhanced entity recognition beyond basic types
        const semanticPatterns = {
            'methodology': /\b(approach|method|technique|strategy|framework|model)\b/gi,
            'measurement': /\b(\d+(?:\.\d+)?%?|\d+(?:,\d{3})*(?:\.\d+)?)\s*(accuracy|efficiency|performance|improvement)\b/gi,
            'temporal': /\b(recent|current|future|ongoing|established|emerging)\b/gi,
            'evaluation': /\b(significant|remarkable|crucial|critical|important|key)\b/gi
        };

        let html = content.innerHTML;
        
        Object.entries(semanticPatterns).forEach(([category, pattern]) => {
            html = html.replace(pattern, (match) => {
                if (match.includes('<')) return match; // Skip already tagged content
                return `<span class="semantic-highlight semantic-${category}" title="${category}">${match}</span>`;
            });
        });
        
        content.innerHTML = html;
    }

    addInlineEntityCards(content) {
        // Enhance existing entity interactions
        content.querySelectorAll('.entity-person, .entity-location, .entity-organization, .entity-concept').forEach(entity => {
            entity.addEventListener('mouseenter', (e) => this.showInlineEntityCard(e));
            entity.addEventListener('mouseleave', () => this.hideInlineEntityCard());
            entity.addEventListener('click', (e) => this.handleEnhancedEntityClick(e));
        });
    }

    showInlineEntityCard(event) {
        const entity = event.target;
        const entityName = entity.textContent;
        const entityType = this.getEntityType(entity);
        
        // Remove existing cards
        document.querySelectorAll('.inline-entity-card').forEach(card => card.remove());
        
        const card = document.createElement('div');
        card.className = 'inline-entity-card';
        card.innerHTML = `
            <div class="entity-card-header">
                <span class="entity-card-name">${entityName}</span>
                <span class="entity-card-type ${entityType}">${entityType}</span>
            </div>
            <div class="entity-card-content">
                <div class="entity-description">
                    ${this.getEntityDescription(entityName, entityType)}
                </div>
                <div class="entity-connections">
                    <strong>Connections:</strong> ${this.getEntityConnections(entityName)}
                </div>
            </div>
            <div class="entity-card-actions">
                <button class="card-action" onclick="NeuroGardenIntegration.exploreEntity('${entityName}')">
                    Explore
                </button>
                <button class="card-action" onclick="NeuroGardenIntegration.addToGraph('${entityName}')">
                    Add to Graph
                </button>
            </div>
        `;
        
        // Position card
        const rect = entity.getBoundingClientRect();
        card.style.position = 'fixed';
        card.style.left = `${rect.left}px`;
        card.style.top = `${rect.bottom + 10}px`;
        card.style.zIndex = '1000';
        
        document.body.appendChild(card);
        
        // Auto-hide after 5 seconds
        setTimeout(() => {
            if (document.body.contains(card)) {
                card.remove();
            }
        }, 5000);
    }

    hideInlineEntityCard() {
        // Remove cards after a short delay to allow clicking
        setTimeout(() => {
            document.querySelectorAll('.inline-entity-card').forEach(card => {
                if (!card.matches(':hover')) {
                    card.remove();
                }
            });
        }, 100);
    }

    enhanceGraphPanel() {
        const graphPanel = document.querySelector('.graph-panel');
        if (!graphPanel) return;

        // Add NeuroGarden graph controls
        const graphHeader = graphPanel.querySelector('.graph-header');
        if (graphHeader) {
            const ngControls = document.createElement('div');
            ngControls.className = 'ng-graph-controls';
            ngControls.innerHTML = `
                <button class="graph-control ng-control" id="ng-3d-view" title="3D View">3D</button>
                <button class="graph-control ng-control" id="ng-time-travel" title="Time Travel">⏰</button>
                <button class="graph-control ng-control" id="ng-cluster-analysis" title="Cluster Analysis">🔍</button>
                <button class="graph-control ng-control" id="ng-export-graph" title="Export Graph">📤</button>
            `;
            graphHeader.appendChild(ngControls);
        }

        // Enhance graph canvas with additional layers
        this.enhanceGraphCanvas();
    }

    enhanceGraphCanvas() {
        const graphCanvas = document.querySelector('.graph-canvas');
        if (!graphCanvas) return;

        // Add concept clustering visualization
        const clusterOverlay = document.createElement('div');
        clusterOverlay.className = 'ng-cluster-overlay';
        clusterOverlay.innerHTML = `
            <div class="cluster-info">
                <h4>Concept Clusters</h4>
                <div class="cluster-list" id="ng-cluster-list">
                    <!-- Clusters will be populated here -->
                </div>
            </div>
        `;
        graphCanvas.appendChild(clusterOverlay);
        
        // Add temporal visualization controls
        const temporalControls = document.createElement('div');
        temporalControls.className = 'ng-temporal-controls';
        temporalControls.innerHTML = `
            <div class="time-slider-container">
                <label>Time Perspective:</label>
                <input type="range" id="ng-time-slider" min="0" max="100" value="100">
                <span class="time-label" id="ng-time-label">Present</span>
            </div>
        `;
        graphCanvas.appendChild(temporalControls);
    }

    addReadingModeOverlays() {
        const appContainer = document.querySelector('.app-container');
        if (!appContainer) return;

        // Speed Reading Overlay
        const speedReadingOverlay = document.createElement('div');
        speedReadingOverlay.className = 'ng-speed-reading-overlay hidden';
        speedReadingOverlay.id = 'ng-speed-reading-overlay';
        speedReadingOverlay.innerHTML = `
            <div class="speed-reading-container">
                <div class="speed-reading-display">
                    <div class="current-word" id="ng-current-word">Ready</div>
                    <div class="word-context" id="ng-word-context">Click play to start</div>
                </div>
                <div class="speed-controls">
                    <button id="ng-speed-slower">- 50</button>
                    <button id="ng-speed-play-pause" class="play-pause-btn">▶️</button>
                    <button id="ng-speed-faster">+ 50</button>
                    <div class="wpm-display">
                        <span id="ng-wpm-display">250</span> WPM
                    </div>
                </div>
                <div class="speed-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" id="ng-speed-progress"></div>
                    </div>
                    <div class="word-count">
                        <span id="ng-current-word-index">0</span> / <span id="ng-total-word-count">0</span>
                    </div>
                </div>
            </div>
            <button class="ng-close-overlay" onclick="NeuroGardenIntegration.closeSpeedReading()">×</button>
        `;
        appContainer.appendChild(speedReadingOverlay);

        // Focus Mode Overlay
        const focusModeOverlay = document.createElement('div');
        focusModeOverlay.className = 'ng-focus-mode-overlay hidden';
        focusModeOverlay.id = 'ng-focus-mode-overlay';
        focusModeOverlay.innerHTML = `
            <div class="focus-mode-container">
                <div class="focus-content">
                    <div class="focus-paragraph" id="ng-focus-paragraph">
                        Click on any paragraph to enter focus mode
                    </div>
                </div>
                <div class="focus-controls">
                    <button id="ng-focus-prev">← Previous</button>
                    <span class="focus-progress">
                        <span id="ng-current-para">1</span> of <span id="ng-total-paras">10</span>
                    </span>
                    <button id="ng-focus-next">Next →</button>
                </div>
                <div class="focus-settings">
                    <label>
                        <input type="checkbox" id="ng-auto-advance"> Auto-advance
                    </label>
                    <label>
                        Reading Speed: <span id="ng-focus-speed">5s</span>
                        <input type="range" id="ng-focus-speed-slider" min="2" max="15" value="5">
                    </label>
                </div>
            </div>
            <button class="ng-close-overlay" onclick="NeuroGardenIntegration.closeFocusMode()">×</button>
        `;
        appContainer.appendChild(focusModeOverlay);
    }

    setupEnhancedControls() {
        // Speed Reading
        document.getElementById('ng-speed-reading')?.addEventListener('click', () => {
            this.toggleSpeedReading();
        });

        // Focus Mode
        document.getElementById('ng-focus-mode')?.addEventListener('click', () => {
            this.toggleFocusMode();
        });

        // AI Assistant (integrate with existing or create new)
        document.getElementById('ng-ai-assistant')?.addEventListener('click', () => {
            this.toggleAIAssistant();
        });

        // Collaboration
        document.getElementById('ng-collaboration')?.addEventListener('click', () => {
            this.toggleCollaboration();
        });

        // Concept Map
        document.getElementById('ng-concept-map')?.addEventListener('click', () => {
            this.showConceptMap();
        });
    }

    setupIntegrationBridge() {
        // Create a bridge between Editorial Reader and NeuroGarden features
        window.NeuroGardenBridge = {
            // Editorial Reader integration points
            onDocumentChange: (doc) => this.handleDocumentChange(doc),
            onGraphUpdate: (graph) => this.handleGraphUpdate(graph),
            onEntityClick: (entity) => this.handleEntityClick(entity),
            
            // NeuroGarden feature access
            getReadingProgress: () => this.getReadingProgress(),
            getAnnotations: () => this.getAnnotations(),
            getConcepts: () => this.getConcepts(),
            
            // Shared state
            state: {
                isSpeedReading: false,
                isFocusMode: false,
                currentDocument: null,
                readingSession: null
            }
        };
    }

    toggleSpeedReading() {
        const overlay = document.getElementById('ng-speed-reading-overlay');
        const btn = document.getElementById('ng-speed-reading');
        
        if (overlay.classList.contains('hidden')) {
            this.startSpeedReading();
            overlay.classList.remove('hidden');
            btn.classList.add('active');
        } else {
            this.stopSpeedReading();
            overlay.classList.add('hidden');
            btn.classList.remove('active');
        }
    }

    startSpeedReading() {
        const content = document.querySelector('.document-text, .document-content');
        if (!content) return;

        const text = content.textContent;
        const words = text.split(/\s+/).filter(word => word.length > 0);
        
        this.speedReading = {
            words,
            currentIndex: 0,
            wpm: 250,
            isPlaying: false,
            interval: null
        };

        document.getElementById('ng-total-word-count').textContent = words.length;
        this.setupSpeedReadingControls();
        
        console.log('🚀 Speed Reading Mode activated');
    }

    setupSpeedReadingControls() {
        document.getElementById('ng-speed-play-pause')?.addEventListener('click', () => {
            this.toggleSpeedReadingPlayback();
        });

        document.getElementById('ng-speed-slower')?.addEventListener('click', () => {
            this.adjustSpeedReadingWPM(-50);
        });

        document.getElementById('ng-speed-faster')?.addEventListener('click', () => {
            this.adjustSpeedReadingWPM(50);
        });
    }

    toggleSpeedReadingPlayback() {
        const btn = document.getElementById('ng-speed-play-pause');
        
        if (this.speedReading.isPlaying) {
            this.pauseSpeedReading();
            btn.textContent = '▶️';
        } else {
            this.playSpeedReading();
            btn.textContent = '⏸️';
        }
    }

    playSpeedReading() {
        this.speedReading.isPlaying = true;
        const interval = 60000 / this.speedReading.wpm;
        
        this.speedReading.interval = setInterval(() => {
            this.showNextWord();
        }, interval);
    }

    pauseSpeedReading() {
        this.speedReading.isPlaying = false;
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
        }
    }

    showNextWord() {
        if (this.speedReading.currentIndex >= this.speedReading.words.length) {
            this.stopSpeedReading();
            return;
        }

        const currentWord = this.speedReading.words[this.speedReading.currentIndex];
        const context = this.speedReading.words.slice(
            Math.max(0, this.speedReading.currentIndex - 3),
            this.speedReading.currentIndex + 4
        ).join(' ');

        document.getElementById('ng-current-word').textContent = currentWord;
        document.getElementById('ng-word-context').textContent = context;
        document.getElementById('ng-current-word-index').textContent = this.speedReading.currentIndex + 1;

        const progress = (this.speedReading.currentIndex / this.speedReading.words.length) * 100;
        document.getElementById('ng-speed-progress').style.width = `${progress}%`;

        this.speedReading.currentIndex++;
    }

    stopSpeedReading() {
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
        }
        this.speedReading.isPlaying = false;
        document.getElementById('ng-speed-play-pause').textContent = '▶️';
    }

    toggleFocusMode() {
        const overlay = document.getElementById('ng-focus-mode-overlay');
        const btn = document.getElementById('ng-focus-mode');
        
        if (overlay.classList.contains('hidden')) {
            this.startFocusMode();
            overlay.classList.remove('hidden');
            btn.classList.add('active');
        } else {
            this.stopFocusMode();
            overlay.classList.add('hidden');
            btn.classList.remove('active');
        }
    }

    startFocusMode() {
        const content = document.querySelector('.document-text, .document-content');
        if (!content) return;

        const paragraphs = Array.from(content.querySelectorAll('p')).map(p => p.textContent.trim());
        
        this.focusMode = {
            paragraphs,
            currentIndex: 0,
            autoAdvance: false,
            speed: 5000
        };

        document.getElementById('ng-total-paras').textContent = paragraphs.length;
        this.showCurrentParagraph();
        this.setupFocusModeControls();
        
        console.log('🎯 Focus Mode activated');
    }

    showCurrentParagraph() {
        const paragraph = this.focusMode.paragraphs[this.focusMode.currentIndex];
        document.getElementById('ng-focus-paragraph').textContent = paragraph;
        document.getElementById('ng-current-para').textContent = this.focusMode.currentIndex + 1;

        // Highlight current paragraph in main document
        this.highlightCurrentParagraph();
    }

    highlightCurrentParagraph() {
        // Remove existing highlights
        document.querySelectorAll('.focus-highlighted').forEach(el => {
            el.classList.remove('focus-highlighted');
        });

        // Add highlight to current paragraph
        const paragraphs = document.querySelectorAll('.document-text p, .document-content p');
        if (paragraphs[this.focusMode.currentIndex]) {
            paragraphs[this.focusMode.currentIndex].classList.add('focus-highlighted');
        }
    }

    setupFocusModeControls() {
        document.getElementById('ng-focus-prev')?.addEventListener('click', () => {
            if (this.focusMode.currentIndex > 0) {
                this.focusMode.currentIndex--;
                this.showCurrentParagraph();
            }
        });

        document.getElementById('ng-focus-next')?.addEventListener('click', () => {
            if (this.focusMode.currentIndex < this.focusMode.paragraphs.length - 1) {
                this.focusMode.currentIndex++;
                this.showCurrentParagraph();
            }
        });

        document.getElementById('ng-auto-advance')?.addEventListener('change', (e) => {
            this.focusMode.autoAdvance = e.target.checked;
            if (this.focusMode.autoAdvance) {
                this.startAutoAdvance();
            } else {
                this.stopAutoAdvance();
            }
        });

        document.getElementById('ng-focus-speed-slider')?.addEventListener('input', (e) => {
            this.focusMode.speed = e.target.value * 1000;
            document.getElementById('ng-focus-speed').textContent = `${e.target.value}s`;
        });
    }

    // Additional integration methods...
    
    getEntityType(entity) {
        if (entity.classList.contains('entity-person')) return 'person';
        if (entity.classList.contains('entity-organization')) return 'organization';
        if (entity.classList.contains('entity-location')) return 'location';
        if (entity.classList.contains('entity-concept')) return 'concept';
        return 'unknown';
    }

    getEntityDescription(name, type) {
        const descriptions = {
            'Dr. Sarah Chen': 'Leading neuroscientist at MIT specializing in adaptive neural networks.',
            'MIT Neural Systems Lab': 'Premier research facility in computational neuroscience.',
            'adaptive plasticity': 'Neural networks\' ability to modify connections based on experience.',
            'hierarchical organization': 'Multi-layered structure for efficient information processing.'
        };
        return descriptions[name] || `${type} entity in the neural processing domain.`;
    }

    getEntityConnections(name) {
        const connections = {
            'Dr. Sarah Chen': '3 papers, 5 collaborators',
            'MIT Neural Systems Lab': '12 researchers, 8 projects',
            'adaptive plasticity': '4 related concepts, 7 applications'
        };
        return connections[name] || 'Multiple connections available';
    }

    // Static methods for global access
    static exploreEntity(entityName) {
        console.log('Exploring entity:', entityName);
        // Implementation for entity exploration
    }

    static addToGraph(entityName) {
        console.log('Adding to graph:', entityName);
        // Implementation for adding entity to graph
    }

    static closeSpeedReading() {
        const overlay = document.getElementById('ng-speed-reading-overlay');
        const btn = document.getElementById('ng-speed-reading');
        
        overlay.classList.add('hidden');
        btn.classList.remove('active');
        
        if (window.ngIntegration?.speedReading?.interval) {
            clearInterval(window.ngIntegration.speedReading.interval);
        }
    }

    static closeFocusMode() {
        const overlay = document.getElementById('ng-focus-mode-overlay');
        const btn = document.getElementById('ng-focus-mode');
        
        overlay.classList.add('hidden');
        btn.classList.remove('active');
        
        // Remove paragraph highlights
        document.querySelectorAll('.focus-highlighted').forEach(el => {
            el.classList.remove('focus-highlighted');
        });
    }
}

// CSS Styles for Integration
const integrationStyles = `
/* NeuroGarden Integration Styles */
.neurogarden-actions {
    display: flex;
    gap: var(--space-sm);
    align-items: center;
    margin-left: var(--space-md);
}

.neurogarden-btn {
    position: relative;
    transition: all 0.3s ease;
}

.neurogarden-btn:hover {
    transform: scale(1.1);
}

.neurogarden-btn.active {
    background: var(--color-accent);
    color: white;
    box-shadow: 0 0 10px rgba(217, 119, 6, 0.5);
}

.neurogarden-indicator {
    position: relative;
    margin-left: var(--space-md);
}

.ng-badge {
    background: linear-gradient(135deg, #8b5cf6, #06b6d4);
    color: white;
    padding: 0.25rem 0.5rem;
    border-radius: 12px;
    font-size: 0.7rem;
    font-weight: 600;
}

.ng-tooltip {
    position: absolute;
    top: 100%;
    right: 0;
    background: var(--color-bg-elevated);
    color: var(--color-text-primary);
    padding: 0.5rem;
    border-radius: 4px;
    font-size: 0.8rem;
    white-space: nowrap;
    opacity: 0;
    pointer-events: none;
    transition: opacity 0.3s ease;
    z-index: 1000;
}

.neurogarden-indicator:hover .ng-tooltip {
    opacity: 1;
}

.ng-progress-overlay {
    position: sticky;
    top: 0;
    background: var(--color-paper-warm);
    padding: var(--space-sm) var(--space-lg);
    border-bottom: 1px solid var(--color-annotation);
    z-index: 10;
}

.reading-progress-bar {
    height: 3px;
    background: var(--color-annotation);
    border-radius: 2px;
    overflow: hidden;
    margin-bottom: var(--space-sm);
}

.reading-stats {
    display: flex;
    justify-content: space-between;
    font-size: 0.8rem;
    color: var(--color-ink-lighter);
}

.semantic-highlight {
    position: relative;
    padding: 0.1em 0.2em;
    border-radius: 2px;
    transition: all 0.2s ease;
}

.semantic-methodology { background: rgba(139, 92, 246, 0.1); }
.semantic-measurement { background: rgba(16, 185, 129, 0.1); }
.semantic-temporal { background: rgba(245, 158, 11, 0.1); }
.semantic-evaluation { background: rgba(239, 68, 68, 0.1); }

.semantic-highlight:hover {
    background-opacity: 0.3;
    transform: translateY(-1px);
}

.inline-entity-card {
    background: var(--color-bg-elevated);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius-md);
    padding: var(--space-md);
    box-shadow: var(--shadow-lg);
    max-width: 300px;
    font-size: 0.9rem;
    animation: fadeInUp 0.3s ease;
}

.entity-card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--space-sm);
}

.entity-card-name {
    font-weight: 600;
    color: var(--color-text-primary);
}

.entity-card-type {
    font-size: 0.8rem;
    padding: 0.2em 0.5em;
    border-radius: 12px;
    color: white;
}

.entity-card-type.person { background: var(--color-entity-person); }
.entity-card-type.organization { background: var(--color-entity-organization); }
.entity-card-type.concept { background: var(--color-entity-concept); }
.entity-card-type.location { background: var(--color-entity-location); }

.entity-card-actions {
    display: flex;
    gap: var(--space-sm);
    margin-top: var(--space-md);
}

.card-action {
    padding: var(--space-xs) var(--space-md);
    background: var(--color-accent);
    color: white;
    border: none;
    border-radius: var(--radius-sm);
    font-size: 0.8rem;
    cursor: pointer;
    transition: all 0.2s ease;
}

.card-action:hover {
    background: var(--color-accent-light);
    transform: translateY(-1px);
}

.ng-speed-reading-overlay,
.ng-focus-mode-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background: rgba(0, 0, 0, 0.95);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2000;
    backdrop-filter: blur(5px);
}

.speed-reading-container,
.focus-mode-container {
    text-align: center;
    max-width: 800px;
    width: 90%;
}

.ng-current-word {
    font-size: 4rem;
    font-weight: 700;
    color: var(--color-accent);
    margin-bottom: var(--space-lg);
    text-shadow: 0 0 20px rgba(139, 92, 246, 0.5);
    min-height: 5rem;
    display: flex;
    align-items: center;
    justify-content: center;
}

.speed-controls {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-xl);
    margin: var(--space-xl) 0;
}

.speed-controls button {
    padding: var(--space-md) var(--space-lg);
    background: var(--color-bg-elevated);
    border: 2px solid var(--color-accent);
    border-radius: var(--radius-lg);
    color: var(--color-text-primary);
    font-size: 1.1rem;
    cursor: pointer;
    transition: all 0.3s ease;
}

.speed-controls button:hover {
    background: var(--color-accent);
    color: white;
    transform: scale(1.05);
}

.play-pause-btn {
    font-size: 2rem !important;
    border-radius: 50% !important;
    width: 80px;
    height: 80px;
}

.focus-highlighted {
    background: rgba(139, 92, 246, 0.1);
    border-left: 4px solid var(--color-accent);
    padding-left: var(--space-md);
    margin-left: calc(-1 * var(--space-md));
    transition: all 0.3s ease;
}

.ng-close-overlay {
    position: absolute;
    top: var(--space-lg);
    right: var(--space-lg);
    background: rgba(255, 255, 255, 0.1);
    border: 2px solid rgba(255, 255, 255, 0.3);
    color: white;
    width: 50px;
    height: 50px;
    border-radius: 50%;
    font-size: 1.5rem;
    cursor: pointer;
    transition: all 0.3s ease;
}

.ng-close-overlay:hover {
    background: rgba(255, 255, 255, 0.2);
    transform: scale(1.1);
}

@keyframes fadeInUp {
    from {
        opacity: 0;
        transform: translateY(20px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

/* Responsive adjustments */
@media (max-width: 768px) {
    .neurogarden-actions {
        flex-wrap: wrap;
        gap: var(--space-xs);
    }
    
    .ng-current-word {
        font-size: 2.5rem;
    }
    
    .speed-controls {
        flex-wrap: wrap;
        gap: var(--space-md);
    }
    
    .inline-entity-card {
        max-width: 90vw;
    }
}
`;

// Inject integration styles
const styleSheet = document.createElement('style');
styleSheet.textContent = integrationStyles;
document.head.appendChild(styleSheet);

// Initialize integration when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
    window.ngIntegration = new NeuroGardenIntegration();
});

// Export for global access
window.NeuroGardenIntegration = NeuroGardenIntegration;