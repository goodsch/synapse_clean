# Synapse Documentation

Complete documentation for the Synapse Neural Processing System.

## 📚 Documentation Index

### Getting Started
- [User Guide](user-guide.md) - Complete guide for end users
- [Quick Start](#quick-start) - Get up and running in 5 minutes
- [Installation](#installation) - Detailed setup instructions

### For Developers
- [API Documentation](api/README.md) - REST and WebSocket API reference
- [Component Documentation](components.md) - React component library
- [Architecture](architecture/system-architecture.md) - System design and architecture
- [Development Guide](dev-guides/) - Development best practices

### For Operations
- [Deployment Guide](deployment.md) - Production deployment instructions
- [Monitoring](#monitoring) - System monitoring and logging
- [Troubleshooting](#troubleshooting) - Common issues and solutions

### Project Management
- [Project Context](../PROJECT_CONTEXT.md) - Project memory and decisions
- [Sprint Planning](pm/) - Sprint goals and progress
- [Status Updates](status/) - Daily and weekly status reports

## 🚀 Quick Start

### 1. Prerequisites
```bash
# Check Node.js version (16+ required)
node --version

# Check Python version (3.10+ required)
python --version

# Check Docker (optional but recommended)
docker --version
```

### 2. Clone and Install
```bash
# Clone repository
git clone https://github.com/yourusername/synapse.git
cd synapse

# Install backend dependencies
pip install -r requirements.txt

# Install frontend dependencies
cd design && npm install && cd ..

# Install main server dependencies
npm install
```

### 3. Start Services
```bash
# Start all services with one command
./scripts/start-all.sh

# Or start individually
# Terminal 1: Neural API
python src/neural_api_simple.py

# Terminal 2: Main Server
node src/index.js

# Terminal 3: UI Development Server
cd design && npm run dev
```

### 4. Verify Installation
```bash
# Check backend health
curl http://localhost:8001/health

# Check main server
curl http://localhost:8080/health

# Open UI in browser
open http://localhost:5173
```

### 5. Process Your First Document
```bash
# Using cURL
curl -X POST http://localhost:8001/process \
  -H "Content-Type: application/json" \
  -d '{"text": "Machine learning is a subset of artificial intelligence.", "mode": "analyze"}'

# Or use the UI
# 1. Open http://localhost:5173
# 2. Click "Upload" in sidebar
# 3. Paste or upload text
# 4. Click "Process"
```

## 📖 User Guide

Comprehensive guide for using Synapse: [Read the User Guide](user-guide.md)

### Key Topics
- [Reading Workflow](user-guide.md#reading-workflow)
- [Neural Processing Modes](user-guide.md#neural-processing-features)
- [Knowledge Graph Visualization](user-guide.md#real-time-visualization)
- [Dashboard Usage](user-guide.md#dashboard-usage)
- [Advanced Features](user-guide.md#advanced-features)
- [Troubleshooting](user-guide.md#troubleshooting)

## 🔌 API Reference

Complete API documentation: [Read the API Docs](api/README.md)

### Quick API Examples

**Process Text**:
```bash
curl -X POST http://localhost:8001/neural/process \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Your text here",
    "mode": "analyze"
  }'
```

**Query Pathways**:
```bash
curl -X POST http://localhost:8001/neural/pathways/query \
  -H "Content-Type: application/json" \
  -d '{
    "min_strength": 0.7,
    "max_results": 20
  }'
```

**Get Taxonomy**:
```bash
curl http://localhost:8001/neural/taxonomy
```

### WebSocket Connection
```javascript
const ws = new WebSocket('ws://localhost:8080/ws');

ws.onmessage = (event) => {
  const update = JSON.parse(event.data);
  console.log('Update received:', update);
};
```

## 🏗️ Architecture

System architecture overview: [Read the Architecture Docs](architecture/system-architecture.md)

### High-Level Overview

```
User Interface (React)
        ↓
API Gateway (Nginx)
        ↓
Application Layer (Node.js + FastAPI)
        ↓
Data Layer (PostgreSQL, Neo4j, Qdrant, Redis)
```

### Key Components
- **Frontend**: React 18 with TypeScript, Tailwind CSS
- **Backend**: Node.js coordinator + FastAPI neural engine
- **Databases**: PostgreSQL (primary), Neo4j (graph), Qdrant (vectors), Redis (cache)
- **Integrations**: Calibre (library), Karakeep (bookmarks)

## 📦 Component Library

React component documentation: [Read the Component Docs](components.md)

### Core Components
- `App` - Main application
- `DesignDirections` - Design showcase
- `Header` - Application header
- `Sidebar` - Navigation sidebar
- `PropertiesPanel` - Properties editor
- `ElementSelector` - Element library
- `PreviewCanvas` - Design canvas
- `Toolbar` - Tool controls

### Hooks
- `useCanvas` - Canvas state management
- `useHistory` - Undo/redo functionality
- `useWebSocket` - WebSocket connection
- `useNeuralProcessing` - Neural processing state

## 🚀 Deployment

Production deployment guide: [Read the Deployment Guide](deployment.md)

### Quick Deploy with Docker
```bash
# Build images
docker-compose build

# Start services
docker-compose up -d

# Check status
docker-compose ps
```

### Manual Deployment
See [deployment guide](deployment.md) for:
- System requirements
- Environment setup
- Database configuration
- Nginx configuration
- SSL/TLS setup
- Monitoring setup

## 🔧 Development

### Project Structure
```
synapse/
├── design/              # Frontend (React + TypeScript)
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── hooks/       # Custom hooks
│   │   ├── store/       # State management
│   │   └── types/       # TypeScript types
│   └── package.json
├── src/                 # Backend
│   ├── api/            # FastAPI application
│   │   ├── routes/     # API routes
│   │   └── middleware/ # Request middleware
│   ├── integrations/   # External integrations
│   ├── services/       # Service layer
│   └── index.js        # Main server entry
├── docs/               # Documentation
├── scripts/            # Automation scripts
└── tests/              # Test suites
```

### Development Commands
```bash
# Backend
npm run dev              # Start with nodemon
npm run test             # Run tests
npm run lint             # Lint code

# Frontend
cd design
npm run dev              # Start dev server
npm run build            # Build for production
npm run preview          # Preview build
npm run typecheck        # TypeScript checking

# Scripts
./scripts/start-all.sh   # Start all services
./scripts/stop-all.sh    # Stop all services
./scripts/health-check.sh # Check service health
```

### Code Style
- **TypeScript**: Strict mode enabled
- **ESLint**: Enforced code quality rules
- **Prettier**: Consistent formatting
- **Conventional Commits**: Semantic commit messages

## 📊 Monitoring

### Health Checks
```bash
# Backend API
curl http://localhost:8080/health

# Neural API
curl http://localhost:8001/health

# All services
./scripts/health-check.sh
```

### Logs
```bash
# Backend logs
tail -f logs/neural_api_simple.log

# Main server logs
journalctl -u synapse-backend -f

# Frontend logs (browser console)
```

### Metrics
- Processing time per request
- Concepts extracted per document
- Pathways created per session
- API response times
- Error rates

## 🐛 Troubleshooting

### Common Issues

**Services won't start**
```bash
# Check ports
sudo netstat -tulpn | grep -E '8080|8001|5173'

# Stop all services
./scripts/stop-all.sh

# Start fresh
./scripts/start-all.sh
```

**Neural processing fails**
```bash
# Check API health
curl http://localhost:8001/health

# Check logs
tail -f logs/neural_api_simple.log

# Try simpler text
curl -X POST http://localhost:8001/process \
  -H "Content-Type: application/json" \
  -d '{"text": "Simple test", "mode": "analyze"}'
```

**Database connection errors**
```bash
# Test PostgreSQL
psql -h localhost -U synapse_user -d synapse

# Test Redis
redis-cli ping

# Check environment variables
printenv | grep -E 'POSTGRES|REDIS'
```

More troubleshooting: [User Guide - Troubleshooting](user-guide.md#troubleshooting)

## 📝 Contributing

### Development Workflow
1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

### Code Standards
- Write tests for new features
- Update documentation
- Follow TypeScript/Python style guides
- Add JSDoc comments
- Keep functions under 50 lines
- Maintain 80%+ test coverage

## 📚 Additional Resources

### Documentation Files
- [Text Analysis Workflow](TEXT_ANALYSIS_WORKFLOW.md)
- [Backend Integration](backend-integration-complete.md)
- [Slack Communication](slack-communication-workflow.md)
- [Multi-Agent Coordination](multi-agent-coordination-report.md)
- [Knowledge Patterns](knowledge-patterns.md)

### Design Documents
- [UI Design Specification](UI_DESIGN_SPECIFICATION.md)
- [Design Consistency Patterns](design-system/design-consistency-patterns.md)
- [User Flow Diagrams](user-flow-diagrams.md)
- [Interaction Specifications](interaction-specifications.md)

### Architecture Decision Records (ADRs)
Located in `docs/adr/`:
- Database selection rationale
- Neural processing architecture
- API design decisions
- Security considerations

## 🆘 Support

### Getting Help
- **GitHub Issues**: Bug reports and feature requests
- **Documentation**: Check relevant docs section
- **Slack**: #synapse-support (if configured)
- **Email**: support@yourdomain.com

### Reporting Issues
When reporting issues, include:
1. Environment (OS, Node version, Python version)
2. Steps to reproduce
3. Expected vs actual behavior
4. Error messages and logs
5. Screenshots (if UI issue)

### Feature Requests
Submit feature requests with:
1. Use case description
2. Expected behavior
3. Potential implementation approach
4. Priority level

## 📄 License

MIT License - See LICENSE file for details

## 🙏 Acknowledgments

- **second-brain-2.0**: M2 pipeline integration
- **Readest**: Reading interface inspiration
- **Logseq**: Note-taking patterns
- **Neo4j**: Knowledge graph capabilities
- **Qdrant**: Vector search functionality

---

## Documentation Version

**Version**: 1.0
**Last Updated**: 2025-09-29
**Coverage**: Complete Sprint 2 documentation
**Status**: Production Ready

## Quick Links

- [User Guide](user-guide.md) - Start here if you're new
- [API Docs](api/README.md) - For API integration
- [Component Docs](components.md) - For frontend development
- [Architecture](architecture/system-architecture.md) - For system understanding
- [Deployment](deployment.md) - For production setup

---

**Need help?** Check the [User Guide](user-guide.md#troubleshooting) or open an issue on GitHub.