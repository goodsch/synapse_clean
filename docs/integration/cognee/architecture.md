# 15-Layer Pipeline Architecture - Deep Dive

## Overview

This document provides a comprehensive technical explanation of each layer in Synapse's neural processing pipeline, including data flow, algorithms, and implementation details.

## Data Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    LAYERS 1-5: BASIC PROCESSING                  │
│                        (neural_engine.py)                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Layer 1: INGESTION                                              │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Document intake (PDF, TXT, MD, HTML)               │      │
│  │ • Format detection and validation                     │      │
│  │ • Metadata extraction (author, date, source)         │      │
│  │ • File size limits: 100MB                            │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 2: EXTRACTION                                             │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Raw text extraction (pdfminer, BeautifulSoup)      │      │
│  │ • Structure detection (headers, sections)            │      │
│  │ • Table and figure extraction                        │      │
│  │ • Link resolution                                    │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 3: PROCESSING                                             │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Text normalization (lowercase, unicode)            │      │
│  │ • Tokenization (spaCy)                               │      │
│  │ • Sentence segmentation                              │      │
│  │ • Language detection                                 │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 4: STORAGE                                                │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • PostgreSQL: Documents, chunks, metadata            │      │
│  │ • Qdrant: Vector embeddings (768d)                   │      │
│  │ • Redis: Session cache                               │      │
│  │ • Embeddings: sentence-transformers/all-MiniLM-L6-v2 │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 5: RETRIEVAL                                              │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Semantic search (cosine similarity)                │      │
│  │ • Hybrid search (keyword + vector)                   │      │
│  │ • Ranking and scoring                                │      │
│  │ • Result filtering                                   │      │
│  └───────────────────────────────────────────────────────┘      │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────────┐
│              LAYERS 6-10: ADVANCED COGNIFICATION                 │
│             (enhanced_cognee_processor.py + Cognee)              │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Layer 6: CONCEPTUALIZATION                                      │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Domain concept extraction via Cognee               │      │
│  │ • LLM-powered concept identification                 │      │
│  │ • Concept typing (DOMAIN, CATEGORY, TOPIC, ENTITY)  │      │
│  │ • Confidence scoring (0.0-1.0)                       │      │
│  │ • Example: "Machine Learning" → DOMAIN concept       │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 7: CATEGORIZATION                                         │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Group concepts into logical categories             │      │
│  │ • Hierarchical category creation                     │      │
│  │ • Category membership assignment                     │      │
│  │ • Example: [Neural Networks, Deep Learning] → AI    │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 8: THEMATIZATION                                          │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Identify overarching themes across categories      │      │
│  │ • Theme correlation analysis                         │      │
│  │ • Cross-domain theme detection                       │      │
│  │ • Example: "Artificial Intelligence in Healthcare"  │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 9: TOPICALIZATION                                         │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Define specific topics within themes               │      │
│  │ • Topic-theme linkage                                │      │
│  │ • Topic taxonomy creation                            │      │
│  │ • Example: "Convolutional Neural Networks"          │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 10: ENTITYIZATION                                         │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Named entity extraction (NER)                      │      │
│  │ • Entity classification:                             │      │
│  │   - PERSON (researchers, authors)                    │      │
│  │   - ORGANIZATION (companies, institutions)           │      │
│  │   - LOCATION (places)                                │      │
│  │   - DATE (temporal references)                       │      │
│  │ • Entity-topic linkage                               │      │
│  └───────────────────────────────────────────────────────┘      │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                          ↓
┌─────────────────────────────────────────────────────────────────┐
│            LAYERS 11-15: DEEP UNDERSTANDING                      │
│      (cognification_pipeline.py + Neo4j + pathway_manager)      │
├─────────────────────────────────────────────────────────────────┤
│                                                                   │
│  Layer 11: RELATIONALIZATION                                     │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Map 11 relationship types between all elements     │      │
│  │ • Relationship types:                                │      │
│  │   Hierarchical: kind_of, part_of                     │      │
│  │   Sequential: precedes                               │      │
│  │   Dependency: depends_on                             │      │
│  │   Evidential: supports, contradicts                  │      │
│  │   Analogical: analog_to, exemplifies                 │      │
│  │   Implementation: implemented_by, maps_to            │      │
│  │   Statistical: co_occurs_with                        │      │
│  │ • Store in Neo4j with decay metadata                 │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 12: CONTEXTUALIZATION                                     │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Build contextual understanding around concepts     │      │
│  │ • Context propagation through graph                  │      │
│  │ • Temporal context (when concepts co-occur)          │      │
│  │ • Spatial context (where concepts apply)             │      │
│  │ • Domain context (field-specific meaning)            │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 13: SYNTHESIZATION                                        │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Cross-domain knowledge synthesis                   │      │
│  │ • Pattern recognition across concepts                │      │
│  │ • Analogical reasoning                               │      │
│  │ • Knowledge integration                              │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 14: REASONING                                             │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Logical inference (if-then rules)                  │      │
│  │ • Contradiction detection                            │      │
│  │ • Completeness checking                              │      │
│  │ • Probabilistic reasoning                            │      │
│  └───────────────────────────────────────────────────────┘      │
│                          ↓                                       │
│  Layer 15: CONSOLIDATION                                         │
│  ┌───────────────────────────────────────────────────────┐      │
│  │ • Memory consolidation (like sleep consolidation)    │      │
│  │ • Apply 4 decay mechanisms:                          │      │
│  │   1. Temporal decay (time-based)                     │      │
│  │   2. Usage-based strengthening (Hebbian)             │      │
│  │   3. Semantic decay (relevance-based)                │      │
│  │   4. Confidence decay (uncertainty-based)            │      │
│  │ • Pathway clustering and optimization                │      │
│  │ • Weak pathway pruning (threshold: 0.1)              │      │
│  │ • Long-term memory formation                         │      │
│  └───────────────────────────────────────────────────────┘      │
│                                                                   │
└─────────────────────────────────────────────────────────────────┘
                          ↓
                  [KNOWLEDGE GRAPH]
              Neo4j + Neural Pathways
```

## Layer-by-Layer Implementation

### Layer 1: Ingestion (neural_engine.py)

**Purpose:** Validate and intake documents in various formats

**Key Components:**
```python
class DocumentIngestion:
    supported_formats = ['pdf', 'txt', 'md', 'html', 'docx']
    max_file_size = 100 * 1024 * 1024  # 100MB

    async def ingest_document(self, file_path: Path) -> Document:
        # 1. Validate format
        if not self._validate_format(file_path):
            raise ValueError("Unsupported format")

        # 2. Extract metadata
        metadata = self._extract_metadata(file_path)

        # 3. Create document record
        document = Document(
            title=metadata['title'],
            source=str(file_path),
            created_at=datetime.utcnow()
        )

        return document
```

**Validation Rules:**
- File size: Max 100MB (configurable)
- Format: Must match supported formats
- Encoding: UTF-8 preferred, auto-detect others
- Completeness: Minimum 100 characters of text

**Output:** Document record with metadata

---

### Layer 2: Extraction (neural_engine.py)

**Purpose:** Extract text and structure from ingested documents

**Key Components:**
```python
class TextExtraction:
    def extract_text(self, document: Document) -> Dict[str, Any]:
        # Format-specific extraction
        if document.format == 'pdf':
            return self._extract_pdf(document)
        elif document.format == 'html':
            return self._extract_html(document)
        # ... other formats

    def _extract_pdf(self, document: Document) -> Dict[str, Any]:
        # Using pdfminer.six
        text = ""
        structure = []

        # Extract text with layout
        with pdfplumber.open(document.file_path) as pdf:
            for page_num, page in enumerate(pdf.pages):
                page_text = page.extract_text()
                text += page_text

                # Extract structure
                structure.append({
                    'page': page_num,
                    'text': page_text,
                    'tables': page.extract_tables(),
                    'images': len(page.images)
                })

        return {
            'text': text,
            'structure': structure,
            'page_count': len(pdf.pages)
        }
```

**Extraction Features:**
- **PDF:** Text, tables, figures, metadata
- **HTML:** Content, links, headers, navigation
- **Markdown:** Structure, code blocks, links
- **Plain text:** Paragraph detection

**Output:** Structured text with metadata

---

### Layer 3: Processing (neural_engine.py)

**Purpose:** Normalize and tokenize text for downstream processing

**Key Components:**
```python
import spacy

class TextProcessing:
    def __init__(self):
        self.nlp = spacy.load("en_core_web_sm")

    def process_text(self, raw_text: str) -> Dict[str, Any]:
        # 1. Normalize text
        normalized = self._normalize(raw_text)

        # 2. Tokenize with spaCy
        doc = self.nlp(normalized)

        # 3. Extract linguistic features
        sentences = [sent.text for sent in doc.sents]
        tokens = [token.text for token in doc]
        pos_tags = [(token.text, token.pos_) for token in doc]

        # 4. Chunk text (512 token chunks with 50 token overlap)
        chunks = self._create_chunks(sentences, chunk_size=512, overlap=50)

        return {
            'normalized_text': normalized,
            'sentences': sentences,
            'tokens': tokens,
            'pos_tags': pos_tags,
            'chunks': chunks,
            'language': doc.lang_
        }

    def _normalize(self, text: str) -> str:
        # Unicode normalization
        text = unicodedata.normalize('NFKC', text)
        # Remove excessive whitespace
        text = ' '.join(text.split())
        return text

    def _create_chunks(self, sentences: List[str], chunk_size: int,
                      overlap: int) -> List[Dict[str, Any]]:
        chunks = []
        current_chunk = []
        current_tokens = 0

        for sentence in sentences:
            sentence_tokens = len(sentence.split())

            if current_tokens + sentence_tokens > chunk_size:
                chunks.append({
                    'text': ' '.join(current_chunk),
                    'token_count': current_tokens
                })
                # Overlap: keep last few sentences
                current_chunk = current_chunk[-(overlap // 10):]
                current_tokens = sum(len(s.split()) for s in current_chunk)

            current_chunk.append(sentence)
            current_tokens += sentence_tokens

        # Add final chunk
        if current_chunk:
            chunks.append({
                'text': ' '.join(current_chunk),
                'token_count': current_tokens
            })

        return chunks
```

**Processing Features:**
- **Normalization:** Unicode, whitespace, case
- **Tokenization:** spaCy tokenizer
- **Sentence segmentation:** spaCy sentence detector
- **Chunking:** 512 tokens with 50 token overlap
- **Language detection:** Automatic

**Output:** Tokenized, chunked text ready for embedding

---

### Layer 4: Storage (neural_engine.py)

**Purpose:** Store processed documents and create vector embeddings

**Key Components:**
```python
from sentence_transformers import SentenceTransformer
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct

class StorageLayer:
    def __init__(self):
        self.embedding_model = SentenceTransformer('all-MiniLM-L6-v2')
        self.qdrant = QdrantClient(host="localhost", port=6333)
        self.postgres = get_postgres_connection()

    async def store_document(self, document: Document,
                           processed_data: Dict[str, Any]) -> str:
        # 1. Store document in PostgreSQL
        doc_id = await self._store_postgres(document, processed_data)

        # 2. Create and store embeddings in Qdrant
        await self._store_embeddings(doc_id, processed_data['chunks'])

        return doc_id

    async def _store_postgres(self, document: Document,
                            processed_data: Dict) -> str:
        query = """
        INSERT INTO documents (title, content, metadata, created_at)
        VALUES ($1, $2, $3, $4)
        RETURNING id
        """

        doc_id = await self.postgres.fetchval(
            query,
            document.title,
            processed_data['normalized_text'],
            json.dumps(document.metadata),
            datetime.utcnow()
        )

        return str(doc_id)

    async def _store_embeddings(self, doc_id: str, chunks: List[Dict]):
        # Create embeddings for all chunks
        texts = [chunk['text'] for chunk in chunks]
        embeddings = self.embedding_model.encode(texts,
                                                show_progress_bar=False)

        # Prepare points for Qdrant
        points = []
        for idx, (chunk, embedding) in enumerate(zip(chunks, embeddings)):
            point = PointStruct(
                id=f"{doc_id}_{idx}",
                vector=embedding.tolist(),
                payload={
                    'document_id': doc_id,
                    'chunk_index': idx,
                    'text': chunk['text'],
                    'token_count': chunk['token_count']
                }
            )
            points.append(point)

        # Upload to Qdrant
        self.qdrant.upsert(
            collection_name="documents",
            points=points
        )
```

**Storage Components:**
- **PostgreSQL:** Document metadata, full text
- **Qdrant:** Vector embeddings (768 dimensions)
- **Redis:** Session cache, temporary data
- **Embedding Model:** sentence-transformers/all-MiniLM-L6-v2

**Schema:**
```sql
-- PostgreSQL schema
CREATE TABLE documents (
    id UUID PRIMARY KEY,
    title TEXT NOT NULL,
    content TEXT,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE chunks (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    chunk_index INTEGER,
    text TEXT,
    token_count INTEGER,
    created_at TIMESTAMP DEFAULT NOW()
);
```

**Output:** Document ID and embeddings stored

---

### Layer 5: Retrieval (neural_engine.py)

**Purpose:** Semantic search and document retrieval

**Key Components:**
```python
class RetrievalLayer:
    def __init__(self):
        self.qdrant = QdrantClient(host="localhost", port=6333)
        self.embedding_model = SentenceTransformer('all-MiniLM-L6-v2')

    async def search(self, query: str, top_k: int = 10,
                    filters: Dict = None) -> List[Dict]:
        # 1. Create query embedding
        query_embedding = self.embedding_model.encode(query)

        # 2. Search Qdrant
        search_results = self.qdrant.search(
            collection_name="documents",
            query_vector=query_embedding.tolist(),
            limit=top_k,
            score_threshold=0.7  # Minimum similarity
        )

        # 3. Format results
        results = []
        for hit in search_results:
            results.append({
                'document_id': hit.payload['document_id'],
                'chunk_index': hit.payload['chunk_index'],
                'text': hit.payload['text'],
                'score': hit.score,
                'metadata': hit.payload
            })

        return results

    async def hybrid_search(self, query: str, keywords: List[str],
                          top_k: int = 10) -> List[Dict]:
        # Combine semantic and keyword search
        semantic_results = await self.search(query, top_k * 2)

        # Re-rank with keyword matching
        for result in semantic_results:
            keyword_score = sum(
                1 for kw in keywords
                if kw.lower() in result['text'].lower()
            ) / len(keywords)

            # Combine scores (70% semantic, 30% keyword)
            result['combined_score'] = (
                0.7 * result['score'] + 0.3 * keyword_score
            )

        # Sort by combined score
        semantic_results.sort(key=lambda x: x['combined_score'],
                            reverse=True)

        return semantic_results[:top_k]
```

**Search Features:**
- **Semantic search:** Cosine similarity on embeddings
- **Hybrid search:** Semantic + keyword matching
- **Filtering:** By document metadata
- **Ranking:** Configurable score weighting

**Output:** Ranked search results with relevance scores

---

*Continued in next section...*

## Layers 6-10: Advanced Cognification

See [Cognee Integration Guide](./cognee-integration.md) for detailed implementation of layers 6-10.

## Layers 11-15: Deep Understanding

See [Neural Pathway Guide](./neural-pathways.md) for detailed implementation of layers 11-15.

## Integration Points

**Layer 5 → Layer 6:**
```python
# Document chunks from Layer 5 feed into Cognee
chunks = await retrieval_layer.get_document_chunks(document_id)
cognee_results = await cognee_processor.process_chunks(chunks)
```

**Layer 10 → Layer 11:**
```python
# Entities from Layer 10 become nodes, Layer 11 creates edges
entities = cognee_results['layer_outputs']['layer_10']['entities']
relationships = await relationship_handler.create_relationships(entities)
```

**Layer 11 → Layer 15:**
```python
# Relationships stored in Neo4j get decay mechanisms applied
for relationship in relationships:
    await pathway_manager.create_pathway(
        relationship['source'],
        relationship['target'],
        relationship['type']
    )

# Periodic consolidation
await pathway_manager.consolidate_pathways("adaptive")
```

## Performance Optimization

**Parallel Processing:**
```python
# Process layers 6-10 in parallel
async with asyncio.TaskGroup() as group:
    concepts = group.create_task(process_conceptualization(doc))
    categories = group.create_task(process_categorization(doc))
    themes = group.create_task(process_thematization(doc))
```

**Caching Strategy:**
- Layer 1-5: Redis cache (1 hour TTL)
- Layer 6-10: PostgreSQL cache (24 hours TTL)
- Layer 11-15: Neo4j native cache

**Batch Processing:**
- Process multiple documents concurrently
- Max 10 concurrent documents
- Priority queue for processing order

## See Also

- [API Reference](./api-reference.md)
- [Performance Tuning](./performance-tuning.md)
- [Testing Guide](./testing-guide.md)
