# Synapse User Guide

## Introduction

Synapse is a neural text processing system with biological-inspired pathways that strengthen and decay like human memory. This guide covers the complete NeuroGarden reader interface and neural processing features.

## Table of Contents

1. [Getting Started](#getting-started)
2. [Reading Workflow](#reading-workflow)
3. [Neural Processing Features](#neural-processing-features)
4. [Real-time Visualization](#real-time-visualization)
5. [Dashboard Usage](#dashboard-usage)
6. [Advanced Features](#advanced-features)
7. [Troubleshooting](#troubleshooting)

## Getting Started

### Prerequisites

- Node.js 16+ installed
- Python 3.10+ installed
- Modern web browser (Chrome 88+, Firefox 85+, Safari 14+)

### Installation

1. **Clone the repository**:
```bash
git clone https://github.com/yourusername/synapse.git
cd synapse
```

2. **Install dependencies**:
```bash
# Backend dependencies
pip install -r requirements.txt

# Frontend dependencies
cd design && npm install
```

3. **Start all services**:
```bash
./scripts/start-all.sh
```

4. **Access the application**:
- Main UI: http://localhost:5173
- API Documentation: http://localhost:8001/docs
- Health Status: http://localhost:8080/health

## Reading Workflow

### Step 1: Upload Content

1. Navigate to the **Upload** section in the sidebar
2. Choose your upload method:
   - **File Upload**: Drag and drop files or click to browse
   - **Text Input**: Paste text directly
   - **URL Import**: Import from web URLs

**Supported Formats**:
- Documents: PDF, EPUB, DOCX, TXT, MD
- Web: HTML, URLs
- Ebooks: Integration with Calibre library

### Step 2: View in Library

After upload, content appears in your **Library**:
- **Grid View**: Visual card layout with thumbnails
- **List View**: Detailed list with metadata
- **Search**: Full-text search across all content
- **Filter**: By type, date, tags, or neural score

### Step 3: Start Reading

Click any item to open the reader:
- **Reading View**: Clean, distraction-free interface
- **Neural Processing**: Automatic concept extraction
- **Annotations**: Highlight and note important passages
- **Navigation**: Table of contents, bookmarks, progress tracking

### Step 4: Explore Neural Insights

Access neural analysis:
- **Concepts**: Extracted key concepts with confidence scores
- **Pathways**: Relationships between concepts
- **Taxonomy**: Hierarchical knowledge organization
- **Themes**: Shared themes across documents

## Neural Processing Features

### Processing Modes

Synapse offers four processing modes:

#### 1. Analyze Mode
**Purpose**: Extract concepts and relationships
**Use Case**: Understanding document structure
**Features**:
- Concept extraction
- Relationship mapping
- Sentiment analysis
- Complexity scoring

**Example**:
```bash
curl -X POST http://localhost:8001/process \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Your document text here",
    "mode": "analyze"
  }'
```

#### 2. Extract Mode
**Purpose**: Focus on entity and concept extraction
**Use Case**: Data mining and information extraction
**Features**:
- Named entity recognition
- Keyword extraction
- Metadata generation
- Classification

#### 3. Synthesize Mode
**Purpose**: Generate summaries and insights
**Use Case**: Quick document understanding
**Features**:
- Automatic summarization
- Key point extraction
- Theme identification
- Cross-document synthesis

#### 4. Transform Mode
**Purpose**: Restructure and enhance content
**Use Case**: Content optimization
**Features**:
- Format conversion
- Structure enhancement
- Readability improvement
- Content enrichment

### Neural Pathways

Neural pathways represent connections between concepts:

**Pathway Types**:
- **Associative**: Nearby concepts in text
- **Hierarchical**: Category-based relationships
- **Conceptual**: Semantic connections
- **Temporal**: Time-based relationships

**Pathway Strength**: 0.0 to 1.0 (weak to strong)

**Decay Mechanisms**:
1. **Temporal Decay**: 0.01 per day
2. **Usage-Based**: Strengthens with access
3. **Semantic Decay**: Based on relevance
4. **Confidence Decay**: Based on certainty

### Taxonomy System

Hierarchical organization of concepts:

```
Topics (Level 1)
  ├── Themes (Level 2)
  │   ├── Concepts (Level 3)
  │   │   └── Terms (Level 4)
```

**Example**:
```
Technology
  ├── Artificial Intelligence
  │   ├── Machine Learning
  │   │   ├── Neural Networks
  │   │   └── Deep Learning
  │   └── Natural Language Processing
```

## Real-time Visualization

### Knowledge Graph

Interactive visualization of concepts and pathways:

**Controls**:
- **Zoom**: Mouse wheel or pinch gesture
- **Pan**: Click and drag background
- **Select Node**: Click on any concept
- **View Details**: Double-click node
- **Filter**: Use sidebar controls

**Visual Elements**:
- **Nodes**: Concepts (size = confidence)
- **Edges**: Pathways (thickness = strength)
- **Colors**: Categories or types
- **Animations**: Processing activity

### Dashboard Widgets

Real-time monitoring and insights:

#### 1. Processing Status
- Active processing tasks
- Queue length
- Average processing time
- Success/error rates

#### 2. Concept Cloud
- Most frequent concepts
- Size = frequency
- Color = confidence
- Interactive filtering

#### 3. Pathway Network
- Strongest connections
- Cluster visualization
- Community detection
- Interactive exploration

#### 4. Activity Timeline
- Recent processing events
- Document uploads
- Annotation activity
- System events

## Dashboard Usage

### Overview Section

**Key Metrics**:
- Total documents processed
- Active neural pathways
- Concepts extracted
- Average processing time

**Charts**:
- Processing volume over time
- Concept distribution
- Pathway strength histogram
- Document type breakdown

### Insights Panel

**Automated Insights**:
- Trending topics
- New connections discovered
- Weak pathway alerts
- Processing recommendations

**Custom Insights**:
- Create saved queries
- Set up alerts
- Export reports
- Share findings

### Search and Discovery

**Full-Text Search**:
```
Search: "machine learning"
Filters: Type=PDF, Date=Last 30 days
Results: Ranked by relevance + neural score
```

**Neural Search**:
```
Find: Concepts related to "artificial intelligence"
Options: Min confidence=0.7, Max results=50
Results: Concepts + pathways + context
```

**Cross-Document Search**:
```
Query: Shared themes between documents A, B, C
Analysis: Conceptual overlap, relationships
Visualization: Venn diagram + network graph
```

## Advanced Features

### Bookmarks and Annotations

**Bookmark Features**:
- Add bookmarks at any position
- Organize with tags and folders
- Sync across devices
- Export/import collections

**Annotation Tools**:
- Highlight text (4 color options)
- Add notes and comments
- Tag for organization
- Link annotations to concepts

**Karakeep Integration**:
- Import existing bookmarks
- Sync with cloud storage
- Share collections
- Collaborative annotations

### Calibre Integration

**Library Sync**:
- Auto-discover Calibre library
- Import metadata
- Sync reading progress
- Update book info

**Benefits**:
- Unified library management
- Preserve existing organization
- Automatic format conversion
- Enhanced search capabilities

### Neural Training

**Pattern Learning**:
- System learns from usage
- Improves concept extraction
- Refines relationship detection
- Adapts to your content

**Manual Training**:
- Correct concept labels
- Define custom relationships
- Create custom taxonomies
- Export trained models

### API Access

**REST API**:
```bash
# Process text
POST /api/neural/process

# Query pathways
POST /api/neural/pathways/query

# Analyze relationships
POST /api/neural/analyze

# Get taxonomy
GET /api/neural/taxonomy
```

**WebSocket API**:
```javascript
// Real-time updates
const ws = new WebSocket('ws://localhost:8080/ws');
ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  // Handle processing updates
};
```

### Export and Sharing

**Export Formats**:
- JSON: Raw data export
- CSV: Tabular data
- PDF: Formatted reports
- EPUB: Reading material
- HTML: Web pages

**Sharing Options**:
- Generate shareable links
- Export collections
- Collaborative workspaces
- Public/private visibility

## Troubleshooting

### Common Issues

#### Issue: Services won't start
**Solution**:
```bash
# Check service status
ps aux | grep -E "neural_api|node.*index.js|vite"

# Stop all services
./scripts/stop-all.sh

# Start fresh
./scripts/start-all.sh

# Check logs
tail -f logs/*.log
```

#### Issue: Neural processing fails
**Solution**:
1. Check text length (max 10MB)
2. Verify API health: `curl http://localhost:8001/health`
3. Check logs: `tail -f logs/neural_api_simple.log`
4. Try simpler text first
5. Check rate limits (100 requests/hour)

#### Issue: UI not updating
**Solution**:
1. Clear browser cache
2. Check browser console for errors
3. Verify WebSocket connection
4. Restart UI dev server: `cd design && npm run dev`
5. Check proxy configuration in vite.config.ts

#### Issue: Slow performance
**Solution**:
1. Reduce concurrent processing tasks
2. Clear old pathway data
3. Optimize database queries
4. Check system resources
5. Enable caching in Redis

### Error Messages

#### "Rate limit exceeded"
- Wait for reset time (shown in response)
- Reduce request frequency
- Consider upgrading limits

#### "Neural processing failed"
- Text may be too complex
- Try different processing mode
- Break into smaller chunks
- Check for unsupported characters

#### "Connection refused"
- Verify services are running
- Check port availability
- Review firewall settings
- Test with curl commands

### Performance Tips

1. **Batch Processing**: Process multiple documents together
2. **Cache Results**: Use Redis caching for frequent queries
3. **Optimize Text**: Remove unnecessary formatting before processing
4. **Monitor Resources**: Use dashboard to track system health
5. **Regular Cleanup**: Archive old pathways and concepts

### Getting Help

**Documentation**:
- API Docs: http://localhost:8001/docs
- GitHub: https://github.com/yourusername/synapse
- Project Context: PROJECT_CONTEXT.md

**Support Channels**:
- GitHub Issues: Report bugs and feature requests
- Slack: #synapse-support (if configured)
- Email: support@yourdomain.com

**Logs Location**:
- Backend: `/logs/neural_api_simple.log`
- Main Server: Console output
- UI: Browser developer console

## Keyboard Shortcuts

### Global
- `Ctrl+K`: Quick search
- `Ctrl+/`: Command palette
- `Ctrl+B`: Toggle sidebar
- `Ctrl+\`: Toggle properties panel

### Reading View
- `Space`: Next page
- `Shift+Space`: Previous page
- `H`: Highlight selection
- `N`: Add note
- `B`: Add bookmark
- `Esc`: Exit reader

### Dashboard
- `Ctrl+D`: Toggle dashboard
- `Ctrl+F`: Focus search
- `Ctrl+R`: Refresh data
- `Ctrl+E`: Export current view

## Best Practices

1. **Regular Backups**: Export your data regularly
2. **Organize Content**: Use tags and folders effectively
3. **Review Insights**: Check dashboard for discoveries
4. **Train System**: Correct concepts to improve accuracy
5. **Monitor Performance**: Keep an eye on processing metrics
6. **Update Regularly**: Keep software up to date
7. **Optimize Storage**: Archive old documents periodically

---

**Version**: 1.0
**Last Updated**: 2025-09-29
**Feedback**: Submit issues on GitHub or contact support