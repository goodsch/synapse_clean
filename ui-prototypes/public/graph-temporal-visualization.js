/**
 * Graph Temporal Visualization - Time-based Graph Evolution and Analysis
 * Shows how the knowledge graph changes over time with animations and temporal controls
 */

class GraphTemporalVisualization {
    constructor(graphInstance, options = {}) {
        this.graph = graphInstance;
        this.options = {
            enableTimeTravel: options.enableTimeTravel !== false,
            animationDuration: options.animationDuration || 1000,
            playbackSpeed: options.playbackSpeed || 1000, // ms between frames
            maxHistoryFrames: options.maxHistoryFrames || 100,
            showTimeline: options.showTimeline !== false,
            enableNodeLifecycle: options.enableNodeLifecycle !== false,
            enableLinkEvolution: options.enableLinkEvolution !== false,
            confidenceDecay: options.confidenceDecay !== false,
            decayRate: options.decayRate || 0.1,
            ...options
        };
        
        // Temporal data structures
        this.timelineFrames = [];
        this.currentFrame = 0;
        this.isPlaying = false;
        this.playbackTimer = null;
        this.frameIndex = 0;
        
        // Temporal node/link tracking
        this.nodeHistory = new Map(); // nodeId -> [{timestamp, state, action}]
        this.linkHistory = new Map(); // linkId -> [{timestamp, state, action}]
        this.globalTimestamp = 0;
        
        // Animation state
        this.animatingToFrame = false;
        this.pendingAnimations = [];
        
        // Decay simulation
        this.decayTimer = null;
        this.lastDecayTime = Date.now();
        
        this.init();
    }

    init() {
        this.setupTemporalUI();
        this.setupEventListeners();
        this.initializeTimeline();
        
        if (this.options.confidenceDecay) {
            this.startDecaySimulation();
        }
        
        console.log('⏰ Graph Temporal Visualization initialized');
    }

    setupTemporalUI() {
        // Create temporal controls panel
        const panel = document.createElement('div');
        panel.id = 'temporal-panel';
        panel.className = 'temporal-panel';
        panel.innerHTML = `
            <div class="temporal-header">
                <h3>⏰ Temporal Controls</h3>
                <button class="collapse-btn" onclick="this.closest('.temporal-panel').classList.toggle('collapsed')">−</button>
            </div>
            <div class="temporal-content">
                <div class="timeline-container">
                    <div class="timeline-track" id="timeline-track">
                        <div class="timeline-progress" id="timeline-progress"></div>
                        <div class="timeline-handle" id="timeline-handle"></div>
                    </div>
                    <div class="timeline-labels">
                        <span class="timeline-start">Start</span>
                        <span class="timeline-current" id="timeline-current">Frame 0</span>
                        <span class="timeline-end">Current</span>
                    </div>
                </div>
                
                <div class="playback-controls">
                    <button class="control-btn" id="play-pause-btn" onclick="temporalViz.togglePlayback()">
                        <span class="play-icon">▶</span>
                        <span class="pause-icon" style="display: none;">⏸</span>
                    </button>
                    <button class="control-btn" onclick="temporalViz.previousFrame()">⏮</button>
                    <button class="control-btn" onclick="temporalViz.nextFrame()">⏭</button>
                    <button class="control-btn" onclick="temporalViz.goToStart()">⏪</button>
                    <button class="control-btn" onclick="temporalViz.goToEnd()">⏩</button>
                </div>
                
                <div class="speed-control">
                    <label>Playback Speed</label>
                    <div class="speed-slider-container">
                        <input type="range" id="speed-slider" min="100" max="3000" value="1000" 
                               onchange="temporalViz.setPlaybackSpeed(this.value)">
                        <span id="speed-value">1.0x</span>
                    </div>
                </div>
                
                <div class="temporal-stats">
                    <div class="stat-row">
                        <span class="stat-label">Total Frames:</span>
                        <span class="stat-value" id="total-frames">0</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-label">Current Frame:</span>
                        <span class="stat-value" id="current-frame-display">0</span>
                    </div>
                    <div class="stat-row">
                        <span class="stat-label">Timeline:</span>
                        <span class="stat-value" id="timeline-duration">0s</span>
                    </div>
                </div>
                
                <div class="temporal-features">
                    <div class="feature-group">
                        <h4>Temporal Analysis</h4>
                        <button class="feature-btn" onclick="temporalViz.analyzeGrowthPatterns()">
                            📈 Growth Patterns
                        </button>
                        <button class="feature-btn" onclick="temporalViz.findTemporalClusters()">
                            🎯 Temporal Clusters
                        </button>
                        <button class="feature-btn" onclick="temporalViz.exportTimelapseData()">
                            💾 Export Timelapse
                        </button>
                    </div>
                    
                    <div class="feature-group">
                        <h4>Decay Simulation</h4>
                        <div class="checkbox-group">
                            <input type="checkbox" id="enable-decay" onchange="temporalViz.toggleDecay(this.checked)">
                            <label for="enable-decay">Enable Confidence Decay</label>
                        </div>
                        <div class="slider-group">
                            <label>Decay Rate</label>
                            <input type="range" id="decay-rate" min="0.01" max="0.5" step="0.01" value="0.1" 
                                   onchange="temporalViz.setDecayRate(this.value)">
                            <span id="decay-rate-value">0.1</span>
                        </div>
                    </div>
                </div>
                
                <div class="frame-info" id="frame-info">
                    <h4>Frame Information</h4>
                    <div class="frame-details" id="frame-details">
                        No frame selected
                    </div>
                </div>
            </div>
        `;

        // Add styles
        const styles = document.createElement('style');
        styles.textContent = `
            .temporal-panel {
                position: fixed;
                bottom: 20px;
                left: 20px;
                width: 350px;
                max-height: 500px;
                background: rgba(15, 15, 35, 0.95);
                border: 1px solid #333;
                border-radius: 8px;
                color: #a5b4fc;
                font-family: Inter, sans-serif;
                z-index: 1000;
                backdrop-filter: blur(10px);
                overflow-y: auto;
            }

            .temporal-panel.collapsed .temporal-content {
                display: none;
            }

            .temporal-header {
                padding: 1rem;
                border-bottom: 1px solid #333;
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: rgba(139, 92, 246, 0.1);
            }

            .temporal-header h3 {
                margin: 0;
                color: #8b5cf6;
                font-size: 1.1rem;
            }

            .collapse-btn {
                background: none;
                border: none;
                color: #8b5cf6;
                font-size: 1.2rem;
                cursor: pointer;
                padding: 0;
                width: 20px;
                height: 20px;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .temporal-content {
                padding: 1rem;
            }

            .timeline-container {
                margin-bottom: 1.5rem;
            }

            .timeline-track {
                position: relative;
                height: 8px;
                background: rgba(107, 114, 128, 0.3);
                border-radius: 4px;
                margin-bottom: 0.5rem;
                cursor: pointer;
            }

            .timeline-progress {
                position: absolute;
                top: 0;
                left: 0;
                height: 100%;
                background: linear-gradient(90deg, #8b5cf6, #06b6d4);
                border-radius: 4px;
                transition: width 0.3s ease;
            }

            .timeline-handle {
                position: absolute;
                top: -4px;
                width: 16px;
                height: 16px;
                background: #8b5cf6;
                border: 2px solid white;
                border-radius: 50%;
                cursor: grab;
                transition: left 0.3s ease;
                transform: translateX(-50%);
            }

            .timeline-handle:active {
                cursor: grabbing;
            }

            .timeline-labels {
                display: flex;
                justify-content: space-between;
                font-size: 0.75rem;
                color: #6b7280;
            }

            .timeline-current {
                color: #8b5cf6;
                font-weight: 600;
            }

            .playback-controls {
                display: flex;
                gap: 0.5rem;
                justify-content: center;
                margin-bottom: 1rem;
            }

            .control-btn {
                background: rgba(139, 92, 246, 0.2);
                border: 1px solid #8b5cf6;
                color: #8b5cf6;
                padding: 0.5rem;
                border-radius: 4px;
                cursor: pointer;
                transition: all 0.3s ease;
                font-size: 0.9rem;
                min-width: 40px;
                display: flex;
                align-items: center;
                justify-content: center;
            }

            .control-btn:hover {
                background: rgba(139, 92, 246, 0.4);
            }

            .control-btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .speed-control {
                margin-bottom: 1rem;
            }

            .speed-control label {
                display: block;
                margin-bottom: 0.5rem;
                color: #a5b4fc;
                font-size: 0.9rem;
            }

            .speed-slider-container {
                display: flex;
                align-items: center;
                gap: 1rem;
            }

            .speed-slider-container input[type="range"] {
                flex: 1;
            }

            #speed-value {
                color: #8b5cf6;
                font-weight: 600;
                min-width: 40px;
            }

            .temporal-stats {
                margin-bottom: 1.5rem;
                padding: 1rem;
                background: rgba(0, 0, 0, 0.3);
                border-radius: 4px;
            }

            .stat-row {
                display: flex;
                justify-content: space-between;
                margin-bottom: 0.5rem;
            }

            .stat-row:last-child {
                margin-bottom: 0;
            }

            .stat-label {
                color: #6b7280;
                font-size: 0.85rem;
            }

            .stat-value {
                color: #8b5cf6;
                font-weight: 600;
                font-size: 0.85rem;
            }

            .temporal-features {
                margin-bottom: 1.5rem;
            }

            .feature-group {
                margin-bottom: 1rem;
                padding-bottom: 1rem;
                border-bottom: 1px solid rgba(139, 92, 246, 0.2);
            }

            .feature-group:last-child {
                border-bottom: none;
            }

            .feature-group h4 {
                color: #d97706;
                margin-bottom: 0.75rem;
                font-size: 0.95rem;
            }

            .feature-btn {
                background: rgba(217, 119, 6, 0.1);
                border: 1px solid #d97706;
                color: #d97706;
                padding: 0.4rem 0.8rem;
                border-radius: 4px;
                cursor: pointer;
                transition: all 0.3s ease;
                font-size: 0.8rem;
                margin-right: 0.5rem;
                margin-bottom: 0.5rem;
                display: inline-block;
            }

            .feature-btn:hover {
                background: rgba(217, 119, 6, 0.3);
            }

            .checkbox-group {
                display: flex;
                align-items: center;
                gap: 0.5rem;
                margin-bottom: 0.75rem;
            }

            .checkbox-group input[type="checkbox"] {
                accent-color: #8b5cf6;
            }

            .checkbox-group label {
                font-size: 0.85rem;
                color: #a5b4fc;
            }

            .slider-group {
                display: flex;
                align-items: center;
                gap: 0.75rem;
            }

            .slider-group label {
                font-size: 0.85rem;
                color: #a5b4fc;
                min-width: 70px;
            }

            .slider-group input[type="range"] {
                flex: 1;
            }

            .slider-group span {
                color: #8b5cf6;
                font-weight: 600;
                min-width: 40px;
                font-size: 0.85rem;
            }

            .frame-info {
                background: rgba(0, 0, 0, 0.3);
                border-radius: 4px;
                padding: 1rem;
            }

            .frame-info h4 {
                color: #d97706;
                margin-bottom: 0.75rem;
                font-size: 0.95rem;
            }

            .frame-details {
                font-size: 0.85rem;
                color: #6b7280;
                max-height: 100px;
                overflow-y: auto;
            }

            .temporal-analysis-results {
                position: fixed;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                width: 500px;
                max-height: 400px;
                background: rgba(15, 15, 35, 0.98);
                border: 1px solid #333;
                border-radius: 8px;
                padding: 1.5rem;
                z-index: 1001;
                overflow-y: auto;
                backdrop-filter: blur(10px);
            }

            .analysis-result-item {
                padding: 0.75rem;
                margin-bottom: 0.75rem;
                background: rgba(139, 92, 246, 0.1);
                border-left: 3px solid #8b5cf6;
                border-radius: 4px;
            }

            .analysis-title {
                font-weight: 600;
                color: #a5b4fc;
                margin-bottom: 0.5rem;
            }

            .analysis-content {
                font-size: 0.85rem;
                color: #6b7280;
            }

            @media (max-width: 1024px) {
                .temporal-panel {
                    width: 300px;
                    bottom: 10px;
                    left: 10px;
                }
            }
        `;

        if (!document.head.querySelector('#temporal-styles')) {
            styles.id = 'temporal-styles';
            document.head.appendChild(styles);
        }

        document.body.appendChild(panel);
    }

    setupEventListeners() {
        // Timeline click handling
        const timelineTrack = document.getElementById('timeline-track');
        if (timelineTrack) {
            timelineTrack.addEventListener('click', (e) => {
                const rect = timelineTrack.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const percentage = x / rect.width;
                const targetFrame = Math.floor(percentage * this.timelineFrames.length);
                this.goToFrame(Math.max(0, Math.min(targetFrame, this.timelineFrames.length - 1)));
            });
        }

        // Timeline handle dragging
        const handle = document.getElementById('timeline-handle');
        if (handle) {
            let isDragging = false;
            
            handle.addEventListener('mousedown', (e) => {
                isDragging = true;
                e.preventDefault();
            });
            
            document.addEventListener('mousemove', (e) => {
                if (!isDragging) return;
                
                const rect = timelineTrack.getBoundingClientRect();
                const x = Math.max(0, Math.min(e.clientX - rect.left, rect.width));
                const percentage = x / rect.width;
                const targetFrame = Math.floor(percentage * this.timelineFrames.length);
                
                if (targetFrame !== this.currentFrame) {
                    this.goToFrame(Math.max(0, Math.min(targetFrame, this.timelineFrames.length - 1)));
                }
            });
            
            document.addEventListener('mouseup', () => {
                isDragging = false;
            });
        }

        // Listen for graph changes
        this.graph.container.addEventListener('nodeAdded', (e) => {
            this.recordFrame('node_added', e.detail);
        });

        this.graph.container.addEventListener('nodeUpdated', (e) => {
            this.recordFrame('node_updated', e.detail);
        });

        this.graph.container.addEventListener('nodeDeleted', (e) => {
            this.recordFrame('node_deleted', e.detail);
        });

        this.graph.container.addEventListener('linkAdded', (e) => {
            this.recordFrame('link_added', e.detail);
        });

        this.graph.container.addEventListener('linkDeleted', (e) => {
            this.recordFrame('link_deleted', e.detail);
        });
    }

    initializeTimeline() {
        // Create initial frame
        this.recordFrame('init', {
            nodes: Array.from(this.graph.nodes.values()),
            links: Array.from(this.graph.links.values())
        });
        
        this.updateTimelineUI();
    }

    recordFrame(action, data) {
        const timestamp = Date.now();
        this.globalTimestamp = timestamp;
        
        // Create frame snapshot
        const frame = {
            id: this.frameIndex++,
            timestamp,
            action,
            data,
            nodeCount: this.graph.nodes.size,
            linkCount: this.graph.links.size,
            graphState: this.captureGraphState()
        };
        
        this.timelineFrames.push(frame);
        
        // Limit frame history
        if (this.timelineFrames.length > this.options.maxHistoryFrames) {
            this.timelineFrames.shift();
        }
        
        // Update current frame to latest
        this.currentFrame = this.timelineFrames.length - 1;
        
        // Record individual node/link history
        this.recordNodeLinkHistory(action, data, timestamp);
        
        this.updateTimelineUI();
        this.updateFrameInfo();
    }

    captureGraphState() {
        return {
            nodes: new Map(this.graph.nodes),
            links: new Map(this.graph.links),
            layout: this.graph.currentLayout
        };
    }

    recordNodeLinkHistory(action, data, timestamp) {
        if (action.startsWith('node_')) {
            if (!this.nodeHistory.has(data.id)) {
                this.nodeHistory.set(data.id, []);
            }
            this.nodeHistory.get(data.id).push({
                timestamp,
                action,
                state: { ...data }
            });
        } else if (action.startsWith('link_')) {
            if (!this.linkHistory.has(data.id)) {
                this.linkHistory.set(data.id, []);
            }
            this.linkHistory.get(data.id).push({
                timestamp,
                action,
                state: { ...data }
            });
        }
    }

    // Playback controls
    togglePlayback() {
        if (this.isPlaying) {
            this.stopPlayback();
        } else {
            this.startPlayback();
        }
    }

    startPlayback() {
        if (this.timelineFrames.length <= 1) return;
        
        this.isPlaying = true;
        this.updatePlaybackButton();
        
        this.playbackTimer = setInterval(() => {
            if (this.currentFrame < this.timelineFrames.length - 1) {
                this.nextFrame();
            } else {
                this.stopPlayback();
            }
        }, this.options.playbackSpeed);
    }

    stopPlayback() {
        this.isPlaying = false;
        if (this.playbackTimer) {
            clearInterval(this.playbackTimer);
            this.playbackTimer = null;
        }
        this.updatePlaybackButton();
    }

    updatePlaybackButton() {
        const playIcon = document.querySelector('.play-icon');
        const pauseIcon = document.querySelector('.pause-icon');
        
        if (playIcon && pauseIcon) {
            if (this.isPlaying) {
                playIcon.style.display = 'none';
                pauseIcon.style.display = 'inline';
            } else {
                playIcon.style.display = 'inline';
                pauseIcon.style.display = 'none';
            }
        }
    }

    nextFrame() {
        if (this.currentFrame < this.timelineFrames.length - 1) {
            this.goToFrame(this.currentFrame + 1);
        }
    }

    previousFrame() {
        if (this.currentFrame > 0) {
            this.goToFrame(this.currentFrame - 1);
        }
    }

    goToStart() {
        this.goToFrame(0);
    }

    goToEnd() {
        this.goToFrame(this.timelineFrames.length - 1);
    }

    goToFrame(frameIndex) {
        if (frameIndex < 0 || frameIndex >= this.timelineFrames.length) return;
        if (frameIndex === this.currentFrame) return;
        
        this.currentFrame = frameIndex;
        const frame = this.timelineFrames[frameIndex];
        
        // Apply frame state to graph
        this.applyFrameState(frame);
        
        // Update UI
        this.updateTimelineUI();
        this.updateFrameInfo();
        
        // Animate transition
        this.animateFrameTransition(frame);
    }

    applyFrameState(frame) {
        if (!frame.graphState) return;
        
        // Temporarily disable physics for smooth transition
        const wasPhysicsEnabled = this.graph.options.enablePhysics;
        this.graph.options.enablePhysics = false;
        
        // Apply node states
        this.graph.nodes.clear();
        frame.graphState.nodes.forEach((node, id) => {
            this.graph.nodes.set(id, { ...node });
        });
        
        // Apply link states
        this.graph.links.clear();
        frame.graphState.links.forEach((link, id) => {
            this.graph.links.set(id, { ...link });
        });
        
        // Update visual elements
        this.graph.updateSimulation();
        
        // Restore physics after a delay
        setTimeout(() => {
            this.graph.options.enablePhysics = wasPhysicsEnabled;
            if (wasPhysicsEnabled) {
                this.graph.simulation.alpha(0.3).restart();
            }
        }, this.options.animationDuration);
    }

    animateFrameTransition(frame) {
        // Highlight changes in this frame
        if (frame.action === 'node_added' && frame.data.id) {
            this.highlightNode(frame.data.id, 'added');
        } else if (frame.action === 'node_deleted' && frame.data.id) {
            // Show deletion animation
            this.showDeletionAnimation(frame.data);
        } else if (frame.action === 'link_added' && frame.data.id) {
            this.highlightLink(frame.data.id, 'added');
        }
    }

    highlightNode(nodeId, action) {
        const nodeElement = this.graph.nodeLayer.select(`[data-id="${nodeId}"]`);
        if (nodeElement.empty()) return;
        
        const color = action === 'added' ? '#10b981' : '#ef4444';
        
        nodeElement.select('circle')
            .transition()
            .duration(this.options.animationDuration / 2)
            .attr('stroke', color)
            .attr('stroke-width', 6)
            .transition()
            .duration(this.options.animationDuration / 2)
            .attr('stroke', '#fff')
            .attr('stroke-width', 2);
    }

    highlightLink(linkId, action) {
        const linkElement = this.graph.linkLayer.select(`[data-id="${linkId}"]`);
        if (linkElement.empty()) return;
        
        const color = action === 'added' ? '#10b981' : '#ef4444';
        
        linkElement.select('line')
            .transition()
            .duration(this.options.animationDuration / 2)
            .attr('stroke', color)
            .attr('stroke-width', 6)
            .transition()
            .duration(this.options.animationDuration / 2)
            .attr('stroke', '#a78bfa')
            .attr('stroke-width', 2);
    }

    showDeletionAnimation(data) {
        // Create temporary element to show deletion
        const tempElement = this.graph.overlayLayer
            .append('circle')
            .attr('cx', data.x || 0)
            .attr('cy', data.y || 0)
            .attr('r', data.radius || 10)
            .attr('fill', 'none')
            .attr('stroke', '#ef4444')
            .attr('stroke-width', 3);
        
        tempElement
            .transition()
            .duration(this.options.animationDuration)
            .attr('r', (data.radius || 10) * 3)
            .attr('stroke-opacity', 0)
            .remove();
    }

    // Timeline UI updates
    updateTimelineUI() {
        const progress = document.getElementById('timeline-progress');
        const handle = document.getElementById('timeline-handle');
        const currentLabel = document.getElementById('timeline-current');
        const totalFrames = document.getElementById('total-frames');
        const currentFrameDisplay = document.getElementById('current-frame-display');
        const timelineDuration = document.getElementById('timeline-duration');
        
        if (this.timelineFrames.length === 0) return;
        
        const percentage = this.timelineFrames.length > 1 ? 
            (this.currentFrame / (this.timelineFrames.length - 1)) * 100 : 0;
        
        if (progress) {
            progress.style.width = percentage + '%';
        }
        
        if (handle) {
            handle.style.left = percentage + '%';
        }
        
        if (currentLabel) {
            currentLabel.textContent = `Frame ${this.currentFrame}`;
        }
        
        if (totalFrames) {
            totalFrames.textContent = this.timelineFrames.length;
        }
        
        if (currentFrameDisplay) {
            currentFrameDisplay.textContent = this.currentFrame;
        }
        
        if (timelineDuration && this.timelineFrames.length > 1) {
            const duration = (this.timelineFrames[this.timelineFrames.length - 1].timestamp - 
                            this.timelineFrames[0].timestamp) / 1000;
            timelineDuration.textContent = duration.toFixed(1) + 's';
        }
    }

    updateFrameInfo() {
        const frameDetails = document.getElementById('frame-details');
        if (!frameDetails || this.timelineFrames.length === 0) return;
        
        const frame = this.timelineFrames[this.currentFrame];
        if (!frame) return;
        
        const timestamp = new Date(frame.timestamp).toLocaleTimeString();
        const details = `
            <div><strong>Action:</strong> ${frame.action}</div>
            <div><strong>Time:</strong> ${timestamp}</div>
            <div><strong>Nodes:</strong> ${frame.nodeCount}</div>
            <div><strong>Links:</strong> ${frame.linkCount}</div>
            ${frame.data && frame.data.id ? `<div><strong>Entity:</strong> ${frame.data.id}</div>` : ''}
        `;
        
        frameDetails.innerHTML = details;
    }

    // Speed control
    setPlaybackSpeed(value) {
        this.options.playbackSpeed = parseInt(value);
        const speedValue = document.getElementById('speed-value');
        if (speedValue) {
            const speed = (1000 / parseInt(value)).toFixed(1);
            speedValue.textContent = speed + 'x';
        }
        
        // Restart playback with new speed if playing
        if (this.isPlaying) {
            this.stopPlayback();
            this.startPlayback();
        }
    }

    // Decay simulation
    toggleDecay(enabled) {
        this.options.confidenceDecay = enabled;
        
        if (enabled) {
            this.startDecaySimulation();
        } else {
            this.stopDecaySimulation();
        }
    }

    setDecayRate(rate) {
        this.options.decayRate = parseFloat(rate);
        document.getElementById('decay-rate-value').textContent = rate;
    }

    startDecaySimulation() {
        if (this.decayTimer) return;
        
        this.decayTimer = setInterval(() => {
            this.simulateDecay();
        }, 1000); // Update every second
    }

    stopDecaySimulation() {
        if (this.decayTimer) {
            clearInterval(this.decayTimer);
            this.decayTimer = null;
        }
    }

    simulateDecay() {
        const now = Date.now();
        const deltaTime = (now - this.lastDecayTime) / 1000; // in seconds
        this.lastDecayTime = now;
        
        let hasChanges = false;
        
        // Apply decay to node confidences
        this.graph.nodes.forEach(node => {
            if (node.confidence && node.confidence > 0.1) {
                const decayAmount = this.options.decayRate * deltaTime;
                node.confidence = Math.max(0.1, node.confidence - decayAmount);
                hasChanges = true;
            }
        });
        
        // Update confidence visualizations
        if (hasChanges) {
            this.graph.nodeLayer.selectAll('.confidence-ring')
                .transition()
                .duration(500)
                .attr('stroke-width', d => (d.confidence || 0.5) * 2)
                .attr('stroke-opacity', d => (d.confidence || 0.5) * 0.5);
                
            // Record decay frame occasionally
            if (Math.random() < 0.1) { // 10% chance per second
                this.recordFrame('confidence_decay', {
                    type: 'decay',
                    affectedNodes: Array.from(this.graph.nodes.keys())
                });
            }
        }
    }

    // Temporal analysis functions
    analyzeGrowthPatterns() {
        const results = this.calculateGrowthMetrics();
        this.showAnalysisResults('Growth Pattern Analysis', results);
    }

    calculateGrowthMetrics() {
        const results = [];
        
        if (this.timelineFrames.length < 2) {
            return [{ title: 'Insufficient Data', content: 'Need at least 2 frames for analysis' }];
        }
        
        // Node growth rate
        const firstFrame = this.timelineFrames[0];
        const lastFrame = this.timelineFrames[this.timelineFrames.length - 1];
        const timeSpan = (lastFrame.timestamp - firstFrame.timestamp) / 1000; // seconds
        
        const nodeGrowthRate = timeSpan > 0 ? 
            (lastFrame.nodeCount - firstFrame.nodeCount) / timeSpan : 0;
        const linkGrowthRate = timeSpan > 0 ? 
            (lastFrame.linkCount - firstFrame.linkCount) / timeSpan : 0;
        
        results.push({
            title: 'Growth Rates',
            content: `
                Node Growth: ${nodeGrowthRate.toFixed(2)} nodes/second<br>
                Link Growth: ${linkGrowthRate.toFixed(2)} links/second<br>
                Time Span: ${timeSpan.toFixed(1)} seconds
            `
        });
        
        // Peak activity periods
        const activityPeriods = this.findPeakActivityPeriods();
        results.push({
            title: 'Peak Activity Periods',
            content: activityPeriods.map(period => 
                `Frame ${period.start}-${period.end}: ${period.activity} changes`
            ).join('<br>')
        });
        
        // Most active node types
        const nodeTypeActivity = this.analyzeNodeTypeActivity();
        results.push({
            title: 'Most Active Node Types',
            content: Object.entries(nodeTypeActivity)
                .sort(([,a], [,b]) => b - a)
                .slice(0, 5)
                .map(([type, count]) => `${type}: ${count} changes`)
                .join('<br>')
        });
        
        return results;
    }

    findPeakActivityPeriods() {
        const windowSize = 5; // Look at 5-frame windows
        const periods = [];
        
        for (let i = 0; i <= this.timelineFrames.length - windowSize; i++) {
            let activity = 0;
            for (let j = i; j < i + windowSize; j++) {
                const frame = this.timelineFrames[j];
                if (frame.action !== 'init') {
                    activity++;
                }
            }
            periods.push({ start: i, end: i + windowSize - 1, activity });
        }
        
        return periods.sort((a, b) => b.activity - a.activity).slice(0, 3);
    }

    analyzeNodeTypeActivity() {
        const typeActivity = {};
        
        this.timelineFrames.forEach(frame => {
            if (frame.action.startsWith('node_') && frame.data && frame.data.type) {
                const type = frame.data.type;
                typeActivity[type] = (typeActivity[type] || 0) + 1;
            }
        });
        
        return typeActivity;
    }

    findTemporalClusters() {
        const clusters = this.identifyTemporalClusters();
        this.showAnalysisResults('Temporal Clustering Analysis', clusters);
    }

    identifyTemporalClusters() {
        // Group frames by time windows
        const timeWindows = this.groupFramesByTimeWindows(5000); // 5-second windows
        const results = [];
        
        timeWindows.forEach((frames, windowStart) => {
            if (frames.length > 2) {
                const nodeTypes = {};
                const actions = {};
                
                frames.forEach(frame => {
                    actions[frame.action] = (actions[frame.action] || 0) + 1;
                    if (frame.data && frame.data.type) {
                        nodeTypes[frame.data.type] = (nodeTypes[frame.data.type] || 0) + 1;
                    }
                });
                
                results.push({
                    title: `Cluster at ${new Date(windowStart).toLocaleTimeString()}`,
                    content: `
                        ${frames.length} events<br>
                        Actions: ${Object.entries(actions).map(([a, c]) => `${a}(${c})`).join(', ')}<br>
                        Node Types: ${Object.entries(nodeTypes).map(([t, c]) => `${t}(${c})`).join(', ')}
                    `
                });
            }
        });
        
        return results;
    }

    groupFramesByTimeWindows(windowSize) {
        const windows = new Map();
        
        this.timelineFrames.forEach(frame => {
            const windowStart = Math.floor(frame.timestamp / windowSize) * windowSize;
            if (!windows.has(windowStart)) {
                windows.set(windowStart, []);
            }
            windows.get(windowStart).push(frame);
        });
        
        return windows;
    }

    showAnalysisResults(title, results) {
        // Create modal with results
        const modal = document.createElement('div');
        modal.className = 'temporal-analysis-results';
        modal.innerHTML = `
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; padding-bottom: 1rem; border-bottom: 1px solid #333;">
                <h3 style="color: #8b5cf6; margin: 0;">${title}</h3>
                <button onclick="this.closest('.temporal-analysis-results').remove()" 
                        style="background: none; border: none; color: #6b7280; font-size: 1.5rem; cursor: pointer;">×</button>
            </div>
            <div>
                ${results.map(result => `
                    <div class="analysis-result-item">
                        <div class="analysis-title">${result.title}</div>
                        <div class="analysis-content">${result.content}</div>
                    </div>
                `).join('')}
            </div>
            <div style="margin-top: 1rem; text-align: center;">
                <button onclick="this.closest('.temporal-analysis-results').remove()" 
                        style="background: rgba(139, 92, 246, 0.2); border: 1px solid #8b5cf6; color: #8b5cf6; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer;">
                    Close
                </button>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Auto-remove after 30 seconds
        setTimeout(() => {
            if (modal.parentNode) {
                modal.remove();
            }
        }, 30000);
    }

    // Export functionality
    exportTimelapseData() {
        const data = {
            metadata: {
                exportTime: Date.now(),
                totalFrames: this.timelineFrames.length,
                timespan: this.timelineFrames.length > 1 ? 
                    this.timelineFrames[this.timelineFrames.length - 1].timestamp - this.timelineFrames[0].timestamp : 0,
                options: this.options
            },
            frames: this.timelineFrames.map(frame => ({
                id: frame.id,
                timestamp: frame.timestamp,
                action: frame.action,
                nodeCount: frame.nodeCount,
                linkCount: frame.linkCount,
                data: frame.data
            })),
            nodeHistory: Object.fromEntries(this.nodeHistory),
            linkHistory: Object.fromEntries(this.linkHistory)
        };
        
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `graph-timelapse-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
    }

    importTimelapseData(data) {
        try {
            const timelapseData = typeof data === 'string' ? JSON.parse(data) : data;
            
            this.timelineFrames = timelapseData.frames || [];
            this.nodeHistory = new Map(Object.entries(timelapseData.nodeHistory || {}));
            this.linkHistory = new Map(Object.entries(timelapseData.linkHistory || {}));
            this.frameIndex = this.timelineFrames.length;
            
            if (timelapseData.options) {
                Object.assign(this.options, timelapseData.options);
            }
            
            this.currentFrame = Math.max(0, this.timelineFrames.length - 1);
            this.updateTimelineUI();
            this.updateFrameInfo();
            
            console.log('Timelapse data imported successfully');
        } catch (error) {
            console.error('Failed to import timelapse data:', error);
            alert('Failed to import timelapse data');
        }
    }

    // Public API
    getTemporalStats() {
        return {
            totalFrames: this.timelineFrames.length,
            currentFrame: this.currentFrame,
            isPlaying: this.isPlaying,
            playbackSpeed: this.options.playbackSpeed,
            confidenceDecayEnabled: this.options.confidenceDecay,
            decayRate: this.options.decayRate,
            nodeHistorySize: this.nodeHistory.size,
            linkHistorySize: this.linkHistory.size
        };
    }

    reset() {
        this.stopPlayback();
        this.stopDecaySimulation();
        
        this.timelineFrames = [];
        this.nodeHistory.clear();
        this.linkHistory.clear();
        this.currentFrame = 0;
        this.frameIndex = 0;
        
        this.initializeTimeline();
    }

    destroy() {
        this.stopPlayback();
        this.stopDecaySimulation();
        
        const panel = document.getElementById('temporal-panel');
        if (panel) panel.remove();
        
        const styles = document.getElementById('temporal-styles');
        if (styles) styles.remove();
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GraphTemporalVisualization;
} else {
    window.GraphTemporalVisualization = GraphTemporalVisualization;
}