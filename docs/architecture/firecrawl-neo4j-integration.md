# Firecrawl Neo4j Knowledge Graph Integration Architecture

## Executive Summary

This document defines the Neo4j knowledge graph integration architecture for Firecrawl site crawling in the Synapse system. It maps website structure to hierarchical chunks and establishes semantic relationships using 4 of the 11 available relationship types.

**Document Version:** 1.0
**Date:** 2025-10-04
**Status:** Architecture Design
**Related Tasks:** TASK-25 (Firecrawl Integration)

---

## 1. System Overview

### 1.1 Purpose

Transform crawled website content into a structured knowledge graph that:
- Preserves site hierarchy and navigation structure
- Links documentation examples to concepts
- Maps conceptual patterns to code implementations
- Maintains sequential navigation flow

### 1.2 Scope

**In Scope:**
- Hierarchical URL structure mapping (`part_of`)
- Code example detection and linking (`exemplifies`)
- Concept-to-implementation relationships (`implemented_by`)
- Navigation flow tracking (`precedes`)
- Chunk hierarchy management
- Neo4j relationship creation and management

**Out of Scope:**
- Full-text search (handled by Qdrant)
- Content transformation (handled by ingestion pipeline)
- User authentication/authorization
- Real-time site monitoring

### 1.3 Core Components

```
┌─────────────────────────────────────────────────────────────┐
│                   Firecrawl Integration                      │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ┌──────────────┐      ┌──────────────┐      ┌───────────┐ │
│  │   Firecrawl  │─────→│  URL Parser  │─────→│  Chunk    │ │
│  │   Crawler    │      │  & Hierarchy │      │  Creator  │ │
│  └──────────────┘      └──────────────┘      └───────────┘ │
│         │                      │                     │       │
│         │                      ▼                     ▼       │
│         │              ┌──────────────┐      ┌───────────┐ │
│         │              │  Relationship│      │  Metadata │ │
│         │              │  Detector    │      │  Enricher │ │
│         │              └──────────────┘      └───────────┘ │
│         │                      │                     │       │
│         ▼                      ▼                     ▼       │
│  ┌─────────────────────────────────────────────────────┐   │
│  │           Neo4j Relationship Handler                 │   │
│  │  - part_of (hierarchy)                               │   │
│  │  - exemplifies (examples → concepts)                │   │
│  │  - implemented_by (concepts → code)                 │   │
│  │  - precedes (navigation flow)                       │   │
│  └─────────────────────────────────────────────────────┘   │
│                              │                               │
│                              ▼                               │
│                      ┌──────────────┐                       │
│                      │   Neo4j DB   │                       │
│                      │  (Knowledge  │                       │
│                      │    Graph)    │                       │
│                      └──────────────┘                       │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Relationship Type Mapping

### 2.1 Overview of 4 Selected Types

From the 11 available relationship types, we use 4 for Firecrawl integration:

| Type | Category | Decay Rate | Confidence | Use Case |
|------|----------|------------|------------|----------|
| `part_of` | Hierarchical | 0.005 (slow) | 0.9 (high) | URL hierarchy structure |
| `exemplifies` | Analogical | 0.02 (fast) | 0.6-0.8 | Code examples → concepts |
| `implemented_by` | Implementation | 0.005 (slow) | 0.7-0.9 | Concepts → code pages |
| `precedes` | Sequential | 0.01 (medium) | 0.8 (high) | Navigation flow |

### 2.2 Relationship Type Details

#### 2.2.1 `part_of` - Hierarchical Structure

**Purpose:** Map URL path hierarchy to parent-child relationships

**Pattern:**
```
/docs/api/authentication → /docs/api → /docs → /
```

**Neo4j Cypher:**
```cypher
// Create hierarchy from URL path
MATCH (child:Page {url: '/docs/api/authentication'})
MATCH (parent:Page {url: '/docs/api'})
CREATE (child)-[r:PART_OF {
    strength: 0.9,
    confidence: 0.9,
    decay_rate: 0.005,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {
        category: "compositional",
        direction: "aggregation",
        depth: 3,
        url_path: "/docs/api/authentication"
    }
}]->(parent)
```

**Chunk Metadata:**
```json
{
  "parent_url": "/docs/api",
  "depth": 3,
  "hierarchy_path": "/docs/api/authentication",
  "url_segments": ["docs", "api", "authentication"],
  "is_leaf": true
}
```

**Detection Logic:**
```python
def extract_url_hierarchy(url: str) -> List[Tuple[str, str]]:
    """
    Extract parent-child URL pairs from path.

    Example:
        /docs/api/auth → [
            ('/docs/api/auth', '/docs/api'),
            ('/docs/api', '/docs'),
            ('/docs', '/')
        ]
    """
    from urllib.parse import urlparse

    parsed = urlparse(url)
    path = parsed.path.rstrip('/')
    segments = [s for s in path.split('/') if s]

    relationships = []

    for i in range(len(segments), 0, -1):
        child_path = '/' + '/'.join(segments[:i])
        parent_path = '/' + '/'.join(segments[:i-1]) if i > 1 else '/'

        relationships.append((child_path, parent_path))

    return relationships
```

**Confidence Calculation:**
```python
def calculate_part_of_confidence(url: str, parent_url: str) -> float:
    """Calculate confidence based on URL structure clarity"""
    # High confidence for clean paths
    if parent_url in url and url.count('/') == parent_url.count('/') + 1:
        return 0.95

    # Medium confidence for query parameters
    if '?' in url:
        return 0.8

    # Lower confidence for fragments
    if '#' in url:
        return 0.7

    return 0.9  # Default
```

---

#### 2.2.2 `exemplifies` - Code Examples

**Purpose:** Link code examples/demos to the concepts they demonstrate

**Pattern:**
```
Code Example Page → Concept/Documentation Page
```

**Example Use Cases:**
- API endpoint example → API documentation
- Code snippet → Programming pattern
- Demo application → Framework concept
- Tutorial code → Theoretical explanation

**Neo4j Cypher:**
```cypher
// Link example to concept
MATCH (example:Page {url: '/examples/quickstart.py'})
MATCH (concept:Page {url: '/docs/getting-started'})
CREATE (example)-[r:EXEMPLIFIES {
    strength: 0.6,
    confidence: 0.7,
    decay_rate: 0.02,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {
        category: "exemplification",
        direction: "instantiation",
        example_type: "code",
        language: "python"
    }
}]->(concept)
```

**Detection Logic:**
```python
import re
from typing import Optional, List, Tuple

def detect_code_examples(content: str, url: str) -> List[str]:
    """
    Detect code examples in page content.

    Returns list of detected programming languages.
    """
    code_patterns = {
        'python': [r'```python', r'def\s+\w+\(', r'import\s+\w+', r'\.py$'],
        'javascript': [r'```javascript', r'function\s+\w+\(', r'const\s+\w+\s*=', r'\.js$'],
        'java': [r'```java', r'public\s+class', r'import\s+java\.'],
        'go': [r'```go', r'func\s+\w+\(', r'package\s+\w+'],
        'rust': [r'```rust', r'fn\s+\w+\(', r'use\s+std::'],
        'typescript': [r'```typescript', r'interface\s+\w+', r'\.ts$'],
    }

    detected = []

    for lang, patterns in code_patterns.items():
        for pattern in patterns:
            if re.search(pattern, content) or re.search(pattern, url):
                detected.append(lang)
                break

    return detected

def find_exemplifies_targets(
    page_url: str,
    page_content: str,
    all_pages: List[Dict]
) -> List[Tuple[str, float]]:
    """
    Find pages that this page exemplifies.

    Returns list of (target_url, confidence) tuples.
    """
    targets = []

    # Detect if page contains code examples
    code_languages = detect_code_examples(page_content, page_url)

    if not code_languages:
        return targets

    # URL-based heuristics
    url_heuristics = {
        '/examples/': '/docs/',
        '/tutorials/': '/documentation/',
        '/demos/': '/guides/',
        '/sample/': '/reference/',
    }

    for example_prefix, doc_prefix in url_heuristics.items():
        if example_prefix in page_url:
            # Find corresponding documentation page
            doc_url = page_url.replace(example_prefix, doc_prefix)
            doc_url = re.sub(r'\.(py|js|java|go|rs|ts)$', '.html', doc_url)

            targets.append((doc_url, 0.8))

    # Content-based detection
    # Look for "See documentation:" or "Read more:" links
    doc_links = re.findall(
        r'(?:See|Read|Documentation|Learn more).*?href=["\']([^"\']+)',
        page_content,
        re.IGNORECASE
    )

    for link in doc_links:
        targets.append((link, 0.7))

    # Metadata-based detection
    # Check for canonical or related page metadata
    canonical = re.search(
        r'<link\s+rel=["\']canonical["\']\s+href=["\']([^"\']+)',
        page_content
    )

    if canonical:
        targets.append((canonical.group(1), 0.9))

    return targets
```

**Confidence Calculation:**
```python
def calculate_exemplifies_confidence(
    example_url: str,
    concept_url: str,
    code_languages: List[str]
) -> float:
    """Calculate confidence based on code clarity and relevance"""
    base_confidence = 0.6

    # Boost for explicit example directories
    if '/examples/' in example_url:
        base_confidence += 0.1

    # Boost for multiple code languages (comprehensive example)
    if len(code_languages) > 1:
        base_confidence += 0.05

    # Boost for URL path similarity
    example_base = example_url.split('/')[-1].replace('.py', '').replace('.js', '')
    concept_base = concept_url.split('/')[-1].replace('.html', '')

    if example_base == concept_base:
        base_confidence += 0.15

    return min(0.9, base_confidence)
```

---

#### 2.2.3 `implemented_by` - Concept Implementation

**Purpose:** Map conceptual documentation to concrete code implementations

**Pattern:**
```
Concept/API Documentation → Code Implementation Page
```

**Example Use Cases:**
- API documentation → Reference implementation
- Design pattern → Example code
- Algorithm description → Working code
- Framework guide → Integration example

**Neo4j Cypher:**
```cypher
// Link concept to implementation
MATCH (concept:Page {url: '/docs/authentication'})
MATCH (impl:Page {url: '/reference/auth_handler.py'})
CREATE (concept)-[r:IMPLEMENTED_BY {
    strength: 0.8,
    confidence: 0.85,
    decay_rate: 0.005,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {
        category: "implementation",
        direction: "realization",
        impl_type: "reference",
        language: "python"
    }
}]->(impl)
```

**Detection Logic:**
```python
def find_implementations(
    concept_url: str,
    concept_content: str,
    all_pages: List[Dict]
) -> List[Tuple[str, float]]:
    """
    Find implementation pages for a concept page.

    Returns list of (impl_url, confidence) tuples.
    """
    implementations = []

    # URL-based heuristics
    impl_mappings = {
        '/docs/': '/reference/',
        '/guides/': '/examples/',
        '/api/': '/src/',
        '/concepts/': '/implementations/',
    }

    for doc_prefix, impl_prefix in impl_mappings.items():
        if doc_prefix in concept_url:
            impl_url = concept_url.replace(doc_prefix, impl_prefix)

            # Check if implementation exists
            if any(p['url'] == impl_url for p in all_pages):
                implementations.append((impl_url, 0.85))

    # Content-based detection
    # Look for "View source", "Implementation", "Reference" links
    impl_links = re.findall(
        r'(?:View source|Implementation|Reference|Source code).*?href=["\']([^"\']+)',
        concept_content,
        re.IGNORECASE
    )

    for link in impl_links:
        # Filter for code file extensions
        if re.search(r'\.(py|js|java|go|rs|ts|cpp|c|h)$', link):
            implementations.append((link, 0.9))

    # API reference pattern
    # /docs/api/authenticate → /api/v1/authenticate (actual endpoint)
    if '/docs/api/' in concept_url:
        api_endpoint = concept_url.replace('/docs/api/', '/api/v1/')
        implementations.append((api_endpoint, 0.75))

    return implementations

def calculate_implemented_by_confidence(
    concept_url: str,
    impl_url: str,
    impl_content: str
) -> float:
    """Calculate confidence based on implementation quality"""
    base_confidence = 0.7

    # Boost for official reference implementations
    if '/reference/' in impl_url or '/src/' in impl_url:
        base_confidence += 0.15

    # Boost for comprehensive implementations (has comments, tests)
    if '# ' in impl_content or '// ' in impl_content:
        base_confidence += 0.05

    if 'test' in impl_url.lower() or 'spec' in impl_url.lower():
        base_confidence += 0.05

    # Boost for URL naming similarity
    concept_name = concept_url.split('/')[-1].replace('.html', '')
    impl_name = impl_url.split('/')[-1].split('.')[0]

    if concept_name.lower() in impl_name.lower():
        base_confidence += 0.1

    return min(0.95, base_confidence)
```

---

#### 2.2.4 `precedes` - Navigation Flow

**Purpose:** Track sequential navigation flow (prev/next, breadcrumb paths)

**Pattern:**
```
Page A → Page B (in reading order or navigation sequence)
```

**Example Use Cases:**
- Tutorial step 1 → Tutorial step 2
- Chapter 1 → Chapter 2
- Introduction → Getting Started → Advanced Topics
- Breadcrumb navigation paths

**Neo4j Cypher:**
```cypher
// Link sequential pages
MATCH (earlier:Page {url: '/tutorial/step-1'})
MATCH (later:Page {url: '/tutorial/step-2'})
CREATE (earlier)-[r:PRECEDES {
    strength: 0.8,
    confidence: 0.85,
    decay_rate: 0.01,
    activation_count: 0,
    created_at: datetime(),
    last_activated: datetime(),
    metadata: {
        category: "temporal",
        direction: "sequence",
        sequence_type: "tutorial",
        step_number: 1
    }
}]->(later)
```

**Detection Logic:**
```python
def detect_navigation_links(content: str, url: str) -> Dict[str, Optional[str]]:
    """
    Detect prev/next navigation links in page content.

    Returns dict with 'prev' and 'next' URLs.
    """
    nav = {'prev': None, 'next': None}

    # HTML navigation patterns
    patterns = {
        'prev': [
            r'<a[^>]*rel=["\']prev["\'][^>]*href=["\']([^"\']+)',
            r'<a[^>]*class=["\'][^"\']*prev[^"\']*["\'][^>]*href=["\']([^"\']+)',
            r'href=["\']([^"\']+)[^>]*>.*?(?:Previous|Prev|←)',
        ],
        'next': [
            r'<a[^>]*rel=["\']next["\'][^>]*href=["\']([^"\']+)',
            r'<a[^>]*class=["\'][^"\']*next[^"\']*["\'][^>]*href=["\']([^"\']+)',
            r'href=["\']([^"\']+)[^>]*>.*?(?:Next|Continue|→)',
        ],
    }

    for direction, pattern_list in patterns.items():
        for pattern in pattern_list:
            match = re.search(pattern, content, re.IGNORECASE)
            if match:
                nav[direction] = match.group(1)
                break

    # Sequential URL detection (step-1, step-2, etc.)
    step_match = re.search(r'(step|chapter|part|section)[-_](\d+)', url, re.IGNORECASE)
    if step_match:
        prefix = step_match.group(1)
        current_num = int(step_match.group(2))

        # Infer next URL
        next_url = url.replace(
            f'{prefix}-{current_num}',
            f'{prefix}-{current_num + 1}'
        )
        if not nav['next']:
            nav['next'] = next_url

        # Infer prev URL
        if current_num > 1:
            prev_url = url.replace(
                f'{prefix}-{current_num}',
                f'{prefix}-{current_num - 1}'
            )
            if not nav['prev']:
                nav['prev'] = prev_url

    return nav

def extract_breadcrumb_sequence(content: str) -> List[str]:
    """
    Extract breadcrumb navigation sequence.

    Returns list of URLs in breadcrumb order.
    """
    # Look for breadcrumb navigation markup
    breadcrumb_patterns = [
        r'<nav[^>]*class=["\'][^"\']*breadcrumb[^>]*>(.*?)</nav>',
        r'<ol[^>]*class=["\'][^"\']*breadcrumb[^>]*>(.*?)</ol>',
        r'<div[^>]*class=["\'][^"\']*breadcrumb[^>]*>(.*?)</div>',
    ]

    for pattern in breadcrumb_patterns:
        match = re.search(pattern, content, re.IGNORECASE | re.DOTALL)
        if match:
            breadcrumb_html = match.group(1)

            # Extract all links from breadcrumb
            links = re.findall(r'href=["\']([^"\']+)', breadcrumb_html)
            return links

    return []

def calculate_precedes_confidence(
    earlier_url: str,
    later_url: str,
    detection_method: str
) -> float:
    """Calculate confidence based on detection method"""
    # High confidence for explicit rel="next/prev"
    if detection_method == 'rel_attribute':
        return 0.95

    # High confidence for sequential numbering
    if detection_method == 'sequential_number':
        return 0.9

    # Medium-high confidence for navigation classes
    if detection_method == 'nav_class':
        return 0.85

    # Medium confidence for inferred sequences
    if detection_method == 'inferred':
        return 0.75

    return 0.8  # Default
```

---

## 3. Hierarchical Chunking Strategy

### 3.1 Chunk Hierarchy Levels

```
Level 0: Site Root (entire documentation)
    │
    ├── Level 1: Major Sections (/docs, /api, /guides)
    │   │
    │   ├── Level 2: Subsections (/docs/getting-started, /docs/api-reference)
    │   │   │
    │   │   └── Level 3: Individual Pages (/docs/getting-started/installation)
    │   │       │
    │   │       └── Level 4: Page Sections (chunks within page)
```

### 3.2 Chunk Metadata Schema

```python
class FirecrawlChunkMetadata:
    # URL and hierarchy
    url: str                          # Full page URL
    parent_url: Optional[str]         # Parent URL in hierarchy
    depth: int                        # Depth in URL hierarchy (0 = root)
    hierarchy_path: str               # Full hierarchical path
    url_segments: List[str]           # URL path segments
    is_leaf: bool                     # True if no child pages

    # Content classification
    content_type: str                 # "documentation", "api", "example", "guide"
    has_code_examples: bool           # Contains code examples
    code_languages: List[str]         # Detected programming languages

    # Navigation
    prev_url: Optional[str]           # Previous page in sequence
    next_url: Optional[str]           # Next page in sequence
    breadcrumb_path: List[str]        # Breadcrumb URLs

    # Quality metrics
    quality_score: float              # Overall quality (0-1)
    completeness: float               # Content completeness (0-1)
    clarity: float                    # Documentation clarity (0-1)

    # Relationships
    exemplifies_urls: List[str]       # Pages this exemplifies
    implemented_by_urls: List[str]    # Implementation pages
    part_of_urls: List[str]           # Parent pages
    precedes_urls: List[str]          # Following pages
```

### 3.3 Chunk Size Configuration

```python
FIRECRAWL_CHUNK_CONFIG = {
    'parent_chunk_size': 2048,        # Larger for documentation context
    'child_chunk_size': 512,          # Standard chunk size
    'parent_overlap': 100,            # More overlap for continuity
    'child_overlap': 50,              # Standard overlap
    'min_chunk_size': 100,            # Minimum viable chunk
    'max_chunks_per_page': 50,        # Prevent explosion on large pages
}
```

---

## 4. Implementation Design

### 4.1 FirecrawlIngester Class Extension

```python
class FirecrawlIngester(BaseIngester):
    """
    Firecrawl ingester with Neo4j relationship mapping.

    Extends BaseIngester with:
    - URL hierarchy parsing
    - Code example detection
    - Concept-implementation linking
    - Navigation flow tracking
    """

    def __init__(
        self,
        firecrawl_api_key: Optional[str] = None,
        chunk_size: int = 512,
        chunk_overlap: int = 50,
        max_file_size: int = 50 * 1024 * 1024,
        enable_hierarchical_chunking: bool = True,
        enable_neo4j_relationships: bool = True,
        **kwargs
    ):
        """Initialize Firecrawl ingester with Neo4j support"""
        super().__init__(
            chunk_size=chunk_size,
            chunk_overlap=chunk_overlap,
            max_file_size=max_file_size,
            enable_hierarchical_chunking=enable_hierarchical_chunking,
            **kwargs
        )

        self.firecrawl_api_key = firecrawl_api_key
        self.enable_neo4j = enable_neo4j_relationships

        # Neo4j handler
        self.neo4j_handler = None

        # Cache for page metadata
        self.page_cache: Dict[str, Dict] = {}

        # Relationship detector
        self.relationship_detector = RelationshipDetector()
```

### 4.2 Core Methods

#### 4.2.1 Hierarchical Relationship Creation

```python
async def create_hierarchical_relationships(
    self,
    page_url: str,
    page_content: str,
    document_id: str,
) -> Dict[str, List[str]]:
    """
    Create part_of relationships based on URL hierarchy.

    Args:
        page_url: Page URL
        page_content: Page HTML content
        document_id: Document ID in database

    Returns:
        Dict with created relationship IDs by type
    """
    if not self.enable_neo4j:
        return {}

    relationships = {
        'part_of': [],
        'exemplifies': [],
        'implemented_by': [],
        'precedes': []
    }

    # Initialize Neo4j handler if needed
    if not self.neo4j_handler:
        from src.cortex.services.neo4j_handlers.relationship_handler import (
            get_relationship_handler
        )
        self.neo4j_handler = await get_relationship_handler()

    # Extract URL hierarchy
    hierarchy_pairs = self._extract_url_hierarchy(page_url)

    for child_url, parent_url in hierarchy_pairs:
        # Create or get page nodes
        child_id = await self._get_or_create_page_node(child_url)
        parent_id = await self._get_or_create_page_node(parent_url)

        # Calculate confidence
        confidence = self._calculate_part_of_confidence(child_url, parent_url)

        # Create part_of relationship
        rel = await self.neo4j_handler.create_part_of(
            part_id=child_id,
            whole_id=parent_id,
            confidence=confidence
        )

        relationships['part_of'].append(rel.get('id'))

        logger.info(
            f"Created part_of relationship: {child_url} → {parent_url} "
            f"(confidence: {confidence:.2f})"
        )

    return relationships
```

#### 4.2.2 Code Example Detection

```python
async def detect_and_link_examples(
    self,
    page_url: str,
    page_content: str,
    document_id: str,
) -> List[str]:
    """
    Detect code examples and create exemplifies relationships.

    Args:
        page_url: Page URL
        page_content: Page HTML content
        document_id: Document ID in database

    Returns:
        List of created relationship IDs
    """
    relationship_ids = []

    # Detect code examples
    code_languages = self.relationship_detector.detect_code_examples(
        page_content,
        page_url
    )

    if not code_languages:
        return relationship_ids

    # Find concept pages this example demonstrates
    targets = self.relationship_detector.find_exemplifies_targets(
        page_url,
        page_content,
        list(self.page_cache.values())
    )

    for target_url, base_confidence in targets:
        # Adjust confidence based on code quality
        confidence = self._calculate_exemplifies_confidence(
            page_url,
            target_url,
            code_languages
        )

        # Create or get page nodes
        example_id = await self._get_or_create_page_node(page_url)
        concept_id = await self._get_or_create_page_node(target_url)

        # Create exemplifies relationship
        rel = await self.neo4j_handler.create_exemplifies(
            example_id=example_id,
            concept_id=concept_id,
            confidence=confidence
        )

        relationship_ids.append(rel.get('id'))

        logger.info(
            f"Created exemplifies relationship: {page_url} → {target_url} "
            f"(languages: {', '.join(code_languages)}, confidence: {confidence:.2f})"
        )

    return relationship_ids
```

#### 4.2.3 Navigation Flow Tracking

```python
async def track_navigation_flow(
    self,
    page_url: str,
    page_content: str,
    document_id: str,
) -> List[str]:
    """
    Track navigation flow with precedes relationships.

    Args:
        page_url: Page URL
        page_content: Page HTML content
        document_id: Document ID in database

    Returns:
        List of created relationship IDs
    """
    relationship_ids = []

    # Detect prev/next navigation
    nav_links = self.relationship_detector.detect_navigation_links(
        page_content,
        page_url
    )

    current_id = await self._get_or_create_page_node(page_url)

    # Create precedes relationship for prev → current
    if nav_links.get('prev'):
        prev_id = await self._get_or_create_page_node(nav_links['prev'])

        rel = await self.neo4j_handler.create_precedes(
            earlier_id=prev_id,
            later_id=current_id,
            confidence=0.9
        )

        relationship_ids.append(rel.get('id'))

        logger.info(
            f"Created precedes relationship: {nav_links['prev']} → {page_url}"
        )

    # Create precedes relationship for current → next
    if nav_links.get('next'):
        next_id = await self._get_or_create_page_node(nav_links['next'])

        rel = await self.neo4j_handler.create_precedes(
            earlier_id=current_id,
            later_id=next_id,
            confidence=0.9
        )

        relationship_ids.append(rel.get('id'))

        logger.info(
            f"Created precedes relationship: {page_url} → {nav_links['next']}"
        )

    # Extract breadcrumb sequences
    breadcrumb_urls = self.relationship_detector.extract_breadcrumb_sequence(
        page_content
    )

    # Create precedes chain for breadcrumbs
    for i in range(len(breadcrumb_urls) - 1):
        earlier_url = breadcrumb_urls[i]
        later_url = breadcrumb_urls[i + 1]

        earlier_id = await self._get_or_create_page_node(earlier_url)
        later_id = await self._get_or_create_page_node(later_url)

        rel = await self.neo4j_handler.create_precedes(
            earlier_id=earlier_id,
            later_id=later_id,
            confidence=0.85  # Slightly lower for inferred breadcrumbs
        )

        relationship_ids.append(rel.get('id'))

    return relationship_ids
```

#### 4.2.4 Main Ingestion Flow

```python
async def ingest(
    self,
    source: IngestionSource,
    data: Dict[str, Any],
) -> Document:
    """
    Ingest Firecrawl page into document system with Neo4j relationships.

    Args:
        source: IngestionSource.FIRECRAWL
        data: Crawled page data

    Returns:
        Created Document object
    """
    logger.info(f"Ingesting Firecrawl page: {data.get('url', 'unknown')}")

    # Extract page data
    page_url = data.get('url')
    page_content = data.get('html', data.get('markdown', ''))
    page_title = data.get('title', self._extract_title_from_content(page_content))

    # Validate content
    if not page_content or len(page_content) < 100:
        raise ValueError(f"Insufficient content for page {page_url}")

    # Enrich metadata
    metadata = await self.enrich_metadata(
        source=source,
        base_metadata=data.get('metadata', {}),
        content=page_content
    )

    # Add Firecrawl-specific metadata
    metadata.update({
        'url': page_url,
        'parent_url': self._get_parent_url(page_url),
        'depth': self._calculate_url_depth(page_url),
        'has_code_examples': bool(
            self.relationship_detector.detect_code_examples(page_content, page_url)
        ),
    })

    # Create document
    document = await self.create_document(
        title=page_title,
        content=page_content,
        source=SourceType.WEB_SCRAPING,
        source_uri=page_url,
        metadata=metadata,
    )

    # Cache page metadata
    self.page_cache[page_url] = {
        'url': page_url,
        'document_id': str(document.id),
        'content': page_content,
        'metadata': metadata,
    }

    # Create Neo4j relationships
    if self.enable_neo4j:
        # Part-of hierarchy
        await self.create_hierarchical_relationships(
            page_url,
            page_content,
            str(document.id)
        )

        # Code examples
        await self.detect_and_link_examples(
            page_url,
            page_content,
            str(document.id)
        )

        # Navigation flow
        await self.track_navigation_flow(
            page_url,
            page_content,
            str(document.id)
        )

        # Implementation relationships (run after all pages cached)
        # This is deferred to batch processing

    logger.info(f"Successfully ingested Firecrawl page: {page_url}")

    return document
```

### 4.3 Batch Processing for Implementation Relationships

```python
async def process_implementation_relationships(self) -> int:
    """
    Batch process to find and create implemented_by relationships.

    Should be run after all pages are ingested.

    Returns:
        Number of relationships created
    """
    relationship_count = 0

    # Find all concept pages (documentation, guides, API references)
    concept_pages = [
        page for page in self.page_cache.values()
        if any(prefix in page['url'] for prefix in ['/docs/', '/guides/', '/api/'])
    ]

    for concept_page in concept_pages:
        # Find implementations
        implementations = self.relationship_detector.find_implementations(
            concept_page['url'],
            concept_page['content'],
            list(self.page_cache.values())
        )

        for impl_url, base_confidence in implementations:
            # Get implementation page
            impl_page = self.page_cache.get(impl_url)
            if not impl_page:
                continue

            # Calculate confidence
            confidence = self._calculate_implemented_by_confidence(
                concept_page['url'],
                impl_url,
                impl_page['content']
            )

            # Create relationship
            concept_id = await self._get_or_create_page_node(concept_page['url'])
            impl_id = await self._get_or_create_page_node(impl_url)

            rel = await self.neo4j_handler.create_implemented_by(
                concept_id=concept_id,
                implementation_id=impl_id,
                confidence=confidence
            )

            relationship_count += 1

            logger.info(
                f"Created implemented_by relationship: {concept_page['url']} → {impl_url} "
                f"(confidence: {confidence:.2f})"
            )

    logger.info(f"Created {relationship_count} implemented_by relationships")

    return relationship_count
```

---

## 5. Data Flow

### 5.1 Ingestion Pipeline

```
┌──────────────┐
│  Firecrawl   │
│   Crawler    │
└──────┬───────┘
       │
       │ Crawled pages
       │
       ▼
┌──────────────────┐
│  URL Parser      │
│  - Extract path  │
│  - Calculate     │
│    depth         │
└──────┬───────────┘
       │
       │ URL hierarchy
       │
       ▼
┌──────────────────┐
│ Content Analyzer │
│  - Detect code   │
│  - Find links    │
│  - Parse nav     │
└──────┬───────────┘
       │
       │ Detected patterns
       │
       ▼
┌──────────────────┐
│ Chunk Creator    │
│  - Parent chunks │
│  - Child chunks  │
│  - Metadata      │
└──────┬───────────┘
       │
       │ Hierarchical chunks
       │
       ▼
┌──────────────────┐
│  PostgreSQL +    │
│    Qdrant        │
│  (Documents &    │
│   Embeddings)    │
└──────────────────┘
       │
       │ Document IDs
       │
       ▼
┌──────────────────┐
│ Relationship     │
│  Detector        │
│  - part_of       │
│  - exemplifies   │
│  - implemented_by│
│  - precedes      │
└──────┬───────────┘
       │
       │ Relationship data
       │
       ▼
┌──────────────────┐
│  Neo4j Handler   │
│  - Create nodes  │
│  - Create rels   │
│  - Set strength  │
└──────┬───────────┘
       │
       │ Graph data
       │
       ▼
┌──────────────────┐
│   Neo4j DB       │
│  (Knowledge      │
│   Graph)         │
└──────────────────┘
```

### 5.2 Relationship Creation Sequence

```
For each crawled page:
  1. Create document in PostgreSQL
  2. Create embeddings in Qdrant
  3. Create page node in Neo4j
  4. Create part_of relationships (immediate - URL hierarchy)
  5. Detect code examples
     - If found: Create exemplifies relationships (immediate)
  6. Detect navigation links
     - If found: Create precedes relationships (immediate)

After all pages ingested:
  7. Run batch implementation detection
     - Create implemented_by relationships (batch)
```

---

## 6. Performance Considerations

### 6.1 Optimization Strategies

**Batching:**
- Batch Neo4j writes (max 100 relationships per transaction)
- Defer `implemented_by` relationships to batch processing
- Cache page metadata to avoid repeated lookups

**Indexing:**
```cypher
// Create indexes for fast lookups
CREATE INDEX page_url_index FOR (p:Page) ON (p.url);
CREATE INDEX page_doc_id_index FOR (p:Page) ON (p.document_id);
CREATE CONSTRAINT page_url_unique FOR (p:Page) REQUIRE p.url IS UNIQUE;
```

**Caching:**
- Cache page nodes (avoid duplicate creation)
- Cache URL hierarchy calculations
- Cache code detection results

### 6.2 Scaling Considerations

| Metric | Small Site | Medium Site | Large Site |
|--------|------------|-------------|-----------|
| **Pages** | <100 | 100-1,000 | >1,000 |
| **Relationships** | <500 | 500-10,000 | >10,000 |
| **Processing Time** | <1 min | 1-10 min | >10 min |
| **Memory Usage** | <100 MB | 100-500 MB | >500 MB |
| **Batch Size** | 50 | 100 | 200 |

**Recommendations:**
- Small sites: Process all relationships immediately
- Medium sites: Defer `implemented_by` to batch
- Large sites: Implement incremental processing with checkpoints

---

## 7. Quality Metrics

### 7.1 Relationship Quality Scoring

```python
def calculate_relationship_quality(
    relationship_type: str,
    confidence: float,
    activation_count: int,
    age_days: int
) -> float:
    """
    Calculate overall relationship quality.

    Quality = (confidence * 0.5) + (activation_factor * 0.3) + (age_factor * 0.2)
    """
    # Activation factor (log scale)
    import math
    activation_factor = min(1.0, math.log(activation_count + 1) / math.log(100))

    # Age factor (penalize very old, unused relationships)
    age_factor = max(0.0, 1.0 - (age_days / 365))

    quality = (confidence * 0.5) + (activation_factor * 0.3) + (age_factor * 0.2)

    return quality
```

### 7.2 Coverage Metrics

Track percentage of pages with each relationship type:

```python
RELATIONSHIP_COVERAGE_TARGETS = {
    'part_of': 0.95,          # 95% of pages should have parent
    'exemplifies': 0.30,      # 30% of pages should be examples
    'implemented_by': 0.20,   # 20% of concepts should have implementations
    'precedes': 0.50,         # 50% of pages should have sequential links
}
```

---

## 8. Error Handling

### 8.1 Failure Modes

| Error Type | Handling Strategy |
|------------|-------------------|
| **Missing parent URL** | Use root ('/') as parent |
| **Duplicate relationships** | Skip with warning |
| **Invalid confidence** | Clamp to [0, 1] range |
| **Missing target page** | Defer to batch processing |
| **Neo4j connection failure** | Queue for retry, continue ingestion |
| **Malformed URLs** | Normalize and retry, skip if invalid |

### 8.2 Retry Logic

```python
async def create_relationship_with_retry(
    relationship_func,
    max_retries: int = 3,
    **kwargs
) -> Optional[Dict]:
    """
    Create relationship with exponential backoff retry.
    """
    import asyncio

    for attempt in range(max_retries):
        try:
            return await relationship_func(**kwargs)
        except Exception as e:
            if attempt == max_retries - 1:
                logger.error(f"Failed to create relationship after {max_retries} attempts: {e}")
                return None

            wait_time = 2 ** attempt  # Exponential backoff
            logger.warning(f"Relationship creation failed (attempt {attempt + 1}), retrying in {wait_time}s: {e}")
            await asyncio.sleep(wait_time)

    return None
```

---

## 9. Testing Strategy

### 9.1 Unit Tests

```python
# Test URL hierarchy extraction
def test_extract_url_hierarchy():
    url = '/docs/api/authentication'
    expected = [
        ('/docs/api/authentication', '/docs/api'),
        ('/docs/api', '/docs'),
        ('/docs', '/')
    ]
    assert extract_url_hierarchy(url) == expected

# Test code example detection
def test_detect_code_examples():
    content = '```python\ndef hello():\n    print("world")\n```'
    languages = detect_code_examples(content, '/examples/hello.py')
    assert 'python' in languages

# Test navigation link detection
def test_detect_navigation_links():
    html = '<a rel="prev" href="/step-1">Prev</a><a rel="next" href="/step-3">Next</a>'
    nav = detect_navigation_links(html, '/step-2')
    assert nav['prev'] == '/step-1'
    assert nav['next'] == '/step-3'
```

### 9.2 Integration Tests

```python
# Test full ingestion pipeline with Neo4j
async def test_firecrawl_ingestion_with_neo4j():
    ingester = FirecrawlIngester(enable_neo4j_relationships=True)

    # Ingest test page
    page_data = {
        'url': '/docs/getting-started',
        'html': '<h1>Getting Started</h1><p>Tutorial</p>',
        'title': 'Getting Started',
    }

    document = await ingester.ingest(IngestionSource.FIRECRAWL, page_data)

    # Verify relationships created
    neo4j_handler = await get_relationship_handler()

    part_of_rels = await neo4j_handler.get_relationships_by_type(
        document.id,
        ExtendedRelationshipType.PART_OF
    )

    assert len(part_of_rels) > 0

# Test batch implementation processing
async def test_batch_implementation_relationships():
    ingester = FirecrawlIngester(enable_neo4j_relationships=True)

    # Ingest concept page
    concept_page = {
        'url': '/docs/authentication',
        'html': '<h1>Authentication</h1><p>See implementation</p>',
    }
    await ingester.ingest(IngestionSource.FIRECRAWL, concept_page)

    # Ingest implementation page
    impl_page = {
        'url': '/reference/auth.py',
        'html': '<pre>def authenticate(user):\n    pass</pre>',
    }
    await ingester.ingest(IngestionSource.FIRECRAWL, impl_page)

    # Run batch processing
    count = await ingester.process_implementation_relationships()

    assert count > 0
```

---

## 10. Monitoring and Observability

### 10.1 Metrics to Track

```python
FIRECRAWL_METRICS = {
    'pages_ingested': 0,
    'relationships_created': {
        'part_of': 0,
        'exemplifies': 0,
        'implemented_by': 0,
        'precedes': 0,
    },
    'relationships_failed': 0,
    'avg_relationships_per_page': 0.0,
    'code_examples_detected': 0,
    'navigation_links_found': 0,
    'processing_time_ms': 0,
}
```

### 10.2 Logging Strategy

```python
# Info-level: Major milestones
logger.info(f"Starting Firecrawl ingestion for site: {base_url}")
logger.info(f"Created part_of relationship: {child_url} → {parent_url}")

# Debug-level: Detailed operations
logger.debug(f"Detected code languages: {code_languages}")
logger.debug(f"Found {len(implementations)} implementation candidates")

# Warning-level: Recoverable issues
logger.warning(f"Failed to detect parent URL for {page_url}, using root")
logger.warning(f"Skipping duplicate relationship: {source_id} → {target_id}")

# Error-level: Critical failures
logger.error(f"Neo4j connection failed: {error}")
logger.error(f"Invalid URL structure: {malformed_url}")
```

---

## 11. Future Enhancements

### 11.1 Phase 2 Features

1. **Dependency Graph Analysis**
   - Add `depends_on` relationships for API dependencies
   - Detect "Requires: X" in documentation

2. **Contradiction Detection**
   - Add `contradicts` for version differences
   - Track deprecated vs. current documentation

3. **Semantic Similarity**
   - Add `analog_to` for similar concepts across sections
   - Use embeddings to find analogous pages

4. **Co-occurrence Tracking**
   - Add `co_occurs_with` for frequently linked pages
   - Build topic clusters

### 11.2 Advanced Features

1. **Temporal Versioning**
   - Track documentation versions over time
   - Create `precedes` relationships between versions

2. **Multi-site Knowledge Graphs**
   - Link related documentation across sites
   - Create `maps_to` for cross-site concepts

3. **Automated Quality Improvement**
   - Detect missing relationships
   - Suggest exemplifies targets for code-heavy pages

---

## 12. Architecture Decision Records (ADRs)

### ADR-1: Use 4 Relationship Types for Firecrawl

**Context:** Need to map website structure to knowledge graph

**Decision:** Use `part_of`, `exemplifies`, `implemented_by`, `precedes` from the 11 available types

**Rationale:**
- `part_of`: Natural fit for URL hierarchy
- `exemplifies`: Documentation sites heavily use examples
- `implemented_by`: Links theory to practice
- `precedes`: Tutorial/guide navigation is sequential

**Consequences:**
- Positive: Clear, focused relationships
- Positive: Easy to explain and visualize
- Negative: May need to add more types later
- Negative: Doesn't capture all semantic relationships

### ADR-2: Defer implemented_by to Batch Processing

**Context:** Finding implementations requires all pages to be indexed

**Decision:** Create `part_of`, `exemplifies`, `precedes` immediately; defer `implemented_by` to batch

**Rationale:**
- Hierarchy, examples, navigation can be determined per-page
- Implementations require cross-page analysis
- Batch processing is more efficient for global analysis

**Consequences:**
- Positive: Faster per-page ingestion
- Positive: More accurate implementation detection
- Negative: Requires separate batch processing step
- Negative: Relationships not immediately available

### ADR-3: Use URL-based Heuristics for Relationship Detection

**Context:** Need to detect relationships from HTML content

**Decision:** Combine URL patterns, HTML analysis, and content heuristics

**Rationale:**
- URL patterns are reliable and fast
- HTML semantic markup provides explicit hints
- Content analysis catches edge cases

**Consequences:**
- Positive: High accuracy with reasonable performance
- Positive: Graceful degradation if markup is poor
- Negative: May miss non-standard site structures
- Negative: Requires regular expression complexity

---

## 13. Appendices

### Appendix A: Complete Relationship Type Reference

| Type | Decay | Confidence | Example |
|------|-------|------------|---------|
| `part_of` | 0.005 | 0.9 | `/docs/api/auth` → `/docs/api` |
| `exemplifies` | 0.02 | 0.6-0.8 | `/examples/hello.py` → `/docs/quickstart` |
| `implemented_by` | 0.005 | 0.7-0.9 | `/docs/auth` → `/src/auth.py` |
| `precedes` | 0.01 | 0.8 | `/tutorial/step-1` → `/tutorial/step-2` |

### Appendix B: URL Pattern Examples

```
Hierarchical (part_of):
/docs/getting-started/installation → /docs/getting-started → /docs → /

Examples (exemplifies):
/examples/quickstart.py → /docs/quickstart
/tutorials/hello-world → /guides/basics
/demos/auth-flow → /api/authentication

Implementations (implemented_by):
/docs/api/users → /reference/users.py
/guides/caching → /src/cache/redis.py
/concepts/routing → /api/v1/routes

Navigation (precedes):
/tutorial/step-1 → /tutorial/step-2 → /tutorial/step-3
/chapter/1-intro → /chapter/2-basics → /chapter/3-advanced
```

### Appendix C: Neo4j Query Examples

```cypher
-- Find all pages in /docs hierarchy
MATCH (child:Page)-[:PART_OF*]->(parent:Page {url: '/docs'})
RETURN child.url, parent.url

-- Find all examples for a concept
MATCH (example:Page)-[:EXEMPLIFIES]->(concept:Page {url: '/docs/authentication'})
RETURN example.url, example.metadata.code_languages

-- Find implementation for concept
MATCH (concept:Page {url: '/api/users'})-[:IMPLEMENTED_BY]->(impl:Page)
RETURN impl.url, impl.metadata.language

-- Find tutorial sequence
MATCH path = (start:Page {url: '/tutorial/step-1'})-[:PRECEDES*]->(end:Page)
RETURN [node IN nodes(path) | node.url] AS tutorial_path

-- Find strongest relationships for a page
MATCH (page:Page {url: '/docs/getting-started'})-[r]-(related:Page)
WHERE r.strength > 0.7
RETURN type(r), related.url, r.strength
ORDER BY r.strength DESC

-- Find pages with missing parent relationships
MATCH (page:Page)
WHERE NOT (page)-[:PART_OF]->(:Page)
AND page.url <> '/'
RETURN page.url
```

---

## 14. Summary

This architecture provides a comprehensive framework for integrating Firecrawl site crawling with Neo4j knowledge graph using 4 carefully selected relationship types:

1. **part_of** - Maps URL hierarchy naturally
2. **exemplifies** - Links examples to concepts
3. **implemented_by** - Connects documentation to code
4. **precedes** - Tracks navigation flow

The design balances:
- **Performance:** Immediate relationships + deferred batch processing
- **Accuracy:** URL patterns + content analysis + semantic markup
- **Scalability:** Batching, caching, and indexing strategies
- **Maintainability:** Clear patterns and well-defined confidence scoring

This foundation can be extended with additional relationship types as needs evolve.

---

**Document End**
