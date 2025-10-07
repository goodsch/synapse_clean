/**
 * NeuroGarden Reader - Advanced Visualization Interface
 * Comprehensive reader with AI assistant, collaboration, and knowledge graph visualization
 */

class NeuroGardenReader {
    constructor() {
        this.currentDocument = null;
        this.annotations = new Map();
        this.knowledgeGraph = null;
        this.speedReading = {
            isActive: false,
            wpm: 250,
            currentWordIndex: 0,
            words: [],
            interval: null
        };
        this.focusMode = {
            isActive: false,
            currentParagraph: 0,
            paragraphs: []
        };
        this.readingProgress = {
            wordsRead: 0,
            totalWords: 0,
            startTime: null,
            sessionTime: 0
        };
        this.aiAssistant = {
            isActive: false,
            context: [],
            suggestions: []
        };
        this.collaboration = {
            isActive: false,
            users: [],
            sharedAnnotations: []
        };

        this.initializeEventListeners();
        this.loadSampleDocument();
    }

    initialize() {
        console.log('🧠 NeuroGarden Reader initialized');
        this.setupKnowledgeGraph();
        this.startProgressTracking();
        this.loadUserPreferences();
    }

    initializeEventListeners() {
        // Navigation buttons
        document.getElementById('sidebar-toggle')?.addEventListener('click', () => this.toggleSidebar());
        document.getElementById('reading-mode-toggle')?.addEventListener('click', () => this.toggleReadingMode());
        document.getElementById('ai-assistant-toggle')?.addEventListener('click', () => this.toggleAIAssistant());
        document.getElementById('collaboration-toggle')?.addEventListener('click', () => this.toggleCollaboration());

        // Document controls
        document.getElementById('speed-reading-toggle')?.addEventListener('click', () => this.toggleSpeedReading());
        document.getElementById('focus-mode-toggle')?.addEventListener('click', () => this.toggleFocusMode());
        document.getElementById('annotation-mode-toggle')?.addEventListener('click', () => this.toggleAnnotationMode());
        document.getElementById('graph-sync-toggle')?.addEventListener('click', () => this.toggleGraphSync());

        // Speed reading controls
        document.getElementById('speed-slower')?.addEventListener('click', () => this.adjustSpeedReading(-50));
        document.getElementById('speed-faster')?.addEventListener('click', () => this.adjustSpeedReading(50));
        document.getElementById('speed-play-pause')?.addEventListener('click', () => this.toggleSpeedReadingPlayback());

        // Focus mode controls
        document.getElementById('focus-prev')?.addEventListener('click', () => this.focusPreviousParagraph());
        document.getElementById('focus-next')?.addEventListener('click', () => this.focusNextParagraph());
        document.getElementById('focus-exit')?.addEventListener('click', () => this.exitFocusMode());

        // Graph controls
        document.getElementById('layout-force')?.addEventListener('click', () => this.setGraphLayout('force'));
        document.getElementById('layout-hierarchical')?.addEventListener('click', () => this.setGraphLayout('hierarchical'));
        document.getElementById('layout-circular')?.addEventListener('click', () => this.setGraphLayout('circular'));
        document.getElementById('fullscreen-graph')?.addEventListener('click', () => this.toggleFullscreenGraph());

        // AI Assistant
        document.getElementById('send-message')?.addEventListener('click', () => this.sendAIMessage());
        document.getElementById('chat-input')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                this.sendAIMessage();
            }
        });

        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const tab = e.target.dataset.tab;
                const container = e.target.closest('.ai-assistant-panel, .collaboration-panel');
                this.switchTab(container, tab);
            });
        });

        // Close buttons
        document.getElementById('close-ai-assistant')?.addEventListener('click', () => this.toggleAIAssistant());
        document.getElementById('close-collaboration')?.addEventListener('click', () => this.toggleCollaboration());

        // Search functionality
        document.getElementById('global-search')?.addEventListener('input', (e) => this.performSemanticSearch(e.target.value));

        // Document text selection and annotation
        document.addEventListener('mouseup', () => this.handleTextSelection());
        
        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => this.handleKeyboardShortcuts(e));

        // Scroll tracking for reading progress
        document.getElementById('document-content')?.addEventListener('scroll', () => this.updateReadingProgress());
    }

    loadSampleDocument() {
        const sampleContent = `
            <h2>Neural Processing in Biological-Inspired Systems</h2>
            
            <p>The architecture of <span class="entity entity-concept" data-entity="biological neural networks">biological neural networks</span> has long inspired computational models. In recent developments, we've seen a convergence between traditional approaches and <span class="entity entity-concept" data-entity="biomimetic processing patterns">biomimetic processing patterns</span> that leverage the inherent parallelism of neural structures.</p>

            <p>Understanding these systems requires examining three critical components: the <span class="entity entity-concept" data-entity="synaptic transmission mechanisms">synaptic transmission mechanisms</span>, the role of <span class="entity entity-concept" data-entity="neurotransmitter dynamics">neurotransmitter dynamics</span>, and the emergent properties that arise from network-level interactions. Each component contributes unique characteristics to the overall processing capability.</p>

            <p>Research by <span class="entity entity-person" data-entity="Dr. Sarah Chen">Dr. Sarah Chen</span> at <span class="entity entity-organization" data-entity="MIT Neural Systems Lab">MIT Neural Systems Lab</span> has demonstrated significant advances in replicating these biological mechanisms. Her work on <span class="entity entity-concept" data-entity="adaptive plasticity">adaptive plasticity</span> has achieved 78% biological accuracy, marking a significant milestone in the field.</p>

            <p>Recent studies conducted at <span class="entity entity-location" data-entity="Stanford University">Stanford University</span> have shown that <span class="entity entity-concept" data-entity="hierarchical organization">hierarchical organization</span> plays a crucial role in information processing efficiency. By structuring neural pathways in layers of increasing abstraction, biological systems achieve remarkable pattern recognition capabilities while maintaining energy efficiency.</p>

            <p>The <span class="entity entity-organization" data-entity="Neural Computing Consortium">Neural Computing Consortium</span> has made significant progress in implementing these principles in artificial systems. Their latest research focuses on <span class="entity entity-concept" data-entity="energy-efficient processing">energy-efficient processing</span> and <span class="entity entity-concept" data-entity="real-time adaptation">real-time adaptation</span> mechanisms.</p>

            <p>One of the most challenging aspects of this research is replicating the <span class="entity entity-concept" data-entity="temporal dynamics">temporal dynamics</span> observed in biological neural networks. Unlike static computational models, biological systems exhibit complex temporal patterns that are essential for proper functioning.</p>

            <p>Future directions in this field include the development of <span class="entity entity-concept" data-entity="neuromorphic hardware">neuromorphic hardware</span> that can more closely mimic the physical properties of biological neurons. Research teams at <span class="entity entity-location" data-entity="Tokyo Institute of Technology">Tokyo Institute of Technology</span> and <span class="entity entity-location" data-entity="ETH Zurich">ETH Zurich</span> are leading these efforts.</p>
        `;

        const documentContent = document.getElementById('document-content');
        if (documentContent) {
            documentContent.innerHTML = sampleContent;
            this.setupEntityInteractions();
            this.calculateTotalWords();
            this.extractParagraphs();
        }
    }

    setupEntityInteractions() {
        document.querySelectorAll('.entity').forEach(entity => {
            entity.addEventListener('mouseenter', (e) => this.showEntityTooltip(e));
            entity.addEventListener('mouseleave', () => this.hideEntityTooltip());
            entity.addEventListener('click', (e) => this.handleEntityClick(e));
        });
    }

    showEntityTooltip(event) {
        const tooltip = document.getElementById('entity-tooltip');
        const entity = event.target;
        const entityName = entity.dataset.entity;
        const entityType = entity.className.match(/entity-(\w+)/)?.[1] || 'unknown';
        
        const tooltipContent = tooltip.querySelector('.tooltip-content');
        tooltipContent.querySelector('.entity-name').textContent = entityName;
        tooltipContent.querySelector('.entity-type').textContent = entityType;
        
        // Add mock entity information
        const descriptions = {
            'Dr. Sarah Chen': 'Leading neuroscientist at MIT specializing in adaptive neural networks and biomimetic processing systems.',
            'MIT Neural Systems Lab': 'Premier research facility focusing on computational neuroscience and neural engineering.',
            'biological neural networks': 'Complex networks of interconnected neurons that process information in living organisms.',
            'adaptive plasticity': 'The ability of neural connections to strengthen or weaken over time based on experience.',
            'hierarchical organization': 'Multi-layered structure that enables efficient information processing and pattern recognition.'
        };
        
        const description = descriptions[entityName] || `${entityType} entity with connections to related concepts in the knowledge graph.`;
        tooltipContent.querySelector('.entity-description').textContent = description;
        
        // Position tooltip
        const rect = entity.getBoundingClientRect();
        tooltip.style.left = `${rect.left + window.scrollX}px`;
        tooltip.style.top = `${rect.bottom + window.scrollY + 10}px`;
        tooltip.classList.remove('hidden');
    }

    hideEntityTooltip() {
        document.getElementById('entity-tooltip').classList.add('hidden');
    }

    handleEntityClick(event) {
        const entity = event.target;
        const entityName = entity.dataset.entity;
        const entityType = entity.className.match(/entity-(\w+)/)?.[1];
        
        // Highlight in knowledge graph
        this.highlightEntityInGraph(entityName, entityType);
        
        // Add to AI context
        this.addToAIContext(`User clicked on ${entityType}: ${entityName}`);
        
        console.log(`Entity clicked: ${entityType} - ${entityName}`);
    }

    setupKnowledgeGraph() {
        const container = document.getElementById('knowledge-graph');
        if (!container) return;

        // Sample graph data
        const nodes = new vis.DataSet([
            {id: 1, label: 'Current Document', group: 'document', color: '#8b5cf6'},
            {id: 2, label: 'Dr. Sarah Chen', group: 'person', color: '#ef4444'},
            {id: 3, label: 'MIT Neural Systems Lab', group: 'organization', color: '#10b981'},
            {id: 4, label: 'Adaptive Plasticity', group: 'concept', color: '#f59e0b'},
            {id: 5, label: 'Stanford University', group: 'location', color: '#06b6d4'},
            {id: 6, label: 'Neural Computing Consortium', group: 'organization', color: '#10b981'},
            {id: 7, label: 'Hierarchical Organization', group: 'concept', color: '#f59e0b'},
            {id: 8, label: 'Biomimetic Processing', group: 'concept', color: '#f59e0b'},
            {id: 9, label: 'Tokyo Institute of Technology', group: 'location', color: '#06b6d4'},
            {id: 10, label: 'ETH Zurich', group: 'location', color: '#06b6d4'}
        ]);

        const edges = new vis.DataSet([
            {from: 1, to: 2, label: 'mentions'},
            {from: 1, to: 3, label: 'references'},
            {from: 1, to: 4, label: 'discusses'},
            {from: 1, to: 5, label: 'cites'},
            {from: 2, to: 3, label: 'works at'},
            {from: 2, to: 4, label: 'researches'},
            {from: 4, to: 7, label: 'relates to'},
            {from: 7, to: 8, label: 'enables'},
            {from: 6, to: 8, label: 'develops'},
            {from: 9, to: 10, label: 'collaborates with'}
        ]);

        const data = { nodes, edges };

        const options = {
            groups: {
                person: { color: { background: '#ef4444' }, font: { color: 'white' } },
                organization: { color: { background: '#10b981' }, font: { color: 'white' } },
                concept: { color: { background: '#f59e0b' }, font: { color: 'white' } },
                location: { color: { background: '#06b6d4' }, font: { color: 'white' } },
                document: { color: { background: '#8b5cf6' }, font: { color: 'white' } }
            },
            layout: {
                hierarchical: {
                    enabled: true,
                    direction: 'UD',
                    sortMethod: 'directed'
                }
            },
            physics: {
                hierarchicalRepulsion: {
                    centralGravity: 0.0,
                    springLength: 100,
                    springConstant: 0.01,
                    nodeDistance: 120,
                    damping: 0.09
                }
            },
            interaction: {
                dragNodes: true,
                dragView: true,
                zoomView: true
            }
        };

        this.knowledgeGraph = new vis.Network(container, data, options);

        // Graph event listeners
        this.knowledgeGraph.on('click', (params) => {
            if (params.nodes.length > 0) {
                const nodeId = params.nodes[0];
                const node = nodes.get(nodeId);
                this.handleGraphNodeClick(node);
            }
        });
    }

    handleGraphNodeClick(node) {
        console.log('Graph node clicked:', node.label);
        
        // Update AI context
        this.addToAIContext(`User explored: ${node.label} in knowledge graph`);
        
        // Highlight related entities in document
        this.highlightRelatedEntities(node.label);
        
        // Show related documents
        this.showRelatedDocuments(node.label);
    }

    highlightEntityInGraph(entityName, entityType) {
        if (!this.knowledgeGraph) return;
        
        // Find matching node and highlight
        const nodes = this.knowledgeGraph.body.data.nodes;
        nodes.forEach(node => {
            if (node.label.toLowerCase().includes(entityName.toLowerCase())) {
                this.knowledgeGraph.selectNodes([node.id]);
                this.knowledgeGraph.focus(node.id, { scale: 1.5, animation: true });
            }
        });
    }

    toggleSidebar() {
        const sidebar = document.getElementById('sidebar');
        sidebar.classList.toggle('hidden');
    }

    toggleReadingMode() {
        const btn = document.getElementById('reading-mode-toggle');
        const graphPane = document.getElementById('graph-pane');
        
        btn.classList.toggle('active');
        graphPane.classList.toggle('hidden');
    }

    toggleAIAssistant() {
        const panel = document.getElementById('ai-assistant');
        panel.classList.toggle('hidden');
        
        if (!panel.classList.contains('hidden')) {
            this.initializeAIAssistant();
        }
    }

    toggleCollaboration() {
        const panel = document.getElementById('collaboration-panel');
        panel.classList.toggle('hidden');
        
        if (!panel.classList.contains('hidden')) {
            this.initializeCollaboration();
        }
    }

    toggleSpeedReading() {
        const overlay = document.getElementById('speed-reading-overlay');
        const btn = document.getElementById('speed-reading-toggle');
        
        if (this.speedReading.isActive) {
            this.stopSpeedReading();
        } else {
            this.startSpeedReading();
        }
        
        btn.classList.toggle('active');
        overlay.classList.toggle('hidden');
    }

    startSpeedReading() {
        this.speedReading.isActive = true;
        const content = document.getElementById('document-content').textContent;
        this.speedReading.words = content.split(/\s+/).filter(word => word.length > 0);
        this.speedReading.currentWordIndex = 0;
        
        this.updateSpeedReadingDisplay();
        this.speedReading.interval = setInterval(() => {
            this.nextSpeedReadingWord();
        }, 60000 / this.speedReading.wpm);
    }

    stopSpeedReading() {
        this.speedReading.isActive = false;
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
            this.speedReading.interval = null;
        }
    }

    nextSpeedReadingWord() {
        if (this.speedReading.currentWordIndex >= this.speedReading.words.length) {
            this.stopSpeedReading();
            return;
        }
        
        this.speedReading.currentWordIndex++;
        this.updateSpeedReadingDisplay();
    }

    updateSpeedReadingDisplay() {
        const currentWord = this.speedReading.words[this.speedReading.currentWordIndex];
        const context = this.speedReading.words.slice(
            Math.max(0, this.speedReading.currentWordIndex - 3),
            this.speedReading.currentWordIndex + 4
        ).join(' ');
        
        document.getElementById('current-word').textContent = currentWord || '';
        document.getElementById('word-context').textContent = context;
    }

    adjustSpeedReading(change) {
        this.speedReading.wpm = Math.max(50, Math.min(1000, this.speedReading.wpm + change));
        document.getElementById('wpm-display').textContent = `${this.speedReading.wpm} WPM`;
        
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
            this.speedReading.interval = setInterval(() => {
                this.nextSpeedReadingWord();
            }, 60000 / this.speedReading.wpm);
        }
    }

    toggleSpeedReadingPlayback() {
        const btn = document.getElementById('speed-play-pause');
        
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
            this.speedReading.interval = null;
            btn.textContent = '▶️';
        } else {
            this.speedReading.interval = setInterval(() => {
                this.nextSpeedReadingWord();
            }, 60000 / this.speedReading.wpm);
            btn.textContent = '⏸️';
        }
    }

    toggleFocusMode() {
        const overlay = document.getElementById('focus-mode-overlay');
        const btn = document.getElementById('focus-mode-toggle');
        
        if (this.focusMode.isActive) {
            this.exitFocusMode();
        } else {
            this.enterFocusMode();
        }
        
        btn.classList.toggle('active');
        overlay.classList.toggle('hidden');
    }

    enterFocusMode() {
        this.focusMode.isActive = true;
        this.extractParagraphs();
        this.focusMode.currentParagraph = 0;
        this.updateFocusDisplay();
    }

    exitFocusMode() {
        this.focusMode.isActive = false;
        document.getElementById('focus-mode-overlay').classList.add('hidden');
        document.getElementById('focus-mode-toggle').classList.remove('active');
    }

    extractParagraphs() {
        const content = document.getElementById('document-content');
        const paragraphs = Array.from(content.querySelectorAll('p')).map(p => p.textContent);
        this.focusMode.paragraphs = paragraphs;
    }

    updateFocusDisplay() {
        const paragraph = this.focusMode.paragraphs[this.focusMode.currentParagraph];
        const progress = `${this.focusMode.currentParagraph + 1} of ${this.focusMode.paragraphs.length}`;
        
        document.getElementById('focus-paragraph').textContent = paragraph || '';
        document.getElementById('focus-progress').textContent = progress;
    }

    focusPreviousParagraph() {
        if (this.focusMode.currentParagraph > 0) {
            this.focusMode.currentParagraph--;
            this.updateFocusDisplay();
        }
    }

    focusNextParagraph() {
        if (this.focusMode.currentParagraph < this.focusMode.paragraphs.length - 1) {
            this.focusMode.currentParagraph++;
            this.updateFocusDisplay();
        }
    }

    calculateTotalWords() {
        const content = document.getElementById('document-content').textContent;
        this.readingProgress.totalWords = content.split(/\s+/).filter(word => word.length > 0).length;
        document.getElementById('total-words').textContent = this.readingProgress.totalWords;
    }

    updateReadingProgress() {
        const container = document.getElementById('document-content');
        const scrollTop = container.scrollTop;
        const scrollHeight = container.scrollHeight - container.clientHeight;
        const progress = scrollHeight > 0 ? scrollTop / scrollHeight : 0;
        
        this.readingProgress.wordsRead = Math.floor(this.readingProgress.totalWords * progress);
        
        document.getElementById('reading-progress').style.width = `${progress * 100}%`;
        document.getElementById('words-read').textContent = this.readingProgress.wordsRead;
    }

    startProgressTracking() {
        this.readingProgress.startTime = Date.now();
        setInterval(() => {
            this.readingProgress.sessionTime = Date.now() - this.readingProgress.startTime;
        }, 1000);
    }

    initializeAIAssistant() {
        if (this.aiAssistant.isActive) return;
        
        this.aiAssistant.isActive = true;
        
        // Add welcome message if none exists
        const messagesContainer = document.getElementById('chat-messages');
        if (messagesContainer.children.length <= 1) {
            this.addAIMessage("I'm ready to help you understand this document about neural processing. What would you like to know?");
            
            // Generate some sample insights
            this.generateSampleInsights();
        }
    }

    sendAIMessage() {
        const input = document.getElementById('chat-input');
        const message = input.value.trim();
        
        if (!message) return;
        
        this.addUserMessage(message);
        input.value = '';
        
        // Simulate AI response
        setTimeout(() => {
            const response = this.generateAIResponse(message);
            this.addAIMessage(response);
        }, 1000);
    }

    addUserMessage(message) {
        const container = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'user-message';
        messageDiv.innerHTML = `
            <div class="message-avatar">👤</div>
            <div class="message-content">${message}</div>
        `;
        container.appendChild(messageDiv);
        container.scrollTop = container.scrollHeight;
    }

    addAIMessage(message) {
        const container = document.getElementById('chat-messages');
        const messageDiv = document.createElement('div');
        messageDiv.className = 'assistant-message';
        messageDiv.innerHTML = `
            <div class="message-avatar">🤖</div>
            <div class="message-content">${message}</div>
        `;
        container.appendChild(messageDiv);
        container.scrollTop = container.scrollHeight;
    }

    generateAIResponse(userMessage) {
        const responses = {
            'summary': "This document explores neural processing in biological-inspired systems, focusing on three key areas: synaptic transmission mechanisms, neurotransmitter dynamics, and emergent network properties. Dr. Sarah Chen's research at MIT has achieved 78% biological accuracy in adaptive plasticity simulation.",
            'sarah chen': "Dr. Sarah Chen is a leading neuroscientist at MIT Neural Systems Lab. Her groundbreaking work on adaptive plasticity has achieved 78% biological accuracy, which is a significant milestone in the field of computational neuroscience.",
            'adaptive plasticity': "Adaptive plasticity refers to the brain's ability to modify neural connections based on experience. It's crucial for learning and memory formation. Dr. Chen's research has made significant progress in replicating this mechanism artificially.",
            'applications': "These biological-inspired systems have applications in AI, robotics, prosthetics, and brain-computer interfaces. The energy efficiency of biological neural networks makes them particularly interesting for sustainable computing.",
            'challenges': "Key challenges include replicating temporal dynamics, achieving real-time adaptation, and maintaining energy efficiency. The complex interplay between different neural mechanisms is difficult to model accurately."
        };
        
        const lowerMessage = userMessage.toLowerCase();
        for (const [key, response] of Object.entries(responses)) {
            if (lowerMessage.includes(key)) {
                return response;
            }
        }
        
        return "That's an interesting question about neural processing systems. Based on the document, I can help you understand the relationships between biological neural networks and computational models. What specific aspect would you like to explore further?";
    }

    generateSampleInsights() {
        const insights = [
            {
                title: "Research Breakthrough",
                content: "Dr. Sarah Chen's work represents a 23% improvement over previous adaptive plasticity simulations, suggesting significant progress in biological accuracy.",
                confidence: 0.89,
                type: "achievement"
            },
            {
                title: "Cross-Institution Collaboration",
                content: "The document references work from MIT, Stanford, Tokyo Institute of Technology, and ETH Zurich, indicating strong international collaboration in this field.",
                confidence: 0.95,
                type: "network"
            },
            {
                title: "Technical Focus",
                content: "Three critical components are emphasized: synaptic transmission, neurotransmitter dynamics, and network-level interactions - suggesting a systems-level approach.",
                confidence: 0.92,
                type: "methodology"
            }
        ];
        
        const container = document.getElementById('insights-list');
        if (container) {
            container.innerHTML = insights.map(insight => `
                <div class="insight-item">
                    <div class="insight-header">
                        <h4>${insight.title}</h4>
                        <span class="confidence">${Math.round(insight.confidence * 100)}%</span>
                    </div>
                    <p>${insight.content}</p>
                    <span class="insight-type">${insight.type}</span>
                </div>
            `).join('');
        }
    }

    switchTab(container, tabName) {
        // Update tab buttons
        container.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tab === tabName);
        });
        
        // Update tab content
        container.querySelectorAll('.tab-content').forEach(content => {
            content.classList.toggle('active', content.id === `${tabName}-tab`);
        });
    }

    performSemanticSearch(query) {
        if (!query || query.length < 2) return;
        
        // Simulate semantic search results
        console.log('Performing semantic search for:', query);
        
        // This would integrate with a real semantic search service
        const results = this.mockSemanticSearch(query);
        this.displaySearchResults(results);
    }

    mockSemanticSearch(query) {
        const documents = [
            { title: "Neural Network Architecture Patterns", relevance: 0.92 },
            { title: "Biomimetic Processing Systems", relevance: 0.88 },
            { title: "Synaptic Transmission Mechanisms", relevance: 0.85 },
            { title: "Adaptive Learning Algorithms", relevance: 0.82 }
        ];
        
        return documents.filter(doc => doc.relevance > 0.7);
    }

    addToAIContext(context) {
        this.aiAssistant.context.push({
            timestamp: Date.now(),
            content: context
        });
        
        // Keep context limited to last 10 items
        if (this.aiAssistant.context.length > 10) {
            this.aiAssistant.context = this.aiAssistant.context.slice(-10);
        }
    }

    handleTextSelection() {
        const selection = window.getSelection();
        if (selection.rangeCount > 0 && !selection.isCollapsed) {
            const selectedText = selection.toString().trim();
            if (selectedText.length > 0) {
                this.showAnnotationOptions(selectedText, selection.getRangeAt(0));
            }
        }
    }

    showAnnotationOptions(text, range) {
        // This could show a tooltip or modal for annotation options
        console.log('Text selected for annotation:', text);
        
        // Store selection for potential annotation
        this.selectedText = { text, range };
    }

    handleKeyboardShortcuts(event) {
        // Ctrl/Cmd + K: Global search
        if ((event.ctrlKey || event.metaKey) && event.key === 'k') {
            event.preventDefault();
            document.getElementById('global-search').focus();
        }
        
        // Ctrl/Cmd + /: Toggle AI assistant
        if ((event.ctrlKey || event.metaKey) && event.key === '/') {
            event.preventDefault();
            this.toggleAIAssistant();
        }
        
        // Ctrl/Cmd + Shift + F: Toggle focus mode
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === 'F') {
            event.preventDefault();
            this.toggleFocusMode();
        }
        
        // Escape: Close overlays
        if (event.key === 'Escape') {
            if (this.speedReading.isActive) this.toggleSpeedReading();
            if (this.focusMode.isActive) this.exitFocusMode();
            
            // Close panels
            document.getElementById('ai-assistant').classList.add('hidden');
            document.getElementById('collaboration-panel').classList.add('hidden');
        }
    }

    setGraphLayout(layoutType) {
        if (!this.knowledgeGraph) return;
        
        // Update active button
        document.querySelectorAll('.graph-control').forEach(btn => {
            btn.classList.toggle('active', btn.id === `layout-${layoutType}`);
        });
        
        const options = {
            layout: {},
            physics: {}
        };
        
        switch (layoutType) {
            case 'force':
                options.layout.randomSeed = 2;
                options.physics.enabled = true;
                break;
            case 'hierarchical':
                options.layout.hierarchical = {
                    enabled: true,
                    direction: 'UD',
                    sortMethod: 'directed'
                };
                break;
            case 'circular':
                options.layout.randomSeed = 3;
                break;
        }
        
        this.knowledgeGraph.setOptions(options);
    }

    loadUserPreferences() {
        // Load user preferences from localStorage or server
        const prefs = JSON.parse(localStorage.getItem('neurogarden-preferences') || '{}');
        
        if (prefs.readingSpeed) {
            this.speedReading.wpm = prefs.readingSpeed;
        }
        
        if (prefs.theme) {
            document.body.classList.add(`theme-${prefs.theme}`);
        }
    }

    saveUserPreferences() {
        const prefs = {
            readingSpeed: this.speedReading.wpm,
            theme: 'dark', // Default theme
            lastPosition: this.readingProgress.wordsRead / this.readingProgress.totalWords
        };
        
        localStorage.setItem('neurogarden-preferences', JSON.stringify(prefs));
    }

    // Additional utility methods would go here...
    
    destroy() {
        // Cleanup method
        if (this.speedReading.interval) {
            clearInterval(this.speedReading.interval);
        }
        
        if (this.knowledgeGraph) {
            this.knowledgeGraph.destroy();
        }
        
        this.saveUserPreferences();
    }
}

// Initialize the application
window.NeuroGardenReader = NeuroGardenReader;

// Auto-save preferences on page unload
window.addEventListener('beforeunload', () => {
    if (window.readerApp) {
        window.readerApp.saveUserPreferences();
    }
});