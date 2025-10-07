/**
 * Synapse Neural UI Component Library
 * Interactive JavaScript functionality
 */

class ComponentLibrary {
    constructor() {
        this.currentSection = 'introduction';
        this.currentTheme = 'light';
        this.currentColorScheme = 'default';
        this.currentViewport = 'desktop';
        
        this.init();
        this.loadSections();
    }

    init() {
        this.setupThemeToggle();
        this.setupColorScheme();
        this.setupViewportControls();
        this.setupNavigation();
        this.setupSearch();
        this.setupCodeCopying();
        this.setupKeyboardShortcuts();
        
        // Load user preferences
        this.loadPreferences();
    }

    setupThemeToggle() {
        const themeToggle = document.getElementById('theme-toggle');
        themeToggle.addEventListener('click', () => {
            this.toggleTheme();
        });
    }

    setupColorScheme() {
        const colorSchemeSelect = document.getElementById('color-scheme');
        colorSchemeSelect.addEventListener('change', (e) => {
            this.setColorScheme(e.target.value);
        });
    }

    setupViewportControls() {
        const viewportBtns = document.querySelectorAll('.viewport-btn');
        viewportBtns.forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setViewport(e.target.dataset.size);
            });
        });
    }

    setupNavigation() {
        const navLinks = document.querySelectorAll('.nav-section a');
        navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = e.target.dataset.section;
                this.navigateToSection(section);
                
                // Update URL without page reload
                history.pushState({section}, '', `#${section}`);
            });
        });

        // Handle browser back/forward
        window.addEventListener('popstate', (e) => {
            const section = e.state?.section || 'introduction';
            this.navigateToSection(section);
        });

        // Handle initial hash
        const hash = window.location.hash.slice(1);
        if (hash) {
            this.navigateToSection(hash);
        }
    }

    setupSearch() {
        const searchInput = document.getElementById('component-search');
        let searchTimeout;

        searchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.search(e.target.value);
            }, 300);
        });
    }

    setupCodeCopying() {
        // Add event delegation for dynamically added copy buttons
        document.addEventListener('click', (e) => {
            if (e.target.classList.contains('copy-btn')) {
                const codeId = e.target.getAttribute('onclick')?.match(/copyCode\('([^']+)'\)/)?.[1];
                if (codeId) {
                    e.preventDefault();
                    this.copyCode(codeId);
                }
            } else if (e.target.classList.contains('copy-color')) {
                e.preventDefault();
                const color = e.target.parentElement.querySelector('.color-value').textContent;
                this.copyToClipboard(color);
            }
        });
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            // Ctrl/Cmd + K for search focus
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                document.getElementById('component-search').focus();
            }
            
            // T for theme toggle
            if (e.key === 't' && !e.target.matches('input, textarea')) {
                this.toggleTheme();
            }
            
            // Escape to clear search
            if (e.key === 'Escape') {
                const searchInput = document.getElementById('component-search');
                if (searchInput === document.activeElement) {
                    searchInput.blur();
                    this.search('');
                }
            }
        });
    }

    toggleTheme() {
        this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
        document.body.className = document.body.className.replace(/theme-\w+/, `theme-${this.currentTheme}`);
        this.savePreferences();
    }

    setColorScheme(scheme) {
        this.currentColorScheme = scheme;
        document.body.className = document.body.className.replace(/color-scheme-\w+/, '');
        if (scheme !== 'default') {
            document.body.classList.add(`color-scheme-${scheme}`);
        }
        this.savePreferences();
    }

    setViewport(size) {
        this.currentViewport = size;
        
        // Update active button
        document.querySelectorAll('.viewport-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        document.querySelector(`[data-size="${size}"]`).classList.add('active');
        
        // Apply viewport styles to preview areas
        const previews = document.querySelectorAll('.component-preview');
        previews.forEach(preview => {
            preview.className = preview.className.replace(/viewport-\w+/, '');
            preview.classList.add(`viewport-${size}`);
        });
        
        this.savePreferences();
    }

    navigateToSection(sectionId) {
        // Hide current section
        document.querySelectorAll('.component-section').forEach(section => {
            section.classList.remove('active');
        });
        
        // Show target section
        const targetSection = document.getElementById(sectionId);
        if (targetSection) {
            targetSection.classList.add('active');
            this.currentSection = sectionId;
        }
        
        // Update navigation
        document.querySelectorAll('.nav-section a').forEach(link => {
            link.classList.remove('active');
        });
        
        const activeLink = document.querySelector(`[data-section="${sectionId}"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
    }

    search(query) {
        const lowerQuery = query.toLowerCase();
        
        if (!query) {
            // Show all sections and nav items
            document.querySelectorAll('.nav-section').forEach(section => {
                section.style.display = 'block';
            });
            document.querySelectorAll('.nav-section li').forEach(item => {
                item.style.display = 'block';
            });
            return;
        }
        
        // Search through navigation items
        const navSections = document.querySelectorAll('.nav-section');
        navSections.forEach(section => {
            let hasVisibleItems = false;
            const items = section.querySelectorAll('li');
            
            items.forEach(item => {
                const link = item.querySelector('a');
                const text = link.textContent.toLowerCase();
                
                if (text.includes(lowerQuery)) {
                    item.style.display = 'block';
                    hasVisibleItems = true;
                } else {
                    item.style.display = 'none';
                }
            });
            
            section.style.display = hasVisibleItems ? 'block' : 'none';
        });
    }

    copyCode(elementId) {
        const element = document.getElementById(elementId);
        if (!element) return;
        
        const code = element.textContent || element.innerText;
        this.copyToClipboard(code);
    }

    async copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            this.showToast('Copied to clipboard!', 'success');
        } catch (err) {
            // Fallback for older browsers
            const textArea = document.createElement('textarea');
            textArea.value = text;
            document.body.appendChild(textArea);
            textArea.focus();
            textArea.select();
            
            try {
                document.execCommand('copy');
                this.showToast('Copied to clipboard!', 'success');
            } catch (err) {
                this.showToast('Failed to copy', 'error');
            }
            
            document.body.removeChild(textArea);
        }
    }

    showToast(message, type = 'info') {
        // Remove existing toasts
        document.querySelectorAll('.toast').forEach(toast => toast.remove());
        
        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.textContent = message;
        
        // Style the toast
        Object.assign(toast.style, {
            position: 'fixed',
            top: '20px',
            right: '20px',
            padding: '12px 16px',
            backgroundColor: type === 'success' ? 'var(--color-success)' : 
                            type === 'error' ? 'var(--color-error)' : 
                            'var(--color-info)',
            color: 'white',
            borderRadius: 'var(--radius-lg)',
            fontSize: '14px',
            fontWeight: '500',
            zIndex: '9999',
            boxShadow: 'var(--shadow-lg)',
            transform: 'translateX(100%)',
            transition: 'transform 0.3s ease'
        });
        
        document.body.appendChild(toast);
        
        // Animate in
        requestAnimationFrame(() => {
            toast.style.transform = 'translateX(0)';
        });
        
        // Auto remove
        setTimeout(() => {
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    loadPreferences() {
        const preferences = localStorage.getItem('synapse-ui-preferences');
        if (preferences) {
            const prefs = JSON.parse(preferences);
            
            if (prefs.theme) {
                this.currentTheme = prefs.theme;
                document.body.className = document.body.className.replace(/theme-\w+/, `theme-${prefs.theme}`);
            }
            
            if (prefs.colorScheme) {
                this.currentColorScheme = prefs.colorScheme;
                document.getElementById('color-scheme').value = prefs.colorScheme;
                this.setColorScheme(prefs.colorScheme);
            }
            
            if (prefs.viewport) {
                this.setViewport(prefs.viewport);
            }
        }
    }

    savePreferences() {
        const preferences = {
            theme: this.currentTheme,
            colorScheme: this.currentColorScheme,
            viewport: this.currentViewport
        };
        
        localStorage.setItem('synapse-ui-preferences', JSON.stringify(preferences));
    }

    async loadSections() {
        // Load additional sections dynamically
        const sectionsToLoad = [
            'forms', 'cards', 'modals', 'navigation', 'data-display', 
            'feedback', 'neural-widgets', 'pipeline', 'memory', 'graph',
            'document-reader', 'graph-viewer', 'pipeline-monitor', 
            'search-interface', 'entity-panels', 'utilities', 
            'accessibility', 'performance', 'spacing', 'icons'
        ];

        for (const sectionName of sectionsToLoad) {
            await this.loadSection(sectionName);
        }
    }

    async loadSection(sectionName) {
        const section = this.generateSection(sectionName);
        if (section) {
            document.getElementById('main-content').appendChild(section);
        }
    }

    generateSpacingSection() {
        return `
            <div class="section-header">
                <h2>Spacing</h2>
                <p class="section-description">
                    Consistent spacing system for layout and component spacing.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Spacing Scale</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="spacing-demo">
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 4px; height: 20px;"></div>
                                    <div class="spacing-label">--space-xs</div>
                                    <div class="spacing-value">4px / 0.25rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 8px; height: 20px;"></div>
                                    <div class="spacing-label">--space-sm</div>
                                    <div class="spacing-value">8px / 0.5rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 12px; height: 20px;"></div>
                                    <div class="spacing-label">--space-md</div>
                                    <div class="spacing-value">12px / 0.75rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 16px; height: 20px;"></div>
                                    <div class="spacing-label">--space-lg</div>
                                    <div class="spacing-value">16px / 1rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 20px; height: 20px;"></div>
                                    <div class="spacing-label">--space-xl</div>
                                    <div class="spacing-value">20px / 1.25rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 24px; height: 20px;"></div>
                                    <div class="spacing-label">--space-2xl</div>
                                    <div class="spacing-value">24px / 1.5rem</div>
                                </div>
                                <div class="spacing-item">
                                    <div class="spacing-visual" style="width: 32px; height: 20px;"></div>
                                    <div class="spacing-label">--space-3xl</div>
                                    <div class="spacing-value">32px / 2rem</div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>CSS</span>
                                <button class="copy-btn" onclick="copyCode('spacing-vars')">Copy</button>
                            </div>
                            <pre id="spacing-vars"><code>/* Spacing Variables */
--space-xs: 0.25rem;    /* 4px */
--space-sm: 0.5rem;     /* 8px */
--space-md: 0.75rem;    /* 12px */
--space-lg: 1rem;       /* 16px */
--space-xl: 1.25rem;    /* 20px */
--space-2xl: 1.5rem;    /* 24px */
--space-3xl: 2rem;      /* 32px */

/* Usage Examples */
.component {
    padding: var(--space-lg);
    margin-bottom: var(--space-2xl);
    gap: var(--space-md);
}</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    generateIconsSection() {
        return `
            <div class="section-header">
                <h2>Icons</h2>
                <p class="section-description">
                    Icon system for consistent visual communication.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Interface Icons</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="icon-grid">
                                <div class="icon-item">
                                    <div class="icon-display">🔍</div>
                                    <div class="icon-name">Search</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">⚙️</div>
                                    <div class="icon-name">Settings</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">📄</div>
                                    <div class="icon-name">Document</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">🧠</div>
                                    <div class="icon-name">Neural</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">🔗</div>
                                    <div class="icon-name">Connection</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">📊</div>
                                    <div class="icon-name">Graph</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">💭</div>
                                    <div class="icon-name">Memory</div>
                                </div>
                                <div class="icon-item">
                                    <div class="icon-display">⚡</div>
                                    <div class="icon-name">Process</div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('icons')">Copy</button>
                            </div>
                            <pre id="icons"><code>&lt;div class="icon-grid"&gt;
    &lt;div class="icon-item"&gt;
        &lt;div class="icon-display"&gt;🔍&lt;/div&gt;
        &lt;div class="icon-name"&gt;Search&lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="icon-item"&gt;
        &lt;div class="icon-display"&gt;⚙️&lt;/div&gt;
        &lt;div class="icon-name"&gt;Settings&lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    generateUtilitiesSection() {
        return `
            <div class="section-header">
                <h2>Utilities</h2>
                <p class="section-description">
                    Utility classes for quick styling and layout adjustments.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Layout Utilities</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="u-display-flex u-margin-md u-padding-lg u-rounded-lg" style="background: var(--color-bg-secondary); border: 1px solid var(--color-bg-tertiary);">
                                <div class="u-text-center u-width-full">
                                    Centered content with flex display, margin, padding, and rounded corners
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('utilities')">Copy</button>
                            </div>
                            <pre id="utilities"><code>&lt;div class="u-display-flex u-margin-md u-padding-lg u-rounded-lg"&gt;
    &lt;div class="u-text-center u-width-full"&gt;
        Centered content with utilities
    &lt;/div&gt;
&lt;/div&gt;

&lt;!-- Available utility classes --&gt;
&lt;!-- Display: u-display-none, u-display-block, u-display-flex, u-display-grid --&gt;
&lt;!-- Text: u-text-left, u-text-center, u-text-right --&gt;
&lt;!-- Spacing: u-margin-xs, u-padding-lg, etc. --&gt;
&lt;!-- Sizing: u-width-full, u-height-full --&gt;
&lt;!-- Borders: u-rounded-sm, u-rounded-full, etc. --&gt;
&lt;!-- Shadows: u-shadow-sm, u-shadow-lg, etc. --&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    generateAccessibilitySection() {
        return `
            <div class="section-header">
                <h2>Accessibility</h2>
                <p class="section-description">
                    Accessibility features and guidelines for inclusive design.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Accessibility Features</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="accessibility-demo">
                                <h4>Built-in Accessibility</h4>
                                <ul>
                                    <li>✅ WCAG AA compliant color contrast (4.5:1 minimum)</li>
                                    <li>✅ Keyboard navigation support</li>
                                    <li>✅ Screen reader compatible markup</li>
                                    <li>✅ Focus indicators on interactive elements</li>
                                    <li>✅ Semantic HTML structure</li>
                                    <li>✅ Alternative text for images</li>
                                    <li>✅ ARIA labels and roles</li>
                                    <li>✅ Reduced motion support</li>
                                </ul>
                                
                                <h5>Testing Tools</h5>
                                <p>Use the built-in accessibility checker:</p>
                                <button class="btn btn-primary" onclick="runA11yCheck()">Check Accessibility</button>
                                <div id="a11y-results" class="u-margin-lg"></div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>Guidelines</span>
                                <button class="copy-btn" onclick="copyCode('accessibility-guidelines')">Copy</button>
                            </div>
                            <pre id="accessibility-guidelines"><code>/* Accessibility Best Practices */

/* 1. Color Contrast */
/* Ensure 4.5:1 ratio for normal text, 3:1 for large text */

/* 2. Focus Indicators */
.btn:focus {
    outline: none;
    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.2);
}

/* 3. Reduced Motion */
@media (prefers-reduced-motion: reduce) {
    * {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
    }
}

/* 4. Screen Reader Support */
.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    border: 0;
}</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
    
    generatePerformanceSection() {
        return `
            <div class="section-header">
                <h2>Performance</h2>
                <p class="section-description">
                    Performance optimization features and monitoring tools.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Performance Features</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="performance-demo">
                                <h4>Optimization Features</h4>
                                <ul>
                                    <li>⚡ Lazy loading for large datasets</li>
                                    <li>🎯 Virtual scrolling for long lists</li>
                                    <li>🔄 Component memoization</li>
                                    <li>📦 Code splitting and tree shaking</li>
                                    <li>💾 Efficient memory management</li>
                                    <li>🖼️ Image optimization and lazy loading</li>
                                    <li>⚙️ Web Workers for heavy computations</li>
                                    <li>📊 Performance monitoring hooks</li>
                                </ul>
                                
                                <h5>Performance Metrics</h5>
                                <div class="performance-metrics">
                                    <div class="metric">
                                        <span class="metric-label">Bundle Size</span>
                                        <span class="metric-value">< 50KB gzipped</span>
                                    </div>
                                    <div class="metric">
                                        <span class="metric-label">First Paint</span>
                                        <span class="metric-value">< 1.5s</span>
                                    </div>
                                    <div class="metric">
                                        <span class="metric-label">Time to Interactive</span>
                                        <span class="metric-value">< 2.5s</span>
                                    </div>
                                </div>
                                
                                <button class="btn btn-primary" onclick="runPerformanceTest()">Run Performance Test</button>
                                <div id="performance-results" class="u-margin-lg"></div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>Performance Tips</span>
                                <button class="copy-btn" onclick="copyCode('performance-tips')">Copy</button>
                            </div>
                            <pre id="performance-tips"><code>/* Performance Optimization Tips */

/* 1. Lazy Loading */
.lazy-load {
    opacity: 0;
    transition: opacity 0.3s;
}

.lazy-load.loaded {
    opacity: 1;
}

/* 2. Hardware Acceleration */
.smooth-animation {
    will-change: transform;
    transform: translateZ(0);
}

/* 3. Efficient Animations */
.optimized-animation {
    animation: slide 0.3s ease-out;
    animation-fill-mode: both;
}

/* 4. Memory Efficient Selectors */
/* Avoid complex selectors, use classes */
.component { /* Good */ }
div > ul > li:nth-child(3n+1) { /* Avoid */ }

/* 5. Critical CSS Inlining */
/* Inline critical CSS in the <head> */
/* Load non-critical CSS asynchronously */</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <style>
                .performance-metrics {
                    display: grid;
                    gap: var(--space-md);
                    margin: var(--space-lg) 0;
                }
                
                .metric {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: var(--space-md);
                    background: var(--color-bg-secondary);
                    border-radius: var(--radius-md);
                }
                
                .metric-label {
                    font-weight: 500;
                    color: var(--color-text-secondary);
                }
                
                .metric-value {
                    font-weight: 600;
                    color: var(--color-success);
                }
            </style>
        `;
    }

    generateSection(sectionName) {
        const section = document.createElement('section');
        section.id = sectionName;
        section.className = 'component-section';

        switch (sectionName) {
            case 'forms':
                section.innerHTML = this.generateFormsSection();
                break;
            case 'cards':
                section.innerHTML = this.generateCardsSection();
                break;
            case 'modals':
                section.innerHTML = this.generateModalsSection();
                break;
            case 'navigation':
                section.innerHTML = this.generateNavigationSection();
                break;
            case 'data-display':
                section.innerHTML = this.generateDataDisplaySection();
                break;
            case 'feedback':
                section.innerHTML = this.generateFeedbackSection();
                break;
            case 'neural-widgets':
                section.innerHTML = this.generateNeuralWidgetsSection();
                break;
            case 'spacing':
                section.innerHTML = this.generateSpacingSection();
                break;
            case 'icons':
                section.innerHTML = this.generateIconsSection();
                break;
            case 'utilities':
                section.innerHTML = this.generateUtilitiesSection();
                break;
            case 'accessibility':
                section.innerHTML = this.generateAccessibilitySection();
                break;
            case 'performance':
                section.innerHTML = this.generatePerformanceSection();
                break;
            // Placeholder methods for other sections
            case 'pipeline':
                section.innerHTML = '<div class="section-header"><h2>Pipeline</h2><p>Coming soon...</p></div>';
                break;
            case 'memory':
                section.innerHTML = '<div class="section-header"><h2>Memory</h2><p>Coming soon...</p></div>';
                break;
            case 'graph':
                section.innerHTML = '<div class="section-header"><h2>Graph</h2><p>Coming soon...</p></div>';
                break;
            case 'document-reader':
                section.innerHTML = '<div class="section-header"><h2>Document Reader</h2><p>Coming soon...</p></div>';
                break;
            case 'graph-viewer':
                section.innerHTML = '<div class="section-header"><h2>Graph Viewer</h2><p>Coming soon...</p></div>';
                break;
            case 'pipeline-monitor':
                section.innerHTML = '<div class="section-header"><h2>Pipeline Monitor</h2><p>Coming soon...</p></div>';
                break;
            case 'search-interface':
                section.innerHTML = '<div class="section-header"><h2>Search Interface</h2><p>Coming soon...</p></div>';
                break;
            case 'entity-panels':
                section.innerHTML = '<div class="section-header"><h2>Entity Panels</h2><p>Coming soon...</p></div>';
                break;
            default:
                return null;
        }

        return section;
    }

    generateFormsSection() {
        return `
            <div class="section-header">
                <h2>Forms</h2>
                <p class="section-description">
                    Form components optimized for knowledge input and data collection.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Input Fields</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="form-group">
                                <label class="form-label">Text Input</label>
                                <input type="text" class="form-input" placeholder="Enter text...">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Search Input</label>
                                <input type="search" class="form-input form-input-search" placeholder="Search documents...">
                            </div>
                            <div class="form-group">
                                <label class="form-label">Textarea</label>
                                <textarea class="form-textarea" placeholder="Enter your thoughts..." rows="3"></textarea>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('forms-inputs')">Copy</button>
                            </div>
                            <pre id="forms-inputs"><code>&lt;div class="form-group"&gt;
    &lt;label class="form-label"&gt;Text Input&lt;/label&gt;
    &lt;input type="text" class="form-input" placeholder="Enter text..."&gt;
&lt;/div&gt;

&lt;div class="form-group"&gt;
    &lt;label class="form-label"&gt;Search Input&lt;/label&gt;
    &lt;input type="search" class="form-input form-input-search" placeholder="Search documents..."&gt;
&lt;/div&gt;

&lt;div class="form-group"&gt;
    &lt;label class="form-label"&gt;Textarea&lt;/label&gt;
    &lt;textarea class="form-textarea" placeholder="Enter your thoughts..." rows="3"&gt;&lt;/textarea&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <div class="component-showcase">
                <h3>Select and Choice Components</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="form-group">
                                <label class="form-label">Select Dropdown</label>
                                <select class="form-select">
                                    <option>Choose an option</option>
                                    <option>Document</option>
                                    <option>Note</option>
                                    <option>Research</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label class="form-label">Checkboxes</label>
                                <div class="form-checkbox-group">
                                    <label class="form-checkbox">
                                        <input type="checkbox" checked>
                                        <span class="checkmark"></span>
                                        Enable neural processing
                                    </label>
                                    <label class="form-checkbox">
                                        <input type="checkbox">
                                        <span class="checkmark"></span>
                                        Auto-categorize content
                                    </label>
                                </div>
                            </div>
                            
                            <div class="form-group">
                                <label class="form-label">Radio Buttons</label>
                                <div class="form-radio-group">
                                    <label class="form-radio">
                                        <input type="radio" name="processing" value="fast" checked>
                                        <span class="radiomark"></span>
                                        Fast processing
                                    </label>
                                    <label class="form-radio">
                                        <input type="radio" name="processing" value="thorough">
                                        <span class="radiomark"></span>
                                        Thorough analysis
                                    </label>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('forms-choices')">Copy</button>
                            </div>
                            <pre id="forms-choices"><code>&lt;div class="form-group"&gt;
    &lt;label class="form-label"&gt;Select Dropdown&lt;/label&gt;
    &lt;select class="form-select"&gt;
        &lt;option&gt;Choose an option&lt;/option&gt;
        &lt;option&gt;Document&lt;/option&gt;
        &lt;option&gt;Note&lt;/option&gt;
        &lt;option&gt;Research&lt;/option&gt;
    &lt;/select&gt;
&lt;/div&gt;

&lt;label class="form-checkbox"&gt;
    &lt;input type="checkbox" checked&gt;
    &lt;span class="checkmark"&gt;&lt;/span&gt;
    Enable neural processing
&lt;/label&gt;

&lt;label class="form-radio"&gt;
    &lt;input type="radio" name="processing" value="fast" checked&gt;
    &lt;span class="radiomark"&gt;&lt;/span&gt;
    Fast processing
&lt;/label&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <style>
                .form-group {
                    margin-bottom: var(--space-lg);
                }

                .form-label {
                    display: block;
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--color-text-secondary);
                    margin-bottom: var(--space-sm);
                }

                .form-input,
                .form-textarea,
                .form-select {
                    width: 100%;
                    padding: var(--space-md);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-lg);
                    background: var(--color-bg-primary);
                    color: var(--color-text-primary);
                    font-size: 0.875rem;
                    font-family: var(--font-ui);
                    transition: all var(--transition-fast);
                }

                .form-input:focus,
                .form-textarea:focus,
                .form-select:focus {
                    outline: none;
                    border-color: var(--color-neural-primary);
                    box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.1);
                }

                .form-input-search {
                    position: relative;
                    padding-left: var(--space-3xl);
                    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='%236b7280' viewBox='0 0 16 16'%3E%3Cpath d='M11.742 10.344a6.5 6.5 0 1 0-1.397 1.398h-.001c.03.04.062.078.098.115l3.85 3.85a1 1 0 0 0 1.415-1.414l-3.85-3.85a1.007 1.007 0 0 0-.115-.1zM12 6.5a5.5 5.5 0 1 1-11 0 5.5 5.5 0 0 1 11 0z'/%3E%3C/svg%3E");
                    background-repeat: no-repeat;
                    background-position: 12px center;
                }

                .form-textarea {
                    resize: vertical;
                    min-height: 80px;
                }

                .form-checkbox,
                .form-radio {
                    display: flex;
                    align-items: flex-start;
                    gap: var(--space-sm);
                    cursor: pointer;
                    font-size: 0.875rem;
                    line-height: 1.5;
                    margin-bottom: var(--space-md);
                }

                .form-checkbox input,
                .form-radio input {
                    opacity: 0;
                    position: absolute;
                }

                .checkmark,
                .radiomark {
                    width: 18px;
                    height: 18px;
                    border: 2px solid var(--color-bg-tertiary);
                    background: var(--color-bg-primary);
                    transition: all var(--transition-fast);
                    flex-shrink: 0;
                    margin-top: 2px;
                }

                .checkmark {
                    border-radius: var(--radius-sm);
                }

                .radiomark {
                    border-radius: 50%;
                }

                .form-checkbox input:checked + .checkmark,
                .form-radio input:checked + .radiomark {
                    background: var(--color-neural-primary);
                    border-color: var(--color-neural-primary);
                }

                .form-checkbox input:checked + .checkmark::after {
                    content: '✓';
                    display: block;
                    color: white;
                    font-size: 12px;
                    text-align: center;
                    line-height: 14px;
                }

                .form-radio input:checked + .radiomark::after {
                    content: '';
                    display: block;
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: white;
                    margin: 3px auto;
                }

                .form-checkbox-group,
                .form-radio-group {
                    display: flex;
                    flex-direction: column;
                    gap: var(--space-sm);
                }
            </style>
        `;
    }

    generateCardsSection() {
        return `
            <div class="section-header">
                <h2>Cards</h2>
                <p class="section-description">
                    Card components for displaying content, entities, and neural network nodes.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Basic Cards</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="card">
                                <div class="card-header">
                                    <h3 class="card-title">Document Card</h3>
                                    <span class="card-badge">PDF</span>
                                </div>
                                <div class="card-body">
                                    <p>This is a standard document card showing key information about a knowledge artifact.</p>
                                    <div class="card-meta">
                                        <span class="meta-item">📄 Research Paper</span>
                                        <span class="meta-item">⏱️ 5 min read</span>
                                    </div>
                                </div>
                                <div class="card-footer">
                                    <button class="btn btn-ghost btn-small">View</button>
                                    <button class="btn btn-primary btn-small">Process</button>
                                </div>
                            </div>
                            
                            <div class="neural-card">
                                <div class="neural-pulse-indicator"></div>
                                <div class="card-header">
                                    <h3 class="card-title">Neural Entity</h3>
                                    <div class="connection-strength strong"></div>
                                </div>
                                <div class="card-body">
                                    <p>A neural-inspired card with organic animations and connection indicators.</p>
                                    <div class="neural-stats">
                                        <div class="stat">
                                            <span class="stat-label">Strength</span>
                                            <span class="stat-value">0.87</span>
                                        </div>
                                        <div class="stat">
                                            <span class="stat-label">Connections</span>
                                            <span class="stat-value">42</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('cards-basic')">Copy</button>
                            </div>
                            <pre id="cards-basic"><code>&lt;div class="card"&gt;
    &lt;div class="card-header"&gt;
        &lt;h3 class="card-title"&gt;Document Card&lt;/h3&gt;
        &lt;span class="card-badge"&gt;PDF&lt;/span&gt;
    &lt;/div&gt;
    &lt;div class="card-body"&gt;
        &lt;p&gt;This is a standard document card showing key information.&lt;/p&gt;
        &lt;div class="card-meta"&gt;
            &lt;span class="meta-item"&gt;📄 Research Paper&lt;/span&gt;
            &lt;span class="meta-item"&gt;⏱️ 5 min read&lt;/span&gt;
        &lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="card-footer"&gt;
        &lt;button class="btn btn-ghost btn-small"&gt;View&lt;/button&gt;
        &lt;button class="btn btn-primary btn-small"&gt;Process&lt;/button&gt;
    &lt;/div&gt;
&lt;/div&gt;

&lt;div class="neural-card"&gt;
    &lt;div class="neural-pulse-indicator"&gt;&lt;/div&gt;
    &lt;div class="card-header"&gt;
        &lt;h3 class="card-title"&gt;Neural Entity&lt;/h3&gt;
        &lt;div class="connection-strength strong"&gt;&lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="card-body"&gt;
        &lt;p&gt;Neural-inspired card with organic animations.&lt;/p&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <div class="component-showcase">
                <h3>Graph Node Cards</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="graph-node-card concept">
                                <div class="node-type-indicator"></div>
                                <div class="card-body">
                                    <h4 class="node-title">Machine Learning</h4>
                                    <p class="node-description">A method of data analysis that automates analytical model building.</p>
                                    <div class="node-connections">
                                        <span class="connection-count">23 connections</span>
                                    </div>
                                </div>
                            </div>
                            
                            <div class="graph-node-card entity">
                                <div class="node-type-indicator"></div>
                                <div class="card-body">
                                    <h4 class="node-title">Neural Networks</h4>
                                    <p class="node-description">Computing systems inspired by biological neural networks.</p>
                                    <div class="node-connections">
                                        <span class="connection-count">15 connections</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('cards-graph-nodes')">Copy</button>
                            </div>
                            <pre id="cards-graph-nodes"><code>&lt;div class="graph-node-card concept"&gt;
    &lt;div class="node-type-indicator"&gt;&lt;/div&gt;
    &lt;div class="card-body"&gt;
        &lt;h4 class="node-title"&gt;Machine Learning&lt;/h4&gt;
        &lt;p class="node-description"&gt;A method of data analysis...&lt;/p&gt;
        &lt;div class="node-connections"&gt;
            &lt;span class="connection-count"&gt;23 connections&lt;/span&gt;
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;

&lt;div class="graph-node-card entity"&gt;
    &lt;div class="node-type-indicator"&gt;&lt;/div&gt;
    &lt;div class="card-body"&gt;
        &lt;h4 class="node-title"&gt;Neural Networks&lt;/h4&gt;
        &lt;p class="node-description"&gt;Computing systems inspired...&lt;/p&gt;
        &lt;div class="node-connections"&gt;
            &lt;span class="connection-count"&gt;15 connections&lt;/span&gt;
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <style>
                .card {
                    background: var(--color-bg-secondary);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-xl);
                    overflow: hidden;
                    transition: all var(--transition-normal);
                    box-shadow: var(--shadow-sm);
                }

                .card:hover {
                    transform: translateY(-2px);
                    box-shadow: var(--shadow-md);
                    border-color: var(--color-neural-primary);
                }

                .card-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    padding: var(--space-lg) var(--space-lg) 0;
                }

                .card-title {
                    font-size: 1.125rem;
                    font-weight: 600;
                    margin: 0;
                    color: var(--color-text-primary);
                }

                .card-badge {
                    background: var(--color-neural-primary);
                    color: white;
                    padding: var(--space-xs) var(--space-sm);
                    border-radius: var(--radius-full);
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                .card-body {
                    padding: var(--space-lg);
                }

                .card-body p {
                    color: var(--color-text-secondary);
                    margin-bottom: var(--space-md);
                    line-height: 1.5;
                }

                .card-meta {
                    display: flex;
                    gap: var(--space-md);
                    flex-wrap: wrap;
                }

                .meta-item {
                    font-size: 0.75rem;
                    color: var(--color-text-tertiary);
                    display: flex;
                    align-items: center;
                    gap: var(--space-xs);
                }

                .card-footer {
                    padding: 0 var(--space-lg) var(--space-lg);
                    display: flex;
                    gap: var(--space-sm);
                    justify-content: flex-end;
                }

                /* Neural Card Styles */
                .neural-card {
                    position: relative;
                    background: linear-gradient(135deg, var(--color-bg-secondary), var(--color-bg-primary));
                    border: 1px solid var(--color-neural-primary);
                    border-radius: var(--radius-xl);
                    overflow: hidden;
                    transition: all var(--transition-normal);
                    box-shadow: 0 0 20px rgba(99, 102, 241, 0.1);
                }

                .neural-card:hover {
                    transform: translateY(-3px);
                    box-shadow: 0 0 30px rgba(99, 102, 241, 0.2);
                }

                .neural-pulse-indicator {
                    position: absolute;
                    top: var(--space-lg);
                    right: var(--space-lg);
                    width: 8px;
                    height: 8px;
                    background: var(--color-neural-primary);
                    border-radius: 50%;
                    animation: neural-pulse 2s infinite;
                }

                @keyframes neural-pulse {
                    0%, 100% { opacity: 0.5; transform: scale(1); }
                    50% { opacity: 1; transform: scale(1.2); }
                }

                .connection-strength {
                    width: 20px;
                    height: 4px;
                    border-radius: var(--radius-sm);
                    background: var(--color-bg-tertiary);
                    position: relative;
                    overflow: hidden;
                }

                .connection-strength::after {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: 0;
                    height: 100%;
                    border-radius: var(--radius-sm);
                    transition: all var(--transition-normal);
                }

                .connection-strength.strong::after {
                    width: 85%;
                    background: var(--color-memory-strong);
                }

                .connection-strength.moderate::after {
                    width: 60%;
                    background: var(--color-memory-moderate);
                }

                .connection-strength.weak::after {
                    width: 30%;
                    background: var(--color-memory-weak);
                }

                .neural-stats {
                    display: flex;
                    gap: var(--space-lg);
                    margin-top: var(--space-md);
                }

                .stat {
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    text-align: center;
                }

                .stat-label {
                    font-size: 0.75rem;
                    color: var(--color-text-tertiary);
                    margin-bottom: var(--space-xs);
                }

                .stat-value {
                    font-size: 1.125rem;
                    font-weight: 600;
                    color: var(--color-neural-primary);
                }

                /* Graph Node Cards */
                .graph-node-card {
                    position: relative;
                    background: var(--color-bg-secondary);
                    border: 2px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-xl);
                    padding: var(--space-lg);
                    transition: all var(--transition-normal);
                    cursor: pointer;
                    min-width: 200px;
                }

                .graph-node-card:hover {
                    transform: scale(1.02);
                    box-shadow: var(--shadow-lg);
                }

                .graph-node-card.concept {
                    border-color: var(--color-neural-primary);
                }

                .graph-node-card.entity {
                    border-color: var(--color-neural-secondary);
                }

                .node-type-indicator {
                    position: absolute;
                    top: -2px;
                    left: -2px;
                    right: -2px;
                    height: 4px;
                    border-radius: var(--radius-xl) var(--radius-xl) 0 0;
                }

                .graph-node-card.concept .node-type-indicator {
                    background: var(--color-neural-primary);
                }

                .graph-node-card.entity .node-type-indicator {
                    background: var(--color-neural-secondary);
                }

                .node-title {
                    font-size: 1rem;
                    font-weight: 600;
                    margin: 0 0 var(--space-sm) 0;
                    color: var(--color-text-primary);
                }

                .node-description {
                    font-size: 0.875rem;
                    color: var(--color-text-secondary);
                    line-height: 1.4;
                    margin-bottom: var(--space-md);
                    display: -webkit-box;
                    -webkit-line-clamp: 2;
                    -webkit-box-orient: vertical;
                    overflow: hidden;
                }

                .node-connections {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                }

                .connection-count {
                    font-size: 0.75rem;
                    color: var(--color-text-tertiary);
                    font-weight: 500;
                }
            </style>
        `;
    }

    generateModalsSection() {
        return `
            <div class="section-header">
                <h2>Modals</h2>
                <p class="section-description">
                    Modal dialogs for focused interactions and detailed content display.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Basic Modals</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <button class="btn btn-primary" onclick="showModal('demo-modal')">Open Modal</button>
                            <button class="btn btn-secondary" onclick="showModal('fullscreen-modal')">Fullscreen Modal</button>
                            <button class="btn btn-ghost" onclick="showDrawer('demo-drawer')">Open Drawer</button>
                            
                            <!-- Demo Modal -->
                            <div id="demo-modal" class="modal">
                                <div class="modal-backdrop" onclick="hideModal('demo-modal')"></div>
                                <div class="modal-content">
                                    <div class="modal-header">
                                        <h3 class="modal-title">Process Document</h3>
                                        <button class="modal-close" onclick="hideModal('demo-modal')">✖️</button>
                                    </div>
                                    <div class="modal-body">
                                        <p>Configure how this document should be processed through the neural pipeline.</p>
                                        <div class="form-group">
                                            <label class="form-label">Processing Mode</label>
                                            <select class="form-select">
                                                <option>Fast Analysis</option>
                                                <option>Deep Processing</option>
                                                <option>Neural Enhancement</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="modal-footer">
                                        <button class="btn btn-ghost" onclick="hideModal('demo-modal')">Cancel</button>
                                        <button class="btn btn-primary">Start Processing</button>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Fullscreen Modal -->
                            <div id="fullscreen-modal" class="modal modal-fullscreen">
                                <div class="modal-backdrop" onclick="hideModal('fullscreen-modal')"></div>
                                <div class="modal-content">
                                    <div class="modal-header">
                                        <h3 class="modal-title">Document Viewer</h3>
                                        <button class="modal-close" onclick="hideModal('fullscreen-modal')">✖️</button>
                                    </div>
                                    <div class="modal-body">
                                        <div class="document-viewer">
                                            <div class="document-content">
                                                <h4>Sample Document</h4>
                                                <p>This is a fullscreen modal for displaying documents and detailed content. The modal takes up the entire viewport and provides an immersive reading experience.</p>
                                                <p>Content can be scrolled independently within the modal body while maintaining the header and footer in place.</p>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="modal-footer">
                                        <button class="btn btn-ghost">Previous</button>
                                        <button class="btn btn-primary">Next</button>
                                        <button class="btn btn-secondary" onclick="hideModal('fullscreen-modal')">Close</button>
                                    </div>
                                </div>
                            </div>
                            
                            <!-- Demo Drawer -->
                            <div id="demo-drawer" class="drawer drawer-right">
                                <div class="drawer-backdrop" onclick="hideDrawer('demo-drawer')"></div>
                                <div class="drawer-content">
                                    <div class="drawer-header">
                                        <h3 class="drawer-title">Entity Details</h3>
                                        <button class="drawer-close" onclick="hideDrawer('demo-drawer')">✖️</button>
                                    </div>
                                    <div class="drawer-body">
                                        <div class="entity-info">
                                            <h4>Machine Learning</h4>
                                            <p>A method of data analysis that automates analytical model building using algorithms that iteratively learn from data.</p>
                                            
                                            <div class="entity-stats">
                                                <div class="stat-item">
                                                    <span class="stat-label">Connections</span>
                                                    <span class="stat-value">23</span>
                                                </div>
                                                <div class="stat-item">
                                                    <span class="stat-label">Strength</span>
                                                    <span class="stat-value">0.87</span>
                                                </div>
                                                <div class="stat-item">
                                                    <span class="stat-label">Last Updated</span>
                                                    <span class="stat-value">2 days ago</span>
                                                </div>
                                            </div>
                                            
                                            <h5>Related Concepts</h5>
                                            <div class="related-concepts">
                                                <span class="concept-tag">Neural Networks</span>
                                                <span class="concept-tag">Deep Learning</span>
                                                <span class="concept-tag">Artificial Intelligence</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('modals-basic')">Copy</button>
                            </div>
                            <pre id="modals-basic"><code>&lt;!-- Trigger Button --&gt;
&lt;button class="btn btn-primary" onclick="showModal('demo-modal')"&gt;Open Modal&lt;/button&gt;

&lt;!-- Modal --&gt;
&lt;div id="demo-modal" class="modal"&gt;
    &lt;div class="modal-backdrop" onclick="hideModal('demo-modal')"&gt;&lt;/div&gt;
    &lt;div class="modal-content"&gt;
        &lt;div class="modal-header"&gt;
            &lt;h3 class="modal-title"&gt;Process Document&lt;/h3&gt;
            &lt;button class="modal-close" onclick="hideModal('demo-modal')"&gt;✖️&lt;/button&gt;
        &lt;/div&gt;
        &lt;div class="modal-body"&gt;
            &lt;p&gt;Configure how this document should be processed.&lt;/p&gt;
        &lt;/div&gt;
        &lt;div class="modal-footer"&gt;
            &lt;button class="btn btn-ghost"&gt;Cancel&lt;/button&gt;
            &lt;button class="btn btn-primary"&gt;Start Processing&lt;/button&gt;
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;

&lt;!-- Drawer --&gt;
&lt;div id="demo-drawer" class="drawer drawer-right"&gt;
    &lt;div class="drawer-backdrop"&gt;&lt;/div&gt;
    &lt;div class="drawer-content"&gt;
        &lt;div class="drawer-header"&gt;
            &lt;h3 class="drawer-title"&gt;Entity Details&lt;/h3&gt;
            &lt;button class="drawer-close"&gt;✖️&lt;/button&gt;
        &lt;/div&gt;
        &lt;div class="drawer-body"&gt;
            &lt;!-- Drawer content --&gt;
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <style>
                .modal {
                    display: none;
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    z-index: var(--z-modal);
                    align-items: center;
                    justify-content: center;
                    padding: var(--space-lg);
                }

                .modal.active {
                    display: flex;
                }

                .modal-backdrop {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.5);
                    backdrop-filter: blur(4px);
                }

                .modal-content {
                    position: relative;
                    background: var(--color-bg-primary);
                    border-radius: var(--radius-xl);
                    box-shadow: var(--shadow-xl);
                    max-width: 500px;
                    width: 100%;
                    max-height: 80vh;
                    overflow: hidden;
                    display: flex;
                    flex-direction: column;
                    animation: modal-enter 0.3s ease;
                }

                @keyframes modal-enter {
                    from {
                        opacity: 0;
                        transform: scale(0.9) translateY(20px);
                    }
                    to {
                        opacity: 1;
                        transform: scale(1) translateY(0);
                    }
                }

                .modal-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: var(--space-2xl);
                    border-bottom: 1px solid var(--color-bg-tertiary);
                }

                .modal-title {
                    font-size: 1.25rem;
                    font-weight: 600;
                    margin: 0;
                    color: var(--color-text-primary);
                }

                .modal-close,
                .drawer-close {
                    background: none;
                    border: none;
                    font-size: 16px;
                    cursor: pointer;
                    color: var(--color-text-tertiary);
                    transition: all var(--transition-fast);
                    padding: var(--space-xs);
                    border-radius: var(--radius-md);
                }

                .modal-close:hover,
                .drawer-close:hover {
                    background: var(--color-bg-tertiary);
                    color: var(--color-text-primary);
                }

                .modal-body {
                    flex: 1;
                    padding: var(--space-2xl);
                    overflow-y: auto;
                }

                .modal-footer {
                    display: flex;
                    gap: var(--space-sm);
                    justify-content: flex-end;
                    padding: var(--space-2xl);
                    border-top: 1px solid var(--color-bg-tertiary);
                }

                /* Fullscreen Modal */
                .modal-fullscreen .modal-content {
                    max-width: 100%;
                    max-height: 100%;
                    height: 100vh;
                    width: 100vw;
                    border-radius: 0;
                    margin: 0;
                }

                /* Drawer Styles */
                .drawer {
                    display: none;
                    position: fixed;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    z-index: var(--z-modal);
                }

                .drawer.active {
                    display: block;
                }

                .drawer-backdrop {
                    position: absolute;
                    top: 0;
                    left: 0;
                    right: 0;
                    bottom: 0;
                    background: rgba(0, 0, 0, 0.3);
                    backdrop-filter: blur(2px);
                }

                .drawer-content {
                    position: absolute;
                    top: 0;
                    bottom: 0;
                    width: 400px;
                    background: var(--color-bg-primary);
                    box-shadow: var(--shadow-xl);
                    display: flex;
                    flex-direction: column;
                    animation: drawer-enter 0.3s ease;
                }

                .drawer-right .drawer-content {
                    right: 0;
                }

                .drawer-left .drawer-content {
                    left: 0;
                }

                @keyframes drawer-enter {
                    from {
                        transform: translateX(100%);
                    }
                    to {
                        transform: translateX(0);
                    }
                }

                .drawer-left .drawer-content {
                    animation-name: drawer-enter-left;
                }

                @keyframes drawer-enter-left {
                    from {
                        transform: translateX(-100%);
                    }
                    to {
                        transform: translateX(0);
                    }
                }

                .drawer-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: var(--space-2xl);
                    border-bottom: 1px solid var(--color-bg-tertiary);
                }

                .drawer-title {
                    font-size: 1.25rem;
                    font-weight: 600;
                    margin: 0;
                    color: var(--color-text-primary);
                }

                .drawer-body {
                    flex: 1;
                    padding: var(--space-2xl);
                    overflow-y: auto;
                }

                /* Entity Info Styles */
                .entity-info h4 {
                    font-size: 1.5rem;
                    font-weight: 600;
                    margin-bottom: var(--space-md);
                    color: var(--color-text-primary);
                }

                .entity-info p {
                    color: var(--color-text-secondary);
                    line-height: 1.6;
                    margin-bottom: var(--space-2xl);
                }

                .entity-stats {
                    display: grid;
                    gap: var(--space-lg);
                    margin-bottom: var(--space-2xl);
                }

                .stat-item {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: var(--space-md);
                    background: var(--color-bg-secondary);
                    border-radius: var(--radius-lg);
                }

                .stat-label {
                    font-size: 0.875rem;
                    color: var(--color-text-secondary);
                }

                .stat-value {
                    font-weight: 600;
                    color: var(--color-text-primary);
                }

                .entity-info h5 {
                    font-size: 1rem;
                    font-weight: 600;
                    margin-bottom: var(--space-md);
                    color: var(--color-text-primary);
                }

                .related-concepts {
                    display: flex;
                    flex-wrap: wrap;
                    gap: var(--space-sm);
                }

                .concept-tag {
                    background: var(--color-neural-primary);
                    color: white;
                    padding: var(--space-xs) var(--space-md);
                    border-radius: var(--radius-full);
                    font-size: 0.75rem;
                    font-weight: 500;
                }

                /* Document Viewer */
                .document-viewer {
                    height: 100%;
                }

                .document-content {
                    max-width: 800px;
                    margin: 0 auto;
                    font-family: var(--font-reading);
                    line-height: 1.6;
                }

                .document-content h4 {
                    font-size: 2rem;
                    font-weight: 600;
                    margin-bottom: var(--space-2xl);
                    color: var(--color-text-primary);
                }

                .document-content p {
                    margin-bottom: var(--space-lg);
                    color: var(--color-text-secondary);
                }

                @media (max-width: 768px) {
                    .modal {
                        padding: var(--space-sm);
                    }
                    
                    .drawer-content {
                        width: 100%;
                    }
                    
                    .modal-header,
                    .modal-body,
                    .modal-footer,
                    .drawer-header,
                    .drawer-body {
                        padding: var(--space-lg);
                    }
                }
            </style>

            <script>
                function showModal(modalId) {
                    const modal = document.getElementById(modalId);
                    if (modal) {
                        modal.classList.add('active');
                        document.body.style.overflow = 'hidden';
                    }
                }

                function hideModal(modalId) {
                    const modal = document.getElementById(modalId);
                    if (modal) {
                        modal.classList.remove('active');
                        document.body.style.overflow = '';
                    }
                }

                function showDrawer(drawerId) {
                    const drawer = document.getElementById(drawerId);
                    if (drawer) {
                        drawer.classList.add('active');
                        document.body.style.overflow = 'hidden';
                    }
                }

                function hideDrawer(drawerId) {
                    const drawer = document.getElementById(drawerId);
                    if (drawer) {
                        drawer.classList.remove('active');
                        document.body.style.overflow = '';
                    }
                }

                // Close on escape key
                document.addEventListener('keydown', (e) => {
                    if (e.key === 'Escape') {
                        const activeModal = document.querySelector('.modal.active');
                        const activeDrawer = document.querySelector('.drawer.active');
                        
                        if (activeModal) {
                            activeModal.classList.remove('active');
                        }
                        if (activeDrawer) {
                            activeDrawer.classList.remove('active');
                        }
                        
                        if (activeModal || activeDrawer) {
                            document.body.style.overflow = '';
                        }
                    }
                });
            </script>
        `;
    }

    generateNavigationSection() {
        return `
            <div class="section-header">
                <h2>Navigation</h2>
                <p class="section-description">
                    Navigation components including tabs, breadcrumbs, and pagination.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Tabs</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="nav-tabs">
                                <button class="nav-tab active">Documents</button>
                                <button class="nav-tab">Entities</button>
                                <button class="nav-tab">Graph</button>
                                <button class="nav-tab">Memory</button>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('nav-tabs')">Copy</button>
                            </div>
                            <pre id="nav-tabs"><code>&lt;div class="nav-tabs"&gt;
    &lt;button class="nav-tab active"&gt;Documents&lt;/button&gt;
    &lt;button class="nav-tab"&gt;Entities&lt;/button&gt;
    &lt;button class="nav-tab"&gt;Graph&lt;/button&gt;
    &lt;button class="nav-tab"&gt;Memory&lt;/button&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="component-showcase">
                <h3>Breadcrumbs</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <nav class="breadcrumb">
                                <div class="breadcrumb-item">
                                    <a href="#" class="breadcrumb-link">Home</a>
                                    <span class="breadcrumb-separator">→</span>
                                </div>
                                <div class="breadcrumb-item">
                                    <a href="#" class="breadcrumb-link">Documents</a>
                                    <span class="breadcrumb-separator">→</span>
                                </div>
                                <div class="breadcrumb-item">
                                    <span>Research Paper</span>
                                </div>
                            </nav>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('breadcrumb')">Copy</button>
                            </div>
                            <pre id="breadcrumb"><code>&lt;nav class="breadcrumb"&gt;
    &lt;div class="breadcrumb-item"&gt;
        &lt;a href="#" class="breadcrumb-link"&gt;Home&lt;/a&gt;
        &lt;span class="breadcrumb-separator"&gt;→&lt;/span&gt;
    &lt;/div&gt;
    &lt;div class="breadcrumb-item"&gt;
        &lt;a href="#" class="breadcrumb-link"&gt;Documents&lt;/a&gt;
        &lt;span class="breadcrumb-separator"&gt;→&lt;/span&gt;
    &lt;/div&gt;
    &lt;div class="breadcrumb-item"&gt;
        &lt;span&gt;Research Paper&lt;/span&gt;
    &lt;/div&gt;
&lt;/nav&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="component-showcase">
                <h3>Pagination</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <nav class="pagination">
                                <button class="pagination-btn" disabled>← Previous</button>
                                <button class="pagination-btn">1</button>
                                <button class="pagination-btn active">2</button>
                                <button class="pagination-btn">3</button>
                                <span>...</span>
                                <button class="pagination-btn">10</button>
                                <button class="pagination-btn">Next →</button>
                            </nav>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('pagination')">Copy</button>
                            </div>
                            <pre id="pagination"><code>&lt;nav class="pagination"&gt;
    &lt;button class="pagination-btn" disabled&gt;← Previous&lt;/button&gt;
    &lt;button class="pagination-btn"&gt;1&lt;/button&gt;
    &lt;button class="pagination-btn active"&gt;2&lt;/button&gt;
    &lt;button class="pagination-btn"&gt;3&lt;/button&gt;
    &lt;span&gt;...&lt;/span&gt;
    &lt;button class="pagination-btn"&gt;10&lt;/button&gt;
    &lt;button class="pagination-btn"&gt;Next →&lt;/button&gt;
&lt;/nav&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    generateDataDisplaySection() {
        return `
            <div class="section-header">
                <h2>Data Display</h2>
                <p class="section-description">
                    Components for displaying structured data, lists, and hierarchical information.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Data Table</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <table class="data-table">
                                <thead>
                                    <tr>
                                        <th>Document</th>
                                        <th>Type</th>
                                        <th>Status</th>
                                        <th>Strength</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr>
                                        <td>Machine Learning Fundamentals</td>
                                        <td>PDF</td>
                                        <td>Processed</td>
                                        <td>0.92</td>
                                        <td>
                                            <button class="btn btn-small btn-ghost">View</button>
                                            <button class="btn btn-small btn-primary">Edit</button>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>Neural Network Architecture</td>
                                        <td>Article</td>
                                        <td>Processing</td>
                                        <td>0.78</td>
                                        <td>
                                            <button class="btn btn-small btn-ghost">View</button>
                                            <button class="btn btn-small btn-primary">Edit</button>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td>Deep Learning Research</td>
                                        <td>Paper</td>
                                        <td>Pending</td>
                                        <td>0.65</td>
                                        <td>
                                            <button class="btn btn-small btn-ghost">View</button>
                                            <button class="btn btn-small btn-primary">Edit</button>
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('data-table')">Copy</button>
                            </div>
                            <pre id="data-table"><code>&lt;table class="data-table"&gt;
    &lt;thead&gt;
        &lt;tr&gt;
            &lt;th&gt;Document&lt;/th&gt;
            &lt;th&gt;Type&lt;/th&gt;
            &lt;th&gt;Status&lt;/th&gt;
            &lt;th&gt;Strength&lt;/th&gt;
            &lt;th&gt;Actions&lt;/th&gt;
        &lt;/tr&gt;
    &lt;/thead&gt;
    &lt;tbody&gt;
        &lt;tr&gt;
            &lt;td&gt;Machine Learning Fundamentals&lt;/td&gt;
            &lt;td&gt;PDF&lt;/td&gt;
            &lt;td&gt;Processed&lt;/td&gt;
            &lt;td&gt;0.92&lt;/td&gt;
            &lt;td&gt;
                &lt;button class="btn btn-small btn-ghost"&gt;View&lt;/button&gt;
                &lt;button class="btn btn-small btn-primary"&gt;Edit&lt;/button&gt;
            &lt;/td&gt;
        &lt;/tr&gt;
    &lt;/tbody&gt;
&lt;/table&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="component-showcase">
                <h3>Data List</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="data-list">
                                <div class="data-list-item">
                                    <div class="data-list-item-header">
                                        <h4 class="data-list-item-title">Artificial Intelligence Overview</h4>
                                        <span class="data-list-item-meta">2 hours ago</span>
                                    </div>
                                    <div class="data-list-item-content">
                                        A comprehensive overview of artificial intelligence concepts, methodologies, and applications in modern computing.
                                    </div>
                                </div>
                                <div class="data-list-item">
                                    <div class="data-list-item-header">
                                        <h4 class="data-list-item-title">Machine Learning Algorithms</h4>
                                        <span class="data-list-item-meta">1 day ago</span>
                                    </div>
                                    <div class="data-list-item-content">
                                        Detailed analysis of various machine learning algorithms including supervised and unsupervised learning techniques.
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('data-list')">Copy</button>
                            </div>
                            <pre id="data-list"><code>&lt;div class="data-list"&gt;
    &lt;div class="data-list-item"&gt;
        &lt;div class="data-list-item-header"&gt;
            &lt;h4 class="data-list-item-title"&gt;Artificial Intelligence Overview&lt;/h4&gt;
            &lt;span class="data-list-item-meta"&gt;2 hours ago&lt;/span&gt;
        &lt;/div&gt;
        &lt;div class="data-list-item-content"&gt;
            A comprehensive overview of artificial intelligence concepts...
        &lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    generateFeedbackSection() {
        return `
            <div class="section-header">
                <h2>Feedback</h2>
                <p class="section-description">
                    Feedback components including alerts, progress indicators, and notifications.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Alerts</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="alert alert-success">
                                <div class="alert-icon">✅</div>
                                <div class="alert-content">
                                    <div class="alert-title">Processing Complete</div>
                                    <div class="alert-message">Your document has been successfully processed and added to the knowledge base.</div>
                                </div>
                            </div>
                            
                            <div class="alert alert-warning">
                                <div class="alert-icon">⚠️</div>
                                <div class="alert-content">
                                    <div class="alert-title">Memory Decay Warning</div>
                                    <div class="alert-message">Some neural pathways are showing signs of decay. Consider strengthening connections.</div>
                                </div>
                            </div>
                            
                            <div class="alert alert-error">
                                <div class="alert-icon">❌</div>
                                <div class="alert-content">
                                    <div class="alert-title">Processing Failed</div>
                                    <div class="alert-message">Unable to process the document. Please check the format and try again.</div>
                                </div>
                            </div>
                            
                            <div class="alert alert-info">
                                <div class="alert-icon">ℹ️</div>
                                <div class="alert-content">
                                    <div class="alert-title">Neural Enhancement Available</div>
                                    <div class="alert-message">New neural processing algorithms are available for improved analysis.</div>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('alerts')">Copy</button>
                            </div>
                            <pre id="alerts"><code>&lt;div class="alert alert-success"&gt;
    &lt;div class="alert-icon"&gt;✅&lt;/div&gt;
    &lt;div class="alert-content"&gt;
        &lt;div class="alert-title"&gt;Processing Complete&lt;/div&gt;
        &lt;div class="alert-message"&gt;Your document has been successfully processed.&lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;

&lt;div class="alert alert-warning"&gt;
    &lt;div class="alert-icon"&gt;⚠️&lt;/div&gt;
    &lt;div class="alert-content"&gt;
        &lt;div class="alert-title"&gt;Memory Decay Warning&lt;/div&gt;
        &lt;div class="alert-message"&gt;Some neural pathways are showing signs of decay.&lt;/div&gt;
    &lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <div class="component-showcase">
                <h3>Progress Indicators</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="progress-demo">
                                <label>Neural Processing Progress</label>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: 75%;"></div>
                                </div>
                                <div class="progress-text">75% Complete</div>
                            </div>
                            
                            <div class="progress-demo">
                                <label>Memory Strengthening</label>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: 45%;"></div>
                                </div>
                                <div class="progress-text">45% Complete</div>
                            </div>
                            
                            <div class="progress-demo">
                                <label>Graph Analysis</label>
                                <div class="progress-bar">
                                    <div class="progress-fill" style="width: 90%;"></div>
                                </div>
                                <div class="progress-text">90% Complete</div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('progress')">Copy</button>
                            </div>
                            <pre id="progress"><code>&lt;div class="progress-demo"&gt;
    &lt;label&gt;Neural Processing Progress&lt;/label&gt;
    &lt;div class="progress-bar"&gt;
        &lt;div class="progress-fill" style="width: 75%;"&gt;&lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="progress-text"&gt;75% Complete&lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>
            
            <style>
                .progress-demo {
                    margin-bottom: var(--space-2xl);
                }
                
                .progress-demo label {
                    display: block;
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--color-text-secondary);
                    margin-bottom: var(--space-sm);
                }
                
                .progress-text {
                    text-align: center;
                    font-size: 0.875rem;
                    color: var(--color-text-secondary);
                    margin-top: var(--space-sm);
                }
            </style>
        `;
    }

    generateNeuralWidgetsSection() {
        return `
            <div class="section-header">
                <h2>Neural Widgets</h2>
                <p class="section-description">
                    Specialized components for neural processing, memory visualization, and biological-inspired interactions.
                </p>
            </div>
            
            <div class="component-showcase">
                <h3>Processing States</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="processing-indicator active">
                                <div class="processing-ring"></div>
                                <div class="processing-content">
                                    <span class="processing-status">Processing</span>
                                    <span class="processing-detail">Analyzing content...</span>
                                </div>
                            </div>
                            
                            <div class="neural-strength-meter">
                                <div class="strength-label">Memory Strength</div>
                                <div class="strength-bar">
                                    <div class="strength-fill" style="width: 75%;" data-strength="0.75"></div>
                                </div>
                                <div class="strength-value">0.75</div>
                            </div>
                            
                            <div class="decay-indicator">
                                <div class="decay-label">Memory Decay</div>
                                <div class="decay-visualization">
                                    <div class="decay-particle" style="animation-delay: 0s;"></div>
                                    <div class="decay-particle" style="animation-delay: 0.5s;"></div>
                                    <div class="decay-particle" style="animation-delay: 1s;"></div>
                                    <div class="decay-particle" style="animation-delay: 1.5s;"></div>
                                </div>
                                <div class="decay-rate">Rate: 0.05/day</div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('neural-widgets-processing')">Copy</button>
                            </div>
                            <pre id="neural-widgets-processing"><code>&lt;div class="processing-indicator active"&gt;
    &lt;div class="processing-ring"&gt;&lt;/div&gt;
    &lt;div class="processing-content"&gt;
        &lt;span class="processing-status"&gt;Processing&lt;/span&gt;
        &lt;span class="processing-detail"&gt;Analyzing content...&lt;/span&gt;
    &lt;/div&gt;
&lt;/div&gt;

&lt;div class="neural-strength-meter"&gt;
    &lt;div class="strength-label"&gt;Memory Strength&lt;/div&gt;
    &lt;div class="strength-bar"&gt;
        &lt;div class="strength-fill" style="width: 75%;" data-strength="0.75"&gt;&lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="strength-value"&gt;0.75&lt;/div&gt;
&lt;/div&gt;

&lt;div class="decay-indicator"&gt;
    &lt;div class="decay-label"&gt;Memory Decay&lt;/div&gt;
    &lt;div class="decay-visualization"&gt;
        &lt;div class="decay-particle"&gt;&lt;/div&gt;
        &lt;div class="decay-particle" style="animation-delay: 0.5s;"&gt;&lt;/div&gt;
        &lt;div class="decay-particle" style="animation-delay: 1s;"&gt;&lt;/div&gt;
    &lt;/div&gt;
    &lt;div class="decay-rate"&gt;Rate: 0.05/day&lt;/div&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <div class="component-showcase">
                <h3>Entity Badges</h3>
                <div class="showcase-grid">
                    <div class="showcase-item">
                        <div class="component-preview">
                            <div class="entity-badges">
                                <span class="entity-badge concept">Concept</span>
                                <span class="entity-badge person">Person</span>
                                <span class="entity-badge organization">Organization</span>
                                <span class="entity-badge location">Location</span>
                                <span class="entity-badge event">Event</span>
                                <span class="entity-badge topic">Topic</span>
                                <span class="entity-badge relationship">Relationship</span>
                            </div>
                            
                            <div class="connection-badges">
                                <div class="connection-badge strong">
                                    <div class="connection-strength-indicator"></div>
                                    <span>Strong Connection</span>
                                </div>
                                <div class="connection-badge moderate">
                                    <div class="connection-strength-indicator"></div>
                                    <span>Moderate Connection</span>
                                </div>
                                <div class="connection-badge weak">
                                    <div class="connection-strength-indicator"></div>
                                    <span>Weak Connection</span>
                                </div>
                            </div>
                        </div>
                        <div class="component-code">
                            <div class="code-header">
                                <span>HTML</span>
                                <button class="copy-btn" onclick="copyCode('neural-widgets-badges')">Copy</button>
                            </div>
                            <pre id="neural-widgets-badges"><code>&lt;span class="entity-badge concept"&gt;Concept&lt;/span&gt;
&lt;span class="entity-badge person"&gt;Person&lt;/span&gt;
&lt;span class="entity-badge organization"&gt;Organization&lt;/span&gt;
&lt;span class="entity-badge location"&gt;Location&lt;/span&gt;
&lt;span class="entity-badge event"&gt;Event&lt;/span&gt;

&lt;div class="connection-badge strong"&gt;
    &lt;div class="connection-strength-indicator"&gt;&lt;/div&gt;
    &lt;span&gt;Strong Connection&lt;/span&gt;
&lt;/div&gt;</code></pre>
                        </div>
                    </div>
                </div>
            </div>

            <style>
                /* Processing Indicators */
                .processing-indicator {
                    display: flex;
                    align-items: center;
                    gap: var(--space-lg);
                    padding: var(--space-lg);
                    background: var(--color-bg-secondary);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-xl);
                    margin-bottom: var(--space-lg);
                }

                .processing-indicator.active {
                    border-color: var(--color-processing);
                    box-shadow: 0 0 20px rgba(59, 130, 246, 0.1);
                }

                .processing-ring {
                    width: 32px;
                    height: 32px;
                    border: 3px solid var(--color-bg-tertiary);
                    border-top-color: var(--color-processing);
                    border-radius: 50%;
                    animation: processing-spin 1s linear infinite;
                }

                @keyframes processing-spin {
                    to { transform: rotate(360deg); }
                }

                .processing-content {
                    display: flex;
                    flex-direction: column;
                    gap: var(--space-xs);
                }

                .processing-status {
                    font-weight: 600;
                    color: var(--color-processing);
                }

                .processing-detail {
                    font-size: 0.875rem;
                    color: var(--color-text-secondary);
                }

                /* Neural Strength Meter */
                .neural-strength-meter {
                    padding: var(--space-lg);
                    background: var(--color-bg-secondary);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-xl);
                    margin-bottom: var(--space-lg);
                }

                .strength-label {
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--color-text-secondary);
                    margin-bottom: var(--space-sm);
                }

                .strength-bar {
                    height: 8px;
                    background: var(--color-bg-tertiary);
                    border-radius: var(--radius-full);
                    position: relative;
                    margin-bottom: var(--space-sm);
                    overflow: hidden;
                }

                .strength-fill {
                    height: 100%;
                    border-radius: var(--radius-full);
                    transition: all var(--transition-slow);
                    position: relative;
                    overflow: hidden;
                }

                .strength-fill[data-strength^="0.7"],
                .strength-fill[data-strength^="0.8"],
                .strength-fill[data-strength^="0.9"],
                .strength-fill[data-strength="1"] {
                    background: var(--color-memory-strong);
                }

                .strength-fill[data-strength^="0.4"],
                .strength-fill[data-strength^="0.5"],
                .strength-fill[data-strength^="0.6"] {
                    background: var(--color-memory-moderate);
                }

                .strength-fill[data-strength^="0.1"],
                .strength-fill[data-strength^="0.2"],
                .strength-fill[data-strength^="0.3"] {
                    background: var(--color-memory-weak);
                }

                .strength-fill::after {
                    content: '';
                    position: absolute;
                    top: 0;
                    left: -100%;
                    width: 100%;
                    height: 100%;
                    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent);
                    animation: strength-shimmer 2s infinite;
                }

                @keyframes strength-shimmer {
                    0% { left: -100%; }
                    100% { left: 100%; }
                }

                .strength-value {
                    font-size: 0.875rem;
                    font-weight: 600;
                    color: var(--color-text-primary);
                    text-align: center;
                }

                /* Decay Indicator */
                .decay-indicator {
                    padding: var(--space-lg);
                    background: var(--color-bg-secondary);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-xl);
                    margin-bottom: var(--space-lg);
                }

                .decay-label {
                    font-size: 0.875rem;
                    font-weight: 500;
                    color: var(--color-text-secondary);
                    margin-bottom: var(--space-md);
                }

                .decay-visualization {
                    height: 60px;
                    position: relative;
                    background: linear-gradient(to right, var(--color-memory-strong), var(--color-memory-decaying));
                    border-radius: var(--radius-lg);
                    overflow: hidden;
                    margin-bottom: var(--space-sm);
                }

                .decay-particle {
                    position: absolute;
                    width: 4px;
                    height: 4px;
                    background: rgba(255, 255, 255, 0.8);
                    border-radius: 50%;
                    animation: decay-float 3s infinite ease-in-out;
                }

                .decay-particle:nth-child(1) { left: 10%; }
                .decay-particle:nth-child(2) { left: 30%; }
                .decay-particle:nth-child(3) { left: 50%; }
                .decay-particle:nth-child(4) { left: 70%; }

                @keyframes decay-float {
                    0%, 100% { 
                        transform: translateY(50px);
                        opacity: 0;
                    }
                    10%, 90% { 
                        opacity: 1;
                    }
                    50% { 
                        transform: translateY(5px);
                    }
                }

                .decay-rate {
                    font-size: 0.75rem;
                    color: var(--color-text-tertiary);
                    text-align: center;
                }

                /* Entity Badges */
                .entity-badges {
                    display: flex;
                    flex-wrap: wrap;
                    gap: var(--space-sm);
                    margin-bottom: var(--space-2xl);
                }

                .entity-badge {
                    padding: var(--space-xs) var(--space-md);
                    border-radius: var(--radius-full);
                    font-size: 0.75rem;
                    font-weight: 500;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    border: 1px solid;
                }

                .entity-badge.concept {
                    background: rgba(99, 102, 241, 0.1);
                    color: var(--color-neural-primary);
                    border-color: var(--color-neural-primary);
                }

                .entity-badge.person {
                    background: rgba(139, 92, 246, 0.1);
                    color: var(--color-neural-secondary);
                    border-color: var(--color-neural-secondary);
                }

                .entity-badge.organization {
                    background: rgba(16, 185, 129, 0.1);
                    color: var(--color-success);
                    border-color: var(--color-success);
                }

                .entity-badge.location {
                    background: rgba(6, 182, 212, 0.1);
                    color: var(--color-info);
                    border-color: var(--color-info);
                }

                .entity-badge.event {
                    background: rgba(245, 158, 11, 0.1);
                    color: var(--color-warning);
                    border-color: var(--color-warning);
                }

                .entity-badge.topic {
                    background: rgba(217, 119, 6, 0.1);
                    color: var(--color-accent);
                    border-color: var(--color-accent);
                }

                .entity-badge.relationship {
                    background: rgba(239, 68, 68, 0.1);
                    color: var(--color-error);
                    border-color: var(--color-error);
                }

                /* Connection Badges */
                .connection-badges {
                    display: flex;
                    flex-direction: column;
                    gap: var(--space-sm);
                }

                .connection-badge {
                    display: flex;
                    align-items: center;
                    gap: var(--space-md);
                    padding: var(--space-md);
                    background: var(--color-bg-secondary);
                    border: 1px solid var(--color-bg-tertiary);
                    border-radius: var(--radius-lg);
                    font-size: 0.875rem;
                }

                .connection-strength-indicator {
                    width: 20px;
                    height: 20px;
                    border-radius: 50%;
                    position: relative;
                    overflow: hidden;
                }

                .connection-badge.strong .connection-strength-indicator {
                    background: var(--color-memory-strong);
                    animation: connection-pulse-strong 2s infinite;
                }

                .connection-badge.moderate .connection-strength-indicator {
                    background: var(--color-memory-moderate);
                    animation: connection-pulse-moderate 2s infinite;
                }

                .connection-badge.weak .connection-strength-indicator {
                    background: var(--color-memory-weak);
                    animation: connection-pulse-weak 2s infinite;
                }

                @keyframes connection-pulse-strong {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(5, 150, 105, 0.4); }
                    50% { box-shadow: 0 0 0 8px rgba(5, 150, 105, 0); }
                }

                @keyframes connection-pulse-moderate {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.4); }
                    50% { box-shadow: 0 0 0 6px rgba(217, 119, 6, 0); }
                }

                @keyframes connection-pulse-weak {
                    0%, 100% { box-shadow: 0 0 0 0 rgba(220, 38, 38, 0.4); }
                    50% { box-shadow: 0 0 0 4px rgba(220, 38, 38, 0); }
                }
            </style>
        `;
    }

    loadPreferences() {
        const preferences = localStorage.getItem('synapse-ui-preferences');
        if (preferences) {
            const prefs = JSON.parse(preferences);
            
            if (prefs.theme) {
                this.currentTheme = prefs.theme;
                document.body.className = document.body.className.replace(/theme-\w+/, `theme-${prefs.theme}`);
            }
            
            if (prefs.colorScheme) {
                this.currentColorScheme = prefs.colorScheme;
                document.getElementById('color-scheme').value = prefs.colorScheme;
                this.setColorScheme(prefs.colorScheme);
            }
            
            if (prefs.viewport) {
                this.setViewport(prefs.viewport);
            }
        }
    }

    savePreferences() {
        const preferences = {
            theme: this.currentTheme,
            colorScheme: this.currentColorScheme,
            viewport: this.currentViewport
        };
        
        localStorage.setItem('synapse-ui-preferences', JSON.stringify(preferences));
    }
}

// Global functions for backward compatibility
function copyCode(elementId) {
    const element = document.getElementById(elementId);
    if (!element) return;
    
    const code = element.textContent || element.innerText;
    copyToClipboard(code);
}

function copyToClipboard(text) {
    if (window.componentLibrary) {
        window.componentLibrary.copyToClipboard(text);
    }
}

// Initialize the component library when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.componentLibrary = new ComponentLibrary();
});

// Additional utility functions
function generateComponentVariations(componentName, variations) {
    // Generate multiple variations of a component for testing
    return variations.map(variation => ({
        name: `${componentName} - ${variation.name}`,
        html: variation.html,
        css: variation.css || '',
        js: variation.js || ''
    }));
}

function validateAccessibility(element) {
    // Basic accessibility validation
    const issues = [];
    
    // Check for alt text on images
    const images = element.querySelectorAll('img');
    images.forEach(img => {
        if (!img.hasAttribute('alt')) {
            issues.push('Missing alt attribute on image');
        }
    });
    
    // Check for form labels
    const inputs = element.querySelectorAll('input, select, textarea');
    inputs.forEach(input => {
        const label = element.querySelector(`label[for="${input.id}"]`) || 
                     input.closest('label');
        if (!label && input.type !== 'hidden') {
            issues.push(`Missing label for ${input.type} input`);
        }
    });
    
    // Check for proper heading hierarchy
    const headings = element.querySelectorAll('h1, h2, h3, h4, h5, h6');
    let lastLevel = 0;
    headings.forEach(heading => {
        const level = parseInt(heading.tagName.charAt(1));
        if (level > lastLevel + 1) {
            issues.push('Heading hierarchy skips levels');
        }
        lastLevel = level;
    });
    
    return issues;
}

function measurePerformance(componentName, testFunction) {
    // Performance measurement utility
    const startTime = performance.now();
    
    testFunction();
    
    const endTime = performance.now();
    const duration = endTime - startTime;
    
    console.log(`${componentName} performance: ${duration.toFixed(2)}ms`);
    
    return {
        component: componentName,
        duration: duration,
        timestamp: new Date().toISOString()
    };
}

// Additional utility functions for the component library
function runA11yCheck() {
    const resultsContainer = document.getElementById('a11y-results');
    if (!resultsContainer) return;
    
    resultsContainer.innerHTML = '<div class="alert alert-info"><div class="alert-content">Running accessibility check...</div></div>';
    
    setTimeout(() => {
        const issues = validateAccessibility(document);
        
        if (issues.length === 0) {
            resultsContainer.innerHTML = `
                <div class="alert alert-success">
                    <div class="alert-icon">✅</div>
                    <div class="alert-content">
                        <div class="alert-title">Accessibility Check Passed</div>
                        <div class="alert-message">No accessibility issues found on this page.</div>
                    </div>
                </div>
            `;
        } else {
            const issueList = issues.map(issue => `<li>${issue}</li>`).join('');
            resultsContainer.innerHTML = `
                <div class="alert alert-warning">
                    <div class="alert-icon">⚠️</div>
                    <div class="alert-content">
                        <div class="alert-title">Accessibility Issues Found</div>
                        <div class="alert-message">
                            <ul style="margin: var(--space-sm) 0 0 var(--space-lg); padding: 0;">
                                ${issueList}
                            </ul>
                        </div>
                    </div>
                </div>
            `;
        }
    }, 1000);
}

function runPerformanceTest() {
    const resultsContainer = document.getElementById('performance-results');
    if (!resultsContainer) return;
    
    resultsContainer.innerHTML = '<div class="alert alert-info"><div class="alert-content">Running performance analysis...</div></div>';
    
    // Simulate performance testing
    setTimeout(() => {
        const metrics = {
            bundleSize: '42KB',
            firstPaint: '1.2s',
            timeToInteractive: '2.1s',
            renderTime: `${Math.random() * 50 + 10}ms`,
            memoryUsage: `${Math.random() * 20 + 5}MB`
        };
        
        resultsContainer.innerHTML = `
            <div class="alert alert-success">
                <div class="alert-icon">⚡</div>
                <div class="alert-content">
                    <div class="alert-title">Performance Test Complete</div>
                    <div class="alert-message">
                        <div class="performance-metrics" style="margin-top: var(--space-md);">
                            <div class="metric">
                                <span class="metric-label">Bundle Size</span>
                                <span class="metric-value">${metrics.bundleSize}</span>
                            </div>
                            <div class="metric">
                                <span class="metric-label">First Paint</span>
                                <span class="metric-value">${metrics.firstPaint}</span>
                            </div>
                            <div class="metric">
                                <span class="metric-label">Time to Interactive</span>
                                <span class="metric-value">${metrics.timeToInteractive}</span>
                            </div>
                            <div class="metric">
                                <span class="metric-label">Render Time</span>
                                <span class="metric-value">${metrics.renderTime}</span>
                            </div>
                            <div class="metric">
                                <span class="metric-label">Memory Usage</span>
                                <span class="metric-value">${metrics.memoryUsage}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }, 2000);
}

// Component interaction handlers
function handleTabClick(event) {
    // Remove active class from all tabs
    const tabs = event.target.closest('.nav-tabs').querySelectorAll('.nav-tab');
    tabs.forEach(tab => tab.classList.remove('active'));
    
    // Add active class to clicked tab
    event.target.classList.add('active');
}

function handleTreeNodeToggle(event) {
    const node = event.target.closest('.tree-node');
    if (node) {
        node.classList.toggle('expanded');
        node.classList.toggle('collapsed');
    }
}

// Add event delegation for component interactions
document.addEventListener('click', (e) => {
    if (e.target.matches('.nav-tab')) {
        handleTabClick(e);
    } else if (e.target.matches('.tree-node-toggle')) {
        handleTreeNodeToggle(e);
    }
});

// Progress bar animation utility
function animateProgressBar(progressBar, targetWidth, duration = 1000) {
    const startWidth = parseInt(progressBar.style.width) || 0;
    const startTime = performance.now();
    
    function updateProgress(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function (ease-out)
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentWidth = startWidth + (targetWidth - startWidth) * easeOut;
        
        progressBar.style.width = `${currentWidth}%`;
        
        if (progress < 1) {
            requestAnimationFrame(updateProgress);
        }
    }
    
    requestAnimationFrame(updateProgress);
}

// Initialize component library features
function initializeComponentFeatures() {
    // Animate progress bars on page load
    const progressBars = document.querySelectorAll('.progress-fill');
    progressBars.forEach((bar, index) => {
        const targetWidth = parseInt(bar.style.width) || 0;
        bar.style.width = '0%';
        
        setTimeout(() => {
            animateProgressBar(bar, targetWidth);
        }, index * 200);
    });
    
    // Initialize tree nodes as collapsed
    const treeNodes = document.querySelectorAll('.tree-node');
    treeNodes.forEach(node => {
        node.classList.add('collapsed');
    });
}

// Run initialization when DOM is ready
document.addEventListener('DOMContentLoaded', initializeComponentFeatures);

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        ComponentLibrary,
        generateComponentVariations,
        validateAccessibility,
        measurePerformance,
        runA11yCheck,
        runPerformanceTest,
        animateProgressBar
    };
}