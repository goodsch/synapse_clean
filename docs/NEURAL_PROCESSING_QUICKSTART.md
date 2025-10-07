# Synapse Neural Text Processing - Quick Start Guide

**🧠 Welcome to Synapse**: A biological-inspired neural text processing system that creates living knowledge graphs.

## 🚀 5-Minute Quick Start

### 1. Process Your First Document

```python
from cortex.services.processor import ProcessingPipeline
from cortex.services.ingestion import IngestionManager

# Upload document
ingestion = IngestionManager()
document = await ingestion.ingest_file("/path/to/document.pdf")

# Process through 15-layer pipeline
pipeline = ProcessingPipeline()
processed_doc = await pipeline.process_document(document, processing_job)

print(f"✅ Processed: {processed_doc.chunk_count} chunks, {processed_doc.quality_score:.2f} quality")
```

### 2. Explore Neural Pathways

```python
from cortex.services.knowledge_graph import KnowledgeGraphService

kg = KnowledgeGraphService()
await kg.initialize()

# Get related concepts
related = await kg.get_related_concepts("machine learning", max_depth=2)
print(f"Found {len(related)} related concepts")

# Find connection paths
paths = await kg.find_concept_paths("AI", "healthcare", max_depth=4)
for path in paths:
    print(f"Path ({path['length']} hops): {' → '.join(path['nodes'])}")
```

### 3. Visualize Pathway Graph

```bash
# Get pathway graph for document
curl "http://localhost:8000/api/pathways/{doc_id}/graph?max_depth=2&min_strength=0.3"
```

## 📚 The 15 Layers Explained (1 Minute Read)

### Foundation (Layers 1-3)
- **Layer 1**: Content structure detection
- **Layer 2**: Language & linguistics
- **Layer 3**: ⭐ AI-driven semantic chunking (preserves context!)

### Extraction (Layers 4-7)
- **Layer 4**: Grammar parsing (pending)
- **Layer 5**: ⭐ Named entities (people, places, tech)
- **Layer 6**: Domain concepts
- **Layer 7**: ⭐⭐⭐ 11 relationship types (CAUSES, SUPPORTS, CONTRADICTS, etc.)

### Analysis (Layers 8-11)
- **Layer 8**: Sentiment & emotion
- **Layer 9**: Topic modeling
- **Layer 10**: ⭐ Quality assessment
- **Layer 11**: Complexity analysis

### Synthesis (Layers 12-15)
- **Layer 12**: Intent classification
- **Layer 13**: Fact verification
- **Layer 14**: Bias detection
- **Layer 15**: ⭐⭐⭐ Knowledge synthesis

## 🧬 Why "Neural"? The Brain-Inspired Innovation

Traditional NLP: Extract → Store → Done ❌

Synapse Neural: Extract → Connect → **Strengthen** → **Decay** → **Consolidate** ✅

### 4 Decay Mechanisms

1. **Temporal**: Unused pathways weaken over time (like human forgetting)
2. **Usage-Based**: Repeated access strengthens connections (synaptic plasticity)
3. **Semantic**: Connections weaken if concepts' meanings diverge
4. **Confidence-Based**: Low-confidence paths decay faster (self-cleaning)

**Result**: A living knowledge graph that evolves with usage, not a static database!

## 🎯 Key Files to Know

```
📁 Implementation
└─ src/cortex/services/
   ├─ processor.py              # All 15 layers (1,526 lines)
   ├─ knowledge_graph.py         # Neo4j operations (647 lines)
   ├─ ingestion.py               # Document upload (586 lines)
   └─ integrations/
      └─ cognee_processor.py     # AI synthesis (314 lines)

📁 APIs
└─ src/cortex/api/routes/
   └─ pathways.py                # Pathway visualization API (633 lines)

📁 Documentation
└─ docs/
   ├─ TEXT_ANALYSIS_WORKFLOW.md  # Complete system guide (1,237 lines)
   └─ NEURAL_PROCESSING_QUICKSTART.md  # This file!
```

## 🔧 Configuration Essentials

### Environment Variables
```bash
# Minimal setup
DATABASE_URL=postgresql://localhost:5432/synapse
NEO4J_URI=bolt://localhost:7687
QDRANT_URL=http://localhost:6333
REDIS_URL=redis://localhost:6379

# Neural pathway tuning
TEMPORAL_DECAY_RATE=0.01      # 0.005 = slower decay
ACTIVATION_BOOST=0.1           # 0.15 = stronger reinforcement
MIN_PATHWAY_STRENGTH=0.3       # Prune below this threshold
```

### Performance Tuning
```python
# Fast mode (Layers 1, 2, 3, 5, 10 only)
pipeline.stages = [
    ContentTypeDetector(),
    LanguageDetector(),
    SemanticChunker(),
    NamedEntityRecognizer(),
    QualityScorer()
]
# ~3.5s per 5k-word document

# Full mode (All 15 layers)
# ~7-8s per 5k-word document, comprehensive analysis
```

## 🚨 Common Gotchas & Solutions

### Semantic Chunking Too Slow?
```python
# Use lighter model
EMBEDDING_MODEL=sentence-transformers/paraphrase-MiniLM-L3-v2  # 128-dim instead of 384
```

### Neo4j Out of Memory?
```bash
# Increase heap in neo4j.conf
dbms.memory.heap.max_size=4G
```

### Pathways Decaying Too Fast?
```python
TEMPORAL_DECAY_RATE=0.005  # Half the default
CONSOLIDATION_INTERVAL=3600  # Run every hour instead of 6
```

## 📊 Performance Expectations

**10-page document (5,000 words)**:
- Fast mode: ~3.5 seconds
- Full mode: ~7-8 seconds
- Semantic search: <50ms
- Graph traversal: <100ms

**10,000 documents**:
- PostgreSQL: ~2GB
- Neo4j: ~5GB
- Qdrant: ~3GB
- Redis: ~500MB

## 🎓 Learning Path

### Beginner (30 minutes)
1. Read this quickstart
2. Run first document processing example
3. Explore pathway graph API
4. Review Layer 3 (semantic chunking) implementation

### Intermediate (2 hours)
1. Read TEXT_ANALYSIS_WORKFLOW.md (full guide)
2. Experiment with all 15 layers
3. Build custom processing stage
4. Test neural decay mechanisms

### Advanced (1 day)
1. Integrate with NeuroGarden UI
2. Customize relationship types
3. Implement custom consolidation algorithm
4. Deploy to production

## 🔗 Important Links

- **Complete Documentation**: `docs/TEXT_ANALYSIS_WORKFLOW.md`
- **API Reference**: See TEXT_ANALYSIS_WORKFLOW.md § "API Reference"
- **Troubleshooting**: See TEXT_ANALYSIS_WORKFLOW.md § "Troubleshooting Guide"
- **Architecture Deep Dive**: `docs/architecture/integration/`

## 💡 Real-World Use Cases

### Research Paper Analysis
```python
# Process paper
doc = await ingest_file("research_paper.pdf")
processed = await pipeline.process_document(doc, job)

# Find related work
related_concepts = await kg.get_related_concepts("quantum computing")

# Identify research gaps (what's missing)
synthesis = await cognee_processor.synthesize_knowledge(
    concepts=["quantum", "machine learning"],
    context="emerging research"
)
```

### Legal Contract Review
```python
# Process contract
contract = await ingest_file("contract.pdf")

# Extract entities and relationships
entities = processed.entities  # Parties, dates, amounts
relationships = await kg.get_document_concepts(contract.id)

# Find contradictions
contradictions = [r for r in relationships
                  if r.relationship_type == "CONTRADICTS"]
```

### Content Quality Assessment
```python
# Bulk quality check
documents = await get_all_documents()
low_quality = [
    d for d in documents
    if d.quality_score < 0.4
]
print(f"Found {len(low_quality)} documents needing revision")
```

## ⚡ Pro Tips

1. **Always Use Semantic Chunking**: It's slower but preserves context (worth the 2s overhead)
2. **Monitor Pathway Strength**: Set up alerts when avg_strength < 0.5 (knowledge decay)
3. **Batch Process Large Datasets**: 100 docs at once = 10x faster than 1-by-1
4. **Use Redis Caching**: 90% cache hit rate = 5x speedup on repeated queries
5. **Run Consolidation at Night**: Every 6 hours during low-traffic periods

## 🐛 Quick Debugging

### Check Pipeline Status
```python
status = await pipeline.get_processing_status(document_id)
print(f"Stage: {status['current_stage']}, Progress: {status['progress']:.0%}")
```

### Validate Output Quality
```python
validation = context.get("validation_results")
if validation["validation_score"] < 0.7:
    print(f"Issues: {validation['issues_found']}")
    print(f"Recommendations: {validation['recommendations']}")
```

### Monitor Neo4j Health
```cypher
// Check graph statistics
MATCH (d:Document)
MATCH (c:Concept)
MATCH ()-[r]->()
RETURN
  count(DISTINCT d) as documents,
  count(DISTINCT c) as concepts,
  count(r) as relationships
```

## 🎉 Success Metrics

**You're doing it right if**:
- ✅ Quality scores consistently >0.7
- ✅ Semantic search returns relevant results
- ✅ Knowledge graph grows organically
- ✅ Pathway strength stabilizes around 0.6-0.8
- ✅ Processing time <10s per document

**Warning signs**:
- ⚠️ Quality scores <0.5 (check input data quality)
- ⚠️ Graph size exploding (increase min_pathway_strength)
- ⚠️ All pathways decaying to 0 (reduce decay_rate)
- ⚠️ Processing time >30s (optimize layer configuration)

## 📞 Getting Help

1. **Troubleshooting**: Check TEXT_ANALYSIS_WORKFLOW.md § "Troubleshooting Guide"
2. **API Issues**: Review pathway API examples in TEXT_ANALYSIS_WORKFLOW.md
3. **Performance**: See "Performance Characteristics" section
4. **Architecture**: Read "System Architecture Overview" diagram

---

**Next Step**: Open `TEXT_ANALYSIS_WORKFLOW.md` for the complete 15-layer deep dive!
