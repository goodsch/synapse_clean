# NeuroGarden User Guide

## Welcome to NeuroGarden

NeuroGarden is your intelligent document reader and knowledge exploration platform. It combines powerful text processing with neural pathways to help you understand connections between ideas, explore knowledge graphs, and build your personal knowledge base.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Navigation Overview](#navigation-overview)
3. [Feature Guides](#feature-guides)
4. [Keyboard Shortcuts](#keyboard-shortcuts)
5. [Common Workflows](#common-workflows)
6. [Tips and Tricks](#tips-and-tricks)

---

## Getting Started

### First Steps

1. **Upload Your First Document**
   - Click "Upload" in the navigation
   - Select a document (TXT, MD, EPUB, or PDF)
   - Watch as NeuroGarden processes and extracts text
   - View your document in the Library

2. **Explore Your Library**
   - Navigate to "Library" to see all uploaded documents
   - Click any document to open the Reader view
   - View document metadata, statistics, and processing status

3. **Start Reading**
   - Click a document in your Library
   - Use the Reader interface with sidebar annotations
   - Highlight text to create annotations
   - View neural pathways and connections in real-time

---

## Navigation Overview

### Main Navigation Bar

Located at the top of the screen:

- **Home** - Welcome screen and quick access to features
- **Library** - Browse all uploaded documents
- **Upload** - Add new documents to your collection
- **Search** - Find content across all documents
- **Knowledge Graph** - Visualize connections between concepts
- **Reader** - View and annotate individual documents (accessed by clicking library items)

### Breadcrumb Navigation

Shows your current location and navigation path:
- Click any breadcrumb to navigate back
- Context is preserved when navigating between features
- "Back" button appears when navigation history exists

---

## Feature Guides

### 1. Document Library

**Purpose**: Central hub for all your uploaded documents

**Features**:
- **Grid View**: Visual cards showing document covers and metadata
- **Statistics**: View document count, processing status, and neural pathways
- **Quick Actions**: Click any document to open in Reader
- **Filtering**: (Coming soon) Filter by type, tags, or processing status

**How to Use**:
1. Navigate to Library from top menu
2. Browse documents in grid layout
3. Click any document card to open in Reader
4. View document metadata (file type, size, upload date)

### 2. Search Functionality

**Purpose**: Find content across all your documents with intelligent suggestions

**Features**:
- **Full-Text Search**: Search across all document content
- **Autocomplete Suggestions**: Get smart suggestions as you type
- **Search History**: Quick access to your last 10 searches
- **Keyboard Shortcut**: Press `Cmd/Ctrl+K` from anywhere to focus search
- **Result Highlighting**: See your query highlighted in results
- **Multiple Views**: Toggle between list and grid views
- **Relevance Scoring**: Results sorted by relevance percentage

**How to Use**:

1. **Basic Search**:
   - Press `Cmd/Ctrl+K` or click search bar
   - Type your query (minimum 2 characters for suggestions)
   - Press Enter or click "Search"

2. **Using Autocomplete**:
   - Start typing to see suggestions
   - Use Arrow Down/Up to navigate suggestions
   - Press Enter to select or continue typing

3. **Search History**:
   - Click search bar without typing to see recent searches
   - Click any history item to search again
   - Click "Clear" to remove history

4. **Viewing Results**:
   - See total results count at top
   - Toggle between list/grid views
   - Click any result to open in Reader
   - View relevance percentage and document type

5. **Advanced Filtering** (Coming soon):
   - Filter by document type (PDF, EPUB, TXT, MD)
   - Filter by date range
   - Filter by tags or categories

**Search Tips**:
- Use specific terms for better results
- Relevance score shows match quality
- Recent searches saved for quick access
- Clear search with `Esc` key or X button

### 3. Knowledge Graph Explorer

**Purpose**: Visualize and explore connections between concepts

**Features**:
- **Interactive Visualization**: Zoom, pan, and interact with the graph
- **Node Types**: Concepts, entities, topics, themes
- **Edge Types**: Relationships, associations, references
- **Real-Time Updates**: Live indicator when graph is being updated
- **Query Builder**: Advanced search and filtering
- **Multiple Layouts**: Force-directed, hierarchical, circular, grid
- **Node Details Panel**: Click nodes to see full information
- **Path Finding**: Discover connections between concepts
- **Community Detection**: Identify clusters of related concepts
- **Export Options**: Save graph data as JSON or CSV

**How to Use**:

1. **Basic Navigation**:
   - Click and drag to pan the graph
   - Scroll to zoom in/out
   - Click any node to select and view details
   - Click edges to see relationship information

2. **Layout Controls**:
   - Open Controls panel (left sidebar)
   - Select layout type: Force-directed, Hierarchical, Circular, or Grid
   - Adjust layout parameters (strength, distance, etc.)
   - Click "Reset View" to center graph

3. **Filtering**:
   - Toggle node types on/off (Concept, Entity, Topic, Theme)
   - Filter by edge types (Association, Reference, etc.)
   - Adjust relationship strength slider
   - Apply depth filter for multi-hop traversal

4. **Query Builder**:
   - Click "Show Query Builder" in header
   - Enter natural language query or Cypher
   - Submit to filter graph
   - Clear query to show full graph

5. **Node Details**:
   - Click any node to open details panel
   - View node properties and metadata
   - See connected nodes and relationships
   - Click "View in Search" to find related documents
   - Click connected nodes to navigate

6. **Keyboard Shortcuts**:
   - `Space` - Toggle controls panel
   - `F` - Toggle fullscreen mode
   - `R` - Reset view to center
   - `Esc` - Clear selection

**Graph Tips**:
- Use force-directed layout for organic exploration
- Try hierarchical layout to understand structure
- Filter by strength to focus on strong connections
- Export data for external analysis
- Enable live updates for real-time changes

### 4. Document Reader

**Purpose**: Read and annotate documents with neural insights

**Features**:
- **Clean Reading Interface**: Distraction-free reading
- **Neural Sidebar**: View annotations, pathways, and connections
- **Table of Contents**: Quick navigation for long documents
- **Metadata Panel**: Document information and statistics
- **Knowledge Graph Mini**: Compact graph view for current document
- **Chat Interface**: Ask questions about the document (Coming soon)
- **Annotations**: Highlight and annotate passages
- **Pathway Connections**: See neural connections to other content

**How to Use**:

1. **Opening Documents**:
   - Click any document in Library
   - Or click search result to open directly
   - Reader loads with document content and metadata

2. **Reading Controls**:
   - Scroll to navigate through content
   - Use Table of Contents for quick jumps
   - Toggle sidebar panels as needed
   - Adjust font size and reading preferences (Coming soon)

3. **Annotations**:
   - Highlight text with mouse
   - Add notes to highlighted sections
   - View all annotations in sidebar
   - Navigate between annotations

4. **Neural Features**:
   - View pathway connections in sidebar
   - See related concepts and entities
   - Explore connections in mini knowledge graph
   - Jump to related documents

### 5. Upload and Processing

**Purpose**: Add new documents to your knowledge base

**Supported Formats**:
- **Text Files**: `.txt`, `.md`
- **EPUB**: Digital books and publications
- **PDF**: Documents and papers (with text extraction)

**Upload Process**:
1. Click "Upload" in navigation
2. Select file or drag-and-drop
3. Wait for processing (shows 4 stages):
   - Stage 1: File upload
   - Stage 2: Text extraction
   - Stage 3: Neural processing
   - Stage 4: Knowledge graph integration
4. Document appears in Library when complete

**Processing Time**:
- Small documents (1-10 pages): 2-5 seconds
- Medium documents (50 pages): 5-15 seconds
- Large documents (200+ pages): 20-45 seconds

**Tips**:
- Ensure PDFs have extractable text (not scanned images)
- EPUBs work best from legitimate sources
- Wait for processing to complete before reading
- Check Library for processing status

---

## Keyboard Shortcuts

### Global Shortcuts

| Shortcut | Action |
|----------|--------|
| `Cmd/Ctrl + K` | Focus search bar from anywhere |
| `Esc` | Close modals, clear search, deselect nodes |

### Search View

| Shortcut | Action |
|----------|--------|
| `Enter` | Perform search or select suggestion |
| `Arrow Down` | Navigate down in suggestions |
| `Arrow Up` | Navigate up in suggestions |
| `Esc` | Close autocomplete or clear search |

### Knowledge Graph

| Shortcut | Action |
|----------|--------|
| `Space` | Toggle controls panel |
| `F` | Toggle fullscreen |
| `R` | Reset view to center |
| `Esc` | Clear node selection |
| `Scroll` | Zoom in/out |
| `Click + Drag` | Pan the graph |

### Reader View

| Shortcut | Action |
|----------|--------|
| `Arrow Down` | Scroll down |
| `Arrow Up` | Scroll up |
| `Esc` | Close sidebars and modals |
| (More shortcuts coming soon) | |

---

## Common Workflows

### Workflow 1: Research a Topic

1. **Search for the topic**:
   - Press `Cmd/Ctrl+K` to focus search
   - Type your topic (e.g., "machine learning")
   - Review search results

2. **Explore results**:
   - Click a relevant document to read
   - Note related concepts in sidebar
   - View pathway connections

3. **Visualize connections**:
   - Click "View in Graph" from Reader
   - See how concepts connect
   - Discover related topics

4. **Deep dive**:
   - Navigate between connected concepts
   - Open related documents
   - Build understanding of topic network

### Workflow 2: Build a Knowledge Base

1. **Upload documents**:
   - Gather relevant documents
   - Upload in batch
   - Wait for processing

2. **Organize content**:
   - Review in Library
   - Add tags and categories (Coming soon)
   - Create collections (Coming soon)

3. **Explore connections**:
   - Open Knowledge Graph
   - See how concepts relate
   - Identify knowledge gaps

4. **Fill gaps**:
   - Search for missing connections
   - Upload additional documents
   - Watch knowledge graph grow

### Workflow 3: Document Analysis

1. **Upload document**:
   - Upload target document
   - Wait for neural processing

2. **Read and annotate**:
   - Open in Reader
   - Highlight key passages
   - Add annotations

3. **Explore structure**:
   - View Table of Contents
   - Check pathway connections
   - See related concepts

4. **Find connections**:
   - View mini knowledge graph
   - Click "View in Graph" for full visualization
   - Search for related content

### Workflow 4: Cross-Document Discovery

1. **Start with known document**:
   - Open document in Reader
   - Note key concepts

2. **View concept connections**:
   - Click concept in sidebar
   - View in Knowledge Graph
   - See all connected concepts

3. **Follow the trail**:
   - Click connected nodes
   - Open related documents
   - Discover unexpected connections

4. **Build synthesis**:
   - Take notes on connections
   - Create new annotations
   - Build cross-document understanding

---

## Tips and Tricks

### Search Tips

1. **Use Specific Terms**: More specific = better results
   - Good: "neural pathway decay mechanism"
   - Less good: "brain stuff"

2. **Check Relevance Scores**: High percentage = better match
   - 90%+ = Excellent match
   - 70-90% = Good match
   - Below 70% = Weak match

3. **Use Search History**: Quick access to recent searches
   - Revisit previous searches
   - Build on past queries
   - Track research evolution

4. **Keyboard Navigation**: Faster than mouse
   - `Cmd/Ctrl+K` to start
   - Arrow keys to navigate
   - Enter to select

### Knowledge Graph Tips

1. **Choose Right Layout**:
   - Force-directed: Natural, organic exploration
   - Hierarchical: Clear structure and levels
   - Circular: Symmetrical, aesthetic
   - Grid: Organized, systematic

2. **Filter Strategically**:
   - Hide irrelevant node types
   - Adjust strength threshold
   - Focus on specific relationships
   - Use depth filter for complex graphs

3. **Explore Systematically**:
   - Start with central concepts
   - Follow strongest connections first
   - Note clusters and communities
   - Look for unexpected links

4. **Performance Optimization**:
   - Filter large graphs (1000+ nodes)
   - Use depth limits for traversal
   - Close details panel when not needed
   - Reset view if graph becomes cluttered

### Reader Tips

1. **Use Sidebar Effectively**:
   - Toggle panels as needed
   - Focus on one panel at a time
   - Close unused panels for more reading space
   - Use mini graph for quick context

2. **Navigate Efficiently**:
   - Use Table of Contents for long documents
   - Follow pathway connections
   - Jump between related concepts
   - Use breadcrumbs to go back

3. **Create Good Annotations**:
   - Be specific and clear
   - Link to related concepts
   - Note connections to other documents
   - Add personal insights

### General Tips

1. **Process Documents in Batches**:
   - Upload multiple files at once
   - Let them process in background
   - Come back when complete
   - More content = richer connections

2. **Let Neural Processing Work**:
   - Allow time for pathway formation
   - Revisit documents after processing
   - Check Knowledge Graph regularly
   - Watch connections emerge over time

3. **Use Cross-Feature Navigation**:
   - Jump from Search to Graph
   - Open documents from Graph
   - Navigate back with context preserved
   - Build fluid exploration workflow

4. **Maintain Your Library**:
   - Upload relevant documents
   - Remove outdated content (Coming soon)
   - Organize with tags (Coming soon)
   - Keep processing queue clear

5. **Explore Actively**:
   - Don't just read linearly
   - Follow interesting connections
   - Ask questions and search
   - Build personal knowledge network

---

## Troubleshooting

### Common Issues

**Search not working?**
- Ensure backend services are running
- Check that documents have been processed
- Try refreshing the page
- Clear browser cache if needed

**Knowledge Graph empty?**
- Upload and process documents first
- Wait for neural processing to complete
- Check that Neo4j database is running
- Refresh the page

**Document upload fails?**
- Check file format is supported
- Ensure file size is reasonable (<100MB)
- Try uploading one file at a time
- Check browser console for errors

**Slow performance?**
- Close unused browser tabs
- Filter large knowledge graphs
- Clear browser cache
- Restart backend services

### Getting Help

- Check documentation in `/docs`
- Review API documentation for technical details
- Check GitHub issues for known problems
- Contact support with detailed error descriptions

---

## What's Coming Next

### Planned Features

1. **Advanced Filtering**: More search and graph filters
2. **Collections**: Organize documents into collections
3. **Tags and Categories**: Custom organization system
4. **Reading Preferences**: Font, size, theme customization
5. **AI Chat**: Ask questions about documents
6. **Export Options**: Export annotations and highlights
7. **Mobile App**: Read on the go
8. **Collaboration**: Share knowledge with teams
9. **API Access**: Programmatic access to your knowledge base
10. **Integrations**: Obsidian, Notion, Roam Research

### Feedback

We're constantly improving NeuroGarden. Your feedback helps shape the future:
- Report bugs and issues
- Suggest new features
- Share your use cases
- Contribute to development

---

## Appendix

### Glossary

- **Neural Pathway**: Connection between concepts that strengthens with use
- **Knowledge Graph**: Visual network of concepts and relationships
- **Node**: A concept, entity, or topic in the knowledge graph
- **Edge**: A relationship or connection between nodes
- **Annotation**: User-created note or highlight in a document
- **Pathway Strength**: Measure of connection strength (0.0 to 1.0)
- **Relevance Score**: Search result match quality percentage
- **Traversal**: Following connections through the graph
- **Community**: Cluster of related concepts in the graph

### Technical Specifications

- **Supported Formats**: TXT, MD, EPUB, PDF
- **Max File Size**: 100MB
- **Processing Speed**: 2-45 seconds depending on size
- **Graph Performance**: Optimized for 1000+ nodes
- **Search Speed**: <500ms response time
- **Browser Support**: Chrome, Firefox, Safari, Edge (latest versions)

---

**Version**: 1.0.0
**Last Updated**: October 1, 2025
**For**: NeuroGarden Neural UI Integration
