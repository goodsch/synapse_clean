# Synapse Interaction Specifications

**Document Type**: Interaction Design Specifications  
**System**: Synapse - Autonomous Neural Coordination System  
**Version**: 1.0.0  
**Date**: September 11, 2025

---

## 1. Overview

This document defines detailed interaction patterns, gestures, and behavioral specifications for all user interface elements within the Synapse knowledge management system. It serves as the definitive guide for implementing consistent, accessible, and intuitive user interactions across both Cortex (ingestion) and NeuroGarden (exploration) modules.

---

## 2. Global Interaction Standards

### 2.1 Universal Interaction Principles

#### **Responsiveness Standards**
- All interactions must provide feedback within 100ms
- Loading states required for operations exceeding 300ms
- Progressive disclosure for complex interfaces
- Graceful degradation for low-bandwidth scenarios

#### **Accessibility Requirements**
- WCAG 2.1 AA compliance for all interactive elements
- Keyboard navigation support for 100% of functionality
- Screen reader compatibility with semantic HTML
- High contrast mode support
- Reduced motion options for vestibular sensitivity

#### **Touch Target Guidelines**
- Minimum size: 44px × 44px (iOS standard)
- Recommended size: 48dp × 48dp (Material Design)
- Minimum spacing: 8px between adjacent touch targets
- Active area extends 4px beyond visual boundaries

### 2.2 Interaction Hierarchy

#### **Primary Actions** (High emphasis)
- Background: `--primary-600`
- Color: `white`
- Elevation: 2dp
- Border radius: 8px
- Transition: 200ms ease-out

#### **Secondary Actions** (Medium emphasis)
- Background: `--primary-50`
- Color: `--primary-600`
- Border: 1px solid `--primary-200`
- Elevation: 0dp
- Transition: 150ms ease-out

#### **Tertiary Actions** (Low emphasis)
- Background: `transparent`
- Color: `--text-secondary`
- Border: none
- Underline on hover
- Transition: 100ms ease-out

---

## 3. Navigation Interactions

### 3.1 Global Navigation Bar

#### **Desktop Behavior**
```typescript
interface NavigationInteraction {
  hover: {
    background: 'var(--bg-secondary)',
    transition: '150ms ease-out',
    cursor: 'pointer'
  },
  active: {
    background: 'var(--primary-50)',
    color: 'var(--primary-600)',
    borderLeft: '4px solid var(--primary-600)'
  },
  focus: {
    outline: '2px solid var(--primary-500)',
    outlineOffset: '2px'
  }
}
```

#### **Mobile Behavior**
- Hamburger menu: 3-line icon (24px × 24px)
- Slide-out navigation: 320px wide, overlay with backdrop
- Tap outside to close
- Swipe from left edge (0-20px) to open
- Swipe right on menu to close

#### **Keyboard Navigation**
- `Tab`: Move to next navigation item
- `Shift + Tab`: Move to previous navigation item
- `Enter` / `Space`: Activate navigation link
- `Escape`: Close mobile menu (if open)

### 3.2 Breadcrumb Navigation

#### **Visual Specifications**
```css
.breadcrumb {
  font-size: 0.875rem;
  color: var(--text-secondary);
  padding: 0.75rem 0;
}

.breadcrumb-item {
  display: inline-flex;
  align-items: center;
}

.breadcrumb-separator {
  margin: 0 0.5rem;
  color: var(--text-muted);
}

.breadcrumb-item:last-child {
  color: var(--text-primary);
  font-weight: 500;
}
```

#### **Interactive Behavior**
- Hover: Underline and `--primary-600` color
- Click: Navigate to breadcrumb level
- Truncation: Show ellipsis after 3rd level
- Mobile: Show only current and parent level

---

## 4. Content Upload Interactions (Cortex)

### 4.1 File Upload Interface

#### **Drag and Drop Specifications**
```typescript
interface DragDropStates {
  idle: {
    border: '2px dashed var(--border-color)',
    background: 'var(--bg-secondary)',
    cursor: 'default'
  },
  dragover: {
    border: '2px dashed var(--primary-500)',
    background: 'var(--primary-50)',
    cursor: 'copy',
    animation: 'pulse 1s ease-in-out infinite'
  },
  dropping: {
    border: '2px solid var(--success-500)',
    background: 'var(--success-50)',
    cursor: 'copy'
  },
  error: {
    border: '2px solid var(--error-500)',
    background: 'var(--error-50)',
    cursor: 'not-allowed'
  }
}
```

#### **File Validation Feedback**
- **Valid file**: Green checkmark icon, success message
- **Invalid format**: Red X icon, format requirements shown
- **File too large**: Warning icon, size limit displayed
- **Processing error**: Error icon with retry option

#### **Progress Indication**
```typescript
interface ProgressStates {
  uploading: {
    progress: '0-100%',
    label: 'Uploading... (X MB of Y MB)',
    cancellable: true
  },
  processing: {
    progress: 'indeterminate',
    label: 'Processing layers 1-15...',
    stages: [
      'Analyzing text structure...',
      'Extracting concepts...',
      'Building relationships...',
      'Creating knowledge graph...'
    ]
  },
  complete: {
    progress: '100%',
    label: 'Processing complete',
    actions: ['View in Library', 'Open Reader']
  }
}
```

### 4.2 Processing Status Interface

#### **Stage Indicator Design**
```css
.processing-stage {
  display: flex;
  align-items: center;
  padding: 1rem;
  border-radius: 0.5rem;
  margin-bottom: 0.5rem;
  transition: all 200ms ease-out;
}

.stage-pending {
  background: var(--bg-tertiary);
  color: var(--text-muted);
}

.stage-active {
  background: var(--primary-50);
  color: var(--primary-700);
  border-left: 4px solid var(--primary-500);
}

.stage-complete {
  background: var(--success-50);
  color: var(--success-700);
}
```

#### **Real-time Updates**
- WebSocket connection for live progress updates
- Estimated time remaining calculation
- Pause/resume functionality for large files
- Error state handling with retry options

---

## 5. Knowledge Graph Interactions (NeuroGarden)

### 5.1 Graph Visualization Controls

#### **Desktop Interaction Mapping**
```typescript
interface GraphInteractions {
  mouse: {
    click: 'Select node',
    doubleClick: 'Center and zoom to node',
    rightClick: 'Show context menu',
    drag: 'Pan graph view',
    wheel: 'Zoom in/out',
    hover: 'Show node preview tooltip'
  },
  keyboard: {
    'Arrow Keys': 'Navigate between connected nodes',
    'Enter': 'Select focused node',
    'Space': 'Center on selected node',
    'Escape': 'Deselect all nodes',
    '+/-': 'Zoom in/out',
    'Home': 'Fit graph to view'
  }
}
```

#### **Mobile/Touch Interaction Mapping**
```typescript
interface TouchInteractions {
  gestures: {
    tap: 'Select node',
    doubleTap: 'Center and zoom to node',
    longPress: 'Show context menu',
    pan: 'Move graph view',
    pinch: 'Zoom in/out',
    rotate: 'Rotate graph view (optional)',
    twoFingerTap: 'Reset zoom level'
  }
}
```

### 5.2 Node Selection Behavior

#### **Selection States**
```css
.graph-node {
  transition: all 200ms ease-out;
  cursor: pointer;
}

.graph-node--default {
  opacity: 1;
  stroke-width: 2px;
  stroke: var(--border-color);
}

.graph-node--hover {
  opacity: 1;
  stroke-width: 3px;
  stroke: var(--primary-500);
  filter: drop-shadow(0 2px 8px rgba(0,0,0,0.15));
}

.graph-node--selected {
  opacity: 1;
  stroke-width: 4px;
  stroke: var(--primary-600);
  filter: drop-shadow(0 4px 12px rgba(0,0,0,0.25));
}

.graph-node--connected {
  opacity: 1;
  stroke: var(--success-500);
}

.graph-node--dimmed {
  opacity: 0.3;
  pointer-events: none;
}
```

#### **Multi-selection Behavior**
- `Ctrl + Click` (Windows/Linux) or `Cmd + Click` (Mac): Add to selection
- `Shift + Click`: Select range between nodes (if applicable)
- Selection indicator: Blue outline with count badge
- Bulk actions available: Delete, Export, Group

### 5.3 Edge (Connection) Interactions

#### **Edge Visual States**
```css
.graph-edge {
  transition: all 150ms ease-out;
  cursor: pointer;
}

.graph-edge--default {
  stroke: var(--text-muted);
  stroke-width: 1px;
  opacity: 0.6;
}

.graph-edge--hover {
  stroke: var(--primary-500);
  stroke-width: 2px;
  opacity: 1;
}

.graph-edge--selected {
  stroke: var(--primary-600);
  stroke-width: 3px;
  opacity: 1;
}
```

#### **Edge Tooltips**
- Hover delay: 500ms
- Content: Relationship type, strength, source
- Position: Follow mouse cursor with smart positioning
- Dismiss: Mouse leave or 5-second timeout

---

## 6. Reading Interface Interactions

### 6.1 Text Selection and Annotation

#### **Text Selection Behavior**
```typescript
interface TextSelection {
  desktop: {
    method: 'Click and drag',
    feedback: 'Text highlight with selection handles',
    actions: ['Annotate', 'Define', 'Explore Concept', 'Share']
  },
  mobile: {
    method: 'Tap word, adjust handles',
    feedback: 'iOS/Android native selection UI',
    actions: ['Annotate', 'Define', 'Explore', 'Copy']
  },
  stylus: {
    method: 'Apple Pencil precise selection',
    feedback: 'Handwriting recognition preview',
    actions: ['Handwritten annotation', 'Convert to text', 'Sketch']
  }
}
```

#### **Annotation Creation Flow**
1. **Text Selection**: User selects text (any method above)
2. **Action Menu**: Contextual menu appears near selection
3. **Annotation Type**: Choose from predefined types or create custom
4. **Input Method**: Type, voice-to-text, or handwriting
5. **AI Enhancement**: Optional AI suggestion for annotation content
6. **Save & Link**: Annotation saved with automatic concept linking

#### **Annotation Display States**
```css
.annotation {
  position: relative;
  cursor: pointer;
}

.annotation--highlight {
  background: var(--warning-100);
  border-bottom: 2px solid var(--warning-500);
}

.annotation--note {
  background: var(--info-100);
  border-bottom: 2px dotted var(--info-500);
}

.annotation--question {
  background: var(--error-100);
  border-bottom: 2px dashed var(--error-500);
}

.annotation--insight {
  background: var(--success-100);
  border-bottom: 2px solid var(--success-500);
}
```

### 6.2 Context Overlay Behavior

#### **Trigger Conditions**
- Mouse hover over concept terms (desktop)
- Long press on concept terms (mobile)
- Focus via keyboard navigation
- AI-suggested context availability

#### **Overlay Positioning**
```typescript
interface OverlayPositioning {
  preferred: 'above-right',
  fallback: ['above-left', 'below-right', 'below-left'],
  offset: {
    x: 8,
    y: 8
  },
  maxWidth: '320px',
  viewport: 'constrained',
  arrow: true
}
```

#### **Content Structure**
```typescript
interface OverlayContent {
  header: {
    title: string,
    type: ConceptType,
    confidence: number
  },
  body: {
    definition: string,
    relatedConcepts: ConceptLink[],
    sourceDocuments: DocumentReference[]
  },
  actions: {
    explore: () => void,
    annotate: () => void,
    bookmark: () => void
  }
}
```

---

## 7. AI Assistant Interface Interactions

### 7.1 Chat Interface Specifications

#### **Activation Methods**
```typescript
interface AIActivation {
  sidebar: {
    trigger: 'Click AI Assistant tab',
    state: 'Always visible in desktop, collapsible on mobile',
    shortcut: 'Ctrl/Cmd + J'
  },
  contextMenu: {
    trigger: 'Right-click on selected text',
    state: 'Overlay mode with context pre-filled',
    shortcut: 'Ctrl/Cmd + Shift + A'
  },
  voiceActivation: {
    trigger: '"Hey Synapse" wake word',
    state: 'Voice mode with speech-to-text',
    shortcut: 'Hold Spacebar'
  }
}
```

#### **Chat Input Behavior**
```css
.ai-chat-input {
  min-height: 44px;
  max-height: 120px;
  resize: none;
  border: 1px solid var(--border-color);
  border-radius: 22px;
  padding: 12px 48px 12px 16px;
}

.ai-chat-input:focus {
  outline: none;
  border-color: var(--primary-500);
  box-shadow: 0 0 0 2px var(--primary-100);
}

.ai-chat-input--loading {
  background: var(--bg-secondary);
  cursor: not-allowed;
}
```

#### **Send Button States**
```typescript
interface SendButtonStates {
  disabled: {
    background: 'var(--bg-tertiary)',
    color: 'var(--text-muted)',
    cursor: 'not-allowed'
  },
  enabled: {
    background: 'var(--primary-600)',
    color: 'white',
    cursor: 'pointer',
    hover: 'scale(1.05)'
  },
  loading: {
    background: 'var(--primary-600)',
    color: 'transparent',
    cursor: 'not-allowed',
    content: 'loading-spinner'
  }
}
```

### 7.2 Response Display Patterns

#### **Response Types**
```typescript
interface AIResponseTypes {
  explanation: {
    icon: 'lightbulb',
    color: 'var(--info-500)',
    format: 'formatted-text'
  },
  summary: {
    icon: 'document-text',
    color: 'var(--success-500)',
    format: 'bullet-points'
  },
  connections: {
    icon: 'link',
    color: 'var(--primary-500)',
    format: 'interactive-graph'
  },
  questions: {
    icon: 'question-mark-circle',
    color: 'var(--warning-500)',
    format: 'expandable-list'
  }
}
```

#### **Progressive Response Rendering**
- Stream text as AI generates response (TypeWriter effect)
- Show thinking indicator during processing
- Progressive disclosure of complex responses
- Interactive elements appear after text completion

### 7.3 Context Awareness Indicators

#### **Context Status Display**
```typescript
interface ContextStatus {
  currentDocument: {
    visible: true,
    format: 'Document: {title}',
    action: 'Click to change'
  },
  selectedText: {
    visible: boolean,
    format: 'Selected: "{preview}..."',
    action: 'Clear selection'
  },
  activeGraph: {
    visible: boolean,
    format: 'Graph: {nodeCount} nodes',
    action: 'View graph'
  }
}
```

---

## 8. Search Interface Interactions

### 8.1 Global Search Behavior

#### **Search Input Specifications**
```css
.global-search {
  position: relative;
  width: 400px;
  max-width: 50vw;
}

.search-input {
  width: 100%;
  height: 44px;
  padding: 0 44px 0 16px;
  border: 1px solid var(--border-color);
  border-radius: 22px;
  font-size: 1rem;
  transition: all 200ms ease-out;
}

.search-input:focus {
  border-color: var(--primary-500);
  box-shadow: 0 0 0 2px var(--primary-100);
  width: 120%;
}
```

#### **Search Results Display**
```typescript
interface SearchResultsLayout {
  dropdown: {
    maxHeight: '400px',
    position: 'absolute',
    top: '100%',
    width: '100%',
    zIndex: 1000,
    shadow: 'var(--shadow-lg)'
  },
  sections: [
    {
      title: 'Documents',
      maxResults: 3,
      template: 'document-preview'
    },
    {
      title: 'Concepts', 
      maxResults: 5,
      template: 'concept-card'
    },
    {
      title: 'Annotations',
      maxResults: 3,
      template: 'annotation-preview'
    }
  ]
}
```

#### **Keyboard Navigation in Results**
- `↓ Arrow`: Move down through results
- `↑ Arrow`: Move up through results
- `Enter`: Select highlighted result
- `Tab`: Move to next section
- `Shift + Tab`: Move to previous section
- `Escape`: Close search results

### 8.2 Advanced Search Interface

#### **Filter Panel Behavior**
```typescript
interface FilterInteractions {
  dateRange: {
    type: 'date-picker',
    shortcuts: ['Last 7 days', 'Last month', 'Last year'],
    customRange: true
  },
  contentType: {
    type: 'checkbox-group',
    options: ['Documents', 'Annotations', 'Concepts', 'Connections']
  },
  confidence: {
    type: 'range-slider',
    min: 0,
    max: 100,
    default: [70, 100]
  },
  source: {
    type: 'multi-select',
    options: 'dynamic-from-library'
  }
}
```

#### **Filter State Management**
- Active filters shown as removable tags
- Clear all filters option
- Filter persistence across sessions
- Filter sharing via URL parameters

---

## 9. Export and Sharing Interactions

### 9.1 Export Options Interface

#### **Export Modal Behavior**
```typescript
interface ExportModal {
  trigger: {
    buttons: ['Export', 'Share', 'Download'],
    shortcuts: ['Ctrl+E', 'Ctrl+Shift+S', 'Ctrl+D']
  },
  options: {
    format: ['PDF', 'EPUB', 'JSON', 'CSV', 'Logseq Markdown'],
    scope: ['Current document', 'Selected concepts', 'Full knowledge graph'],
    annotations: ['Include all', 'Include mine only', 'Exclude annotations'],
    quality: ['High (large file)', 'Standard', 'Optimized (small file)']
  }
}
```

#### **Preview Generation**
- Live preview updates as options change
- File size estimation
- Processing time estimation
- Quality comparison samples

### 9.2 Collaboration Features

#### **Share Link Generation**
```typescript
interface ShareLinkOptions {
  access: {
    public: 'Anyone with link can view',
    restricted: 'Only specific people',
    private: 'View-only, no download'
  },
  expiration: {
    options: ['Never', '7 days', '30 days', '1 year'],
    default: '30 days'
  },
  permissions: {
    view: boolean,
    annotate: boolean,
    export: boolean
  }
}
```

---

## 10. Responsive Behavior Specifications

### 10.1 Breakpoint Definitions

```css
/* Mobile First Approach */
.mobile-first {
  /* Base styles for mobile */
}

@media (min-width: 480px) {
  /* Small mobile landscape */
}

@media (min-width: 768px) {
  /* Tablet portrait */
  .sidebar-enabled { /* Show sidebar */ }
}

@media (min-width: 1024px) {
  /* Tablet landscape / Small desktop */
  .multi-column { /* Enable multi-column layouts */ }
}

@media (min-width: 1280px) {
  /* Desktop */
  .full-features { /* Show all features */ }
}

@media (min-width: 1920px) {
  /* Large desktop */
  .max-width-container { max-width: 1600px; }
}
```

### 10.2 Adaptive Component Behavior

#### **Navigation Adaptation**
```typescript
interface ResponsiveNavigation {
  mobile: {
    type: 'hamburger-menu',
    position: 'top-right',
    overlay: true,
    animation: 'slide-from-right'
  },
  tablet: {
    type: 'tab-bar',
    position: 'bottom',
    fixed: true,
    items: 5
  },
  desktop: {
    type: 'sidebar',
    position: 'left',
    collapsible: true,
    width: '240px'
  }
}
```

#### **Content Layout Adaptation**
- **Mobile**: Single column, full-width components
- **Tablet**: Two-column layout where appropriate
- **Desktop**: Multi-column layouts with sidebars

---

## 11. Performance Interaction Standards

### 11.1 Loading State Specifications

#### **Loading Indicators**
```typescript
interface LoadingStates {
  micro: {
    duration: '< 500ms',
    indicator: 'subtle-opacity-change',
    example: 'button-press-feedback'
  },
  short: {
    duration: '500ms - 2s',
    indicator: 'progress-spinner',
    example: 'form-submission'
  },
  medium: {
    duration: '2s - 10s',
    indicator: 'progress-bar-with-stages',
    example: 'file-upload'
  },
  long: {
    duration: '> 10s',
    indicator: 'detailed-progress-with-cancellation',
    example: 'document-processing'
  }
}
```

#### **Skeleton Loading Patterns**
```css
.skeleton {
  background: linear-gradient(
    90deg, 
    var(--bg-tertiary) 0%, 
    var(--bg-secondary) 50%, 
    var(--bg-tertiary) 100%
  );
  background-size: 200% 100%;
  animation: skeleton-loading 1.5s ease-in-out infinite;
}

@keyframes skeleton-loading {
  0% { background-position: 200% 0; }
  100% { background-position: -200% 0; }
}
```

### 11.2 Error State Interactions

#### **Error Classification and Response**
```typescript
interface ErrorStates {
  network: {
    message: 'Connection lost. Check your internet connection.',
    actions: ['Retry', 'Work Offline'],
    recovery: 'automatic-retry-with-backoff'
  },
  validation: {
    message: 'Please check the highlighted fields.',
    actions: ['Review Input'],
    recovery: 'inline-field-validation'
  },
  permission: {
    message: 'You don\'t have permission to perform this action.',
    actions: ['Contact Admin', 'Learn More'],
    recovery: 'escalation-workflow'
  },
  server: {
    message: 'Something went wrong on our end.',
    actions: ['Try Again', 'Report Issue'],
    recovery: 'error-reporting-with-context'
  }
}
```

---

## 12. Animation and Transition Specifications

### 12.1 Motion Design Principles

#### **Easing Functions**
```css
:root {
  --ease-out: cubic-bezier(0.25, 0.46, 0.45, 0.94);
  --ease-in: cubic-bezier(0.55, 0.085, 0.68, 0.53);
  --ease-in-out: cubic-bezier(0.645, 0.045, 0.355, 1);
  --ease-sharp: cubic-bezier(0.4, 0, 0.6, 1);
}

.transition-fast { transition: all 150ms var(--ease-out); }
.transition-normal { transition: all 250ms var(--ease-out); }
.transition-slow { transition: all 350ms var(--ease-out); }
```

#### **Reduced Motion Preference**
```css
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### 12.2 Specific Animation Patterns

#### **Page Transitions**
```css
.page-enter-active,
.page-leave-active {
  transition: all 300ms var(--ease-out);
}

.page-enter-from {
  opacity: 0;
  transform: translateX(20px);
}

.page-leave-to {
  opacity: 0;
  transform: translateX(-20px);
}
```

#### **Modal Animations**
```css
.modal-enter-active {
  animation: modal-enter 250ms var(--ease-out);
}

.modal-leave-active {
  animation: modal-leave 200ms var(--ease-in);
}

@keyframes modal-enter {
  from {
    opacity: 0;
    transform: scale(0.95) translateY(-20px);
  }
  to {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}
```

---

## 13. Implementation Checklist

### 13.1 Development Phase Requirements

#### **Phase 1: Core Interactions**
- [ ] Basic navigation with keyboard support
- [ ] File upload with drag-and-drop
- [ ] Graph node selection and basic manipulation
- [ ] Text selection and annotation creation
- [ ] Search input with basic autocomplete

#### **Phase 2: Enhanced Interactions**
- [ ] AI assistant chat interface
- [ ] Advanced graph manipulation (zoom, pan, filter)
- [ ] Context overlays with smart positioning  
- [ ] Mobile gesture support
- [ ] Export and sharing workflows

#### **Phase 3: Advanced Features**
- [ ] Voice interaction capabilities
- [ ] Collaborative real-time editing
- [ ] Advanced animation and micro-interactions
- [ ] Accessibility optimization
- [ ] Performance monitoring and optimization

### 13.2 Testing Requirements

#### **Interaction Testing Matrix**
- [ ] Cross-browser compatibility (Chrome, Firefox, Safari, Edge)
- [ ] Mobile device testing (iOS Safari, Android Chrome)
- [ ] Keyboard navigation testing
- [ ] Screen reader compatibility testing
- [ ] Touch gesture accuracy testing
- [ ] Performance testing under load

#### **Usability Testing Scenarios**
- [ ] First-time user onboarding flow
- [ ] Complex document processing workflow
- [ ] Knowledge graph exploration task
- [ ] Mobile annotation creation
- [ ] Multi-modal interaction patterns

---

**Document prepared by: UX Analyst - Synapse Development Team**  
**File location**: `/home/chris/dev/projects/claude/synapse/docs/interaction-specifications.md`  
**Last updated**: September 11, 2025  
**Next review**: December 11, 2025