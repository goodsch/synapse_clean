// Main JavaScript for Synapse UI Prototypes

// Design details data
const designDetails = {
    minimal: {
        title: 'Enhanced Minimal/Scientific Design',
        description: 'A clean, focused interface designed for research and analytical workflows.',
        features: [
            'Data-driven visualizations with real-time updates',
            'Minimalist color palette focused on clarity',
            'Grid-based layout system for consistency',
            'High contrast for extended viewing sessions',
            'Keyboard-first navigation'
        ],
        mockup: `
            <div class="mockup minimal-mockup">
                <div class="mockup-header">
                    <h4>Neural Network Dashboard</h4>
                    <div class="status-bar">
                        <span class="status-item">🟢 Connected</span>
                        <span class="status-item">↑ 98.5% Accuracy</span>
                        <span class="status-item">⚡ 1.2ms Latency</span>
                    </div>
                </div>
                <div class="mockup-grid">
                    <div class="metric-panel">
                        <h5>Network Performance</h5>
                        <div class="big-metric">98.5%</div>
                        <div class="metric-chart"></div>
                    </div>
                    <div class="metric-panel">
                        <h5>Processing Speed</h5>
                        <div class="big-metric">1,245</div>
                        <div class="metric-label">nodes/sec</div>
                    </div>
                    <div class="metric-panel wide">
                        <h5>Activity Monitor</h5>
                        <div class="activity-bars">
                            <div class="bar" style="height: 60%"></div>
                            <div class="bar" style="height: 80%"></div>
                            <div class="bar" style="height: 40%"></div>
                            <div class="bar" style="height: 90%"></div>
                            <div class="bar" style="height: 70%"></div>
                        </div>
                    </div>
                </div>
            </div>
        `
    },
    organic: {
        title: 'Advanced Biological/Organic Design',
        description: 'Biomimetic interface inspired by neural pathways and organic systems.',
        features: [
            'Flowing animations that mimic synaptic activity',
            'Neural pathway visualizations',
            'Organic color gradients and shapes',
            'Responsive to user interaction patterns',
            'Adaptive layout based on data flow'
        ],
        mockup: `
            <div class="mockup organic-mockup">
                <div class="neural-canvas">
                    <svg viewBox="0 0 400 300" class="neural-svg">
                        <defs>
                            <radialGradient id="neuronGrad">
                                <stop offset="0%" style="stop-color:#8B5CF6;stop-opacity:1" />
                                <stop offset="100%" style="stop-color:#8B5CF6;stop-opacity:0" />
                            </radialGradient>
                        </defs>
                        <!-- Neurons -->
                        <circle cx="100" cy="100" r="20" fill="url(#neuronGrad)" class="neuron-node"/>
                        <circle cx="300" cy="100" r="20" fill="url(#neuronGrad)" class="neuron-node"/>
                        <circle cx="200" cy="200" r="25" fill="url(#neuronGrad)" class="neuron-node"/>
                        <!-- Synapses -->
                        <path d="M 120 100 Q 200 50 280 100" stroke="#06B6D4" stroke-width="2" fill="none" opacity="0.6" class="synapse-path"/>
                        <path d="M 120 110 L 180 190" stroke="#06B6D4" stroke-width="2" opacity="0.6" class="synapse-path"/>
                        <path d="M 220 190 L 280 110" stroke="#06B6D4" stroke-width="2" opacity="0.6" class="synapse-path"/>
                    </svg>
                    <div class="bio-info">
                        <h5>Neural Activity</h5>
                        <div class="pulse-indicator"></div>
                        <p>Active Connections: 1,245</p>
                        <p>Signal Strength: High</p>
                    </div>
                </div>
            </div>
        `
    },
    technical: {
        title: 'Data-Focused/Technical Design',
        description: 'Terminal-inspired interface for power users and developers.',
        features: [
            'Command-line interface integration',
            'Real-time log streaming',
            'Matrix-style data visualization',
            'Monospace typography throughout',
            'Dark theme optimized for long sessions'
        ],
        mockup: `
            <div class="mockup technical-mockup">
                <div class="terminal-window">
                    <div class="terminal-header">
                        <span class="terminal-title">synapse@neural-core:~$</span>
                        <div class="terminal-controls">
                            <span class="control minimize">_</span>
                            <span class="control maximize">□</span>
                            <span class="control close">×</span>
                        </div>
                    </div>
                    <div class="terminal-body">
                        <div class="cmd-line">$ neural-net status --verbose</div>
                        <div class="output success">✓ Neural Core: ONLINE</div>
                        <div class="output">├─ Active Nodes: 45,232</div>
                        <div class="output">├─ Memory Usage: 2.4GB / 8GB</div>
                        <div class="output">├─ CPU Utilization: 34%</div>
                        <div class="output">└─ GPU Acceleration: ENABLED</div>
                        <div class="cmd-line">$ analyze-patterns --depth=5</div>
                        <div class="output info">[INFO] Analyzing neural patterns...</div>
                        <div class="progress-bar">
                            <div class="progress-fill" style="width: 67%"></div>
                        </div>
                        <div class="output">Pattern Recognition: 67% complete</div>
                    </div>
                </div>
            </div>
        `
    },
    immersive: {
        title: 'Creative/Immersive Design',
        description: 'Experimental interface pushing the boundaries of web interaction.',
        features: [
            '3D elements and depth effects',
            'Particle systems and physics simulations',
            'Gradient meshes and color transitions',
            'Spatial audio feedback (when available)',
            'Gesture-based navigation'
        ],
        mockup: `
            <div class="mockup immersive-mockup">
                <div class="space-view">
                    <div class="orbit-container">
                        <div class="orbit orbit-1">
                            <div class="planet planet-1"></div>
                        </div>
                        <div class="orbit orbit-2">
                            <div class="planet planet-2"></div>
                        </div>
                        <div class="orbit orbit-3">
                            <div class="planet planet-3"></div>
                        </div>
                        <div class="central-star"></div>
                    </div>
                    <div class="immersive-ui">
                        <h5 class="glow-text">Neural Cosmos</h5>
                        <div class="hologram-display">
                            <div class="holo-layer layer-1"></div>
                            <div class="holo-layer layer-2"></div>
                            <div class="holo-layer layer-3"></div>
                        </div>
                        <p class="cosmic-text">Explore infinite possibilities</p>
                    </div>
                </div>
            </div>
        `
    }
};

// Show design details
function selectDesign(designType) {
    const grid = document.querySelector('.designs-grid');
    const detailView = document.getElementById('detail-view');
    const detailContent = document.getElementById('detail-content');
    
    const design = designDetails[designType];
    
    // Hide grid, show detail
    grid.style.display = 'none';
    detailView.classList.remove('hidden');
    
    // Generate detail HTML
    detailContent.innerHTML = `
        <h2>${design.title}</h2>
        <p class="design-description">${design.description}</p>
        
        <div class="design-mockup">
            ${design.mockup}
        </div>
        
        <div class="features-section">
            <h3>Key Features</h3>
            <ul class="features-list">
                ${design.features.map(feature => `<li>${feature}</li>`).join('')}
            </ul>
        </div>
        
        <div class="actions-section">
            <button class="btn-primary" onclick="launchPrototype('${designType}')">
                Launch Full Prototype
            </button>
            <button class="btn-secondary" onclick="downloadAssets('${designType}')">
                Download Design Assets
            </button>
        </div>
    `;
    
    // Animate entrance
    setTimeout(() => {
        detailContent.style.opacity = '1';
    }, 100);
}

// Back to grid view
function backToGrid() {
    const grid = document.querySelector('.designs-grid');
    const detailView = document.getElementById('detail-view');
    
    grid.style.display = 'grid';
    detailView.classList.add('hidden');
}

// Launch prototype (placeholder)
function launchPrototype(designType) {
    alert(`🚀 Launching ${designType} prototype...\n\nThis would open a full interactive prototype of the ${designType} design.`);
    console.log(`Launching prototype: ${designType}`);
}

// Download assets (placeholder)
function downloadAssets(designType) {
    alert(`📦 Preparing ${designType} design assets...\n\nThis would download Figma files, color palettes, and component libraries.`);
    console.log(`Downloading assets: ${designType}`);
}

// Add some interactivity to preview cards
document.addEventListener('DOMContentLoaded', () => {
    // Add hover effects to design cards
    const cards = document.querySelectorAll('.design-card');
    
    cards.forEach(card => {
        card.addEventListener('mouseenter', () => {
            const preview = card.querySelector('.design-preview');
            preview.style.transform = 'scale(1.02)';
        });
        
        card.addEventListener('mouseleave', () => {
            const preview = card.querySelector('.design-preview');
            preview.style.transform = 'scale(1)';
        });
    });
    
    // Log that the app is ready
    console.log('🧠 Synapse UI Prototypes loaded successfully');
    console.log('📡 Server is network-accessible');
    console.log('🎨 4 design directions available');
});

// Add some dynamic styles for the detail view
const style = document.createElement('style');
style.textContent = `
    .design-description {
        font-size: 1.1rem;
        color: #A5B4FC;
        margin: 1rem 0 2rem;
    }
    
    .design-mockup {
        margin: 2rem 0;
        padding: 2rem;
        background: rgba(0, 0, 0, 0.3);
        border-radius: 12px;
        min-height: 400px;
    }
    
    .features-section {
        margin: 2rem 0;
    }
    
    .features-section h3 {
        color: #8B5CF6;
        margin-bottom: 1rem;
    }
    
    .features-list {
        list-style: none;
        padding: 0;
    }
    
    .features-list li {
        padding: 0.75rem 0;
        padding-left: 2rem;
        position: relative;
        color: #A5B4FC;
    }
    
    .features-list li:before {
        content: "✨";
        position: absolute;
        left: 0;
    }
    
    .actions-section {
        display: flex;
        gap: 1rem;
        margin-top: 2rem;
    }
    
    .btn-secondary {
        background: transparent;
        color: #8B5CF6;
        border: 2px solid #8B5CF6;
        padding: 0.75rem 1.5rem;
        border-radius: 8px;
        font-size: 0.9rem;
        font-weight: 500;
        cursor: pointer;
        transition: all 0.3s ease;
        flex: 1;
    }
    
    .btn-secondary:hover {
        background: rgba(139, 92, 246, 0.1);
        border-color: #7C3AED;
    }
    
    /* Mockup styles */
    .mockup {
        width: 100%;
        animation: fadeIn 0.5s ease;
    }
    
    @keyframes fadeIn {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
    }
    
    /* Minimal Mockup */
    .minimal-mockup {
        background: #1A1B3A;
        border-radius: 8px;
        padding: 1.5rem;
    }
    
    .mockup-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
        padding-bottom: 1rem;
        border-bottom: 1px solid rgba(139, 92, 246, 0.2);
    }
    
    .status-bar {
        display: flex;
        gap: 1rem;
    }
    
    .status-item {
        font-size: 0.85rem;
        color: #A5B4FC;
    }
    
    .mockup-grid {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 1rem;
    }
    
    .metric-panel {
        background: rgba(139, 92, 246, 0.05);
        border: 1px solid rgba(139, 92, 246, 0.2);
        border-radius: 8px;
        padding: 1rem;
    }
    
    .metric-panel.wide {
        grid-column: span 2;
    }
    
    .big-metric {
        font-size: 2rem;
        font-weight: 700;
        color: #8B5CF6;
        margin: 0.5rem 0;
    }
    
    .activity-bars {
        display: flex;
        gap: 0.5rem;
        align-items: flex-end;
        height: 100px;
        margin-top: 1rem;
    }
    
    .bar {
        flex: 1;
        background: linear-gradient(to top, #8B5CF6, #06B6D4);
        border-radius: 4px 4px 0 0;
    }
    
    /* Organic Mockup */
    .organic-mockup {
        background: radial-gradient(ellipse at center, rgba(139, 92, 246, 0.1), transparent);
        padding: 2rem;
    }
    
    .neural-canvas {
        position: relative;
    }
    
    .neural-svg {
        width: 100%;
        height: auto;
    }
    
    .neuron-node {
        animation: pulse 2s infinite;
    }
    
    .synapse-path {
        animation: flow 3s infinite;
    }
    
    .bio-info {
        margin-top: 1.5rem;
        text-align: center;
    }
    
    .pulse-indicator {
        width: 50px;
        height: 50px;
        background: radial-gradient(circle, #8B5CF6, transparent);
        border-radius: 50%;
        margin: 1rem auto;
        animation: pulse 1.5s infinite;
    }
    
    /* Technical Mockup */
    .technical-mockup {
        font-family: 'Courier New', monospace;
    }
    
    .terminal-window {
        background: #0A0A0A;
        border-radius: 8px;
        overflow: hidden;
    }
    
    .terminal-header {
        background: #1A1A1A;
        padding: 0.5rem 1rem;
        display: flex;
        justify-content: space-between;
        align-items: center;
    }
    
    .terminal-title {
        color: #06B6D4;
        font-size: 0.85rem;
    }
    
    .terminal-controls {
        display: flex;
        gap: 0.5rem;
    }
    
    .control {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        display: inline-block;
        text-align: center;
        line-height: 12px;
        font-size: 10px;
        cursor: pointer;
    }
    
    .control.close { background: #FF5F56; color: #8B0000; }
    .control.minimize { background: #FFBD2E; color: #8B6914; }
    .control.maximize { background: #27C93F; color: #006400; }
    
    .terminal-body {
        padding: 1rem;
        min-height: 300px;
    }
    
    .cmd-line {
        color: #A5B4FC;
        margin-bottom: 0.5rem;
    }
    
    .output {
        color: #6B7280;
        margin-bottom: 0.25rem;
        padding-left: 1rem;
    }
    
    .output.success { color: #10B981; }
    .output.info { color: #06B6D4; }
    
    .progress-bar {
        background: #1A1A1A;
        height: 20px;
        border-radius: 4px;
        margin: 1rem 0;
        overflow: hidden;
    }
    
    .progress-fill {
        height: 100%;
        background: linear-gradient(90deg, #8B5CF6, #06B6D4);
        transition: width 0.3s ease;
    }
    
    /* Immersive Mockup */
    .immersive-mockup {
        background: linear-gradient(135deg, #0F0F23, #2D1B69);
        padding: 2rem;
        perspective: 1000px;
    }
    
    .space-view {
        position: relative;
        height: 400px;
    }
    
    .orbit-container {
        position: absolute;
        width: 300px;
        height: 300px;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
    }
    
    .orbit {
        position: absolute;
        border: 1px solid rgba(139, 92, 246, 0.2);
        border-radius: 50%;
        animation: rotate 20s linear infinite;
    }
    
    .orbit-1 { width: 100px; height: 100px; top: 100px; left: 100px; }
    .orbit-2 { width: 150px; height: 150px; top: 75px; left: 75px; animation-duration: 30s; }
    .orbit-3 { width: 200px; height: 200px; top: 50px; left: 50px; animation-duration: 40s; }
    
    .planet {
        position: absolute;
        width: 20px;
        height: 20px;
        background: radial-gradient(circle at 30% 30%, #8B5CF6, #2D1B69);
        border-radius: 50%;
        top: -10px;
        left: 50%;
        transform: translateX(-50%);
    }
    
    .central-star {
        position: absolute;
        width: 40px;
        height: 40px;
        background: radial-gradient(circle, #FFF, #8B5CF6);
        border-radius: 50%;
        top: 130px;
        left: 130px;
        box-shadow: 0 0 60px #8B5CF6;
    }
    
    .immersive-ui {
        position: absolute;
        bottom: 2rem;
        left: 50%;
        transform: translateX(-50%);
        text-align: center;
    }
    
    .glow-text {
        font-size: 1.5rem;
        background: linear-gradient(90deg, #8B5CF6, #06B6D4, #8B5CF6);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        animation: glow 2s ease-in-out infinite;
    }
    
    @keyframes rotate {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
    
    @keyframes glow {
        0%, 100% { filter: brightness(1); }
        50% { filter: brightness(1.5); }
    }
`;
document.head.appendChild(style);