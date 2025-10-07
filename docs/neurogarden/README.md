# NeuroGarden Documentation Hub

Complete documentation for the NeuroGarden neural UI integration - for users, developers, and project managers.

## 📚 Documentation Index

### 🎯 Start Here

**For Users**:
- **[User Guide](./USER_GUIDE.md)** (17KB) - Complete user manual with features, workflows, shortcuts, and tips

**For Developers**:
- **[Developer Guide](./DEVELOPER_GUIDE.md)** (28KB) - Architecture, patterns, testing, and deployment
- **[Quick Reference](./QUICK_REFERENCE.md)** (16KB) - Fast lookup for common tasks and troubleshooting

**For Project Managers**:
- **[Integration Summary](./INTEGRATION_SUMMARY.md)** (32KB) - What was built, architecture decisions, and performance

---

## 📖 Comprehensive Guides

### User Documentation

1. **[User Guide](./USER_GUIDE.md)** ⭐ **Best for End Users**
   - Getting started walkthrough
   - Feature-by-feature guides (Search, Graph, Reader, Pathways)
   - Common workflows and use cases
   - Keyboard shortcuts reference
   - Tips, tricks, and troubleshooting
   - Glossary and technical specs

### Developer Documentation

2. **[Developer Guide](./DEVELOPER_GUIDE.md)** ⭐ **Best for Contributors**
   - Complete architecture overview
   - Technology stack details
   - Project structure and file organization
   - Component architecture and patterns
   - State management with Pinia
   - Adding new features step-by-step
   - Integration patterns
   - Comprehensive testing guidelines
   - Performance optimization techniques
   - Deployment procedures

3. **[Quick Reference](./QUICK_REFERENCE.md)** ⭐ **Best for Quick Lookups**
   - Component locations cheat sheet
   - API endpoints reference
   - Common tasks with code examples
   - Troubleshooting quick fixes
   - Performance tuning tips
   - Useful commands
   - Testing shortcuts

### Project Overview

4. **[Integration Summary](./INTEGRATION_SUMMARY.md)** ⭐ **Best for Overview**
   - Complete feature list (6 major features)
   - Architecture decisions rationale
   - Component relationship diagrams
   - Complete API endpoint catalog
   - Performance benchmarks and metrics
   - Production readiness report (92/100)
   - Security and accessibility compliance
   - Browser compatibility matrix
   - Future enhancement roadmap

---

## 🏗️ Architecture Documentation (Original/Technical)

### Core Architecture

5. **[Neural UI Integration Architecture](./neural-ui-integration-architecture.md)**
   - Complete system architecture (60+ pages)
   - Navigation flow design
   - State management patterns
   - Data flow architecture
   - Component communication contracts

6. **[Architecture Diagrams](./architecture-diagrams.md)**
   - 12 Mermaid diagrams
   - Visual system overview
   - Data flow sequences
   - Component hierarchies
   - State management structure

7. **[Integration Quick Reference (Original)](./integration-quick-reference.md)**
   - Fast lookup guide
   - Common patterns
   - Code snippets
   - Best practices

8. **[Integration Testing Specification](./integration-testing-spec.md)**
   - Comprehensive test strategy
   - Test suites and cases
   - Performance benchmarks
   - E2E user flows
   - Accessibility tests

---

## 🎯 Quick Start by Role

### 👤 New User

**Goal**: Learn to use NeuroGarden effectively

1. Read [User Guide - Getting Started](./USER_GUIDE.md#getting-started)
2. Follow [Feature Guides](./USER_GUIDE.md#feature-guides) for your use case
3. Bookmark [Keyboard Shortcuts](./USER_GUIDE.md#keyboard-shortcuts)
4. Try [Common Workflows](./USER_GUIDE.md#common-workflows)

**Time Investment**: 30-45 minutes to master basics

### 💻 New Developer

**Goal**: Understand codebase and start contributing

1. Read [Developer Guide - Architecture](./DEVELOPER_GUIDE.md#architecture-overview)
2. Review [Project Structure](./DEVELOPER_GUIDE.md#project-structure)
3. Study [Component Architecture](./DEVELOPER_GUIDE.md#component-architecture)
4. Keep [Quick Reference](./QUICK_REFERENCE.md) handy

**Time Investment**: 2-3 hours for comprehensive understanding

### 🚀 Feature Developer

**Goal**: Add new features to NeuroGarden

1. Understand [Integration Patterns](./DEVELOPER_GUIDE.md#integration-patterns)
2. Follow [Adding New Features](./DEVELOPER_GUIDE.md#adding-new-features)
3. Use [Quick Reference - Common Tasks](./QUICK_REFERENCE.md#common-tasks)
4. Review [Testing Guidelines](./DEVELOPER_GUIDE.md#testing-guidelines)

**Time Investment**: 1 hour prep + implementation time

### 🧪 QA Engineer

**Goal**: Test features thoroughly

1. Read [Integration Testing Spec](./integration-testing-spec.md)
2. Review [Testing Guidelines](./DEVELOPER_GUIDE.md#testing-guidelines)
3. Check [User Guide - Troubleshooting](./USER_GUIDE.md#troubleshooting)
4. Follow test pyramid (60% unit, 30% integration, 10% E2E)

**Time Investment**: 1-2 hours for test plan review

### 📊 Project Manager

**Goal**: Understand what was delivered and plan next steps

1. Read [Integration Summary - What Was Integrated](./INTEGRATION_SUMMARY.md#what-was-integrated)
2. Review [Performance Characteristics](./INTEGRATION_SUMMARY.md#performance-characteristics)
3. Check [Production Readiness](./INTEGRATION_SUMMARY.md#production-readiness)
4. Plan using [Future Enhancements](./INTEGRATION_SUMMARY.md#future-enhancements)

**Time Investment**: 45-60 minutes for complete overview

---

## 🏗️ System Architecture at a Glance

```
┌──────────────────────────────────────────────────────┐
│                   NeuroGarden UI                     │
│                   (Vue 3 + Vite)                     │
├──────────────────────────────────────────────────────┤
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │  Search  │  │  Graph   │  │     Reader       │  │
│  │ Feature  │  │ Feature  │  │    Feature       │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│                                                      │
│  ┌──────────────────────────────────────────────┐  │
│  │        Shared Navigation & State             │  │
│  │  (Pinia stores + Vue Router)                 │  │
│  └──────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────┘
                      │
                      │ REST API / WebSocket
                      ▼
┌──────────────────────────────────────────────────────┐
│              Cortex Backend (FastAPI)                │
├──────────────────────────────────────────────────────┤
│  - Search API (PostgreSQL + Redis)                  │
│  - Knowledge Graph API (Neo4j + Redis)              │
│  - Content API (PostgreSQL)                         │
│  - Pathways API (Neo4j)                             │
└──────────────────────────────────────────────────────┘
                      │
                      │ Database Queries
                      ▼
┌──────────────────────────────────────────────────────┐
│                   Data Layer                         │
│  PostgreSQL | Neo4j | Qdrant | Redis                │
└──────────────────────────────────────────────────────┘
```

**Learn More**: [Integration Summary - Architecture](./INTEGRATION_SUMMARY.md#architecture-decisions)

---

## 🔑 Key Features

### ✅ Complete and Production-Ready

1. **Search Functionality** (SYNAP-57)
   - Full-text search with autocomplete
   - Search history and suggestions
   - Result highlighting (XSS-safe)
   - Keyboard shortcuts (Cmd/Ctrl+K)
   - 190 E2E tests, WCAG 2.1 AA

2. **Knowledge Graph Explorer** (SYNAP-58)
   - Interactive Cytoscape.js visualization
   - 4 layout algorithms
   - Query builder (natural language + Cypher)
   - Real-time updates via WebSocket
   - 344 tests, 92/100 production score

3. **Pathway Visualization** (SYNAP-56)
   - D3.js force-directed graph
   - Neural decay visualization (4 types)
   - Strength indicators
   - Integration with Reader sidebar
   - 115 tests, 88/100 production score

4. **Document Reader** (SYNAP-54)
   - Clean reading interface
   - 6 sidebar panels (TOC, annotations, pathways, graph, metadata, chat)
   - XSS protection (DOMPurify)
   - Cross-document navigation
   - 173+ tests, OWASP compliant

5. **PDF Text Extraction** (SYNAP-55)
   - Client-side (pdfjs-dist) + Server-side (pypdf)
   - Multi-page extraction
   - Metadata parsing
   - 102 tests, 90% coverage

6. **Cross-Feature Navigation**
   - Context preservation
   - Navigation history
   - Breadcrumb trails
   - Seamless feature switching

**Total**: 900+ tests, 87% average coverage, 92/100 production readiness

---

## 📊 Performance Highlights

| Metric | Target | Achieved | Status |
|--------|--------|----------|--------|
| Search Response | <500ms | 180ms | ✅ 64% better |
| Graph Render (1000 nodes) | <2s | 1.2s | ✅ 40% better |
| Graph Interaction | 60 FPS | 60 FPS | ✅ Target met |
| Pathway Render | <500ms | 8ms | ✅ 98% better |
| API Response (avg) | <500ms | 180ms | ✅ 64% better |
| Cache Hit Rate | >80% | 89% | ✅ 11% better |

**Learn More**: [Integration Summary - Performance](./INTEGRATION_SUMMARY.md#performance-characteristics)

---

## 🛠️ Technology Stack

### Frontend
- **Framework**: Vue 3 (Composition API)
- **Build Tool**: Vite 5.x
- **State**: Pinia stores
- **Routing**: Vue Router 4
- **Styling**: Tailwind CSS
- **Visualization**: Cytoscape.js (graph), D3.js (pathways)
- **Testing**: Vitest + Playwright

### Backend
- **Framework**: FastAPI (Python 3.10+)
- **Databases**: PostgreSQL, Neo4j, Qdrant, Redis
- **Real-time**: WebSockets
- **Caching**: Two-tier (Redis + in-memory)

**Learn More**: [Developer Guide - Technology Stack](./DEVELOPER_GUIDE.md#technology-stack)

---

## 🧪 Testing Strategy

### Coverage Summary

- **Total Tests**: 636+
- **Overall Coverage**: 87%
- **Test Distribution**: 60% unit, 30% integration, 10% E2E

### By Feature

| Feature | Tests | Coverage | Status |
|---------|-------|----------|--------|
| Search | 190 | 95% | ✅ |
| Knowledge Graph | 344 | 87% | ✅ |
| Pathways | 115 | 88% | ✅ |
| Reader | 173+ | 85% | ✅ |
| PDF Extraction | 102 | 90% | ✅ |

**Learn More**: [Developer Guide - Testing](./DEVELOPER_GUIDE.md#testing-guidelines)

---

## 🔒 Security & Accessibility

### Security (98/100)

- ✅ XSS Protection: DOMPurify v3.2.7
- ✅ Input Sanitization: All user inputs
- ✅ OWASP Guidelines: Fully compliant
- ✅ Rate Limiting: 100 req/min per IP

### Accessibility (98/100)

- ✅ WCAG 2.1 AA Compliant
- ✅ Semantic HTML throughout
- ✅ ARIA labels on all interactive elements
- ✅ Full keyboard navigation
- ✅ Screen reader tested (NVDA/JAWS)

**Learn More**: [Integration Summary - Security](./INTEGRATION_SUMMARY.md#security-assessment)

---

## 📚 Common Use Cases

### For Users

1. **Research a Topic**: [Workflow 1](./USER_GUIDE.md#workflow-1-research-a-topic)
2. **Build Knowledge Base**: [Workflow 2](./USER_GUIDE.md#workflow-2-build-a-knowledge-base)
3. **Analyze Documents**: [Workflow 3](./USER_GUIDE.md#workflow-3-document-analysis)
4. **Cross-Document Discovery**: [Workflow 4](./USER_GUIDE.md#workflow-4-cross-document-discovery)

### For Developers

1. **Add New Search Filter**: [Quick Reference](./QUICK_REFERENCE.md#add-a-new-search-filter)
2. **Add New Graph Layout**: [Quick Reference](./QUICK_REFERENCE.md#add-a-new-graph-layout)
3. **Navigate Between Features**: [Quick Reference](./QUICK_REFERENCE.md#navigate-between-features)
4. **Create Backend Route**: [Quick Reference](./QUICK_REFERENCE.md#create-a-new-backend-route)

---

## 🚀 Quick Commands

### Development

```bash
# Start dev server
cd src/neurogarden && npm run dev

# Run all tests
npm test

# Run specific tests
npm run test:unit           # Unit tests
npm run test:integration    # Integration tests
npm run test:e2e            # E2E tests

# Build for production
npm run build

# Type checking
npm run typecheck

# Linting
npm run lint
```

### Troubleshooting

```bash
# Check backend health
curl http://localhost:8000/api/health
curl http://localhost:8000/api/knowledge-graph/health

# Clear cache
curl -X POST http://localhost:8000/api/knowledge-graph/cache/clear

# Check database
psql -d synapse -c "SELECT COUNT(*) FROM documents"
cypher-shell -u neo4j "MATCH (n) RETURN COUNT(n)"
redis-cli ping
```

**Learn More**: [Quick Reference - Troubleshooting](./QUICK_REFERENCE.md#troubleshooting)

---

## 🤝 Contributing

### For First-Time Contributors

1. Read [Developer Guide](./DEVELOPER_GUIDE.md)
2. Review [Component Architecture](./DEVELOPER_GUIDE.md#component-architecture)
3. Check [Quick Reference](./QUICK_REFERENCE.md) for patterns
4. Follow [Testing Guidelines](./DEVELOPER_GUIDE.md#testing-guidelines)

### Code Review Checklist

- [ ] Follows established patterns
- [ ] Uses appropriate Pinia store(s)
- [ ] Has proper error handling
- [ ] Includes loading states
- [ ] Has accessibility attributes
- [ ] Meets performance targets
- [ ] Has 80%+ test coverage
- [ ] Documentation updated

---

## 📝 Version History

### Version 1.0.0 (October 1, 2025)

**Documentation Complete** ✅
- User Guide (17KB)
- Developer Guide (28KB)
- Integration Summary (32KB)
- Quick Reference (16KB)

**Features Complete** ✅
- Search Functionality
- Knowledge Graph Explorer
- Pathway Visualization
- Document Reader
- PDF Text Extraction
- Cross-Feature Navigation

**Production Ready** ✅
- 92/100 overall score
- 636+ tests, 87% coverage
- WCAG 2.1 AA compliant
- 98/100 security score

**Learn More**: [Integration Summary - Changelog](./INTEGRATION_SUMMARY.md#changelog)

---

## 🎯 Next Steps

### Choose Your Path

**👤 I'm a User**:
→ Start with [User Guide](./USER_GUIDE.md)

**💻 I'm a Developer**:
→ Start with [Developer Guide](./DEVELOPER_GUIDE.md)

**🔍 I Need Quick Info**:
→ Check [Quick Reference](./QUICK_REFERENCE.md)

**📊 I'm Managing This Project**:
→ Read [Integration Summary](./INTEGRATION_SUMMARY.md)

**🏗️ I Want Deep Technical Details**:
→ Review [Neural UI Integration Architecture](./neural-ui-integration-architecture.md)

---

## 📞 Getting Help

### Documentation Resources

- **User Questions**: [User Guide](./USER_GUIDE.md#troubleshooting)
- **Developer Questions**: [Developer Guide](./DEVELOPER_GUIDE.md) + [Quick Reference](./QUICK_REFERENCE.md)
- **Architecture Questions**: [Neural UI Integration Architecture](./neural-ui-integration-architecture.md)
- **Testing Questions**: [Integration Testing Spec](./integration-testing-spec.md)

### Support Channels

- **GitHub Issues**: Bug reports and feature requests
- **GitHub Discussions**: Community help and questions
- **Slack**: #synapse-dev (team), #neurogarden-support (users)
- **Email**: support@neurogarden.com

---

## 📚 Additional Resources

### Feature-Specific Docs

- **Knowledge Graph**: [knowledge-graph/](./knowledge-graph/) - Detailed KG documentation
- **PDF Extraction**: [PDF_EXTRACTION_IMPLEMENTATION.md](./PDF_EXTRACTION_IMPLEMENTATION.md)
- **Testing**: [TESTING_GUIDE.md](./TESTING_GUIDE.md)

### External Documentation

- **Vue 3**: https://vuejs.org/
- **Pinia**: https://pinia.vuejs.org/
- **Cytoscape.js**: https://js.cytoscape.org/
- **FastAPI**: https://fastapi.tiangolo.com/
- **Neo4j**: https://neo4j.com/docs/

---

**Documentation Hub Version**: 2.0.0
**Last Updated**: October 1, 2025
**Status**: ✅ Complete - All Documentation Available
**Maintainer**: Synapse Development Team
