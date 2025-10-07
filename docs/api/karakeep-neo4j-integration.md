# Karakeep Neo4j Knowledge Graph Integration

## Overview

Comprehensive integration of Karakeep bookmarks with Neo4j knowledge graph using 11 biologically-inspired relationship types. Each relationship type has optimized decay rates based on cognitive science principles.

## Architecture

```
Karakeep Bookmarks
        ↓
KarakeepKnowledgeGraphService
        ↓
Neo4jRelationshipHandler (11 relationship types)
        ↓
Neo4j Graph Database (with decay mechanisms)
```

## 11 Relationship Types

### 1. kind_of (Hierarchical - Taxonomy)
**Decay Rate**: 0.005 (slow)
**Use Case**: Topic/category hierarchies
**Example**: "python-tutorial" kind_of "programming"

```python
await service.create_topic_hierarchy(
    bookmark_id="bookmark-123",
    tags=["python-web", "python", "programming"]
)
# Creates: python-web -> python, python -> programming
```

### 2. part_of (Hierarchical - Compositional)
**Decay Rate**: 0.005 (slow)
**Use Case**: Bookmark collection membership
**Example**: Bookmark part_of "Reading List"

```python
await service.create_collection_membership(
    bookmark_id="bookmark-123",
    collection_ids=["reading-list", "favorites"]
)
```

### 3. precedes (Sequential - Temporal)
**Decay Rate**: 0.01 (medium)
**Use Case**: Reading/learning sequences
**Example**: "Intro to Python" precedes "Advanced Python"

```python
await service.create_reading_sequence(
    bookmark_sequence=["intro", "intermediate", "advanced"]
)
```

### 4. depends_on (Dependency)
**Decay Rate**: 0.01 (medium)
**Use Case**: Content prerequisites
**Example**: Advanced tutorial depends_on Basic tutorial

```python
await service.create_content_dependencies(
    bookmark_id="advanced-tutorial",
    referenced_bookmark_ids=["basic-tutorial", "intro"]
)
```

### 5-6. supports/contradicts (Evidential)
**Decay Rate**: 0.01 (medium)
**Use Case**: Evidence relationships
**Example**: Research paper supports Hypothesis

```python
await service.create_evidence_relationships(
    bookmark_id="hypothesis",
    supporting_ids=["study-1", "study-2"],
    contradicting_ids=["counter-study"]
)
```

### 7-8. analog_to/exemplifies (Analogical)
**Decay Rate**: 0.02 (fast)
**Use Case**: Similarity and examples
**Example**: "Neural Networks" analog_to "Human Brain"

```python
# Similarity
await service.create_similarity_relationships(
    bookmark_id="neural-networks",
    similar_bookmark_ids=["deep-learning"],
    similarity_scores=[0.8]
)

# Examples
await service.create_example_relationships(
    concept_id="electric-vehicle",
    example_bookmark_ids=["tesla-review", "rivian-review"]
)
```

### 9-10. implemented_by/maps_to (Implementation)
**Decay Rate**: 0.005 (slow)
**Use Case**: Code examples and tag synonyms
**Example**: "Sorting Algorithm" implemented_by "QuickSort Code"

```python
# Code implementation
await service.create_code_implementation_relationships(
    concept_bookmark_id="sorting-algorithm",
    code_bookmark_ids=["quicksort-python"]
)

# Tag synonyms
await service.create_tag_mappings(
    tag_pairs=[("ML", "Machine Learning"), ("DL", "Deep Learning")]
)
```

### 11. co_occurs_with (Statistical)
**Decay Rate**: 0.03 (very fast)
**Use Case**: Frequently co-occurring tags
**Example**: "python" co_occurs_with "machine-learning"

```python
await service.create_tag_cooccurrence(
    bookmarks=bookmark_list,
    min_cooccurrence=2
)
```

## API Endpoints

### Node Creation

```bash
# Create bookmark node
POST /api/v1/knowledge-graph/nodes/bookmark
{
  "bookmark_id": "bookmark-123",
  "title": "Python Tutorial",
  "url": "https://example.com",
  "tags": ["python", "tutorial"],
  "metadata": {}
}

# Create tag node
POST /api/v1/knowledge-graph/nodes/tag/{tag_name}
```

### Relationship Creation

```bash
# Topic hierarchy (kind_of)
POST /api/v1/knowledge-graph/relationships/topic-hierarchy
{
  "bookmark_id": "bookmark-123",
  "tags": ["python-web", "python", "programming"]
}

# Collection membership (part_of)
POST /api/v1/knowledge-graph/relationships/collection-membership
{
  "bookmark_id": "bookmark-123",
  "collection_ids": ["reading-list"]
}

# Reading sequence (precedes)
POST /api/v1/knowledge-graph/relationships/reading-sequence
{
  "bookmark_sequence": ["intro", "intermediate", "advanced"]
}

# Dependencies (depends_on)
POST /api/v1/knowledge-graph/relationships/dependencies
{
  "bookmark_id": "advanced",
  "dependency_ids": ["basic", "intro"]
}

# Evidence (supports/contradicts)
POST /api/v1/knowledge-graph/relationships/evidence
{
  "bookmark_id": "hypothesis",
  "supporting_ids": ["study-1"],
  "contradicting_ids": ["counter-study"]
}

# Similarity (analog_to)
POST /api/v1/knowledge-graph/relationships/similarity
{
  "bookmark_id": "neural-networks",
  "similar_bookmark_ids": ["deep-learning"],
  "similarity_scores": [0.8]
}

# Tag mappings (maps_to)
POST /api/v1/knowledge-graph/relationships/tag-mappings
{
  "tag_pairs": [["ML", "Machine Learning"]]
}
```

### Batch Processing

```bash
# Process all bookmarks with full relationship graph
POST /api/v1/knowledge-graph/batch/process
{
  "limit": 100,
  "create_all_relationships": true
}

# Create tag co-occurrence relationships
POST /api/v1/knowledge-graph/batch/cooccurrence?limit=500&min_cooccurrence=2
```

### Analytics

```bash
# Get relationship statistics
GET /api/v1/knowledge-graph/analytics/relationship-stats

# Get bookmark connections
GET /api/v1/knowledge-graph/analytics/bookmark-connections/{bookmark_id}
```

## Usage Examples

### Complete Bookmark Integration

```python
from cortex.services.karakeep_knowledge_graph import get_karakeep_knowledge_graph_service

service = await get_karakeep_knowledge_graph_service()

# 1. Create bookmark node
await service.create_bookmark_node(
    bookmark_id="bookmark-123",
    title="Advanced Python Programming",
    url="https://example.com/advanced-python",
    tags=["python", "advanced", "programming"]
)

# 2. Create topic hierarchy
await service.create_topic_hierarchy(
    bookmark_id="bookmark-123",
    tags=["python-advanced", "python", "programming"]
)

# 3. Add to collection
await service.create_collection_membership(
    bookmark_id="bookmark-123",
    collection_ids=["learning-path"]
)

# 4. Create dependencies
await service.create_content_dependencies(
    bookmark_id="bookmark-123",
    referenced_bookmark_ids=["python-basics"]
)

# 5. Add similar content
await service.create_similarity_relationships(
    bookmark_id="bookmark-123",
    similar_bookmark_ids=["python-best-practices"],
    similarity_scores=[0.75]
)
```

### Batch Processing from Karakeep

```python
from cortex.integrations.karakeep import get_karakeep_client

# Fetch bookmarks from Karakeep
client = get_karakeep_client()
async with client:
    result = await client.get_bookmarks(limit=100)
    bookmarks = result.get('bookmarks', [])

# Process batch
service = await get_karakeep_knowledge_graph_service()
stats = await service.process_bookmark_batch(
    bookmarks=bookmarks,
    create_all_relationships=True
)

print(f"Processed {stats['bookmarks_processed']} bookmarks")
print(f"Created {stats['relationships_created']} relationships")
print(f"Relationship breakdown: {stats['relationship_types']}")
```

## Decay Mechanism

All relationships decay over time based on their type:

| Category | Types | Decay Rate | Half-Life |
|----------|-------|------------|-----------|
| **Structural** | kind_of, part_of, implemented_by, maps_to | 0.005/day | ~139 days |
| **Logical** | precedes, depends_on, supports, contradicts | 0.01/day | ~69 days |
| **Associative** | analog_to, exemplifies | 0.02/day | ~35 days |
| **Statistical** | co_occurs_with | 0.03/day | ~23 days |

### Usage-Based Strengthening

Relationships are strengthened (Hebbian learning) when:
- Bookmark is accessed
- Relationship is traversed in queries
- Related bookmarks are viewed together

```python
# Relationships automatically strengthen with usage
await relationship_handler.strengthen_relationship(
    relationship_id="rel-123",
    boost=0.1  # +10% strength
)
```

## Performance Optimization

### Batch Operations

Always use batch operations for multiple bookmarks:

```python
# ✅ Good: Batch processing
stats = await service.process_bookmark_batch(bookmarks)

# ❌ Bad: Sequential processing
for bookmark in bookmarks:
    await service.create_bookmark_node(...)
```

### Transaction Integrity

All Neo4j operations use transactions:

```python
async with service.neo4j_driver.session() as session:
    async with session.begin_transaction() as tx:
        # Multiple operations in single transaction
        await tx.run(query1)
        await tx.run(query2)
        await tx.commit()
```

### Indexing

Recommended Neo4j indexes:

```cypher
CREATE INDEX bookmark_id FOR (b:Bookmark) ON (b.id);
CREATE INDEX tag_name FOR (t:Tag) ON (t.name);
CREATE INDEX category_name FOR (c:Category) ON (c.name);
CREATE INDEX collection_id FOR (c:Collection) ON (c.id);
```

## Testing

Run comprehensive tests:

```bash
# Unit tests
pytest tests/unit/cortex/test_karakeep_knowledge_graph.py -v

# Integration tests (requires Neo4j)
pytest tests/integration/test_karakeep_neo4j.py -v

# Test specific relationship type
pytest tests/unit/cortex/test_karakeep_knowledge_graph.py::TestRelationshipType1_KindOf -v
```

## Monitoring

Track knowledge graph growth:

```python
# Get statistics
GET /api/v1/knowledge-graph/analytics/relationship-stats

# Response
{
  "total_relationships": 1523,
  "by_type": [
    {"type": "co_occurs_with", "count": 456},
    {"type": "kind_of", "count": 312},
    {"type": "part_of", "count": 245},
    ...
  ]
}
```

## Future Enhancements

1. **Semantic Decay**: Decay based on content relevance
2. **Confidence Decay**: Reduce confidence over time for unverified relationships
3. **Graph Analytics**: PageRank, community detection, centrality metrics
4. **Relationship Inference**: Infer new relationships from existing patterns
5. **Multi-hop Queries**: Traverse relationship chains for deeper insights

## References

- Neo4j Relationship Handler: `src/cortex/services/neo4j_handlers/relationship_handler.py`
- Enhanced Pathway Mechanisms: `src/neural-processor/core/enhanced_pathway_mechanisms.py`
- Knowledge Graph Service: `src/cortex/services/karakeep_knowledge_graph.py`
- API Routes: `src/cortex/api/routes/knowledge_graph.py`
