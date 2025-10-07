# Neural Overlay React Components

Complete React component library for displaying neural processing insights during reading in Readest.

## Components

### 1. EntityHighlight
Inline entity highlighting with rich tooltips.

**Features:**
- Colored highlights for different entity types (Person, Location, Organization, Concept, etc.)
- Confidence-based opacity
- Interactive tooltips with metadata
- Click handlers for entity details

**Usage:**
```tsx
import { EntityHighlight } from '@/readest-integration/components';

<EntityHighlight
  entity={neuralEntity}
  color="rgba(0, 212, 255, 0.3)"
  onClick={(entity) => console.log(entity)}
  showTooltip={true}
/>
```

### 2. ContextPanel
Sidebar panel showing related context, connections, and neural pathways.

**Features:**
- Four tabs: Entities, Relationships, Memory, Related Documents
- Real-time decay status visualization
- Neural pathway strength indicators
- AI-generated insights

**Usage:**
```tsx
import { ContextPanel } from '@/readest-integration/components';

<ContextPanel
  selectedText="highlighted text"
  entities={entities}
  documentId="doc-123"
  onEntityClick={(entity) => {}}
  onDocumentClick={(docId) => {}}
/>
```

### 3. NeuralOverlay
Main overlay container that orchestrates all neural visualizations.

**Features:**
- Entity highlighting with configurable filters
- Relationship line visualization
- Memory decay indicators
- Neural pathway background effects
- Configurable color schemes (decay, importance, type)

**Usage:**
```tsx
import { NeuralOverlay } from '@/readest-integration/components';

<NeuralOverlay
  content={bookContent}
  documentId="doc-123"
  pageNumber={42}
  config={{
    enabled: true,
    opacity: 0.8,
    showEntities: true,
    showRelationships: true,
    showDecay: true,
    showPathways: true,
    entityTypes: new Set(['PERSON', 'LOCATION', 'CONCEPT']),
    minConfidence: 0.7,
    colorScheme: 'decay'
  }}
  onEntityClick={(entity) => {}}
  onRelationshipClick={(rel) => {}}
/>
```

### 4. PathwayVisualization
D3.js-based interactive visualization of neural pathways.

**Features:**
- Force-directed graph layout
- Drag-and-drop nodes
- Zoom and pan controls
- Pathway strength visualization with gradients
- Real-time reinforcement tracking
- Color-coded entity types

**Usage:**
```tsx
import { PathwayVisualization } from '@/readest-integration/components';

<PathwayVisualization
  pathways={pathwayData}
  entities={entities}
  width={800}
  height={600}
  onPathwayClick={(pathway) => {}}
  onNodeClick={(entity) => {}}
/>
```

## Sub-Components

### RelationshipLines
SVG-based visual connections between entities.

- 11 relationship types with unique styling
- Bidirectional indicators
- Strength-based opacity
- Interactive labels

### DecayIndicator
Memory decay status indicators for entities.

- Four decay levels: Strong, Moderate, Weak, Critical
- Color-coded status bars
- Time-until-forgotten warnings
- Icon-based quick identification

## Styling

All components use CSS Modules for styling:
- `*.module.css` files prevent style conflicts
- Dark theme optimized by default
- Responsive and accessible
- Smooth animations with Framer Motion

## Testing

Each component has comprehensive test coverage:
- Unit tests with Jest and React Testing Library
- Storybook stories for visual testing
- Interaction testing
- Accessibility testing

Run tests:
```bash
npm test
```

View Storybook:
```bash
npm run storybook
```

## API Integration

Components integrate with Synapse Neural API via `SynapseAPIService`:

```typescript
import { synapseAPI } from '@/readest-integration/services/synapseAPI';

// Process text
const processed = await synapseAPI.processText(content);

// Get decay status
const decayStatuses = await synapseAPI.getDecayStatus(entityIds);

// Get relationships
const relationships = await synapseAPI.getRelationships(entityIds);
```

## Performance

- Debounced processing (500ms)
- Memoized filtered entities
- Optimized D3 rendering
- CSS transform optimizations
- Lazy component loading

## Accessibility

- ARIA labels on interactive elements
- Keyboard navigation support
- High contrast mode compatible
- Screen reader friendly tooltips
- Focus management

## Browser Support

- Chrome/Edge 90+
- Firefox 88+
- Safari 14+
- Modern mobile browsers

## Dependencies

- React 16.8+
- D3.js 7.x
- Framer Motion 12.x
- TypeScript 4.5+

## Related Documentation

- [Integration Guide](../INTEGRATION_GUIDE.md)
- [Type Definitions](../types/neural.ts)
- [API Service](../services/synapseAPI.ts)
- [Readest Enhancement Guide](../READEST_ENHANCEMENT_GUIDE.md)