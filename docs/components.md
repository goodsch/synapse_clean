# Synapse Component Documentation

Complete reference for all React components in the Synapse UI.

## Table of Contents

1. [Component Architecture](#component-architecture)
2. [Core Components](#core-components)
3. [Layout Components](#layout-components)
4. [Feature Components](#feature-components)
5. [Common Components](#common-components)
6. [Hooks](#hooks)
7. [Best Practices](#best-practices)

## Component Architecture

### Directory Structure

```
design/src/
├── components/
│   ├── DesignDirections.tsx    # Main design showcase
│   ├── Header.tsx               # App header
│   ├── Sidebar.tsx              # Navigation sidebar
│   ├── MainContent.tsx          # Content area
│   ├── PropertiesPanel.tsx      # Properties editor
│   ├── ElementSelector/         # Element library
│   ├── PreviewCanvas/           # Design canvas
│   ├── Toolbar/                 # Tool controls
│   ├── ExportDialog/            # Export functionality
│   ├── common/                  # Shared components
│   └── neural/                  # Neural visualization
├── hooks/                       # Custom React hooks
├── store/                       # State management
├── types/                       # TypeScript definitions
└── utils/                       # Utility functions
```

## Core Components

### App

**File**: `App.tsx`

Main application component with view routing.

**Props**: None (root component)

**State**:
```typescript
interface AppState {
  currentView: 'home' | 'directions';
}
```

**Usage**:
```tsx
import App from './App';

ReactDOM.render(<App />, document.getElementById('root'));
```

**Features**:
- View navigation (home/directions)
- Gradient background styling
- Responsive grid layout
- Interactive card navigation

---

### DesignDirections

**File**: `components/DesignDirections.tsx`

Interactive showcase of 4 design evolution paths.

**Props**: None

**State**:
```typescript
interface DesignDirectionsState {
  selectedDirection: 'refined' | 'evolved' | 'revolutionary' | 'harmonized' | null;
}
```

**Design Directions**:

1. **Refined Current** (`refined`)
   - Subtle improvements to existing design
   - Enhanced color palette
   - Improved spacing and typography
   - Smooth animations

2. **Evolved Design System** (`evolved`)
   - Modern design system integration
   - Consistent component library
   - Advanced interaction patterns
   - Accessibility improvements

3. **Revolutionary Interface** (`revolutionary`)
   - Bold new visual language
   - Innovative interaction models
   - Cutting-edge UI patterns
   - Experimental features

4. **Harmonized Experience** (`harmonized`)
   - Balanced approach
   - Best practices from all directions
   - User-tested improvements
   - Production-ready design

**Usage**:
```tsx
import { DesignDirections } from './components/DesignDirections';

function DesignView() {
  return <DesignDirections />;
}
```

**Styling**: `DesignDirections.css`

---

## Layout Components

### Header

**File**: `components/Header.tsx`

Application header with navigation and actions.

**Props**:
```typescript
interface HeaderProps {
  onMenuClick?: () => void;
  onUserClick?: () => void;
  showNotifications?: boolean;
}
```

**Features**:
- Logo and branding
- Navigation menu
- User profile dropdown
- Notifications bell
- Search bar

**Usage**:
```tsx
import { Header } from './components/Header';

function Layout() {
  return (
    <Header
      onMenuClick={() => toggleSidebar()}
      showNotifications={true}
    />
  );
}
```

**Styling**:
```css
/* Fixed position header */
position: fixed;
top: 0;
left: 0;
right: 0;
z-index: 1000;
background: rgba(15, 15, 35, 0.95);
backdrop-filter: blur(10px);
```

---

### Sidebar

**File**: `components/Sidebar.tsx`

Navigation sidebar with hierarchical menu.

**Props**:
```typescript
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeItem?: string;
}
```

**Menu Structure**:
```typescript
interface MenuItem {
  id: string;
  label: string;
  icon: ReactNode;
  path: string;
  children?: MenuItem[];
}
```

**Features**:
- Collapsible sections
- Active state highlighting
- Icon-based navigation
- Nested menu support
- Responsive behavior

**Usage**:
```tsx
import { Sidebar } from './components/Sidebar';

function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  return (
    <Sidebar
      isOpen={sidebarOpen}
      onClose={() => setSidebarOpen(false)}
      activeItem="dashboard"
    />
  );
}
```

---

### MainContent

**File**: `components/MainContent.tsx`

Main content area with responsive layout.

**Props**:
```typescript
interface MainContentProps {
  children: ReactNode;
  className?: string;
  fullWidth?: boolean;
}
```

**Features**:
- Responsive container
- Flexible width control
- Padding and spacing
- Background styling

**Usage**:
```tsx
import { MainContent } from './components/MainContent';

function Page() {
  return (
    <MainContent fullWidth={false}>
      <YourContent />
    </MainContent>
  );
}
```

---

### PropertiesPanel

**File**: `components/PropertiesPanel.tsx`

Dynamic properties editor for selected elements.

**Props**:
```typescript
interface PropertiesPanelProps {
  selectedElement?: DesignElement;
  onUpdate: (properties: Partial<DesignElement>) => void;
  isOpen: boolean;
}
```

**Property Types**:
- Transform (position, size, rotation)
- Style (colors, borders, shadows)
- Typography (font, size, weight)
- Layout (flex, grid, spacing)
- Advanced (opacity, blend mode, filters)

**Features**:
- Context-aware controls
- Live preview updates
- Undo/redo support
- Preset management
- Copy/paste properties

**Usage**:
```tsx
import { PropertiesPanel } from './components/PropertiesPanel';

function Editor() {
  const [selected, setSelected] = useState<DesignElement>();

  return (
    <PropertiesPanel
      selectedElement={selected}
      onUpdate={(props) => updateElement(selected.id, props)}
      isOpen={true}
    />
  );
}
```

---

## Feature Components

### ElementSelector

**File**: `components/ElementSelector/`

Element library with search and filtering.

**Components**:
- `ElementGrid.tsx` - Grid view of elements
- `ElementList.tsx` - List view of elements
- `ElementCard.tsx` - Individual element card
- `ElementFilters.tsx` - Filter controls

**Props**:
```typescript
interface ElementSelectorProps {
  onSelect: (element: DesignElement) => void;
  viewMode: 'grid' | 'list';
  categories?: string[];
}
```

**Features**:
- Grid/list view toggle
- Category filtering
- Tag-based search
- Text search
- Drag to canvas
- Element preview

**Usage**:
```tsx
import { ElementSelector } from './components/ElementSelector';

function DesignTool() {
  return (
    <ElementSelector
      onSelect={(el) => addToCanvas(el)}
      viewMode="grid"
      categories={['shapes', 'icons', 'text']}
    />
  );
}
```

---

### PreviewCanvas

**File**: `components/PreviewCanvas/`

Interactive design canvas with manipulation tools.

**Components**:
- `Canvas.tsx` - Main canvas component
- `CanvasElement.tsx` - Individual element renderer
- `SelectionBox.tsx` - Selection indicator
- `TransformHandles.tsx` - Resize/rotate handles

**Props**:
```typescript
interface PreviewCanvasProps {
  elements: DesignElement[];
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  onUpdate: (id: string, changes: Partial<DesignElement>) => void;
  zoom: number;
  gridEnabled: boolean;
}
```

**Features**:
- Drag and drop
- Resize with handles
- Rotate elements
- Multi-select
- Snap to grid
- Zoom controls
- Real-time collaboration cursors

**Usage**:
```tsx
import { PreviewCanvas } from './components/PreviewCanvas';

function Editor() {
  const [elements, setElements] = useState<DesignElement[]>([]);
  const [zoom, setZoom] = useState(1);

  return (
    <PreviewCanvas
      elements={elements}
      selectedIds={selectedIds}
      onSelect={setSelectedIds}
      onUpdate={updateElement}
      zoom={zoom}
      gridEnabled={true}
    />
  );
}
```

**Canvas Controls**:
```typescript
// Zoom
onWheel={(e) => {
  const delta = e.deltaY > 0 ? 0.9 : 1.1;
  setZoom(z => Math.max(0.1, Math.min(5, z * delta)));
}}

// Pan
onMouseMove={(e) => {
  if (isPanning) {
    setPan({
      x: pan.x + e.movementX,
      y: pan.y + e.movementY
    });
  }
}}
```

---

### Toolbar

**File**: `components/Toolbar/`

Tool selection and quick actions.

**Components**:
- `ToolSelector.tsx` - Tool buttons
- `HistoryControls.tsx` - Undo/redo
- `ViewControls.tsx` - Zoom/grid
- `FileActions.tsx` - Save/export

**Props**:
```typescript
interface ToolbarProps {
  activeTool: ToolType;
  onToolChange: (tool: ToolType) => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}
```

**Tool Types**:
```typescript
type ToolType =
  | 'select'
  | 'move'
  | 'resize'
  | 'text'
  | 'brush'
  | 'eraser'
  | 'eyedropper'
  | 'zoom';
```

**Usage**:
```tsx
import { Toolbar } from './components/Toolbar';

function Editor() {
  const [tool, setTool] = useState<ToolType>('select');

  return (
    <Toolbar
      activeTool={tool}
      onToolChange={setTool}
      onUndo={historyUndo}
      onRedo={historyRedo}
      canUndo={history.canUndo}
      canRedo={history.canRedo}
    />
  );
}
```

**Keyboard Shortcuts**:
```typescript
const shortcuts = {
  'v': 'select',
  'm': 'move',
  'r': 'resize',
  't': 'text',
  'b': 'brush',
  'e': 'eraser',
  'i': 'eyedropper',
  'z': 'zoom'
};
```

---

### ExportDialog

**File**: `components/ExportDialog/`

Multi-format export with options.

**Props**:
```typescript
interface ExportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  elements: DesignElement[];
  onExport: (format: ExportFormat, options: ExportOptions) => void;
}
```

**Export Formats**:
```typescript
type ExportFormat = 'html' | 'css' | 'png' | 'jpeg' | 'svg' | 'pdf' | 'json';

interface ExportOptions {
  quality?: number;
  scale?: number;
  includeAssets?: boolean;
  minify?: boolean;
  width?: number;
  height?: number;
}
```

**Usage**:
```tsx
import { ExportDialog } from './components/ExportDialog';

function Editor() {
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <ExportDialog
      isOpen={exportOpen}
      onClose={() => setExportOpen(false)}
      elements={elements}
      onExport={handleExport}
    />
  );
}
```

---

## Common Components

### Button

**File**: `components/common/Button.tsx`

Reusable button component.

**Props**:
```typescript
interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
}
```

**Usage**:
```tsx
import { Button } from './components/common/Button';

<Button variant="primary" size="md" icon={<SaveIcon />}>
  Save Changes
</Button>
```

---

### Input

**File**: `components/common/Input.tsx`

Form input component.

**Props**:
```typescript
interface InputProps {
  type?: 'text' | 'number' | 'email' | 'password';
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  error?: string;
  icon?: ReactNode;
}
```

---

### Select

**File**: `components/common/Select.tsx`

Dropdown select component.

**Props**:
```typescript
interface SelectProps {
  options: Array<{
    value: string;
    label: string;
  }>;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
}
```

---

### Modal

**File**: `components/common/Modal.tsx`

Modal dialog component.

**Props**:
```typescript
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  closeOnOverlay?: boolean;
}
```

---

## Hooks

### useCanvas

**File**: `hooks/useCanvas.ts`

Canvas state management.

```typescript
const {
  elements,
  selectedIds,
  addElement,
  updateElement,
  removeElement,
  selectElements,
  clearSelection
} = useCanvas();
```

---

### useHistory

**File**: `hooks/useHistory.ts`

Undo/redo functionality.

```typescript
const {
  history,
  canUndo,
  canRedo,
  undo,
  redo,
  addToHistory
} = useHistory();
```

---

### useWebSocket

**File**: `hooks/useWebSocket.ts`

WebSocket connection management.

```typescript
const {
  isConnected,
  sendMessage,
  subscribe,
  unsubscribe
} = useWebSocket('ws://localhost:8080/ws');
```

---

## Best Practices

### Component Structure

```tsx
// 1. Imports
import React, { useState, useEffect } from 'react';
import { ComponentProps } from './types';

// 2. Types/Interfaces
interface MyComponentProps {
  // ...
}

// 3. Component
export function MyComponent({ prop1, prop2 }: MyComponentProps) {
  // 3a. State
  const [state, setState] = useState();

  // 3b. Effects
  useEffect(() => {
    // ...
  }, []);

  // 3c. Handlers
  const handleClick = () => {
    // ...
  };

  // 3d. Render
  return (
    <div>
      {/* ... */}
    </div>
  );
}
```

### Performance Optimization

```tsx
// Memoize expensive computations
const expensiveValue = useMemo(() => {
  return computeExpensiveValue(input);
}, [input]);

// Memoize callbacks
const handleClick = useCallback(() => {
  doSomething(value);
}, [value]);

// Memoize components
const MemoizedComponent = React.memo(Component);
```

### Error Boundaries

```tsx
import { ErrorBoundary } from './components/common/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary fallback={<ErrorFallback />}>
      <YourComponent />
    </ErrorBoundary>
  );
}
```

### Testing

```tsx
import { render, screen, fireEvent } from '@testing-library/react';
import { Button } from './Button';

describe('Button', () => {
  it('renders correctly', () => {
    render(<Button>Click me</Button>);
    expect(screen.getByText('Click me')).toBeInTheDocument();
  });

  it('calls onClick when clicked', () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Click me</Button>);
    fireEvent.click(screen.getByText('Click me'));
    expect(onClick).toHaveBeenCalled();
  });
});
```

---

**Version**: 1.0
**Last Updated**: 2025-09-29
**Component Count**: 20+
**Hook Count**: 8+