# Design Consistency Patterns for Synapse System

## Overview

This document defines the design system patterns and consistency validation framework for the Synapse neural coordination system. It ensures unified user experience across Cortex, NeuroGarden, and Dashboard modules while maintaining accessibility and usability standards.

## Design System Architecture

### 1. Visual Hierarchy

#### Typography Scale
```css
/* Primary Type Scale */
--text-scale-6xl: 3.75rem;   /* 60px - Main headings */
--text-scale-5xl: 3rem;      /* 48px - Section headings */
--text-scale-4xl: 2.25rem;   /* 36px - Module headings */
--text-scale-3xl: 1.875rem;  /* 30px - Component headings */
--text-scale-2xl: 1.5rem;    /* 24px - Subsection headings */
--text-scale-xl: 1.25rem;    /* 20px - Large text */
--text-scale-lg: 1.125rem;   /* 18px - Body large */
--text-scale-base: 1rem;     /* 16px - Body text */
--text-scale-sm: 0.875rem;   /* 14px - Small text */
--text-scale-xs: 0.75rem;    /* 12px - Captions */
```

#### Font Weights
```css
--font-weight-light: 300;
--font-weight-normal: 400;
--font-weight-medium: 500;
--font-weight-semibold: 600;
--font-weight-bold: 700;
```

### 2. Color System

#### Semantic Color Palette
```css
/* Primary Colors - Neural Network Theme */
--color-primary-50: #f0f9ff;   /* Lightest blue */
--color-primary-100: #e0f2fe;  /* Very light blue */
--color-primary-200: #bae6fd;  /* Light blue */
--color-primary-300: #7dd3fc;  /* Medium light blue */
--color-primary-400: #38bdf8;  /* Medium blue */
--color-primary-500: #0ea5e9;  /* Base blue */
--color-primary-600: #0284c7;  /* Medium dark blue */
--color-primary-700: #0369a1;  /* Dark blue */
--color-primary-800: #075985;  /* Very dark blue */
--color-primary-900: #0c4a6e;  /* Darkest blue */

/* Secondary Colors - Cognitive Enhancement */
--color-secondary-50: #fdf4ff;  /* Lightest purple */
--color-secondary-100: #fae8ff; /* Very light purple */
--color-secondary-200: #f3e8ff; /* Light purple */
--color-secondary-300: #e9d5ff; /* Medium light purple */
--color-secondary-400: #d8b4fe; /* Medium purple */
--color-secondary-500: #c084fc; /* Base purple */
--color-secondary-600: #a855f7; /* Medium dark purple */
--color-secondary-700: #9333ea; /* Dark purple */
--color-secondary-800: #7c3aed; /* Very dark purple */
--color-secondary-900: #6b21a8; /* Darkest purple */

/* Status Colors */
--color-success-50: #f0fdf4;
--color-success-500: #22c55e;
--color-success-700: #15803d;

--color-warning-50: #fffbeb;
--color-warning-500: #f59e0b;
--color-warning-700: #b45309;

--color-error-50: #fef2f2;
--color-error-500: #ef4444;
--color-error-700: #c53030;

--color-info-50: #eff6ff;
--color-info-500: #3b82f6;
--color-info-700: #1d4ed8;
```

#### Neutral Palette
```css
--color-gray-50: #f9fafb;
--color-gray-100: #f3f4f6;
--color-gray-200: #e5e7eb;
--color-gray-300: #d1d5db;
--color-gray-400: #9ca3af;
--color-gray-500: #6b7280;
--color-gray-600: #4b5563;
--color-gray-700: #374151;
--color-gray-800: #1f2937;
--color-gray-900: #111827;
```

### 3. Spacing System

#### Consistent Spacing Scale
```css
--space-px: 1px;
--space-0: 0;
--space-1: 0.25rem;  /* 4px */
--space-2: 0.5rem;   /* 8px */
--space-3: 0.75rem;  /* 12px */
--space-4: 1rem;     /* 16px */
--space-5: 1.25rem;  /* 20px */
--space-6: 1.5rem;   /* 24px */
--space-8: 2rem;     /* 32px */
--space-10: 2.5rem;  /* 40px */
--space-12: 3rem;    /* 48px */
--space-16: 4rem;    /* 64px */
--space-20: 5rem;    /* 80px */
--space-24: 6rem;    /* 96px */
--space-32: 8rem;    /* 128px */
```

### 4. Elevation System

#### Shadow Levels
```css
--shadow-xs: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
--shadow-sm: 0 1px 3px 0 rgba(0, 0, 0, 0.1), 0 1px 2px 0 rgba(0, 0, 0, 0.06);
--shadow-md: 0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06);
--shadow-lg: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05);
--shadow-xl: 0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04);
--shadow-2xl: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
--shadow-inner: inset 0 2px 4px 0 rgba(0, 0, 0, 0.06);
```

## Component Patterns

### 1. Navigation Components

#### Hierarchical Navigation (Cortex)
```html
<nav class="hierarchical-nav" role="navigation" aria-label="Taxonomy navigation">
  <ol class="breadcrumb" role="list">
    <li><a href="/" aria-current="page">Root</a></li>
    <li><a href="/category">Category</a></li>
    <li><span aria-current="page">Current Node</span></li>
  </ol>
  
  <div class="nav-tree" role="tree" aria-label="Content hierarchy">
    <ul role="group">
      <li role="treeitem" aria-expanded="true">
        <button class="node-toggle" aria-controls="child-nodes-1">
          <span class="node-icon" aria-hidden="true">📁</span>
          <span class="node-label">Parent Node</span>
        </button>
        <ul id="child-nodes-1" role="group">
          <li role="treeitem" tabindex="0">
            <span class="node-icon" aria-hidden="true">📄</span>
            <span class="node-label">Child Node</span>
          </li>
        </ul>
      </li>
    </ul>
  </div>
</nav>
```

#### Reading Navigation (NeuroGarden)
```html
<nav class="reading-nav" role="navigation" aria-label="Reading controls">
  <div class="reading-controls">
    <button class="control-btn" aria-label="Previous chapter">
      <span aria-hidden="true">←</span>
      Previous
    </button>
    
    <div class="progress-indicator" role="progressbar" 
         aria-valuenow="65" aria-valuemin="0" aria-valuemax="100">
      <span class="progress-text">65% complete</span>
      <div class="progress-bar">
        <div class="progress-fill" style="width: 65%"></div>
      </div>
    </div>
    
    <button class="control-btn" aria-label="Next chapter">
      Next
      <span aria-hidden="true">→</span>
    </button>
  </div>
</nav>
```

### 2. Input Components

#### Search Interface
```html
<div class="search-container" role="search">
  <label for="main-search" class="sr-only">Search content</label>
  <div class="search-input-wrapper">
    <input 
      id="main-search"
      type="search"
      placeholder="Search across taxonomy..."
      aria-describedby="search-help"
      autocomplete="off"
      spellcheck="false"
    >
    <button type="submit" class="search-submit" aria-label="Execute search">
      <span class="icon-search" aria-hidden="true">🔍</span>
    </button>
  </div>
  <div id="search-help" class="search-help">
    Use quotes for exact phrases, + for required terms
  </div>
</div>
```

#### Filter Controls
```html
<fieldset class="filter-group">
  <legend class="filter-legend">Filter by content type</legend>
  <div class="filter-options" role="group" aria-labelledby="filter-legend">
    <label class="filter-option">
      <input type="checkbox" name="content-type" value="pdf">
      <span class="filter-label">PDF Documents</span>
      <span class="filter-count" aria-label="23 PDF documents">(23)</span>
    </label>
    <label class="filter-option">
      <input type="checkbox" name="content-type" value="article">
      <span class="filter-label">Articles</span>
      <span class="filter-count" aria-label="156 articles">(156)</span>
    </label>
  </div>
</fieldset>
```

### 3. Data Display Components

#### Content Cards
```html
<article class="content-card" role="article">
  <header class="card-header">
    <h3 class="card-title">
      <a href="/content/123" class="card-link">Document Title</a>
    </h3>
    <div class="card-meta">
      <span class="content-type" aria-label="Content type">PDF</span>
      <time datetime="2024-01-15" class="publish-date">Jan 15, 2024</time>
    </div>
  </header>
  
  <div class="card-content">
    <p class="card-excerpt">
      Brief excerpt of the document content for preview...
    </p>
  </div>
  
  <footer class="card-footer">
    <div class="card-tags" role="list" aria-label="Topics">
      <span class="tag" role="listitem">Machine Learning</span>
      <span class="tag" role="listitem">Neural Networks</span>
    </div>
    <div class="card-actions">
      <button class="action-btn" aria-label="Add to favorites">
        <span aria-hidden="true">⭐</span>
      </button>
      <button class="action-btn" aria-label="Share document">
        <span aria-hidden="true">🔗</span>
      </button>
    </div>
  </footer>
</article>
```

#### Status Indicators
```html
<div class="status-indicator" role="status" aria-live="polite">
  <div class="status-icon" aria-hidden="true">
    <svg class="icon-processing" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3" class="spinner"/>
    </svg>
  </div>
  <div class="status-content">
    <h4 class="status-title">Processing Content</h4>
    <p class="status-message">Analyzing document structure and extracting metadata...</p>
    <div class="progress-bar" role="progressbar" 
         aria-valuenow="45" aria-valuemin="0" aria-valuemax="100">
      <div class="progress-fill" style="width: 45%"></div>
    </div>
  </div>
</div>
```

## Interaction Patterns

### 1. Keyboard Navigation

#### Tab Order Standards
```javascript
// Consistent tab order across modules
const tabOrderPatterns = {
  cortex: [
    'main-navigation',
    'search-input',
    'filter-controls',
    'content-grid',
    'pagination',
    'footer-links'
  ],
  neurogarden: [
    'reading-controls',
    'document-content',
    'annotation-tools',
    'ai-assistant',
    'note-panel',
    'navigation-footer'
  ],
  dashboard: [
    'dashboard-nav',
    'metric-cards',
    'chart-controls',
    'data-table',
    'action-panel',
    'settings-menu'
  ]
};
```

#### Focus Management
```css
/* Consistent focus styles */
.focusable:focus-visible {
  outline: 2px solid var(--color-primary-500);
  outline-offset: 2px;
  border-radius: 4px;
}

/* Skip link pattern */
.skip-link {
  position: absolute;
  top: -40px;
  left: 6px;
  background: var(--color-gray-900);
  color: var(--color-gray-50);
  padding: 8px;
  text-decoration: none;
  border-radius: 4px;
  z-index: 1000;
}

.skip-link:focus {
  top: 6px;
}
```

### 2. Responsive Behavior

#### Breakpoint System
```css
/* Consistent breakpoints */
--breakpoint-sm: 640px;   /* Small devices */
--breakpoint-md: 768px;   /* Medium devices */
--breakpoint-lg: 1024px;  /* Large devices */
--breakpoint-xl: 1280px;  /* Extra large devices */
--breakpoint-2xl: 1536px; /* 2X large devices */
```

#### Container Patterns
```css
.container {
  width: 100%;
  margin: 0 auto;
  padding: 0 var(--space-4);
}

@media (min-width: 640px) {
  .container { max-width: 640px; }
}

@media (min-width: 768px) {
  .container { 
    max-width: 768px;
    padding: 0 var(--space-6);
  }
}

@media (min-width: 1024px) {
  .container { 
    max-width: 1024px;
    padding: 0 var(--space-8);
  }
}
```

## Accessibility Standards

### 1. ARIA Patterns

#### Landmark Roles
```html
<!-- Consistent landmark structure -->
<header role="banner">
  <nav role="navigation" aria-label="Main navigation">
    <!-- Primary navigation -->
  </nav>
</header>

<main role="main" id="main-content">
  <nav role="navigation" aria-label="Breadcrumb">
    <!-- Breadcrumb navigation -->
  </nav>
  
  <section aria-labelledby="content-heading">
    <h1 id="content-heading">Content Section</h1>
    <!-- Main content -->
  </section>
  
  <aside role="complementary" aria-label="Related information">
    <!-- Sidebar content -->
  </aside>
</main>

<footer role="contentinfo">
  <!-- Footer content -->
</footer>
```

#### Live Regions
```html
<!-- Status announcements -->
<div class="sr-only" aria-live="polite" id="status-announcements"></div>
<div class="sr-only" aria-live="assertive" id="error-announcements"></div>

<!-- Dynamic content updates -->
<section aria-live="polite" aria-busy="false" id="dynamic-content">
  <!-- Content that updates dynamically -->
</section>
```

### 2. Color Contrast Requirements

#### WCAG AA Compliance
```css
/* Minimum contrast ratios */
.text-on-light {
  /* Normal text: 4.5:1 minimum */
  color: var(--color-gray-700); /* Against white background */
}

.text-large-on-light {
  /* Large text: 3:1 minimum */
  color: var(--color-gray-600); /* Against white background */
}

.text-on-dark {
  /* Normal text: 4.5:1 minimum */
  color: var(--color-gray-200); /* Against dark background */
}

/* Interactive element states */
.interactive:hover {
  /* Ensure sufficient contrast on hover */
  background-color: var(--color-primary-100);
  color: var(--color-primary-800);
}

.interactive:focus-visible {
  /* High contrast focus indicator */
  outline: 2px solid var(--color-primary-600);
  outline-offset: 2px;
}
```

## Module-Specific Patterns

### 1. Cortex Module

#### Hierarchical Tree Navigation
- Consistent expand/collapse behavior
- Visual hierarchy through indentation
- Keyboard arrow key navigation
- Screen reader-friendly tree structure

#### Content Grid Layout
- Responsive card-based layout
- Consistent card component structure
- Accessible sorting and filtering
- Infinite scroll with proper focus management

### 2. NeuroGarden Module

#### Reading Interface
- Adjustable reading preferences
- Consistent annotation tools
- AI assistant integration patterns
- Note-taking sidebar consistency

#### Document Viewer
- Keyboard navigation for documents
- Consistent zoom and pan controls
- Accessible text selection
- Screen reader optimized content flow

### 3. Dashboard Module

#### Monitoring Widgets
- Consistent chart and graph patterns
- Accessible data tables
- Real-time update announcements
- Keyboard-navigable controls

#### Alert Systems
- Consistent notification patterns
- Appropriate ARIA live regions
- Color-agnostic status indicators
- Dismissible alert management

## Validation Checklist

### Design Consistency
- [ ] Color palette adherence across modules
- [ ] Typography scale consistency
- [ ] Spacing system compliance
- [ ] Component pattern usage
- [ ] Interaction behavior consistency

### Accessibility Compliance
- [ ] WCAG 2.1 AA color contrast ratios
- [ ] Keyboard navigation functionality
- [ ] Screen reader compatibility
- [ ] Focus management implementation
- [ ] ARIA markup correctness

### Responsive Design
- [ ] Breakpoint consistency
- [ ] Mobile-first approach
- [ ] Touch target size compliance
- [ ] Flexible layout patterns
- [ ] Performance on all devices

### Usability Standards
- [ ] Clear visual hierarchy
- [ ] Intuitive interaction patterns
- [ ] Consistent feedback mechanisms
- [ ] Error prevention and recovery
- [ ] Help and documentation access

## Implementation Guidelines

### 1. CSS Custom Properties Usage
Always use design tokens (CSS custom properties) instead of hardcoded values for colors, spacing, and typography.

### 2. Component Development
- Build components with accessibility-first approach
- Implement consistent keyboard navigation
- Provide appropriate ARIA markup
- Test with screen readers

### 3. Testing Requirements
- Cross-browser compatibility testing
- Accessibility testing with automated tools
- Manual keyboard navigation testing
- Screen reader testing
- Performance testing across devices

### 4. Documentation Standards
- Document component usage patterns
- Provide accessibility implementation notes
- Include responsive behavior specifications
- Maintain design decision rationale

This design system ensures consistent, accessible, and usable interfaces across all Synapse modules while providing clear implementation guidance for development teams.