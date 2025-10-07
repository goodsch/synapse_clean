# Readest-Synapse Integration Layer

This module extends Readest as the foundation for NeuroGarden's enhanced reader with neural processing capabilities.

## Architecture

```
Readest (Base Reader)
    ↓
Synapse Integration Layer (This Module)
    ↓
NeuroGarden Reader (Enhanced Experience)
```

## Core Extensions

### 1. Neural Processing Pipeline
- Real-time text analysis as user reads
- Entity extraction and relationship mapping
- Memory decay tracking
- Knowledge graph integration

### 2. Enhanced Annotations
- Readest's existing: highlights, bookmarks, notes
- Synapse additions:
  - Neural pathway strength indicators
  - Auto-generated entity annotations
  - Relationship connections
  - Decay status markers

### 3. Overlay System
- Transparent layers on top of Readest's renderer
- Entity highlighting with configurable opacity
- Relationship lines between concepts
- Heat maps for importance/decay
- Memory strength indicators

### 4. Context Panel
- Extends Readest's sidebar
- Shows neural processing results
- Knowledge graph connections
- Related documents
- AI-generated insights

## Implementation Strategy

Using Readest as the foundation means:
1. We inherit all format support (EPUB, PDF, MOBI, etc.)
2. We keep existing TTS, translation, dictionary features
3. We extend rather than replace the annotation system
4. We add neural overlays as optional layers
5. We preserve Readest's cross-platform capabilities

## File Structure

```
readest-integration/
├── components/          # React components for neural features
│   ├── NeuralOverlay/  # Main overlay container
│   ├── EntityHighlight/# Entity marking system
│   ├── DecayIndicator/ # Memory decay visualization
│   └── ContextPanel/   # Neural data sidebar
├── hooks/              # React hooks for integration
├── services/           # API clients and processors
│   ├── synapseAPI.ts   # Synapse backend client
│   └── neuralProcessor.ts # Text processing
├── types/              # TypeScript definitions
└── styles/             # CSS for neural features
```

## Key Principles

1. **Non-invasive**: Neural features are additive, not replacing Readest functionality
2. **Performance**: Lazy load neural features, process in background
3. **Configurable**: Users can toggle neural overlays on/off
4. **Progressive**: Start with basic features, add complexity gradually
5. **Compatible**: Maintain Readest's file format support and platform targets