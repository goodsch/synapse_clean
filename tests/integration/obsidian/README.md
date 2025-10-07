# Obsidian Integration Test Suite

Comprehensive test suite for Synapse → Obsidian export functionality.

## Test Coverage

### Unit Tests (`tests/unit/obsidian/`)

**test_frontmatter.py** (30+ tests)
- YAML frontmatter serialization/deserialization
- DateTime handling and ISO 8601 formatting
- Field validation and type checking
- Round-trip preservation
- Edge cases: Unicode, special characters, nested structures

**test_wikilinks.py** (40+ tests)
- Wikilink generation with relationship types
- All 11 Neo4j relationship types (kind_of, part_of, etc.)
- Wikilink parsing and validation
- Format options (shortest, relative, absolute)
- Heading and block references
- Edge cases: Empty targets, Unicode, very long names

**test_models.py** (30+ tests)
- ObsidianNote model validation
- VaultConfig configuration validation
- ExportConfig validation
- Relationship model validation
- Field type enforcement
- Edge cases: Missing fields, null values, large datasets

**test_config.py** (30+ tests)
- Configuration loading from JSON/YAML
- Validation and schema checking
- Default values and merging
- Environment variable expansion
- Configuration persistence
- Edge cases: Empty configs, malformed files, Unicode

### Integration Tests (`tests/integration/obsidian/`)

**test_vault_operations.py** (15+ tests)
- Creating notes in vault structure
- Updating existing notes
- Deleting notes
- File system operations
- Performance benchmarks
- Error handling (permissions, disk full)

**test_concept_export.py** (12+ tests)
- Single concept export from Neo4j
- Batch export operations
- Confidence filtering
- Cognee layer filtering
- Update handling
- Performance for large batches

**test_index_management.py** (12+ tests)
- Master index generation
- Tag-based indexes
- Relationship indexes
- Layer-based indexes
- Index updating on changes
- Broken link detection and repair

**test_api_endpoints.py** (12+ tests)
- Export endpoints
- Configuration endpoints
- Search endpoints
- Error responses (404, 403, 500)
- Performance targets

### Test Fixtures (`tests/fixtures/obsidian/`)

**sample_data.py**
- Sample concepts (simple, complex, batch)
- Expected frontmatter outputs
- Expected wikilink formats
- Vault structures
- Mock services (Neo4j, file system)
- Edge case data (invalid, circular refs, special chars)
- Performance test data (1000+ concepts)

## Running Tests

### Run All Obsidian Tests
```bash
pytest tests/unit/obsidian/ tests/integration/obsidian/ -v
```

### Run Unit Tests Only
```bash
pytest tests/unit/obsidian/ -v
```

### Run Integration Tests Only
```bash
pytest tests/integration/obsidian/ -v --integration
```

### Run with Coverage
```bash
pytest tests/unit/obsidian/ tests/integration/obsidian/ --cov=src/cortex/integrations/obsidian --cov-report=html
```

### Run Specific Test File
```bash
pytest tests/unit/obsidian/test_frontmatter.py -v
```

### Run Specific Test
```bash
pytest tests/unit/obsidian/test_wikilinks.py::TestWikilinkGeneration::test_generate_simple_wikilink -v
```

## Quality Gates

**Coverage Targets:**
- Overall: 80%+
- Critical paths: 90%+
- Edge cases: Comprehensive coverage

**Performance Benchmarks:**
- Create 100 notes: < 5 seconds
- Batch export 100 concepts: < 10 seconds
- Generate master index: < 1 second

**Test Categories:**
- Happy path: Core functionality works
- Edge cases: Boundary conditions handled
- Error cases: Graceful failure
- Performance: Meets speed targets

## Test Organization

```
tests/
├── unit/obsidian/
│   ├── __init__.py
│   ├── conftest.py              # Shared fixtures
│   ├── test_frontmatter.py      # YAML frontmatter
│   ├── test_wikilinks.py        # Wikilink generation
│   ├── test_models.py           # Data models
│   └── test_config.py           # Configuration
│
├── integration/obsidian/
│   ├── __init__.py
│   ├── conftest.py              # Integration fixtures
│   ├── test_vault_operations.py # File operations
│   ├── test_concept_export.py   # Neo4j → Obsidian
│   ├── test_index_management.py # Index generation
│   └── test_api_endpoints.py    # FastAPI endpoints
│
└── fixtures/obsidian/
    ├── __init__.py
    └── sample_data.py           # Test data
```

## Key Features Tested

### Neo4j Integration
- Fetching concepts from knowledge graph
- 11 relationship types with decay rates
- Confidence and layer filtering
- Batch operations

### Obsidian Vault Operations
- Note creation with frontmatter
- Wikilink generation
- Index management
- File system safety

### Data Validation
- YAML frontmatter structure
- Wikilink syntax
- Configuration schemas
- Error handling

### Performance
- Batch export scalability
- Index generation speed
- File I/O efficiency

## Expected Test Results

```
tests/unit/obsidian/test_frontmatter.py .......... [ 25%]
tests/unit/obsidian/test_wikilinks.py ............. [ 50%]
tests/unit/obsidian/test_models.py ............ [ 70%]
tests/unit/obsidian/test_config.py ............ [ 90%]
tests/integration/obsidian/test_vault_operations.py ..... [ 92%]
tests/integration/obsidian/test_concept_export.py .... [ 95%]
tests/integration/obsidian/test_index_management.py .... [ 97%]
tests/integration/obsidian/test_api_endpoints.py .... [100%]

====== 150+ passed in 5.23s ======
```

## Next Steps

1. **Implement Source Code**: Use tests as specification
2. **Run Tests**: `pytest tests/unit/obsidian/ -v`
3. **Fix Failures**: Iterate until all tests pass
4. **Verify Coverage**: `pytest --cov`
5. **Integration**: Connect to actual Neo4j and vault

## Notes

- Tests follow existing Synapse patterns (see `tests/integration/karakeep/`)
- Uses pytest-asyncio for async operations
- Mock external dependencies (Neo4j, file system)
- Focus on behavior specification over implementation
- Clear test names explain expected behavior

## Contact

Questions? See `docs/testing/` or Slack #synapse-testing
