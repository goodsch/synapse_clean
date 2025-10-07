/**
 * Synapse Neural Interactions - JavaScript for Interactive Components
 * Handles D3.js graph rendering, WebSocket events, and neural animations
 */

class SynapseNeural {
    constructor() {
        this.graphData = null;
        this.simulation = null;
        this.websocket = null;
        this.processingStages = [];
        this.currentView = 'pipeline';
        this.decayData = [];
        
        this.init();
    }
    
    init() {
        this.setupEventListeners();
        this.initializeKnowledgeGraph();
        this.initializeDecayVisualization();
        this.setupWebSocket();
        this.startProcessingSimulation();
        
        console.log('🧠 Synapse Neural System Initialized');
    }
    
    setupEventListeners() {
        // Navigation items
        document.querySelectorAll('.nav-item[data-view]').forEach(item => {
            item.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                this.switchView(view);
            });
        });
        
        // Graph search
        const graphSearch = document.getElementById('graphSearch');
        if (graphSearch) {
            graphSearch.addEventListener('input', (e) => {
                this.searchGraph(e.target.value);
            });
        }
        
        // Decay controls
        const decaySlider = document.getElementById('decayRate');
        if (decaySlider) {
            decaySlider.addEventListener('input', (e) => {
                this.updateDecayRate(parseFloat(e.target.value));
                document.querySelector('.slider-value').textContent = e.target.value + 'x';
            });
        }
        
        // Window resize
        window.addEventListener('resize', () => {
            this.resizeGraph();
        });
    }
    
    switchView(viewName) {
        // Update navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-view="${viewName}"]`).classList.add('active');
        
        // Update content
        document.querySelectorAll('.view-content').forEach(content => {
            content.classList.remove('active');
        });
        
        this.currentView = viewName;
        
        switch(viewName) {
            case 'pipeline':
                document.getElementById('pipelineView').classList.add('active');
                break;
            case 'decay':
                document.getElementById('decayView').classList.add('active');
                this.renderDecayChart();
                break;
            case 'graph':
                // Show graph panel if hidden
                document.querySelector('.neural-graph-panel').style.display = 'flex';
                this.centerGraph();
                break;
            case 'entities':
                this.showEntityRecognition();
                break;
        }
    }
    
    // Knowledge Graph Visualization
    initializeKnowledgeGraph() {
        const container = document.getElementById('knowledgeGraph');
        if (!container) return;
        
        const width = 380;
        const height = 400;
        
        // Sample graph data
        this.graphData = {
            nodes: [
                { id: 'neural-processing', type: 'concept', label: 'Neural Processing', x: width/2, y: height/2 },
                { id: 'attention-mechanism', type: 'concept', label: 'Attention Mechanism', x: width/3, y: height/3 },
                { id: 'memory-pathways', type: 'concept', label: 'Memory Pathways', x: 2*width/3, y: height/3 },
                { id: 'decay-functions', type: 'entity', label: 'Decay Functions', x: width/4, y: 3*height/4 },
                { id: 'knowledge-graph', type: 'entity', label: 'Knowledge Graph', x: 3*width/4, y: 3*height/4 },
                { id: 'hierarchical-structure', type: 'relationship', label: 'Hierarchical Structure', x: width/2, y: height/4 },
            ],
            links: [
                { source: 'neural-processing', target: 'attention-mechanism', strength: 0.8 },
                { source: 'neural-processing', target: 'memory-pathways', strength: 0.9 },
                { source: 'attention-mechanism', target: 'decay-functions', strength: 0.6 },
                { source: 'memory-pathways', target: 'knowledge-graph', strength: 0.7 },
                { source: 'neural-processing', target: 'hierarchical-structure', strength: 0.8 },
            ]
        };
        
        // Clear container
        container.innerHTML = '';
        
        // Create SVG
        const svg = d3.select(container)
            .append('svg')
            .attr('width', width)
            .attr('height', height);
        
        // Create force simulation
        this.simulation = d3.forceSimulation(this.graphData.nodes)
            .force('link', d3.forceLink(this.graphData.links)
                .id(d => d.id)
                .distance(80)
                .strength(d => d.strength))
            .force('charge', d3.forceManyBody().strength(-300))
            .force('center', d3.forceCenter(width / 2, height / 2))
            .force('collision', d3.forceCollide().radius(30));
        
        // Create links
        const links = svg.selectAll('.graph-link')
            .data(this.graphData.links)
            .enter()
            .append('line')
            .attr('class', 'graph-link')
            .attr('stroke', '#a78bfa')
            .attr('stroke-width', d => Math.sqrt(d.strength) * 2)
            .attr('stroke-opacity', 0.6);
        
        // Create nodes
        const nodes = svg.selectAll('.graph-node-circle')
            .data(this.graphData.nodes)
            .enter()
            .append('g')
            .attr('class', 'graph-node-group')
            .call(d3.drag()
                .on('start', this.dragStarted.bind(this))
                .on('drag', this.dragged.bind(this))
                .on('end', this.dragEnded.bind(this)));
        
        // Add circles
        nodes.append('circle')
            .attr('class', 'graph-node-circle')
            .attr('r', 15)
            .attr('fill', d => this.getNodeColor(d.type))
            .attr('stroke', '#fff')
            .attr('stroke-width', 2);
        
        // Add labels
        nodes.append('text')
            .attr('class', 'graph-node-label')
            .attr('dy', 25)
            .attr('text-anchor', 'middle')
            .attr('font-family', 'Inter, sans-serif')
            .attr('font-size', '10px')
            .attr('fill', '#404040')
            .text(d => d.label.split(' ')[0]); // Show first word only
        
        // Add hover effects
        nodes.on('mouseover', this.nodeMouseOver.bind(this))
              .on('mouseout', this.nodeMouseOut.bind(this))
              .on('click', this.nodeClick.bind(this));
        
        // Update positions on simulation tick
        this.simulation.on('tick', () => {
            links
                .attr('x1', d => d.source.x)
                .attr('y1', d => d.source.y)
                .attr('x2', d => d.target.x)
                .attr('y2', d => d.target.y);
            
            nodes
                .attr('transform', d => `translate(${d.x}, ${d.y})`);
        });
    }
    
    getNodeColor(type) {
        const colors = {
            concept: '#6366f1',
            entity: '#8b5cf6',
            relationship: '#d97706'
        };
        return colors[type] || '#6b7280';
    }
    
    dragStarted(event, d) {
        if (!event.active) this.simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
    }
    
    dragged(event, d) {
        d.fx = event.x;
        d.fy = event.y;
    }
    
    dragEnded(event, d) {
        if (!event.active) this.simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
    }
    
    nodeMouseOver(event, d) {
        // Highlight connected nodes and links
        const svg = d3.select(event.currentTarget.closest('svg'));
        
        svg.selectAll('.graph-node-circle')
            .attr('opacity', 0.3);
        
        svg.selectAll('.graph-link')
            .attr('opacity', 0.1);
        
        // Highlight current node
        d3.select(event.currentTarget).select('.graph-node-circle')
            .attr('opacity', 1)
            .attr('r', 18);
        
        // Highlight connected elements
        this.graphData.links.forEach(link => {
            if (link.source.id === d.id || link.target.id === d.id) {
                svg.select(`[stroke="#a78bfa"]`)
                    .attr('opacity', 0.8);
                
                const connectedId = link.source.id === d.id ? link.target.id : link.source.id;
                svg.selectAll('.graph-node-circle')
                    .filter(node => node.id === connectedId)
                    .attr('opacity', 0.8);
            }
        });
        
        // Show tooltip
        this.showNodeTooltip(event, d);
    }
    
    nodeMouseOut(event, d) {
        const svg = d3.select(event.currentTarget.closest('svg'));
        
        svg.selectAll('.graph-node-circle')
            .attr('opacity', 1)
            .attr('r', 15);
        
        svg.selectAll('.graph-link')
            .attr('opacity', 0.6);
        
        this.hideNodeTooltip();
    }
    
    nodeClick(event, d) {
        console.log('Node clicked:', d);
        // Expand node or show detail view
        this.expandNode(d);
    }
    
    showNodeTooltip(event, d) {
        // Create or update tooltip
        let tooltip = d3.select('body').select('.graph-tooltip');
        if (tooltip.empty()) {
            tooltip = d3.select('body')
                .append('div')
                .attr('class', 'graph-tooltip')
                .style('position', 'absolute')
                .style('background', 'rgba(0,0,0,0.8)')
                .style('color', 'white')
                .style('padding', '8px')
                .style('border-radius', '4px')
                .style('font-size', '12px')
                .style('pointer-events', 'none')
                .style('z-index', '1000');
        }
        
        tooltip
            .html(`<strong>${d.label}</strong><br/>Type: ${d.type}<br/>Connections: ${this.getNodeConnections(d).length}`)
            .style('left', (event.pageX + 10) + 'px')
            .style('top', (event.pageY - 10) + 'px')
            .style('opacity', 1);
    }
    
    hideNodeTooltip() {
        d3.select('.graph-tooltip').style('opacity', 0);
    }
    
    getNodeConnections(node) {
        return this.graphData.links.filter(link => 
            link.source.id === node.id || link.target.id === node.id
        );
    }
    
    expandNode(node) {
        // Add related nodes to the graph
        const newNodes = this.generateRelatedNodes(node);
        const newLinks = this.generateRelatedLinks(node, newNodes);
        
        this.graphData.nodes.push(...newNodes);
        this.graphData.links.push(...newLinks);
        
        this.updateGraph();
    }
    
    generateRelatedNodes(centerNode) {
        // Generate sample related nodes
        const relatedConcepts = {
            'neural-processing': ['synaptic-transmission', 'neural-plasticity'],
            'attention-mechanism': ['focus-detection', 'relevance-scoring'],
            'memory-pathways': ['long-term-memory', 'working-memory']
        };
        
        const concepts = relatedConcepts[centerNode.id] || [];
        return concepts.map((concept, i) => ({
            id: concept,
            type: 'concept',
            label: concept.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' '),
            x: centerNode.x + Math.cos(i * Math.PI / concepts.length) * 100,
            y: centerNode.y + Math.sin(i * Math.PI / concepts.length) * 100
        }));
    }
    
    generateRelatedLinks(centerNode, newNodes) {
        return newNodes.map(node => ({
            source: centerNode.id,
            target: node.id,
            strength: 0.5 + Math.random() * 0.3
        }));
    }
    
    updateGraph() {
        // Re-initialize graph with new data
        this.initializeKnowledgeGraph();
    }
    
    searchGraph(query) {
        if (!query.trim()) {
            this.resetGraphHighlight();
            return;
        }
        
        const matchingNodes = this.graphData.nodes.filter(node =>
            node.label.toLowerCase().includes(query.toLowerCase())
        );
        
        this.highlightNodes(matchingNodes);
    }
    
    highlightNodes(nodes) {
        const svg = d3.select('#knowledgeGraph svg');
        
        svg.selectAll('.graph-node-circle')
            .attr('opacity', 0.3);
        
        nodes.forEach(node => {
            svg.selectAll('.graph-node-circle')
                .filter(d => d.id === node.id)
                .attr('opacity', 1)
                .attr('stroke', '#f59e0b')
                .attr('stroke-width', 3);
        });
    }
    
    resetGraphHighlight() {
        const svg = d3.select('#knowledgeGraph svg');
        svg.selectAll('.graph-node-circle')
            .attr('opacity', 1)
            .attr('stroke', '#fff')
            .attr('stroke-width', 2);
    }
    
    centerGraph() {
        if (this.simulation) {
            this.simulation.alpha(1).restart();
        }
    }
    
    zoomFit() {
        // Implement zoom to fit all nodes
        console.log('Zoom fit requested');
    }
    
    expandAll() {
        // Expand all nodes
        this.graphData.nodes.forEach(node => {
            if (Math.random() < 0.3) { // Randomly expand some nodes
                this.expandNode(node);
            }
        });
    }
    
    resizeGraph() {
        // Handle graph resize on window resize
        const container = document.getElementById('knowledgeGraph');
        if (container) {
            this.initializeKnowledgeGraph();
        }
    }
    
    // Decay Visualization
    initializeDecayVisualization() {
        this.generateDecayData();
    }
    
    generateDecayData() {
        const timePoints = 24; // 24 hours
        this.decayData = [];
        
        const memoryTypes = [
            { name: 'Core Concepts', initialStrength: 1.0, decayRate: 0.1 },
            { name: 'Technical Details', initialStrength: 0.8, decayRate: 0.3 },
            { name: 'Reference Materials', initialStrength: 0.6, decayRate: 0.5 }
        ];
        
        memoryTypes.forEach(memory => {
            for (let t = 0; t <= timePoints; t++) {
                const strength = memory.initialStrength * Math.exp(-memory.decayRate * t / timePoints);
                this.decayData.push({
                    time: t,
                    type: memory.name,
                    strength: strength
                });
            }
        });
    }
    
    renderDecayChart() {
        const container = document.getElementById('decayChart');
        if (!container) return;
        
        container.innerHTML = '';
        
        const margin = { top: 20, right: 30, bottom: 40, left: 50 };
        const width = container.offsetWidth - margin.left - margin.right;
        const height = 300 - margin.top - margin.bottom;
        
        const svg = d3.select(container)
            .append('svg')
            .attr('width', width + margin.left + margin.right)
            .attr('height', height + margin.top + margin.bottom);
        
        const g = svg.append('g')
            .attr('transform', `translate(${margin.left},${margin.top})`);
        
        // Scales
        const xScale = d3.scaleLinear()
            .domain(d3.extent(this.decayData, d => d.time))
            .range([0, width]);
        
        const yScale = d3.scaleLinear()
            .domain([0, 1])
            .range([height, 0]);
        
        const colorScale = d3.scaleOrdinal()
            .domain(['Core Concepts', 'Technical Details', 'Reference Materials'])
            .range(['#059669', '#d97706', '#dc2626']);
        
        // Line generator
        const line = d3.line()
            .x(d => xScale(d.time))
            .y(d => yScale(d.strength))
            .curve(d3.curveCardinal);
        
        // Group data by type
        const nestedData = d3.group(this.decayData, d => d.type);
        
        // Draw lines
        nestedData.forEach((values, key) => {
            g.append('path')
                .datum(values)
                .attr('fill', 'none')
                .attr('stroke', colorScale(key))
                .attr('stroke-width', 3)
                .attr('d', line)
                .attr('opacity', 0)
                .transition()
                .duration(1000)
                .attr('opacity', 1);
            
            // Add dots
            g.selectAll(`.dot-${key.replace(/\s+/g, '-')}`)
                .data(values.filter((d, i) => i % 4 === 0)) // Show every 4th point
                .enter().append('circle')
                .attr('class', `dot-${key.replace(/\s+/g, '-')}`)
                .attr('cx', d => xScale(d.time))
                .attr('cy', d => yScale(d.strength))
                .attr('r', 4)
                .attr('fill', colorScale(key))
                .attr('opacity', 0)
                .transition()
                .duration(1000)
                .delay((d, i) => i * 100)
                .attr('opacity', 0.8);
        });
        
        // Add axes
        g.append('g')
            .attr('transform', `translate(0,${height})`)
            .call(d3.axisBottom(xScale))
            .append('text')
            .attr('x', width / 2)
            .attr('y', 35)
            .attr('fill', 'black')
            .style('text-anchor', 'middle')
            .text('Time (hours)');
        
        g.append('g')
            .call(d3.axisLeft(yScale))
            .append('text')
            .attr('transform', 'rotate(-90)')
            .attr('y', -35)
            .attr('x', -height / 2)
            .attr('fill', 'black')
            .style('text-anchor', 'middle')
            .text('Memory Strength');
        
        // Add legend
        const legend = g.selectAll('.legend')
            .data(colorScale.domain())
            .enter().append('g')
            .attr('class', 'legend')
            .attr('transform', (d, i) => `translate(${width - 150},${i * 20 + 20})`);
        
        legend.append('rect')
            .attr('width', 18)
            .attr('height', 18)
            .style('fill', colorScale);
        
        legend.append('text')
            .attr('x', 25)
            .attr('y', 9)
            .attr('dy', '.35em')
            .style('font-size', '12px')
            .text(d => d);
    }
    
    updateDecayRate(newRate) {
        // Recalculate decay data with new rate
        this.generateDecayDataWithRate(newRate);
        if (this.currentView === 'decay') {
            this.renderDecayChart();
        }
    }
    
    generateDecayDataWithRate(multiplier) {
        const timePoints = 24;
        this.decayData = [];
        
        const memoryTypes = [
            { name: 'Core Concepts', initialStrength: 1.0, decayRate: 0.1 * multiplier },
            { name: 'Technical Details', initialStrength: 0.8, decayRate: 0.3 * multiplier },
            { name: 'Reference Materials', initialStrength: 0.6, decayRate: 0.5 * multiplier }
        ];
        
        memoryTypes.forEach(memory => {
            for (let t = 0; t <= timePoints; t++) {
                const strength = memory.initialStrength * Math.exp(-memory.decayRate * t / timePoints);
                this.decayData.push({
                    time: t,
                    type: memory.name,
                    strength: Math.max(0, strength) // Prevent negative values
                });
            }
        });
    }
    
    simulateDecay() {
        console.log('Starting decay simulation...');
        this.updateDecayRate(parseFloat(document.getElementById('decayRate').value));
    }
    
    // WebSocket Connection
    setupWebSocket() {
        // Mock WebSocket connection for demo
        this.websocketStatus = 'connected';
        this.updateWebSocketStatus('connected');
        
        // Simulate periodic updates
        setInterval(() => {
            this.simulateWebSocketMessage();
        }, 3000);
    }
    
    updateWebSocketStatus(status) {
        const statusWidget = document.querySelector('.widget-value.connected');
        if (statusWidget) {
            statusWidget.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            statusWidget.className = `widget-value ${status}`;
        }
    }
    
    simulateWebSocketMessage() {
        // Simulate receiving processing updates
        const messages = [
            { type: 'stage_complete', stage: 3, data: { accuracy: 97.8, duration: 1.23 } },
            { type: 'queue_update', count: Math.floor(Math.random() * 30) + 10 },
            { type: 'entity_found', entities: Math.floor(Math.random() * 50) + 400 }
        ];
        
        const message = messages[Math.floor(Math.random() * messages.length)];
        this.handleWebSocketMessage(message);
    }
    
    handleWebSocketMessage(message) {
        switch (message.type) {
            case 'stage_complete':
                this.updateProcessingStage(message.stage, 'completed');
                break;
            case 'queue_update':
                this.updateQueueCount(message.count);
                break;
            case 'entity_found':
                this.updateEntityCount(message.entities);
                break;
        }
    }
    
    updateProcessingStage(stageNumber, status) {
        const stage = document.querySelector(`[data-stage="${stageNumber}"]`);
        if (stage) {
            stage.className = `pipeline-stage ${status}`;
            const statusElement = stage.querySelector('.stage-status');
            if (status === 'completed') {
                statusElement.innerHTML = '✓';
                statusElement.className = 'stage-status completed';
            }
        }
    }
    
    updateQueueCount(count) {
        const queueWidget = document.querySelectorAll('.widget-value')[1];
        if (queueWidget) {
            queueWidget.textContent = `${count} docs`;
        }
    }
    
    updateEntityCount(count) {
        const entityBadge = document.querySelector('[data-view="entities"] .count-badge');
        if (entityBadge) {
            entityBadge.textContent = count.toString();
        }
    }
    
    // Processing Simulation
    startProcessingSimulation() {
        // Simulate processing pipeline progression
        setTimeout(() => {
            this.advanceProcessingStage();
        }, 5000);
    }
    
    advanceProcessingStage() {
        const currentStage = document.querySelector('.pipeline-stage.processing');
        if (currentStage) {
            const stageNumber = parseInt(currentStage.dataset.stage);
            
            // Complete current stage
            this.updateProcessingStage(stageNumber, 'completed');
            
            // Start next stage
            if (stageNumber < 15) {
                setTimeout(() => {
                    this.updateProcessingStage(stageNumber + 1, 'processing');
                    this.startProcessingSimulation();
                }, 2000);
            }
        }
    }
    
    // Entity Recognition
    showEntityRecognition() {
        // Switch to a view showing entity recognition overlays
        console.log('Showing entity recognition interface');
        // This would integrate with the editorial reader for text highlighting
    }
    
    // Control Functions (called from HTML)
    pauseProcessing() {
        console.log('Processing paused');
        // Pause the processing simulation
        this.processingPaused = true;
    }
    
    startProcessing() {
        console.log('Processing started');
        // Resume or start processing
        this.processingPaused = false;
        if (!document.querySelector('.pipeline-stage.processing')) {
            this.startProcessingSimulation();
        }
    }
}

// Global functions for button callbacks
function pauseProcessing() {
    if (window.synapseNeural) {
        window.synapseNeural.pauseProcessing();
    }
}

function startProcessing() {
    if (window.synapseNeural) {
        window.synapseNeural.startProcessing();
    }
}

function centerGraph() {
    if (window.synapseNeural) {
        window.synapseNeural.centerGraph();
    }
}

function zoomFit() {
    if (window.synapseNeural) {
        window.synapseNeural.zoomFit();
    }
}

function expandAll() {
    if (window.synapseNeural) {
        window.synapseNeural.expandAll();
    }
}

function simulateDecay() {
    if (window.synapseNeural) {
        window.synapseNeural.simulateDecay();
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.synapseNeural = new SynapseNeural();
});

// Export for module systems
if (typeof module !== 'undefined' && module.exports) {
    module.exports = SynapseNeural;
}