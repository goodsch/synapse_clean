# Synapse Neural UI Component Library

A comprehensive design system for neural text processing interfaces, inspired by biological pathways and optimized for knowledge work.

## 🧠 Overview

The Synapse Neural UI Component Library provides a complete set of components and design tokens for building sophisticated knowledge management and text processing interfaces. The system is built with accessibility, performance, and neural-inspired design principles at its core.

## 🚀 Features

### Design System Foundation
- **Color System**: Neural-inspired color palette with memory strength indicators
- **Typography**: Optimized font scales for reading and interface elements
- **Spacing System**: Consistent spacing tokens based on biological proportions
- **Accessibility**: WCAG AA compliant with high contrast and keyboard navigation

### Core Components
- **Buttons**: Primary, secondary, ghost, and icon variants
- **Forms**: Inputs, textareas, selects, checkboxes, and radio buttons
- **Cards**: Document cards, neural cards, and graph node cards
- **Modals**: Standard modals, fullscreen dialogs, and slide-out drawers
- **Navigation**: Tabs, breadcrumbs, and pagination components
- **Data Display**: Tables, lists, and hierarchical tree views
- **Feedback**: Alerts, progress indicators, and toast notifications

### Neural-Specific Components
- **Processing Indicators**: Animated neural processing states
- **Memory Strength Meters**: Visual memory decay and strengthening
- **Entity Badges**: Semantic entity type identification
- **Connection Indicators**: Neural pathway strength visualization
- **Decay Animations**: Biological-inspired memory decay effects

### Compound Components
- **Document Reader**: Immersive reading interface with annotations
- **Graph Viewer**: Interactive knowledge graph exploration
- **Pipeline Monitor**: Neural processing pipeline visualization
- **Search Interface**: Intelligent search with filtering
- **Entity Panels**: Detailed entity information displays

## 📁 File Structure

```
ui-prototypes/public/
├── component-library.html          # Main component showcase
├── css/
│   └── component-library.css       # Complete CSS design system
├── js/
│   └── component-library.js        # Interactive functionality
└── README.md                       # This documentation
```

## 🎯 Getting Started

### Basic Usage

1. Include the CSS and JavaScript files:
```html
<link rel="stylesheet" href="css/component-library.css">
<script src="js/component-library.js"></script>
```

2. Use components with semantic HTML:
```html
<button class="btn btn-primary">Primary Button</button>
<div class="neural-card">
    <div class="card-body">Neural content here</div>
</div>
```

### Theme System

The library supports multiple themes and color schemes:

```html
<body class="theme-light color-scheme-default">
    <!-- Light theme with default colors -->
</body>

<body class="theme-dark color-scheme-neural">
    <!-- Dark theme with neural color palette -->
</body>
```

Available themes:
- `theme-light` / `theme-dark`

Available color schemes:
- `color-scheme-default`
- `color-scheme-neural`
- `color-scheme-graph`
- `color-scheme-memory`

### Responsive Design

All components are built with responsive design principles:

```css
/* Components adapt to viewport size */
@media (max-width: 768px) {
    .component {
        /* Mobile-optimized styles */
    }
}
```

## 🎨 Design Tokens

### Colors

```css
/* Primary Colors */
--color-neural-primary: #6366f1;
--color-neural-secondary: #8b5cf6;
--color-accent: #d97706;

/* State Colors */
--color-success: #10b981;
--color-warning: #f59e0b;
--color-error: #ef4444;
--color-info: #06b6d4;

/* Memory Colors */
--color-memory-strong: #059669;
--color-memory-moderate: #d97706;
--color-memory-weak: #dc2626;
--color-memory-decaying: #7c2d12;
```

### Typography

```css
/* Font Families */
--font-ui: 'Inter', sans-serif;
--font-reading: 'Source Serif Pro', serif;
--font-mono: 'Fira Code', monospace;

/* Type Scale */
--type-display-1: 3rem;      /* 48px */
--type-heading-1: 2rem;      /* 32px */
--type-body: 1rem;           /* 16px */
--type-caption: 0.75rem;     /* 12px */
```

### Spacing

```css
/* Spacing Scale */
--space-xs: 0.25rem;    /* 4px */
--space-sm: 0.5rem;     /* 8px */
--space-md: 0.75rem;    /* 12px */
--space-lg: 1rem;       /* 16px */
--space-xl: 1.25rem;    /* 20px */
--space-2xl: 1.5rem;    /* 24px */
--space-3xl: 2rem;      /* 32px */
```

## 🧩 Component Examples

### Button Component

```html
<!-- Basic buttons -->
<button class="btn btn-primary">Primary</button>
<button class="btn btn-secondary">Secondary</button>
<button class="btn btn-ghost">Ghost</button>

<!-- Button sizes -->
<button class="btn btn-primary btn-small">Small</button>
<button class="btn btn-primary">Medium</button>
<button class="btn btn-primary btn-large">Large</button>

<!-- Icon buttons -->
<button class="btn btn-icon" title="Settings">⚙️</button>

<!-- Button states -->
<button class="btn btn-primary" disabled>Disabled</button>
<button class="btn btn-primary loading">
    <span class="btn-spinner"></span>
    Loading
</button>
```

### Form Components

```html
<!-- Input field -->
<div class="form-group">
    <label class="form-label">Document Title</label>
    <input type="text" class="form-input" placeholder="Enter title...">
</div>

<!-- Checkbox -->
<label class="form-checkbox">
    <input type="checkbox" checked>
    <span class="checkmark"></span>
    Enable neural processing
</label>

<!-- Select dropdown -->
<select class="form-select">
    <option>Choose processing mode</option>
    <option>Fast Analysis</option>
    <option>Deep Processing</option>
</select>
```

### Neural Components

```html
<!-- Processing indicator -->
<div class="processing-indicator active">
    <div class="processing-ring"></div>
    <div class="processing-content">
        <span class="processing-status">Processing</span>
        <span class="processing-detail">Analyzing content...</span>
    </div>
</div>

<!-- Memory strength meter -->
<div class="neural-strength-meter">
    <div class="strength-label">Memory Strength</div>
    <div class="strength-bar">
        <div class="strength-fill" style="width: 75%;" data-strength="0.75"></div>
    </div>
    <div class="strength-value">0.75</div>
</div>

<!-- Entity badge -->
<span class="entity-badge concept">Concept</span>
<span class="entity-badge person">Person</span>
<span class="entity-badge organization">Organization</span>
```

### Card Components

```html
<!-- Document card -->
<div class="card">
    <div class="card-header">
        <h3 class="card-title">Research Paper</h3>
        <span class="card-badge">PDF</span>
    </div>
    <div class="card-body">
        <p>Neural network fundamentals and applications in modern AI systems.</p>
        <div class="card-meta">
            <span class="meta-item">📄 Research</span>
            <span class="meta-item">⏱️ 15 min read</span>
        </div>
    </div>
    <div class="card-footer">
        <button class="btn btn-ghost btn-small">View</button>
        <button class="btn btn-primary btn-small">Process</button>
    </div>
</div>

<!-- Neural card -->
<div class="neural-card">
    <div class="neural-pulse-indicator"></div>
    <div class="card-header">
        <h3 class="card-title">Neural Entity</h3>
        <div class="connection-strength strong"></div>
    </div>
    <div class="card-body">
        <p>Biologically-inspired neural component with organic animations.</p>
        <div class="neural-stats">
            <div class="stat">
                <span class="stat-label">Strength</span>
                <span class="stat-value">0.87</span>
            </div>
        </div>
    </div>
</div>
```

## ♿ Accessibility Features

The component library includes comprehensive accessibility support:

### Built-in Features
- ✅ WCAG AA compliant color contrast (4.5:1 minimum)
- ✅ Keyboard navigation support for all interactive elements
- ✅ Screen reader compatible markup with ARIA labels
- ✅ Focus indicators with high visibility
- ✅ Semantic HTML structure throughout
- ✅ Alternative text requirements for images
- ✅ Proper heading hierarchy
- ✅ Reduced motion support via `prefers-reduced-motion`

### Testing Tools

Use the built-in accessibility checker:

```javascript
// Run accessibility validation
const issues = validateAccessibility(document);
console.log('Accessibility issues:', issues);

// Or use the UI checker
runA11yCheck(); // Updates the results container
```

### Screen Reader Support

```css
/* Screen reader only content */
.sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    border: 0;
}
```

## ⚡ Performance Features

### Optimization Strategies
- **Lazy Loading**: Components load content on demand
- **Virtual Scrolling**: Efficient rendering of large datasets
- **Code Splitting**: Load only necessary components
- **Memory Management**: Automatic cleanup and garbage collection
- **Hardware Acceleration**: GPU-optimized animations
- **Efficient Selectors**: Optimized CSS for fast rendering

### Performance Metrics
- Bundle Size: < 50KB gzipped
- First Paint: < 1.5s
- Time to Interactive: < 2.5s
- Memory Usage: Optimized for long-running sessions

### Testing Performance

```javascript
// Measure component performance
const metrics = measurePerformance('ComponentName', () => {
    // Component rendering or interaction
});

// Or use the UI performance test
runPerformanceTest(); // Updates results container
```

## 🛠 Utility Classes

The library includes utility classes for quick styling:

```css
/* Display utilities */
.u-display-none { display: none; }
.u-display-flex { display: flex; }
.u-display-grid { display: grid; }

/* Text alignment */
.u-text-left { text-align: left; }
.u-text-center { text-align: center; }
.u-text-right { text-align: right; }

/* Spacing utilities */
.u-margin-xs { margin: var(--space-xs); }
.u-padding-lg { padding: var(--space-lg); }

/* Border utilities */
.u-rounded-sm { border-radius: var(--radius-sm); }
.u-rounded-full { border-radius: var(--radius-full); }

/* Shadow utilities */
.u-shadow-sm { box-shadow: var(--shadow-sm); }
.u-shadow-lg { box-shadow: var(--shadow-lg); }
```

## 🎮 Interactive Features

### Theme Switching

```javascript
// Toggle between light and dark themes
const library = new ComponentLibrary();
library.toggleTheme();

// Set specific color scheme
library.setColorScheme('neural');

// Set viewport size for testing
library.setViewport('mobile');
```

### Component Search

```javascript
// Search through components
library.search('button'); // Shows only button-related components
library.search(''); // Shows all components
```

### Code Copying

```javascript
// Copy component code to clipboard
copyCode('component-id');

// Copy color values
copyToClipboard('#6366f1');
```

## 🔧 Customization

### Custom Color Schemes

Create custom color schemes by defining CSS custom properties:

```css
.color-scheme-custom {
    --color-neural-primary: #your-color;
    --color-neural-secondary: #your-color;
    --color-accent: #your-color;
    /* Define all color tokens */
}
```

### Component Variants

Extend existing components with new variants:

```css
.btn-custom {
    /* Inherit from .btn */
    background: linear-gradient(135deg, #your-gradient);
    border: 2px solid #your-border;
}

.card-highlight {
    /* Inherit from .card */
    border-left: 4px solid var(--color-accent);
    background: var(--color-accent-lightest);
}
```

## 📱 Responsive Breakpoints

```css
/* Mobile first approach */
.component { /* Mobile styles */ }

@media (min-width: 768px) {
    .component { /* Tablet styles */ }
}

@media (min-width: 1024px) {
    .component { /* Desktop styles */ }
}

@media (min-width: 1200px) {
    .component { /* Large desktop styles */ }
}
```

## 🧪 Testing

### Browser Support
- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

### Testing Components

```javascript
// Test component variations
const variations = generateComponentVariations('button', [
    { name: 'Primary', html: '<button class="btn btn-primary">Test</button>' },
    { name: 'Secondary', html: '<button class="btn btn-secondary">Test</button>' }
]);

// Validate accessibility
const element = document.querySelector('.component');
const issues = validateAccessibility(element);

// Measure performance
const performance = measurePerformance('button-click', () => {
    button.click();
});
```

## 🤝 Contributing

### Development Setup
1. Clone the repository
2. Open `component-library.html` in your browser
3. Make changes to CSS/JS files
4. Test across different browsers and devices

### Component Guidelines
- Follow semantic HTML structure
- Ensure keyboard accessibility
- Include proper ARIA labels
- Test with screen readers
- Optimize for performance
- Document all props and variants

## 📄 License

This component library is part of the Synapse Neural Text Processing system and follows the project's licensing terms.

## 🔗 Related Resources

- [Synapse Architecture Documentation](../docs/architecture/)
- [Neural Processing Pipeline](../src/api/)
- [Knowledge Graph Visualization](../src/visualization/)
- [Performance Benchmarks](../tests/performance/)

---

Built with ❤️ for knowledge workers and neural processing enthusiasts.