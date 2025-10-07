# Test Implementation Checklist - Synapse Coverage Improvement

**Target:** 80%+ code coverage
**Estimated Effort:** 46-67 hours
**Potential Gain:** +34-47% coverage

---

## Week 1: Critical Priorities (24-28 hours)

### Priority 1: Neural Processing Pipeline ✅❌ (8-12 hours)

**File:** `tests/unit/cortex/services/test_processing_stages_complete.py`

- [ ] **ContentTypeDetector Tests**
  - [ ] Test `_detect_academic_content()` with research papers
  - [ ] Test `_detect_technical_content()` with API docs
  - [ ] Test `_detect_narrative_content()` with stories
  - [ ] Test `_calculate_formality_score()` with various text
  - [ ] Test structure detection (headings, lists, tables, code blocks)

- [ ] **LanguageDetector Tests**
  - [ ] Test `_detect_language()` with multilingual text
  - [ ] Test `_count_complex_sentences()` edge cases
  - [ ] Test `_calculate_passive_voice_ratio()` accuracy

- [ ] **SemanticChunker Tests** (CRITICAL - 20+ branches)
  - [ ] Test `_find_semantic_boundaries()` with clear boundaries
  - [ ] Test with very short documents (<100 words)
  - [ ] Test with very long documents (>10,000 words)
  - [ ] Test with documents having no semantic boundaries
  - [ ] Test `_create_chunks()` overlap logic
  - [ ] Test `_calculate_coherence_score()` algorithm

- [ ] **NamedEntityRecognizer Tests**
  - [ ] Test `_map_entity_type()` for all spaCy label types
  - [ ] Test `_deduplicate_entities()` with same entities different forms
  - [ ] Test entity extraction from technical vs. narrative text

- [ ] **ConceptExtractor Tests**
  - [ ] Test `_deduplicate_and_rank()` ranking algorithm
  - [ ] Test frequency vs. confidence weighting
  - [ ] Test concept extraction from various document types

**Integration Tests:** `tests/integration/test_neural_pipeline_layers.py`

- [ ] End-to-end 5-layer pipeline test
- [ ] Test academic document processing
- [ ] Test technical document processing
- [ ] Test narrative document processing
- [ ] Verify layer outputs feed into next layer correctly

---

### Priority 2: Cognee Integration (10-15 hours)

**Verify Existing:** `tests/integration/cognee/test_enhanced_cognee_processor.py`

**Found 20+ tests - VERIFY COVERAGE:**

- [✓] `test_processor_initialization()`
- [✓] `test_layer_6_conceptualization()`
- [✓] `test_layer_7_categorization()`
- [✓] `test_layer_8_thematization()`
- [✓] `test_layer_9_topicalization()`
- [✓] `test_layer_10_entityization()`
- [✓] `test_layer_11_relationalization()`
- [✓] `test_full_pipeline_processing()`
- [✓] `test_partial_layer_processing()`
- [✓] `test_error_handling()`
- [✓] `test_layer_processing_time_tracking()`
- [✓] `test_entity_type_classification()`
- [✓] `test_layer_7_depends_on_layer_6()`
- [✓] `test_layer_data_flow()`
- [✓] `test_cognee_availability()`
- [✓] `test_cognee_configuration()`
- [✓] `test_processing_speed()`
- [✓] `test_concurrent_processing()`

**ADD MISSING TESTS:**

- [ ] **Layer 12: Contextualization** (NOT FOUND)
  - [ ] Test `_process_contextualization()`
  - [ ] Verify context building from previous layers

- [ ] **Layer 13: Synthesization** (NOT FOUND)
  - [ ] Test `_process_synthesization()`
  - [ ] Verify knowledge synthesis accuracy

- [ ] **Layer 14: Reasoning** (NOT FOUND)
  - [ ] Test `_process_reasoning()`
  - [ ] Verify logical reasoning capabilities

- [ ] **Layer 15: Consolidation** (NOT FOUND)
  - [ ] Test `_process_consolidation()`
  - [ ] Verify memory consolidation

**Fallback Mechanisms (CRITICAL - never tested):**

- [ ] Test `_fallback_conceptualization()` when Cognee unavailable
- [ ] Test `_fallback_categorization()` when Cognee unavailable
- [ ] Test `_fallback_thematization()` when Cognee unavailable
- [ ] Test `_fallback_topicalization()` when Cognee unavailable
- [ ] Test `_fallback_entityization()` when Cognee unavailable
- [ ] Test graceful degradation (fallback quality acceptable)

---

### Priority 3: Neo4j Relationships (12-16 hours)

**Verify Existing:** `tests/integration/cognee/test_neo4j_relationship_handler.py`

**Found 9/11 relationship type tests - VERIFY:**

- [✓] `test_create_kind_of()`
- [✓] `test_create_part_of()`
- [✓] `test_create_precedes()`
- [✓] `test_create_depends_on()`
- [✓] `test_create_supports()`
- [✓] `test_create_contradicts()`
- [✓] `test_create_analog_to()`
- [✓] `test_create_exemplifies()`
- [✓] `test_create_implemented_by()`

**ADD MISSING (2/11):**

- [ ] `test_create_maps_to()` - synonym/alias relationships
- [ ] `test_create_co_occurs_with()` - statistical co-occurrence

**Decay Mechanism Tests:** `tests/unit/cortex/neo4j/test_decay_manager_complete.py`

- [ ] **Temporal Decay**
  - [ ] Test `apply_temporal_decay_batch()` with batch processing
  - [ ] Test decay rates by relationship category
  - [ ] Test slow decay (hierarchical: 0.005)
  - [ ] Test medium decay (sequential/evidential: 0.01)
  - [ ] Test fast decay (analogical: 0.02)
  - [ ] Test very fast decay (statistical: 0.03)

- [ ] **Usage-Based Strengthening (Hebbian Learning)**
  - [ ] Test `strengthen_on_access()` - accessed pathways strengthen
  - [ ] Test `strengthen_path()` - pathway strengthening
  - [ ] Verify "fire together, wire together" principle

- [ ] **Semantic Decay**
  - [ ] Test `apply_semantic_decay()` - relevance-based weakening
  - [ ] Test irrelevant connections decay faster

- [ ] **Confidence Decay**
  - [ ] Test `apply_confidence_decay()` - uncertainty weakening
  - [ ] Test low-confidence relationships decay faster

- [ ] **Pruning Logic**
  - [ ] Test `prune_weak_relationships()` - remove <0.1 strength
  - [ ] Test cascade effects of pruning

- [ ] **Health Metrics**
  - [ ] Test `get_decay_statistics()` accuracy
  - [ ] Test `_calculate_health_status()` thresholds
  - [ ] Test `apply_all_decay_mechanisms()` orchestration

**Relationship Category Tests:**

- [ ] Test `_get_relationship_category()` for all 11 types
- [ ] Verify category mapping (hierarchical, sequential, etc.)
- [ ] Test `calculate_initial_strength()` by type
- [ ] Test `calculate_decay_rate()` by category

---

## Week 2-3: High Priorities (22-39 hours)

### Priority 4: Knowledge Graph Service (6-10 hours)

**File:** `tests/unit/cortex/services/test_knowledge_graph_complete.py`

- [ ] **Node Creation**
  - [ ] Test `create_document_node()` with valid document
  - [ ] Test `create_chunk_node()` with linking
  - [ ] Test `create_concept_node()` with metadata
  - [ ] Test error handling (invalid data, Neo4j down)

- [ ] **Relationship Creation**
  - [ ] Test `create_relationship()` generic creation
  - [ ] Test `link_chunk_to_concept()` bidirectional linking
  - [ ] Test relationship metadata storage

- [ ] **Graph Traversal**
  - [ ] Test `search_concepts()` full-text search
  - [ ] Test `get_related_concepts()` with depth limits
  - [ ] Test `get_document_concepts()` aggregation
  - [ ] Test `find_concept_paths()` pathfinding algorithm
  - [ ] Test graph statistics calculation

- [ ] **Synchronization (CRITICAL)**
  - [ ] Test `sync_concept_to_postgres()` dual-write
  - [ ] Test `sync_relationship_to_postgres()` dual-write
  - [ ] Test consistency between Neo4j and PostgreSQL
  - [ ] Test sync failures and rollback

- [ ] **Cascade Deletion**
  - [ ] Test `delete_document_graph()` cascade
  - [ ] Verify all related nodes/edges deleted
  - [ ] Test orphan cleanup

**Integration Tests:** `tests/integration/knowledge_graph/test_graph_operations.py`

- [ ] End-to-end graph operations
- [ ] Test complex graph queries
- [ ] Test performance with large graphs (1000+ nodes)

---

### Priority 5: API Error Paths (10-14 hours)

**File:** `tests/integration/api/test_error_handling_complete.py`

**Systematic Testing of 188 HTTPExceptions:**

- [ ] **404 Error Paths (Not Found)**
  - [ ] Document not found
  - [ ] Chunk not found
  - [ ] Concept not found
  - [ ] Pathway not found
  - [ ] User not found

- [ ] **400 Error Paths (Bad Request)**
  - [ ] Invalid document ID format
  - [ ] Missing required fields
  - [ ] Invalid file format
  - [ ] File size too large (>50MB)
  - [ ] Invalid query parameters
  - [ ] Invalid relationship type

- [ ] **500 Error Paths (Internal Server Error)**
  - [ ] PostgreSQL connection failure
  - [ ] Neo4j connection failure
  - [ ] Qdrant connection failure
  - [ ] Redis connection failure
  - [ ] Cognee API timeout
  - [ ] External service failures (Karakeep, Reddit, etc.)
  - [ ] Model loading failures (spaCy, SentenceTransformer)
  - [ ] Processing exceptions

- [ ] **401/403 Error Paths (Authentication/Authorization)**
  - [ ] Missing authentication token
  - [ ] Invalid authentication token
  - [ ] Insufficient permissions
  - [ ] Rate limiting exceeded

**Route-Specific Error Testing:**

- [ ] **`logseq.py`** (1,165 LOC, 25+ exceptions)
  - [ ] Logseq database connection failures
  - [ ] Sync conflicts
  - [ ] Invalid graph data

- [ ] **`knowledge.py`** (1,051 LOC, 30+ exceptions)
  - [ ] Knowledge retrieval failures
  - [ ] Invalid concept queries
  - [ ] Graph traversal errors

- [ ] **`decay.py`** (939 LOC, 20+ exceptions)
  - [ ] Decay calculation failures
  - [ ] Invalid pathway IDs
  - [ ] Batch operation errors

- [ ] **`pathways.py`** (632 LOC, 15+ exceptions)
  - [ ] Pathway visualization errors
  - [ ] Invalid graph structure
  - [ ] Activation failures

---

## Additional Recommendations

### Code Quality Improvements

- [ ] Refactor `SemanticChunker.process()` - split into smaller methods
- [ ] Refactor `EnhancedCogneeProcessor.process_all_layers()` - extract layer logic
- [ ] Reduce cyclomatic complexity in `_find_semantic_boundaries()`
- [ ] Extract long methods (>50 lines) into helper functions

### Performance Testing

- [ ] Benchmark semantic chunking with 10,000-word documents
- [ ] Benchmark graph traversal with 1,000+ node graphs
- [ ] Benchmark decay calculation with 10,000+ relationships
- [ ] Benchmark 15-layer pipeline end-to-end processing

### Documentation

- [ ] Document all 11 relationship types with examples
- [ ] Document 15-layer pipeline data flow
- [ ] Document decay mechanism biology-inspired principles
- [ ] Document fallback mechanisms and when they activate

---

## Progress Tracking

**Coverage Baseline:** ___% (run coverage report)

**Week 1 Progress:**
- Priority 1 (Neural Processing): ___% → ___% (+___%)
- Priority 2 (Cognee): ___% → ___% (+___%)
- Priority 3 (Neo4j): ___% → ___% (+___%)

**Week 2-3 Progress:**
- Priority 4 (Knowledge Graph): ___% → ___% (+___%)
- Priority 5 (API Errors): ___% → ___% (+___%)

**Final Coverage:** ___% (target: 80%+)

---

## Commands

```bash
# Run coverage report
pytest --cov=src/cortex --cov-report=html --cov-report=term-missing

# Run specific test file
pytest tests/unit/cortex/services/test_processing_stages_complete.py -v

# Run with coverage for specific module
pytest tests/unit/cortex/services/ --cov=src/cortex/services --cov-report=term-missing

# Run integration tests
pytest tests/integration/cognee/ -v

# Generate coverage badge
coverage-badge -o coverage.svg -f
```

---

**Ready to Start:** Begin with Priority 1 (Neural Processing) for maximum impact!
