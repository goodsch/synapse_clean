/**
 * Graph Analysis Tools - Advanced Analytics and Pattern Recognition
 * Centrality measures, community detection, pattern matching, statistics
 */

class GraphAnalysisTools {
    constructor(graphInstance) {
        this.graph = graphInstance;
        this.analysisResults = new Map();
        this.patterns = new Map();
        this.statistics = {};
        this.similarityThreshold = 0.7;
        
        this.init();
    }

    init() {
        this.setupAnalysisUI();
        console.log('📊 Graph Analysis Tools initialized');
    }

    setupAnalysisUI() {
        // Create analysis panel if it doesn't exist
        const existingPanel = document.getElementById('analysis-panel');
        if (!existingPanel) {
            this.createAnalysisPanel();
        }
        
        this.bindAnalysisEvents();
    }

    createAnalysisPanel() {
        const panel = document.createElement('div');
        panel.id = 'analysis-panel';
        panel.className = 'analysis-panel';
        panel.innerHTML = `
            <div class="panel-header">
                <h3>Graph Analysis</h3>
                <button class="collapse-btn" onclick="this.closest('.analysis-panel').classList.toggle('collapsed')">−</button>
            </div>
            <div class="panel-content">
                <div class="analysis-section">
                    <h4>Centrality Measures</h4>
                    <div class="analysis-buttons">
                        <button id="calc-degree-centrality" class="analysis-btn">Degree Centrality</button>
                        <button id="calc-betweenness-centrality" class="analysis-btn">Betweenness</button>
                        <button id="calc-closeness-centrality" class="analysis-btn">Closeness</button>
                        <button id="calc-eigenvector-centrality" class="analysis-btn">Eigenvector</button>
                        <button id="calc-pagerank" class="analysis-btn">PageRank</button>
                    </div>
                    <div id="centrality-results" class="results-container"></div>
                </div>

                <div class="analysis-section">
                    <h4>Community Detection</h4>
                    <div class="analysis-buttons">
                        <button id="detect-communities-louvain" class="analysis-btn">Louvain Method</button>
                        <button id="detect-communities-modularity" class="analysis-btn">Modularity</button>
                        <button id="detect-communities-label" class="analysis-btn">Label Propagation</button>
                        <button id="detect-cliques" class="analysis-btn">Find Cliques</button>
                    </div>
                    <div id="community-results" class="results-container"></div>
                </div>

                <div class="analysis-section">
                    <h4>Path Analysis</h4>
                    <div class="path-inputs">
                        <select id="source-node-select" class="node-select">
                            <option value="">Select source node...</option>
                        </select>
                        <select id="target-node-select" class="node-select">
                            <option value="">Select target node...</option>
                        </select>
                    </div>
                    <div class="analysis-buttons">
                        <button id="find-shortest-path" class="analysis-btn">Shortest Path</button>
                        <button id="find-all-paths" class="analysis-btn">All Paths</button>
                        <button id="analyze-connectivity" class="analysis-btn">Connectivity</button>
                    </div>
                    <div id="path-results" class="results-container"></div>
                </div>

                <div class="analysis-section">
                    <h4>Pattern Matching</h4>
                    <div class="pattern-inputs">
                        <input type="text" id="pattern-query" placeholder="Enter pattern (e.g., A->B->C)" class="pattern-input">
                        <input type="range" id="similarity-threshold" min="0.1" max="1" step="0.1" value="0.7" class="similarity-slider">
                        <span class="slider-label">Similarity: <span id="similarity-value">0.7</span></span>
                    </div>
                    <div class="analysis-buttons">
                        <button id="find-patterns" class="analysis-btn">Find Patterns</button>
                        <button id="find-similar-nodes" class="analysis-btn">Similar Nodes</button>
                        <button id="detect-anomalies" class="analysis-btn">Detect Anomalies</button>
                    </div>
                    <div id="pattern-results" class="results-container"></div>
                </div>

                <div class="analysis-section">
                    <h4>Statistics Dashboard</h4>
                    <div class="statistics-grid">
                        <div class="stat-card">
                            <div class="stat-label">Nodes</div>
                            <div id="stat-nodes" class="stat-value">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Edges</div>
                            <div id="stat-edges" class="stat-value">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Density</div>
                            <div id="stat-density" class="stat-value">0.00</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Diameter</div>
                            <div id="stat-diameter" class="stat-value">0</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Avg. Degree</div>
                            <div id="stat-avg-degree" class="stat-value">0.00</div>
                        </div>
                        <div class="stat-card">
                            <div class="stat-label">Clustering</div>
                            <div id="stat-clustering" class="stat-value">0.00</div>
                        </div>
                    </div>
                    <button id="update-statistics" class="analysis-btn full-width">Update Statistics</button>
                </div>

                <div class="analysis-section">
                    <h4>Export Analysis</h4>
                    <div class="analysis-buttons">
                        <button id="export-analysis-json" class="analysis-btn">Export JSON</button>
                        <button id="export-analysis-csv" class="analysis-btn">Export CSV</button>
                        <button id="generate-report" class="analysis-btn">Generate Report</button>
                    </div>
                </div>
            </div>
        `;

        // Add styles
        const styles = document.createElement('style');
        styles.textContent = `
            .analysis-panel {
                position: fixed;
                top: 20px;
                right: 20px;
                width: 350px;
                background: rgba(15, 15, 35, 0.95);
                border: 1px solid #333;
                border-radius: 8px;
                color: #a5b4fc;
                font-family: Inter, sans-serif;
                z-index: 1000;
                max-height: calc(100vh - 40px);
                overflow-y: auto;
                backdrop-filter: blur(10px);
            }

            .analysis-panel.collapsed .panel-content {
                display: none;
            }

            .panel-header {
                padding: 1rem;
                border-bottom: 1px solid #333;
                display: flex;
                justify-content: space-between;
                align-items: center;
                background: rgba(139, 92, 246, 0.1);
            }

            .panel-header h3 {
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

            .panel-content {
                padding: 1rem;
            }

            .analysis-section {
                margin-bottom: 2rem;
                padding-bottom: 1rem;
                border-bottom: 1px solid rgba(139, 92, 246, 0.2);
            }

            .analysis-section:last-child {
                border-bottom: none;
                margin-bottom: 0;
            }

            .analysis-section h4 {
                margin: 0 0 0.75rem 0;
                color: #d97706;
                font-size: 1rem;
            }

            .analysis-buttons {
                display: flex;
                flex-wrap: wrap;
                gap: 0.5rem;
                margin-bottom: 1rem;
            }

            .analysis-btn {
                background: rgba(139, 92, 246, 0.2);
                border: 1px solid #8b5cf6;
                color: #8b5cf6;
                padding: 0.5rem 0.75rem;
                border-radius: 4px;
                cursor: pointer;
                font-size: 0.85rem;
                transition: all 0.3s ease;
                flex: 1;
                min-width: fit-content;
            }

            .analysis-btn:hover {
                background: rgba(139, 92, 246, 0.4);
                border-color: #a78bfa;
            }

            .analysis-btn.full-width {
                width: 100%;
                flex: none;
            }

            .analysis-btn:disabled {
                opacity: 0.5;
                cursor: not-allowed;
            }

            .results-container {
                max-height: 150px;
                overflow-y: auto;
                background: rgba(0, 0, 0, 0.3);
                border-radius: 4px;
                padding: 0.5rem;
                font-size: 0.85rem;
                margin-top: 0.5rem;
            }

            .results-container:empty {
                display: none;
            }

            .path-inputs, .pattern-inputs {
                margin-bottom: 1rem;
            }

            .node-select, .pattern-input {
                width: 100%;
                background: rgba(0, 0, 0, 0.5);
                border: 1px solid #333;
                color: #a5b4fc;
                padding: 0.5rem;
                border-radius: 4px;
                margin-bottom: 0.5rem;
            }

            .similarity-slider {
                width: 100%;
                margin: 0.5rem 0;
            }

            .slider-label {
                font-size: 0.8rem;
                color: #6b7280;
            }

            .statistics-grid {
                display: grid;
                grid-template-columns: repeat(2, 1fr);
                gap: 0.75rem;
                margin-bottom: 1rem;
            }

            .stat-card {
                background: rgba(139, 92, 246, 0.1);
                padding: 0.75rem;
                border-radius: 4px;
                text-align: center;
            }

            .stat-label {
                font-size: 0.75rem;
                color: #6b7280;
                margin-bottom: 0.25rem;
            }

            .stat-value {
                font-size: 1.2rem;
                font-weight: 600;
                color: #8b5cf6;
            }

            .result-item {
                padding: 0.5rem;
                border-left: 3px solid #8b5cf6;
                margin-bottom: 0.5rem;
                background: rgba(139, 92, 246, 0.1);
            }

            .result-item:last-child {
                margin-bottom: 0;
            }

            .result-title {
                font-weight: 600;
                color: #a5b4fc;
                margin-bottom: 0.25rem;
            }

            .result-value {
                color: #d97706;
                font-size: 0.9rem;
            }

            .path-highlight {
                color: #f59e0b;
                font-weight: 600;
            }

            .community-color {
                display: inline-block;
                width: 12px;
                height: 12px;
                border-radius: 2px;
                margin-right: 0.5rem;
                vertical-align: middle;
            }
        `;

        if (!document.head.querySelector('#analysis-styles')) {
            styles.id = 'analysis-styles';
            document.head.appendChild(styles);
        }

        document.body.appendChild(panel);
    }

    bindAnalysisEvents() {
        // Centrality measures
        document.getElementById('calc-degree-centrality')?.addEventListener('click', () => {
            this.calculateDegreeCentrality();
        });

        document.getElementById('calc-betweenness-centrality')?.addEventListener('click', () => {
            this.calculateBetweennessCentrality();
        });

        document.getElementById('calc-closeness-centrality')?.addEventListener('click', () => {
            this.calculateClosenessCentrality();
        });

        document.getElementById('calc-eigenvector-centrality')?.addEventListener('click', () => {
            this.calculateEigenvectorCentrality();
        });

        document.getElementById('calc-pagerank')?.addEventListener('click', () => {
            this.calculatePageRank();
        });

        // Community detection
        document.getElementById('detect-communities-louvain')?.addEventListener('click', () => {
            this.detectCommunitiesLouvain();
        });

        document.getElementById('detect-communities-modularity')?.addEventListener('click', () => {
            this.detectCommunitiesModularity();
        });

        document.getElementById('detect-communities-label')?.addEventListener('click', () => {
            this.detectCommunitiesLabelPropagation();
        });

        document.getElementById('detect-cliques')?.addEventListener('click', () => {
            this.findCliques();
        });

        // Path analysis
        document.getElementById('find-shortest-path')?.addEventListener('click', () => {
            this.findShortestPath();
        });

        document.getElementById('find-all-paths')?.addEventListener('click', () => {
            this.findAllPaths();
        });

        document.getElementById('analyze-connectivity')?.addEventListener('click', () => {
            this.analyzeConnectivity();
        });

        // Pattern matching
        document.getElementById('find-patterns')?.addEventListener('click', () => {
            this.findPatterns();
        });

        document.getElementById('find-similar-nodes')?.addEventListener('click', () => {
            this.findSimilarNodes();
        });

        document.getElementById('detect-anomalies')?.addEventListener('click', () => {
            this.detectAnomalies();
        });

        // Statistics
        document.getElementById('update-statistics')?.addEventListener('click', () => {
            this.updateStatistics();
        });

        // Export
        document.getElementById('export-analysis-json')?.addEventListener('click', () => {
            this.exportAnalysisJSON();
        });

        document.getElementById('export-analysis-csv')?.addEventListener('click', () => {
            this.exportAnalysisCSV();
        });

        document.getElementById('generate-report')?.addEventListener('click', () => {
            this.generateAnalysisReport();
        });

        // Similarity threshold slider
        document.getElementById('similarity-threshold')?.addEventListener('input', (e) => {
            this.similarityThreshold = parseFloat(e.target.value);
            document.getElementById('similarity-value').textContent = e.target.value;
        });

        // Update node selects when graph changes
        this.updateNodeSelects();
    }

    updateNodeSelects() {
        const sourceSelect = document.getElementById('source-node-select');
        const targetSelect = document.getElementById('target-node-select');
        
        if (!sourceSelect || !targetSelect) return;

        // Clear existing options
        sourceSelect.innerHTML = '<option value="">Select source node...</option>';
        targetSelect.innerHTML = '<option value="">Select target node...</option>';

        // Add node options
        this.graph.nodes.forEach(node => {
            const option1 = document.createElement('option');
            option1.value = node.id;
            option1.textContent = `${node.label} (${node.id})`;
            sourceSelect.appendChild(option1);

            const option2 = document.createElement('option');
            option2.value = node.id;
            option2.textContent = `${node.label} (${node.id})`;
            targetSelect.appendChild(option2);
        });
    }

    // Centrality Measures
    calculateDegreeCentrality() {
        const centrality = new Map();
        const totalNodes = this.graph.nodes.size;

        this.graph.nodes.forEach(node => {
            let degree = 0;
            this.graph.links.forEach(link => {
                if (link.source.id === node.id || link.target.id === node.id) {
                    degree++;
                }
            });
            
            const normalizedDegree = totalNodes > 1 ? degree / (totalNodes - 1) : 0;
            centrality.set(node.id, { degree, normalized: normalizedDegree });
        });

        this.analysisResults.set('degree-centrality', centrality);
        this.displayCentralityResults('degree-centrality', 'Degree Centrality');
        this.highlightTopCentralNodes('degree-centrality');
    }

    calculateBetweennessCentrality() {
        const centrality = new Map();
        const nodes = Array.from(this.graph.nodes.values());
        
        // Initialize centrality scores
        nodes.forEach(node => {
            centrality.set(node.id, 0);
        });

        // For each pair of nodes, find shortest paths and count paths through each node
        for (let s = 0; s < nodes.length; s++) {
            for (let t = s + 1; t < nodes.length; t++) {
                const source = nodes[s];
                const target = nodes[t];
                
                const paths = this.findAllShortestPaths(source.id, target.id);
                
                if (paths.length > 0) {
                    const pathLength = paths[0].length;
                    const pathsOfShortestLength = paths.filter(path => path.length === pathLength);
                    
                    pathsOfShortestLength.forEach(path => {
                        // Count intermediate nodes in path
                        for (let i = 1; i < path.length - 1; i++) {
                            const nodeId = path[i];
                            centrality.set(nodeId, centrality.get(nodeId) + 1 / pathsOfShortestLength.length);
                        }
                    });
                }
            }
        }

        // Normalize by the number of node pairs
        const n = nodes.length;
        const normalizationFactor = n > 2 ? ((n - 1) * (n - 2)) / 2 : 1;
        
        centrality.forEach((value, nodeId) => {
            centrality.set(nodeId, { betweenness: value, normalized: value / normalizationFactor });
        });

        this.analysisResults.set('betweenness-centrality', centrality);
        this.displayCentralityResults('betweenness-centrality', 'Betweenness Centrality');
        this.highlightTopCentralNodes('betweenness-centrality');
    }

    calculateClosenessCentrality() {
        const centrality = new Map();
        const nodes = Array.from(this.graph.nodes.values());

        nodes.forEach(node => {
            const distances = this.calculateShortestDistances(node.id);
            let totalDistance = 0;
            let reachableNodes = 0;

            distances.forEach((distance, nodeId) => {
                if (distance !== Infinity && nodeId !== node.id) {
                    totalDistance += distance;
                    reachableNodes++;
                }
            });

            const closeness = reachableNodes > 0 ? reachableNodes / totalDistance : 0;
            const normalizedCloseness = reachableNodes > 0 ? closeness * reachableNodes / (nodes.length - 1) : 0;
            
            centrality.set(node.id, { closeness, normalized: normalizedCloseness });
        });

        this.analysisResults.set('closeness-centrality', centrality);
        this.displayCentralityResults('closeness-centrality', 'Closeness Centrality');
        this.highlightTopCentralNodes('closeness-centrality');
    }

    calculateEigenvectorCentrality() {
        const nodes = Array.from(this.graph.nodes.values());
        const n = nodes.length;
        const nodeIndexMap = new Map();
        
        nodes.forEach((node, i) => {
            nodeIndexMap.set(node.id, i);
        });

        // Build adjacency matrix
        const adjacencyMatrix = Array(n).fill().map(() => Array(n).fill(0));
        
        this.graph.links.forEach(link => {
            const sourceIndex = nodeIndexMap.get(link.source.id);
            const targetIndex = nodeIndexMap.get(link.target.id);
            adjacencyMatrix[sourceIndex][targetIndex] = 1;
            adjacencyMatrix[targetIndex][sourceIndex] = 1; // Undirected graph
        });

        // Power iteration method for eigenvector centrality
        let centrality = Array(n).fill(1);
        const maxIterations = 100;
        const tolerance = 1e-6;

        for (let iter = 0; iter < maxIterations; iter++) {
            const newCentrality = Array(n).fill(0);
            
            for (let i = 0; i < n; i++) {
                for (let j = 0; j < n; j++) {
                    newCentrality[i] += adjacencyMatrix[i][j] * centrality[j];
                }
            }

            // Normalize
            const norm = Math.sqrt(newCentrality.reduce((sum, val) => sum + val * val, 0));
            if (norm > 0) {
                for (let i = 0; i < n; i++) {
                    newCentrality[i] /= norm;
                }
            }

            // Check convergence
            let converged = true;
            for (let i = 0; i < n; i++) {
                if (Math.abs(newCentrality[i] - centrality[i]) > tolerance) {
                    converged = false;
                    break;
                }
            }

            centrality = newCentrality;
            if (converged) break;
        }

        const centralityMap = new Map();
        nodes.forEach((node, i) => {
            centralityMap.set(node.id, { eigenvector: centrality[i], normalized: centrality[i] });
        });

        this.analysisResults.set('eigenvector-centrality', centralityMap);
        this.displayCentralityResults('eigenvector-centrality', 'Eigenvector Centrality');
        this.highlightTopCentralNodes('eigenvector-centrality');
    }

    calculatePageRank() {
        const nodes = Array.from(this.graph.nodes.values());
        const n = nodes.length;
        const dampingFactor = 0.85;
        const maxIterations = 100;
        const tolerance = 1e-6;

        // Initialize PageRank scores
        let pagerank = new Map();
        nodes.forEach(node => {
            pagerank.set(node.id, 1 / n);
        });

        // Build outgoing links map
        const outgoingLinks = new Map();
        nodes.forEach(node => {
            outgoingLinks.set(node.id, []);
        });

        this.graph.links.forEach(link => {
            outgoingLinks.get(link.source.id).push(link.target.id);
            outgoingLinks.get(link.target.id).push(link.source.id); // Undirected
        });

        // PageRank iterations
        for (let iter = 0; iter < maxIterations; iter++) {
            const newPagerank = new Map();
            
            nodes.forEach(node => {
                let rank = (1 - dampingFactor) / n;
                
                // Sum contributions from incoming links
                this.graph.links.forEach(link => {
                    const sourceId = link.source.id === node.id ? link.target.id : 
                                   link.target.id === node.id ? link.source.id : null;
                    
                    if (sourceId && sourceId !== node.id) {
                        const sourceOutdegree = outgoingLinks.get(sourceId).length;
                        if (sourceOutdegree > 0) {
                            rank += dampingFactor * pagerank.get(sourceId) / sourceOutdegree;
                        }
                    }
                });
                
                newPagerank.set(node.id, rank);
            });

            // Check convergence
            let converged = true;
            for (const nodeId of nodes.map(n => n.id)) {
                if (Math.abs(newPagerank.get(nodeId) - pagerank.get(nodeId)) > tolerance) {
                    converged = false;
                    break;
                }
            }

            pagerank = newPagerank;
            if (converged) break;
        }

        const centralityMap = new Map();
        pagerank.forEach((rank, nodeId) => {
            centralityMap.set(nodeId, { pagerank: rank, normalized: rank * n });
        });

        this.analysisResults.set('pagerank', centralityMap);
        this.displayCentralityResults('pagerank', 'PageRank');
        this.highlightTopCentralNodes('pagerank');
    }

    displayCentralityResults(analysisType, title) {
        const results = this.analysisResults.get(analysisType);
        const container = document.getElementById('centrality-results');
        
        if (!container || !results) return;

        // Sort by normalized value (descending)
        const sortedResults = Array.from(results.entries())
            .sort((a, b) => Object.values(b[1])[1] - Object.values(a[1])[1])
            .slice(0, 10); // Top 10

        const html = `
            <div class="result-item">
                <div class="result-title">${title} - Top Nodes</div>
                ${sortedResults.map(([nodeId, values]) => {
                    const node = this.graph.nodes.get(nodeId);
                    const value = Object.values(values)[1]; // normalized value
                    return `
                        <div class="result-value">
                            ${node.label}: ${value.toFixed(4)}
                        </div>
                    `;
                }).join('')}
            </div>
        `;

        container.innerHTML = html;
    }

    highlightTopCentralNodes(analysisType) {
        const results = this.analysisResults.get(analysisType);
        if (!results) return;

        // Get top 5 nodes
        const topNodes = Array.from(results.entries())
            .sort((a, b) => Object.values(b[1])[1] - Object.values(a[1])[1])
            .slice(0, 5)
            .map(([nodeId]) => nodeId);

        // Highlight nodes in graph
        this.graph.nodeLayer.selectAll('.node circle')
            .attr('stroke', d => topNodes.includes(d.id) ? '#f59e0b' : '#fff')
            .attr('stroke-width', d => topNodes.includes(d.id) ? 4 : 2);

        // Auto-clear highlight after 5 seconds
        setTimeout(() => {
            this.graph.nodeLayer.selectAll('.node circle')
                .attr('stroke', '#fff')
                .attr('stroke-width', 2);
        }, 5000);
    }

    // Community Detection
    detectCommunitiesLouvain() {
        // Simplified Louvain algorithm implementation
        const communities = new Map();
        let communityId = 0;

        // Initialize: each node in its own community
        this.graph.nodes.forEach(node => {
            communities.set(node.id, communityId++);
        });

        let improved = true;
        let iteration = 0;
        const maxIterations = 50;

        while (improved && iteration < maxIterations) {
            improved = false;
            iteration++;

            this.graph.nodes.forEach(node => {
                const currentCommunity = communities.get(node.id);
                const neighbors = this.getNeighbors(node.id);
                
                // Find neighboring communities and their gains
                const communityGains = new Map();
                
                neighbors.forEach(neighborId => {
                    const neighborCommunity = communities.get(neighborId);
                    if (neighborCommunity !== currentCommunity) {
                        if (!communityGains.has(neighborCommunity)) {
                            communityGains.set(neighborCommunity, 0);
                        }
                        communityGains.set(neighborCommunity, communityGains.get(neighborCommunity) + 1);
                    }
                });

                // Find best community move
                let bestGain = 0;
                let bestCommunity = currentCommunity;

                communityGains.forEach((gain, community) => {
                    if (gain > bestGain) {
                        bestGain = gain;
                        bestCommunity = community;
                    }
                });

                if (bestCommunity !== currentCommunity) {
                    communities.set(node.id, bestCommunity);
                    improved = true;
                }
            });
        }

        this.analysisResults.set('louvain-communities', communities);
        this.displayCommunityResults('louvain-communities', 'Louvain Communities');
        this.colorCommunitiesByResult('louvain-communities');
    }

    detectCommunitiesModularity() {
        // Simple modularity-based community detection
        const communities = this.detectCommunitiesLouvain(); // Reuse Louvain as base
        
        // Calculate modularity
        const modularity = this.calculateModularity(communities);
        
        const container = document.getElementById('community-results');
        if (container) {
            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">Modularity-based Communities</div>
                    <div class="result-value">Modularity Score: ${modularity.toFixed(4)}</div>
                    <div class="result-value">Communities Found: ${this.getUniqueCommunities(communities).size}</div>
                </div>
            `;
        }
    }

    detectCommunitiesLabelPropagation() {
        // Label propagation algorithm
        const labels = new Map();
        
        // Initialize: each node gets its own label
        this.graph.nodes.forEach((node, i) => {
            labels.set(node.id, i);
        });

        let changed = true;
        let iteration = 0;
        const maxIterations = 100;

        while (changed && iteration < maxIterations) {
            changed = false;
            iteration++;

            // Randomize order to avoid bias
            const nodeIds = Array.from(this.graph.nodes.keys())
                .sort(() => Math.random() - 0.5);

            nodeIds.forEach(nodeId => {
                const neighbors = this.getNeighbors(nodeId);
                
                if (neighbors.length === 0) return;

                // Count neighbor labels
                const labelCounts = new Map();
                neighbors.forEach(neighborId => {
                    const label = labels.get(neighborId);
                    labelCounts.set(label, (labelCounts.get(label) || 0) + 1);
                });

                // Find most frequent label
                let maxCount = 0;
                let bestLabel = labels.get(nodeId);
                
                labelCounts.forEach((count, label) => {
                    if (count > maxCount) {
                        maxCount = count;
                        bestLabel = label;
                    }
                });

                if (bestLabel !== labels.get(nodeId)) {
                    labels.set(nodeId, bestLabel);
                    changed = true;
                }
            });
        }

        this.analysisResults.set('label-propagation-communities', labels);
        this.displayCommunityResults('label-propagation-communities', 'Label Propagation Communities');
        this.colorCommunitiesByResult('label-propagation-communities');
    }

    findCliques() {
        const cliques = [];
        const nodes = Array.from(this.graph.nodes.keys());
        
        // Find maximal cliques using Bron-Kerbosch algorithm (simplified)
        const bronKerbosch = (currentClique, candidates, excluded) => {
            if (candidates.length === 0 && excluded.length === 0) {
                if (currentClique.length >= 3) { // Only consider cliques of size 3+
                    cliques.push([...currentClique]);
                }
                return;
            }

            const candidatesCopy = [...candidates];
            candidatesCopy.forEach(node => {
                const neighbors = this.getNeighbors(node);
                
                bronKerbosch(
                    [...currentClique, node],
                    candidates.filter(c => neighbors.includes(c)),
                    excluded.filter(e => neighbors.includes(e))
                );

                candidates.splice(candidates.indexOf(node), 1);
                excluded.push(node);
            });
        };

        bronKerbosch([], nodes, []);

        // Sort by size (descending)
        cliques.sort((a, b) => b.length - a.length);

        const container = document.getElementById('community-results');
        if (container) {
            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">Cliques Found</div>
                    ${cliques.slice(0, 10).map((clique, i) => `
                        <div class="result-value">
                            Clique ${i + 1} (size ${clique.length}): ${clique.map(nodeId => {
                                const node = this.graph.nodes.get(nodeId);
                                return node ? node.label : nodeId;
                            }).join(', ')}
                        </div>
                    `).join('')}
                </div>
            `;
        }

        this.analysisResults.set('cliques', cliques);
    }

    displayCommunityResults(analysisType, title) {
        const communities = this.analysisResults.get(analysisType);
        const container = document.getElementById('community-results');
        
        if (!container || !communities) return;

        const uniqueCommunities = this.getUniqueCommunities(communities);
        const communityStats = new Map();

        uniqueCommunities.forEach(communityId => {
            const members = [];
            communities.forEach((community, nodeId) => {
                if (community === communityId) {
                    members.push(nodeId);
                }
            });
            communityStats.set(communityId, members);
        });

        const html = `
            <div class="result-item">
                <div class="result-title">${title}</div>
                <div class="result-value">Total Communities: ${uniqueCommunities.size}</div>
                ${Array.from(communityStats.entries()).slice(0, 5).map(([communityId, members]) => `
                    <div class="result-value">
                        <span class="community-color" style="background-color: ${this.getCommunityColor(communityId)}"></span>
                        Community ${communityId}: ${members.length} nodes
                    </div>
                `).join('')}
            </div>
        `;

        container.innerHTML = html;
    }

    colorCommunitiesByResult(analysisType) {
        const communities = this.analysisResults.get(analysisType);
        if (!communities) return;

        this.graph.nodeLayer.selectAll('.node circle')
            .attr('fill', d => {
                const communityId = communities.get(d.id);
                return this.getCommunityColor(communityId);
            });

        // Auto-clear colors after 10 seconds
        setTimeout(() => {
            this.graph.nodeLayer.selectAll('.node circle')
                .attr('fill', d => `url(#gradient-${d.type})`);
        }, 10000);
    }

    getCommunityColor(communityId) {
        const colors = [
            '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16',
            '#22c55e', '#10b981', '#14b8a6', '#06b6d4', '#0ea5e9',
            '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
            '#ec4899', '#f43f5e'
        ];
        return colors[communityId % colors.length];
    }

    getUniqueCommunities(communities) {
        return new Set(communities.values());
    }

    calculateModularity(communities) {
        const m = this.graph.links.size;
        if (m === 0) return 0;

        let modularity = 0;
        const uniqueCommunities = this.getUniqueCommunities(communities);

        uniqueCommunities.forEach(communityId => {
            const communityNodes = [];
            communities.forEach((community, nodeId) => {
                if (community === communityId) {
                    communityNodes.push(nodeId);
                }
            });

            let edgesInCommunity = 0;
            let degreeSum = 0;

            communityNodes.forEach(nodeId => {
                const degree = this.getNeighbors(nodeId).length;
                degreeSum += degree;

                this.graph.links.forEach(link => {
                    if ((link.source.id === nodeId && communityNodes.includes(link.target.id)) ||
                        (link.target.id === nodeId && communityNodes.includes(link.source.id))) {
                        edgesInCommunity += 0.5; // Count each edge once
                    }
                });
            });

            modularity += (edgesInCommunity / m) - Math.pow(degreeSum / (2 * m), 2);
        });

        return modularity;
    }

    // Path Analysis
    findShortestPath() {
        const sourceId = document.getElementById('source-node-select').value;
        const targetId = document.getElementById('target-node-select').value;
        
        if (!sourceId || !targetId) {
            alert('Please select both source and target nodes');
            return;
        }

        const path = this.dijkstraShortestPath(sourceId, targetId);
        
        const container = document.getElementById('path-results');
        if (container && path) {
            const pathNodes = path.map(nodeId => {
                const node = this.graph.nodes.get(nodeId);
                return node ? node.label : nodeId;
            });

            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">Shortest Path</div>
                    <div class="result-value path-highlight">
                        ${pathNodes.join(' → ')}
                    </div>
                    <div class="result-value">Length: ${path.length - 1} edges</div>
                </div>
            `;

            // Highlight path in graph
            this.graph.highlightPath(sourceId, targetId);
        } else {
            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">No Path Found</div>
                    <div class="result-value">No path exists between selected nodes</div>
                </div>
            `;
        }
    }

    dijkstraShortestPath(sourceId, targetId) {
        const distances = new Map();
        const previous = new Map();
        const unvisited = new Set();

        // Initialize distances
        this.graph.nodes.forEach(node => {
            distances.set(node.id, Infinity);
            unvisited.add(node.id);
        });
        distances.set(sourceId, 0);

        while (unvisited.size > 0) {
            // Find unvisited node with minimum distance
            let current = null;
            let minDistance = Infinity;
            for (const nodeId of unvisited) {
                if (distances.get(nodeId) < minDistance) {
                    minDistance = distances.get(nodeId);
                    current = nodeId;
                }
            }

            if (current === null || current === targetId) break;

            unvisited.delete(current);

            // Update distances to neighbors
            const neighbors = this.getNeighbors(current);
            neighbors.forEach(neighborId => {
                if (unvisited.has(neighborId)) {
                    const alt = distances.get(current) + 1; // Assuming edge weight = 1
                    if (alt < distances.get(neighborId)) {
                        distances.set(neighborId, alt);
                        previous.set(neighborId, current);
                    }
                }
            });
        }

        // Reconstruct path
        const path = [];
        let current = targetId;
        while (current !== undefined) {
            path.unshift(current);
            current = previous.get(current);
        }

        return path.length > 1 && path[0] === sourceId ? path : null;
    }

    calculateShortestDistances(sourceId) {
        const distances = new Map();
        const queue = [sourceId];
        
        this.graph.nodes.forEach(node => {
            distances.set(node.id, Infinity);
        });
        distances.set(sourceId, 0);

        while (queue.length > 0) {
            const current = queue.shift();
            const currentDistance = distances.get(current);

            const neighbors = this.getNeighbors(current);
            neighbors.forEach(neighborId => {
                if (distances.get(neighborId) === Infinity) {
                    distances.set(neighborId, currentDistance + 1);
                    queue.push(neighborId);
                }
            });
        }

        return distances;
    }

    findAllShortestPaths(sourceId, targetId) {
        // BFS to find all shortest paths
        const distances = new Map();
        const paths = new Map();
        const queue = [sourceId];
        
        this.graph.nodes.forEach(node => {
            distances.set(node.id, Infinity);
            paths.set(node.id, []);
        });
        distances.set(sourceId, 0);
        paths.set(sourceId, [[sourceId]]);

        while (queue.length > 0) {
            const current = queue.shift();
            const currentDistance = distances.get(current);
            const currentPaths = paths.get(current);

            if (current === targetId) continue;

            const neighbors = this.getNeighbors(current);
            neighbors.forEach(neighborId => {
                const neighborDistance = distances.get(neighborId);
                
                if (neighborDistance > currentDistance + 1) {
                    distances.set(neighborId, currentDistance + 1);
                    paths.set(neighborId, currentPaths.map(path => [...path, neighborId]));
                    queue.push(neighborId);
                } else if (neighborDistance === currentDistance + 1) {
                    const newPaths = currentPaths.map(path => [...path, neighborId]);
                    paths.set(neighborId, [...paths.get(neighborId), ...newPaths]);
                }
            });
        }

        return paths.get(targetId) || [];
    }

    getNeighbors(nodeId) {
        const neighbors = [];
        this.graph.links.forEach(link => {
            if (link.source.id === nodeId) {
                neighbors.push(link.target.id);
            } else if (link.target.id === nodeId) {
                neighbors.push(link.source.id);
            }
        });
        return neighbors;
    }

    // Pattern Matching and Similarity Analysis
    findPatterns() {
        const query = document.getElementById('pattern-query').value.trim();
        if (!query) {
            alert('Please enter a pattern query');
            return;
        }

        // Parse pattern query (e.g., "A->B->C" or "concept->entity")
        const patternParts = query.split('->').map(part => part.trim());
        const matches = this.matchPattern(patternParts);
        
        const container = document.getElementById('pattern-results');
        if (container) {
            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">Pattern Matches for "${query}"</div>
                    ${matches.slice(0, 10).map((match, i) => `
                        <div class="result-value">
                            Match ${i + 1}: ${match.map(nodeId => {
                                const node = this.graph.nodes.get(nodeId);
                                return node ? node.label : nodeId;
                            }).join(' → ')}
                        </div>
                    `).join('')}
                </div>
            `;
        }
    }

    matchPattern(patternParts) {
        const matches = [];
        const visited = new Set();
        
        // Find starting nodes that match first pattern part
        const startNodes = this.findNodesMatchingPattern(patternParts[0]);
        
        startNodes.forEach(startNode => {
            const path = [startNode.id];
            this.findPatternRecursive(startNode.id, patternParts.slice(1), path, matches, visited);
        });
        
        return matches;
    }

    findPatternRecursive(currentNodeId, remainingPattern, currentPath, matches, visited) {
        if (remainingPattern.length === 0) {
            matches.push([...currentPath]);
            return;
        }
        
        const pathKey = currentPath.join(',');
        if (visited.has(pathKey)) return;
        visited.add(pathKey);
        
        const neighbors = this.getNeighbors(currentNodeId);
        const nextPattern = remainingPattern[0];
        
        neighbors.forEach(neighborId => {
            const neighbor = this.graph.nodes.get(neighborId);
            if (neighbor && this.nodeMatchesPattern(neighbor, nextPattern)) {
                this.findPatternRecursive(
                    neighborId,
                    remainingPattern.slice(1),
                    [...currentPath, neighborId],
                    matches,
                    visited
                );
            }
        });
    }

    findNodesMatchingPattern(pattern) {
        return Array.from(this.graph.nodes.values()).filter(node => 
            this.nodeMatchesPattern(node, pattern)
        );
    }

    nodeMatchesPattern(node, pattern) {
        return node.type.toLowerCase().includes(pattern.toLowerCase()) ||
               node.label.toLowerCase().includes(pattern.toLowerCase()) ||
               node.id.toLowerCase().includes(pattern.toLowerCase());
    }

    findSimilarNodes() {
        const selectedNodes = Array.from(this.graph.selectedNodes);
        if (selectedNodes.length === 0) {
            alert('Please select at least one node to find similar nodes');
            return;
        }
        
        const referenceNode = this.graph.nodes.get(selectedNodes[0]);
        const similarities = new Map();
        
        this.graph.nodes.forEach(node => {
            if (node.id !== referenceNode.id) {
                const similarity = this.calculateNodeSimilarity(referenceNode, node);
                if (similarity >= this.similarityThreshold) {
                    similarities.set(node.id, similarity);
                }
            }
        });
        
        const sortedSimilar = Array.from(similarities.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10);
        
        const container = document.getElementById('pattern-results');
        if (container) {
            container.innerHTML = `
                <div class="result-item">
                    <div class="result-title">Nodes Similar to "${referenceNode.label}"</div>
                    ${sortedSimilar.map(([nodeId, similarity]) => {
                        const node = this.graph.nodes.get(nodeId);
                        return `
                            <div class="result-value">
                                ${node.label}: ${(similarity * 100).toFixed(1)}% similar
                            </div>
                        `;
                    }).join('')}
                </div>
            `;
        }
        
        // Highlight similar nodes
        this.highlightSimilarNodes(sortedSimilar.map(([nodeId]) => nodeId));
    }

    calculateNodeSimilarity(node1, node2) {
        let similarity = 0;
        
        // Type similarity (30% weight)
        if (node1.type === node2.type) {
            similarity += 0.3;
        }
        
        // Label similarity (40% weight)
        const labelSimilarity = this.calculateStringSimilarity(node1.label, node2.label);
        similarity += 0.4 * labelSimilarity;
        
        // Structural similarity (30% weight)
        const neighbors1 = new Set(this.getNeighbors(node1.id));
        const neighbors2 = new Set(this.getNeighbors(node2.id));
        const commonNeighbors = [...neighbors1].filter(n => neighbors2.has(n)).length;
        const totalNeighbors = neighbors1.size + neighbors2.size - commonNeighbors;
        const structuralSimilarity = totalNeighbors > 0 ? commonNeighbors / totalNeighbors : 0;
        similarity += 0.3 * structuralSimilarity;
        
        return similarity;
    }

    calculateStringSimilarity(str1, str2) {
        const words1 = new Set(str1.toLowerCase().split(/\W+/));
        const words2 = new Set(str2.toLowerCase().split(/\W+/));
        const intersection = [...words1].filter(word => words2.has(word)).length;
        const union = words1.size + words2.size - intersection;
        return union > 0 ? intersection / union : 0;
    }

    highlightSimilarNodes(nodeIds) {
        this.graph.nodeLayer.selectAll('.node circle')
            .attr('stroke', d => nodeIds.includes(d.id) ? '#10b981' : '#fff')
            .attr('stroke-width', d => nodeIds.includes(d.id) ? 4 : 2);
        
        setTimeout(() => {
            this.graph.nodeLayer.selectAll('.node circle')
                .attr('stroke', '#fff')
                .attr('stroke-width', 2);
        }, 8000);
    }

    // Statistics and Dashboard
    updateStatistics() {
        const stats = {
            nodes: this.graph.nodes.size,
            edges: this.graph.links.size,
            density: this.calculateGraphDensity(),
            diameter: this.calculateGraphDiameter(),
            avgDegree: this.calculateAverageDegree(),
            clustering: this.calculateClusteringCoefficient()
        };
        
        this.statistics = stats;
        
        // Update UI
        document.getElementById('stat-nodes').textContent = stats.nodes;
        document.getElementById('stat-edges').textContent = stats.edges;
        document.getElementById('stat-density').textContent = stats.density.toFixed(3);
        document.getElementById('stat-diameter').textContent = stats.diameter;
        document.getElementById('stat-avg-degree').textContent = stats.avgDegree.toFixed(2);
        document.getElementById('stat-clustering').textContent = stats.clustering.toFixed(3);
    }

    calculateGraphDensity() {
        const n = this.graph.nodes.size;
        const m = this.graph.links.size;
        return n > 1 ? (2 * m) / (n * (n - 1)) : 0;
    }

    calculateGraphDiameter() {
        let diameter = 0;
        
        this.graph.nodes.forEach(node => {
            const distances = this.calculateShortestDistances(node.id);
            distances.forEach(distance => {
                if (distance !== Infinity && distance > diameter) {
                    diameter = distance;
                }
            });
        });
        
        return diameter;
    }

    calculateAverageDegree() {
        if (this.graph.nodes.size === 0) return 0;
        
        let totalDegree = 0;
        this.graph.nodes.forEach(node => {
            totalDegree += this.getNeighbors(node.id).length;
        });
        
        return totalDegree / this.graph.nodes.size;
    }

    calculateClusteringCoefficient() {
        if (this.graph.nodes.size === 0) return 0;
        
        let totalClustering = 0;
        
        this.graph.nodes.forEach(node => {
            const neighbors = this.getNeighbors(node.id);
            if (neighbors.length < 2) return;
            
            let connectedPairs = 0;
            for (let i = 0; i < neighbors.length; i++) {
                for (let j = i + 1; j < neighbors.length; j++) {
                    const neighbor1 = neighbors[i];
                    const neighbor2 = neighbors[j];
                    
                    // Check if these neighbors are connected
                    const areConnected = this.graph.links.has(`${neighbor1}-${neighbor2}`) ||
                                       this.graph.links.has(`${neighbor2}-${neighbor1}`);
                    if (areConnected) {
                        connectedPairs++;
                    }
                }
            }
            
            const possiblePairs = (neighbors.length * (neighbors.length - 1)) / 2;
            totalClustering += possiblePairs > 0 ? connectedPairs / possiblePairs : 0;
        });
        
        return totalClustering / this.graph.nodes.size;
    }

    // Export Functions
    exportAnalysisJSON() {
        const analysisData = {
            statistics: this.statistics,
            centralityMeasures: Object.fromEntries(this.analysisResults),
            patterns: Object.fromEntries(this.patterns),
            timestamp: Date.now(),
            graphInfo: {
                nodeCount: this.graph.nodes.size,
                linkCount: this.graph.links.size,
                layout: this.graph.currentLayout
            }
        };
        
        const blob = new Blob([JSON.stringify(analysisData, null, 2)], { 
            type: 'application/json' 
        });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `graph-analysis-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        
        URL.revokeObjectURL(url);
    }

    exportAnalysisCSV() {
        // Export centrality measures as CSV
        const rows = [['Node ID', 'Label', 'Type', 'Degree', 'Betweenness', 'Closeness', 'PageRank']];
        
        this.graph.nodes.forEach(node => {
            const degree = this.analysisResults.get('degree-centrality')?.get(node.id)?.degree || 0;
            const betweenness = this.analysisResults.get('betweenness-centrality')?.get(node.id)?.betweenness || 0;
            const closeness = this.analysisResults.get('closeness-centrality')?.get(node.id)?.closeness || 0;
            const pagerank = this.analysisResults.get('pagerank')?.get(node.id)?.pagerank || 0;
            
            rows.push([
                node.id,
                node.label,
                node.type,
                degree,
                betweenness.toFixed(4),
                closeness.toFixed(4),
                pagerank.toFixed(4)
            ]);
        });
        
        const csvContent = rows.map(row => row.join(',')).join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `graph-centrality-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        
        URL.revokeObjectURL(url);
    }

    generateAnalysisReport() {
        const report = `
            <html>
            <head>
                <title>Graph Analysis Report</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 2rem; }
                    h1 { color: #8b5cf6; }
                    h2 { color: #d97706; }
                    .stat { background: #f3f4f6; padding: 1rem; margin: 0.5rem 0; border-radius: 4px; }
                    .highlight { background: #fef3c7; padding: 0.5rem; border-radius: 4px; }
                    table { width: 100%; border-collapse: collapse; margin: 1rem 0; }
                    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                    th { background-color: #f2f2f2; }
                </style>
            </head>
            <body>
                <h1>Graph Analysis Report</h1>
                <p>Generated on: ${new Date().toLocaleString()}</p>
                
                <h2>Graph Statistics</h2>
                <div class="stat">Nodes: ${this.statistics.nodes}</div>
                <div class="stat">Edges: ${this.statistics.edges}</div>
                <div class="stat">Density: ${(this.statistics.density || 0).toFixed(3)}</div>
                <div class="stat">Diameter: ${this.statistics.diameter || 0}</div>
                <div class="stat">Average Degree: ${(this.statistics.avgDegree || 0).toFixed(2)}</div>
                <div class="stat">Clustering Coefficient: ${(this.statistics.clustering || 0).toFixed(3)}</div>
                
                <h2>Analysis Summary</h2>
                <div class="highlight">
                    This graph contains ${this.statistics.nodes} nodes and ${this.statistics.edges} edges.
                    The graph has a density of ${((this.statistics.density || 0) * 100).toFixed(1)}%, 
                    indicating a ${(this.statistics.density || 0) > 0.5 ? 'highly' : 'sparsely'} connected network.
                    The clustering coefficient of ${(this.statistics.clustering || 0).toFixed(3)} suggests 
                    ${(this.statistics.clustering || 0) > 0.3 ? 'strong' : 'weak'} local clustering patterns.
                </div>
                
                <p>For detailed analysis results, please export the JSON or CSV files.</p>
            </body>
            </html>
        `;
        
        const blob = new Blob([report], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = `graph-analysis-report-${new Date().toISOString().slice(0, 10)}.html`;
        a.click();
        
        URL.revokeObjectURL(url);
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GraphAnalysisTools;
} else {
    window.GraphAnalysisTools = GraphAnalysisTools;
}