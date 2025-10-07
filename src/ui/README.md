# Synapse UI Components

A comprehensive React component library for the Synapse neural processing system, providing real-time visualization and management interfaces for document processing, knowledge graphs, and memory decay analysis.

## 🚀 Components

### NeuralPipeline
Advanced 15-stage neural processing visualization component with real-time progress tracking.

**Features:**
- Real-time processing stage visualization
- Interactive progress indicators
- Performance metrics display
- Stage-by-stage breakdown
- Customizable animation speeds

**Usage:**
```jsx
import { NeuralPipeline } from '@/ui/components';

<NeuralPipeline
  documentId="doc-123"
  showMetrics={true}
  onPipelineComplete={(metrics) => console.log('Done!', metrics)}
/>
```

### KnowledgeGraph
Interactive D3.js-powered knowledge graph visualization with real-time updates.

**Features:**
- Interactive node and edge visualization
- Multiple layout algorithms (force, circular, hierarchical)
- Real-time WebSocket updates
- Advanced filtering and search
- Path highlighting and clustering

**Usage:**
```jsx
import { KnowledgeGraph } from '@/ui/components';

<KnowledgeGraph
  centerEntity="entity-123"
  depth={2}
  onNodeClick={(node) => console.log('Selected:', node)}
  enablePhysics={true}
/>
```

### DocumentDashboard
Comprehensive document management interface with CRUD operations.

**Features:**
- Document CRUD operations
- Advanced search and filtering
- Multiple view modes (grid, list, table)
- Batch operations
- Type and tag management

**Usage:**
```jsx
import { DocumentDashboard } from '@/ui/components';

<DocumentDashboard
  initialView="grid"
  showBatchActions={true}
  onDocumentSelect={(doc, selected) => console.log(doc, selected)}
/>
```

### MemoryDecay
Memory decay visualization with temporal analysis and intervention controls.

**Features:**
- Timeline visualization of pathway strength
- Decay prediction modeling
- Interactive strengthening controls
- Alert system for critical pathways
- Multiple visualization modes

**Usage:**
```jsx
import { MemoryDecay } from '@/ui/components';

<MemoryDecay
  pathwayIds={['pw-1', 'pw-2']}
  timeRange="7d"
  showPredictions={true}
  onPathwayAlert={(alert) => console.log('Alert:', alert)}
/>
```

### ProcessingMonitor
Real-time system monitoring dashboard with health metrics and logs.

**Features:**
- Live processing task monitoring
- System health indicators
- Performance metrics dashboard
- Real-time log streaming
- WebSocket status monitoring

**Usage:**
```jsx
import { ProcessingMonitor } from '@/ui/components';

<ProcessingMonitor
  showSystemHealth={true}
  showLogs={true}
  refreshInterval={2000}
  compact={false}
/>
```

## 🎣 Hooks

### useNeuralProcessing
Manages neural processing pipeline state and operations.

```jsx
import { useNeuralProcessing } from '@/ui/hooks';

const { 
  processingStatus, 
  currentStage, 
  startProcessing, 
  stopProcessing 
} = useNeuralProcessing({
  documentId: 'doc-123',
  onComplete: (result) => console.log('Complete:', result)
});
```

### useGraphData
Handles knowledge graph data fetching and management.

```jsx
import { useGraphData } from '@/ui/hooks';

const { 
  nodes, 
  edges, 
  loading, 
  refetch 
} = useGraphData({
  centerEntity: 'entity-123',
  depth: 2,
  autoRefresh: true
});
```

### useDocuments
Provides document management operations and state.

```jsx
import { useDocuments } from '@/ui/hooks';

const {
  documents,
  createDocument,
  updateDocument,
  deleteDocument,
  loading
} = useDocuments({
  search: 'query',
  sortBy: 'updated_at'
});
```

### useMemoryDecay
Manages memory decay analysis and pathway strengthening.

```jsx
import { useMemoryDecay } from '@/ui/hooks';

const {
  decayData,
  predictions,
  alerts,
  strengthenPathways
} = useMemoryDecay({
  timeRange: '7d',
  autoRefresh: true
});
```

### useWebSocket
Handles WebSocket connections for real-time updates.

```jsx
import { useWebSocket } from '@/ui/hooks';

const {
  connectionStatus,
  messages,
  sendMessage,
  subscribe
} = useWebSocket({
  topics: ['processing_update', 'system_health'],
  autoReconnect: true
});
```

## 🛠️ Utilities

### Formatters
Comprehensive formatting utilities for data display.

```jsx
import { formatDate, formatDuration, formatBytes } from '@/ui/utils';

const formatted = {
  date: formatDate('2023-01-01', { showRelative: true }),
  duration: formatDuration(5000), // "5s"
  size: formatBytes(1024000) // "1.0 MB"
};
```

### Performance Utilities
Debouncing and throttling for optimal performance.

```jsx
import { debounce, throttle } from '@/ui/utils';

const debouncedSearch = debounce((query) => {
  // Search logic
}, 300);

const throttledScroll = throttle((event) => {
  // Scroll handling
}, 100);
```

### File Operations
File download and clipboard utilities.

```jsx
import { downloadFile, copyToClipboard } from '@/ui/utils';

// Download data as file
downloadFile(JSON.stringify(data), 'data.json', 'application/json');

// Copy to clipboard
await copyToClipboard('Text to copy');
```

## 🎨 Styling

Components use CSS-in-JS with styled-jsx for scoped styling. All components are responsive and follow a consistent design system.

### Design Tokens
- **Colors**: Neural processing themes with status indicators
- **Typography**: Inter font family with semantic sizing
- **Spacing**: Consistent 8px grid system
- **Animations**: Smooth transitions and loading states

### Responsive Design
- Mobile-first approach
- Flexible grid systems
- Adaptive component layouts
- Touch-friendly interactions

## 🔧 Configuration

### API Integration
Components automatically integrate with the Synapse backend APIs:

```jsx
// src/api/clients/main-api.ts - Main system API
// src/api/clients/neural-api.ts - Neural processing API
// src/api/clients/websocket.ts - Real-time updates
```

### WebSocket Configuration
Real-time features require WebSocket connection:

```jsx
const wsConfig = {
  url: 'ws://localhost:8080/ws',
  autoReconnect: true,
  maxReconnectAttempts: 5,
  heartbeatInterval: 30000
};
```

## 📱 Browser Support

- **Modern Browsers**: Chrome 88+, Firefox 85+, Safari 14+, Edge 88+
- **WebSocket**: Required for real-time features
- **D3.js**: Required for graph visualizations
- **Canvas/SVG**: Required for advanced visualizations

## 🚀 Getting Started

1. **Install Dependencies:**
   ```bash
   npm install react react-dom d3 styled-jsx
   ```

2. **Import Components:**
   ```jsx
   import { NeuralPipeline, KnowledgeGraph } from '@/ui/components';
   ```

3. **Use in Your App:**
   ```jsx
   function App() {
     return (
       <div>
         <NeuralPipeline documentId="doc-123" />
         <KnowledgeGraph centerEntity="entity-456" />
       </div>
     );
   }
   ```

## 🧪 Testing

Components are designed for testability:

```jsx
import { render, screen } from '@testing-library/react';
import { NeuralPipeline } from '@/ui/components';

test('renders processing pipeline', () => {
  render(<NeuralPipeline documentId="test-doc" />);
  expect(screen.getByText('Neural Processing Pipeline')).toBeInTheDocument();
});
```

## 🔄 Development

### Development Mode
```bash
npm run dev  # Start development server
npm run build  # Build for production
npm run test  # Run tests
```

### Component Development
Follow the established patterns:

1. **Component Structure**: Use functional components with hooks
2. **Styling**: CSS-in-JS with styled-jsx
3. **Props**: TypeScript-style prop validation with JSDoc
4. **State Management**: Local state with custom hooks
5. **Error Handling**: Graceful degradation and error boundaries

## 📄 License

MIT License - see LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Add tests for new functionality
4. Ensure responsive design
5. Submit a pull request

---

Built with ❤️ for the Synapse neural processing system.