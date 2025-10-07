# Testing Framework Architecture Diagram

Visual representation of the Synapse testing framework architecture.

---

## C4 Context Diagram - Testing Ecosystem

```
┌──────────────────────────────────────────────────────────────────────┐
│                    SYNAPSE TESTING FRAMEWORK                          │
│                                                                       │
│  ┌──────────────┐       ┌──────────────┐       ┌──────────────┐    │
│  │    Unit      │       │ Integration  │       │     E2E      │    │
│  │    Tests     │       │    Tests     │       │    Tests     │    │
│  │  <100ms      │       │    <5s       │       │    <30s      │    │
│  │  85-90%      │       │  75-80%      │       │  60-70%      │    │
│  │  Coverage    │       │  Coverage    │       │  Coverage    │    │
│  └──────┬───────┘       └──────┬───────┘       └──────┬───────┘    │
│         │                      │                      │             │
│         └──────────┬───────────┴──────────┬───────────┘             │
│                    │                      │                         │
│         ┌──────────▼──────────┐  ┌────────▼─────────┐              │
│         │   Mock Services     │  │  Test Databases  │              │
│         │                     │  │                  │              │
│         │ - Karakeep API      │  │ - PostgreSQL     │              │
│         │ - Reddit API        │  │ - Neo4j          │              │
│         │ - Firecrawl API     │  │ - Qdrant         │              │
│         │ - Anthropic AI      │  │ - Redis          │              │
│         └─────────────────────┘  └──────────────────┘              │
│                                                                      │
│  ┌──────────────┐       ┌──────────────┐       ┌──────────────┐   │
│  │ Performance  │       │  Security    │       │ Resilience   │   │
│  │   Testing    │       │   Testing    │       │   Testing    │   │
│  │              │       │              │       │              │   │
│  │ - Latency    │       │ - Auth       │       │ - Retries    │   │
│  │ - Throughput │       │ - Validation │       │ - Recovery   │   │
│  │ - Load       │       │ - API Sec    │       │ - Circuits   │   │
│  └──────────────┘       └──────────────┘       └──────────────┘   │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
         │                                                    │
         │                                                    │
         ▼                                                    ▼
┌─────────────────┐                              ┌─────────────────────┐
│   CI/CD Pipeline │                              │  Coverage Reports   │
│  (GitHub Actions)│                              │                     │
│                  │                              │ - HTML (htmlcov/)   │
│ - PostgreSQL     │                              │ - XML (coverage.xml)│
│ - Neo4j          │                              │ - Terminal          │
│ - Qdrant         │                              │ - Codecov           │
│ - Redis          │                              │                     │
└─────────────────┘                              └─────────────────────┘
```

---

## Test Structure Component Diagram

```
tests/
│
├─── unit/                                    (FAST, ISOLATED)
│    ├─── cortex/
│    │    ├─── api/                          Mock all dependencies
│    │    ├─── services/                     Test business logic
│    │    ├─── ingestion/                    Test adapters
│    │    └─── integrations/                 Test API clients
│    │
│    └─── neurogarden/                       Frontend unit tests
│
├─── integration/                             (REAL DATABASES)
│    ├─── karakeep/                          Karakeep pipeline
│    │    └─── test_karakeep_pipeline.py
│    │
│    ├─── reddit/                            Reddit pipeline
│    │    └─── test_reddit_pipeline.py
│    │
│    ├─── logseq_realtime/                   Logseq sync
│    │    ├─── test_realtime_sync.py
│    │    ├─── test_conflict_resolution.py
│    │    └─── test_performance.py
│    │
│    ├─── obsidian/                          Obsidian integration
│    │
│    ├─── cognee/                            15-layer neural processing
│    │    ├─── test_enhanced_cognee_processor.py
│    │    └─── test_neo4j_relationship_handler.py
│    │
│    └─── database/                          Cross-DB consistency
│         └─── test_multi_db_transactions.py
│
├─── e2e/                                     (END-TO-END WORKFLOWS)
│    ├─── test_complete_workflows.py
│    ├─── test_ingestion_to_graph.py
│    └─── test_search_to_retrieval.py
│
├─── performance/                             (BENCHMARKS & LOAD)
│    ├─── test_load_performance.py
│    ├─── test_concurrent_ingestion.py
│    ├─── test_neural_processing_speed.py
│    └─── locustfile.py                      Load testing
│
├─── security/                                (SECURITY TESTING)
│    ├─── test_authentication.py
│    ├─── test_authorization.py
│    ├─── test_input_validation.py
│    └─── test_api_security.py
│
├─── resilience/                              (ERROR HANDLING)
│    ├─── test_error_recovery.py
│    ├─── test_circuit_breakers.py
│    └─── test_retry_mechanisms.py
│
├─── fixtures/                                (TEST DATA)
│    ├─── karakeep/
│    ├─── reddit/
│    ├─── logseq_test_data.py
│    └─── migration_test_data.py
│
├─── utils/                                   (TEST UTILITIES)
│    ├─── mock_services.py                   Centralized mocks
│    ├─── test_data_factory.py              Data generators
│    └─── test_runner.py                     Custom runners
│
└─── conftest.py                              (GLOBAL CONFIG)
     ├─── Event loop
     ├─── Database fixtures
     ├─── Mock fixtures
     └─── Pytest markers
```

---

## Database Fixture Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                    DATABASE FIXTURES                            │
└────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐    ┌───────────────┐
│  PostgreSQL   │     │     Neo4j     │    │    Qdrant     │
│   Fixtures    │     │   Fixtures    │    │   Fixtures    │
└───────────────┘     └───────────────┘    └───────────────┘
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐    ┌───────────────┐
│ UNIT TESTS:   │     │ Session with  │    │ Temporary     │
│ SQLite        │     │ TestNode      │    │ collection    │
│ in-memory     │     │ label cleanup │    │ auto-delete   │
└───────────────┘     └───────────────┘    └───────────────┘
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐    ┌───────────────┐
│ INTEGRATION:  │     │ Isolated      │    │ Sample        │
│ Docker        │     │ test graph    │    │ vectors       │
│ PostgreSQL    │     │ data          │    │ seeded        │
└───────────────┘     └───────────────┘    └───────────────┘
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │  Redis Cache Fixture  │
                  │                       │
                  │  - DB 15 (isolated)   │
                  │  - Auto flushdb       │
                  │  - Sample cache data  │
                  └───────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │ Combined Multi-DB     │
                  │     Fixture           │
                  │                       │
                  │ full_database_stack   │
                  └───────────────────────┘
```

---

## Mock Services Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                    MOCK SERVICES FACTORY                          │
│                 (tests/utils/mock_services.py)                    │
└──────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐    ┌───────────────┐
│ Karakeep Mock │     │  Reddit Mock  │    │ Firecrawl     │
│               │     │               │    │     Mock      │
│ - Bookmarks   │     │ - Submissions │    │ - Scraping    │
│ - Tags        │     │ - Comments    │    │ - Metadata    │
│ - Quality     │     │ - Rate limit  │    │ - Errors      │
│ - Pagination  │     │ - NSFW filter │    │               │
└───────────────┘     └───────────────┘    └───────────────┘
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │  Anthropic AI Mock    │
                  │                       │
                  │ - Contextual responses│
                  │ - Concept extraction  │
                  │ - Sentiment analysis  │
                  │ - Quality assessment  │
                  └───────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │ Configuration Options │
                  │                       │
                  │ - failure_rate: 0-1   │
                  │ - simulate_delays     │
                  │ - deterministic       │
                  └───────────────────────┘
```

---

## Test Execution Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                      TEST EXECUTION                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  pytest invoked  │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Load conftest.py │
                    │                  │
                    │ - Event loop     │
                    │ - DB fixtures    │
                    │ - Mocks          │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Test Discovery   │
                    │                  │
                    │ - Collect tests  │
                    │ - Filter markers │
                    └──────────────────┘
                              │
                ┌─────────────┼─────────────┐
                │             │             │
                ▼             ▼             ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │   Unit   │  │Integration│  │   E2E   │
        │  Tests   │  │   Tests   │  │  Tests  │
        └──────────┘  └──────────┘  └──────────┘
                │             │             │
                └─────────────┼─────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Execute Tests    │
                    │                  │
                    │ - Parallel exec  │
                    │ - Coverage track │
                    │ - Report metrics │
                    └──────────────────┘
                              │
                ┌─────────────┼─────────────┐
                │             │             │
                ▼             ▼             ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │ Coverage │  │   Test   │  │   CI/CD  │
        │  Report  │  │  Report  │  │  Upload  │
        │          │  │          │  │          │
        │ HTML/XML │  │ Terminal │  │ Codecov  │
        └──────────┘  └──────────┘  └──────────┘
```

---

## Coverage Targets by Component

```
┌────────────────────────────────────────────────────────────────┐
│                     COVERAGE TARGETS                            │
└────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  Ingestion Pipeline                             95%           │
│  ████████████████████████████████████████████████            │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  Knowledge Graph                                95%           │
│  ████████████████████████████████████████████████            │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  API Routes                                     90%           │
│  ██████████████████████████████████████████████              │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  Neural Processing                              90%           │
│  ██████████████████████████████████████████████              │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  Database Services                              85%           │
│  ███████████████████████████████████████████                 │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  External Integrations                          80%           │
│  █████████████████████████████████████████                   │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  Utilities                                      75%           │
│  ████████████████████████████████████                        │
└──────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────┐
│  OVERALL TARGET                                 80%           │
│  █████████████████████████████████████████                   │
└──────────────────────────────────────────────────────────────┘
```

---

## Performance Testing Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                   PERFORMANCE TESTING                           │
└────────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        │                     │                     │
        ▼                     ▼                     ▼
┌───────────────┐     ┌───────────────┐    ┌───────────────┐
│   Latency     │     │  Throughput   │    │     Load      │
│   Testing     │     │   Testing     │    │   Testing     │
│               │     │               │    │               │
│ Target:       │     │ Target:       │    │ Target:       │
│ <500ms API    │     │ 100 concurrent│    │ 1000 req/s    │
│               │     │ ingestions    │    │ sustained     │
└───────────────┘     └───────────────┘    └───────────────┘
        │                     │                     │
        └─────────────────────┼─────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │ Neural Processing     │
                  │   Performance         │
                  │                       │
                  │ Target: <30s for      │
                  │ 10-page document      │
                  │ (15 layers)           │
                  └───────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │   Locust Load Test    │
                  │                       │
                  │ - Search (high freq)  │
                  │ - Fetch (med freq)    │
                  │ - Ingest (low freq)   │
                  └───────────────────────┘
                              │
                              ▼
                  ┌───────────────────────┐
                  │ Performance Reports   │
                  │                       │
                  │ - Benchmark results   │
                  │ - Load test metrics   │
                  │ - Bottleneck analysis │
                  └───────────────────────┘
```

---

## Security Testing Layers

```
┌────────────────────────────────────────────────────────────────┐
│                   SECURITY TESTING LAYERS                       │
└────────────────────────────────────────────────────────────────┘

Layer 1: Authentication & Authorization
┌──────────────────────────────────────────────────────────────┐
│  - JWT token validation                                      │
│  - Token expiration                                          │
│  - Role-based access control (RBAC)                          │
│  - Unauthorized access prevention                            │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼
Layer 2: Input Validation
┌──────────────────────────────────────────────────────────────┐
│  - SQL injection prevention                                  │
│  - XSS (Cross-Site Scripting) prevention                     │
│  - Path traversal prevention                                 │
│  - Command injection prevention                              │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼
Layer 3: API Security
┌──────────────────────────────────────────────────────────────┐
│  - Rate limiting (60 req/min)                                │
│  - CORS configuration                                        │
│  - CSRF protection                                           │
│  - API key validation                                        │
└──────────────────────────────────────────────────────────────┘
                              │
                              ▼
Layer 4: Dependency Security
┌──────────────────────────────────────────────────────────────┐
│  - Safety (Python dependency scan)                           │
│  - Bandit (code security scan)                               │
│  - Trivy (container security scan)                           │
│  - OWASP ZAP (dynamic application security testing)          │
└──────────────────────────────────────────────────────────────┘
```

---

## CI/CD Pipeline Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                   CI/CD PIPELINE (GitHub Actions)               │
└────────────────────────────────────────────────────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  Trigger Event   │
                    │                  │
                    │ - Push           │
                    │ - Pull Request   │
                    │ - Manual         │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Start Services   │
                    │                  │
                    │ - PostgreSQL:5433│
                    │ - Neo4j:7688     │
                    │ - Qdrant:6334    │
                    │ - Redis:6380     │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Install Deps     │
                    │                  │
                    │ - Python 3.10    │
                    │ - requirements   │
                    │ - pytest plugins │
                    └──────────────────┘
                              │
                ┌─────────────┼─────────────┐
                │             │             │
                ▼             ▼             ▼
        ┌──────────┐  ┌──────────┐  ┌──────────┐
        │   Unit   │  │Integration│  │  E2E    │
        │  Tests   │  │   Tests   │  │  Tests  │
        │          │  │           │  │         │
        │ Fast     │  │ With DBs  │  │ Full    │
        └──────────┘  └──────────┘  └──────────┘
                │             │             │
                └─────────────┼─────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Security Scan    │
                    │                  │
                    │ - Safety         │
                    │ - Bandit         │
                    │ - Trivy          │
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │ Coverage Report  │
                    │                  │
                    │ - Generate XML   │
                    │ - Upload Codecov │
                    │ - Check threshold│
                    └──────────────────┘
                              │
                              ▼
                    ┌──────────────────┐
                    │  Pass/Fail       │
                    │                  │
                    │ ✓ All tests pass │
                    │ ✓ Coverage ≥80%  │
                    │ ✓ No security    │
                    │   vulnerabilities│
                    └──────────────────┘
```

---

## Summary Metrics

**Test Execution Targets:**
- Unit tests: <100ms per test, 85-90% coverage
- Integration tests: <5s per test, 75-80% coverage
- E2E tests: <30s per test, 60-70% coverage
- Overall coverage: 80%+ minimum, 95%+ for critical paths

**Database Test Isolation:**
- PostgreSQL: SQLite (unit), Docker (integration)
- Neo4j: TestNode label cleanup
- Qdrant: Temporary collections
- Redis: DB 15 with auto-flush

**External API Mocks:**
- Karakeep: Bookmark operations, quality scoring
- Reddit: Submissions, comments, rate limiting
- Firecrawl: Web scraping, metadata extraction
- Anthropic: Contextual AI responses

**CI/CD Pipeline:**
- Services: PostgreSQL, Neo4j, Qdrant, Redis
- Tests: Unit → Integration → E2E → Security
- Reports: Coverage (Codecov), Security (Safety/Bandit)
- Threshold: 80%+ coverage required to pass
