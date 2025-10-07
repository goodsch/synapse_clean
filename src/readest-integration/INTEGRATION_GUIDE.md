# Readest-Synapse Integration Guide

## Overview
This guide explains how to integrate Synapse's neural processing features into Readest to create the NeuroGarden enhanced reader.

## Architecture

```
Readest (Base Reader)
    ├── Book Rendering Engine
    ├── Annotation System
    └── UI Components
           ↓
    [Integration Layer]
           ↓
Synapse Neural Features
    ├── Neural Overlay
    ├── Entity Recognition
    ├── Knowledge Graph
    └── Memory Decay
```

## Integration Steps

### 1. Install Dependencies

In your Readest fork:

```bash
npm install axios
```

### 2. Copy Integration Files

Copy the `readest-integration` folder to your Readest app:

```bash
cp -r /path/to/synapse/src/readest-integration /path/to/readest/apps/readest-app/src/synapse
```

### 3. Modify Readest's Book Viewer

In `apps/readest-app/src/components/BookViewer.tsx` (or equivalent):

```tsx
import { NeuralOverlay } from '@/synapse/components/NeuralOverlay/NeuralOverlay';
import { ContextPanel } from '@/synapse/components/ContextPanel/ContextPanel';
import { useNeuralFeatures } from '@/synapse/hooks/useNeuralFeatures';

export const BookViewer = ({ book, content, ...props }) => {
  const {
    overlayConfig,
    entities,
    processedData,
    handleEntityClick,
    handleTextSelection
  } = useNeuralFeatures(book.hash);

  return (
    <div className="book-viewer">
      {/* Existing Readest book content */}
      <div className="book-content" onMouseUp={handleTextSelection}>
        {content}
        
        {/* Neural Overlay Layer */}
        <NeuralOverlay
          content={content}
          documentId={book.hash}
          config={overlayConfig}
          onEntityClick={handleEntityClick}
        />
      </div>

      {/* Context Panel Sidebar */}
      <ContextPanel
        entities={entities}
        documentId={book.hash}
        selectedText={selectedText}
      />
    </div>
  );
};
```

### 4. Extend Annotation System

Modify Readest's annotation handling to strengthen neural pathways:

```tsx
// In annotation handler
const handleAnnotationCreate = async (annotation) => {
  // Existing Readest annotation logic
  await saveAnnotation(annotation);
  
  // Synapse neural strengthening
  if (synapseEnabled) {
    await synapseAPI.strengthenPathway(
      annotation.pathwayId,
      annotation.type
    );
  }
};
```

### 5. Add Configuration UI

Create settings for neural features:

```tsx
export const NeuralSettings = () => {
  return (
    <div className="settings-section">
      <h3>Neural Processing</h3>
      
      <Toggle
        label="Enable Neural Overlays"
        checked={config.enabled}
        onChange={(enabled) => updateConfig({ enabled })}
      />
      
      <Slider
        label="Overlay Opacity"
        min={0}
        max={1}
        step={0.1}
        value={config.opacity}
        onChange={(opacity) => updateConfig({ opacity })}
      />
      
      <CheckboxGroup
        label="Show Features"
        options={[
          { value: 'entities', label: 'Entity Recognition' },
          { value: 'relationships', label: 'Relationships' },
          { value: 'decay', label: 'Memory Decay' },
          { value: 'pathways', label: 'Neural Pathways' }
        ]}
        selected={config.features}
        onChange={(features) => updateConfig({ features })}
      />
      
      <Select
        label="Color Scheme"
        options={[
          { value: 'default', label: 'Default' },
          { value: 'decay', label: 'By Memory Strength' },
          { value: 'importance', label: 'By Importance' },
          { value: 'type', label: 'By Entity Type' }
        ]}
        value={config.colorScheme}
        onChange={(colorScheme) => updateConfig({ colorScheme })}
      />
    </div>
  );
};
```

### 6. Environment Variables

Add to `.env.tauri` or `.env.web`:

```bash
NEXT_PUBLIC_SYNAPSE_API_URL=http://localhost:8080
NEXT_PUBLIC_ENABLE_NEURAL_FEATURES=true
```

### 7. Styling

Add CSS variables for neural features:

```css
:root {
  /* Neural colors */
  --neural-default: rgba(0, 212, 255, 0.3);
  --neural-strong: rgba(0, 255, 136, 0.4);
  --neural-moderate: rgba(255, 184, 0, 0.4);
  --neural-weak: rgba(255, 136, 0, 0.4);
  --neural-critical: rgba(255, 51, 102, 0.4);
  
  /* Entity type colors */
  --neural-person: rgba(123, 63, 242, 0.3);
  --neural-location: rgba(0, 212, 255, 0.3);
  --neural-organization: rgba(255, 184, 0, 0.3);
  --neural-concept: rgba(0, 255, 136, 0.3);
  --neural-date: rgba(255, 51, 102, 0.3);
  --neural-event: rgba(242, 63, 123, 0.3);
  --neural-term: rgba(63, 123, 242, 0.3);
}
```

## Performance Considerations

1. **Lazy Loading**: Process text in chunks as user scrolls
2. **Caching**: Cache processed results in memory/localStorage
3. **Debouncing**: Debounce API calls during text selection
4. **Progressive Enhancement**: Neural features should be optional
5. **Background Processing**: Use Web Workers for heavy computation

## Testing

1. Start Synapse backend:
```bash
cd /path/to/synapse
./scripts/start-all.sh
```

2. Start Readest with neural features:
```bash
cd /path/to/readest
npm run dev
```

3. Open an EPUB file and enable neural overlays in settings

## Troubleshooting

### Neural overlays not showing
- Check Synapse API is running (http://localhost:8080/health)
- Verify NEXT_PUBLIC_SYNAPSE_API_URL is correct
- Check browser console for errors
- Ensure neural features are enabled in settings

### Performance issues
- Reduce overlay opacity
- Disable relationship lines
- Process smaller text chunks
- Enable caching

### Styling conflicts
- Use CSS modules or scoped styles
- Prefix all neural classes with `neural-`
- Adjust z-index if overlays are hidden

## Future Enhancements

1. **WebGL Rendering**: Use Three.js for complex visualizations
2. **Offline Mode**: Cache neural data for offline reading
3. **Export Features**: Export enhanced notes to Obsidian/Logseq
4. **Voice Integration**: TTS reads entity descriptions
5. **AR Mode**: Project overlays in AR reading mode