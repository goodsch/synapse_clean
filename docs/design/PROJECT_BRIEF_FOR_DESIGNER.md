# Synapse - Project Brief for UI Design

## Project Overview

**Name:** Synapse  
**Type:** Text Processing and Knowledge Management System  
**Platform:** Web Application (Desktop-first, responsive)

## What the System Does

Synapse is a text processing system that:
1. Ingests documents (PDFs, ebooks, articles, bookmarks)
2. Processes them through a 15-stage pipeline to extract meaning
3. Creates relationships between concepts
4. Stores information in a knowledge graph
5. Implements temporal decay (information fades over time unless accessed)
6. Allows users to explore and navigate their processed content

## Core Functionality

### Data Processing Pipeline
The system processes text through 15 sequential stages:
1. Ingest
2. Normalize
3. Parse
4. Tokenize
5. Clean
6. Enhance
7. Extract
8. Structure
9. Index
10. Analyze
11. Transform
12. Enrich
13. Validate
14. Integrate
15. Understand

### Content Types Handled
- PDF documents
- EPUB ebooks
- Web articles
- Bookmarks (via Karakeep integration)
- Ebook library (via Calibre integration)
- Plain text files
- Markdown documents

### Data Structures

**Hierarchical Taxonomy (4 levels):**
- Topics (highest level)
- Themes
- Concepts
- Terms (lowest level)

**Relationship Types (11 types):**
- hierarchical (parent-child)
- associative (related concepts)
- temporal (time-based)
- causal (cause-effect)
- semantic (meaning-based)
- structural (document structure)
- referential (citations/references)
- contextual (same context)
- similarity (content similarity)
- contrast (opposing concepts)
- dependency (requires/depends on)

**Decay Mechanisms:**
- Temporal decay: 0.01 per day
- Usage-based strengthening
- Semantic importance weighting
- Confidence-based persistence

## User Requirements

### Primary Use Cases
1. **Document Import**: Upload and process new content
2. **Knowledge Exploration**: Navigate processed information
3. **Search**: Find specific concepts or documents
4. **Relationship Discovery**: See how concepts connect
5. **Memory Management**: View and manage decaying information
6. **Reading Interface**: Read original documents with enhancements

### Key User Actions
- Import documents/bookmarks
- Search for content
- Browse knowledge graph
- View document details
- See extraction results (entities, concepts, relationships)
- Monitor processing pipeline status
- Manage decay settings
- Export processed data

## Required UI Components

### Main Views
1. **Dashboard/Home**
   - System status
   - Recent activity
   - Quick actions
   - Statistics

2. **Import/Upload**
   - File upload area
   - Batch import
   - Import status
   - Processing queue

3. **Knowledge Graph Explorer**
   - Interactive graph visualization
   - Node = concept/document
   - Edge = relationship
   - Filtering controls
   - Zoom/pan navigation
   - Detail panel for selected items

4. **Document Viewer**
   - Original text display
   - Extracted entities sidebar
   - Relationships panel
   - Metadata display
   - Navigation (for multi-page)

5. **Search Interface**
   - Search bar
   - Filters (date, type, decay status)
   - Results list
   - Preview cards

6. **Processing Pipeline Monitor**
   - 15-stage progress indicator
   - Current processing items
   - Error logs
   - Performance metrics

7. **Memory Management**
   - Decay visualization
   - Items near decay threshold
   - Strengthen/preserve actions
   - Bulk operations

### Data Display Requirements

**For Documents:**
- Title
- Source
- Import date
- Processing status
- Decay level (percentage)
- Word count
- Extracted entities count
- Relationship count

**For Concepts/Entities:**
- Name
- Type (person, place, organization, etc.)
- Frequency
- First/last seen
- Related documents
- Strength score
- Decay status

**For Relationships:**
- Source concept
- Target concept
- Relationship type
- Strength/weight
- Supporting documents
- Creation date

### Navigation Elements
- Main navigation menu
- Breadcrumbs for hierarchy
- Search bar (global)
- Filter sidebar
- Tab system for multiple views
- Context menus

## Technical Constraints

### Performance Requirements
- Handle 1000+ nodes in graph view
- Support documents up to 500 pages
- Real-time search across 10,000+ documents
- Smooth animations at 60 FPS

### Backend Integration Points
- REST API endpoints (port 8080)
- WebSocket for real-time updates
- File upload endpoint
- Search API
- Graph data API
- Processing status API

### Data Formats
- JSON for API responses
- Base64 for file uploads
- ISO 8601 for dates
- UTF-8 text encoding

## System States

### Processing States
- Idle
- Processing (with stage indicator)
- Completed
- Error
- Paused

### Document States
- Pending
- Processing
- Processed
- Failed
- Decaying
- Archived

### Connection States
- Connected to backend
- Disconnected
- Reconnecting
- Error

## Responsive Requirements

### Desktop (1920px+)
- Full feature set
- Multi-panel layouts
- Advanced visualizations

### Laptop (1366px-1920px)
- All features available
- Collapsible panels
- Responsive graph view

### Tablet (768px-1366px)
- Simplified navigation
- Single panel focus
- Touch-optimized controls

### Mobile (< 768px)
- Read-only mode
- Basic search
- Document viewing
- No graph editing

## Accessibility Requirements
- Keyboard navigation
- Screen reader support
- High contrast mode option
- Text size adjustment
- Focus indicators
- Alt text for visualizations

## Additional Context

### Existing Integrations
- Calibre (ebook library management)
- Karakeep (bookmark manager)

### Planned Features (not required in initial design)
- YouTube video transcription
- Podcast transcription
- Collaborative features
- Mobile app

### Technology Stack (FYI)
- Backend: Node.js + Python
- Databases: PostgreSQL, Neo4j, Qdrant, Redis
- Current APIs: REST
- Real-time: WebSocket

## Deliverables Needed

1. **Information Architecture**
   - Site map
   - User flows
   - Navigation structure

2. **Wireframes**
   - All main views
   - Mobile responsive versions
   - Interactive states

3. **Visual Design**
   - Design system/style guide
   - Component library
   - Color palette
   - Typography system
   - Icon set

4. **Prototypes**
   - Interactive prototype for main flows
   - Graph visualization concept
   - Processing pipeline visualization

5. **Specifications**
   - Spacing/grid system
   - Responsive breakpoints
   - Animation/transition specs
   - Component states (hover, active, disabled)

## Not Required (Backend Handles)
- User authentication/login (future)
- Payment processing (not planned)
- Email notifications (not planned)
- User profiles (future)