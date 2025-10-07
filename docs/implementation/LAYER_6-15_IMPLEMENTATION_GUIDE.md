# Implementation Guide: Layers 6-15 (Missing Processing Stages)

**Purpose**: Implementation blueprint for completing the 15-layer Cortex processing pipeline
**Date**: 2025-09-30
**Status**: Blueprint - Ready for Implementation

## Overview

This guide provides detailed implementation specifications for layers 6-15 of the Cortex processing pipeline, building on the existing 5-layer foundation (ContentTypeDetector, LanguageDetector, SemanticChunker, SyntacticAnalyzer [stub], NamedEntityRecognizer).

**Existing Foundation** (Layers 1-5):
- ✅ Layer 1: Content type detection and structure analysis
- ✅ Layer 2: Language detection and linguistic features
- ✅ Layer 3: Semantic chunking with AI embeddings
- ✅ Layer 4: Syntactic parsing (stub - needs full implementation)
- ✅ Layer 5: Named entity recognition (spaCy integration)

**Missing Layers** (6-15):
- ⏳ Layer 6: Knowledge Extraction
- ⏳ Layer 7: Pattern Recognition
- ⏳ Layer 8: Sentiment & Emotion Analysis
- ⏳ Layer 9: Contextual Embedding
- ⏳ Layer 10: Topic Modeling
- ⏳ Layer 11: Summarization & Abstraction
- ⏳ Layer 12: Neural Pathway Formation
- ⏳ Layer 13: Hierarchical Categorization
- ⏳ Layer 14: Relational Mapping
- ⏳ Layer 15: Quality & Confidence Assessment (partially implemented)

## Architecture Integration

### Neural Engine M2 Pipeline Mapping

The existing `neural_engine.py` implements a 6-layer M2 pipeline that should integrate with the 15-layer Cortex pipeline:

**M2 Layer → Cortex Layers Mapping**:
1. Ingestion → Layer 1 (Content Detection)
2. Extraction → Layers 2-3 (Language Detection, Semantic Chunking)
3. Processing → Layers 4-9 (Syntax, Entities, Knowledge, Patterns, Sentiment, Embeddings)
4. Storage → Layers 10-11 (Topics, Summaries)
5. Retrieval → Layer 12 (Neural Pathways)
6. Reasoning → Layers 13-15 (Categorization, Relations, Quality)

### Integration Pattern

Each Cortex layer should:
1. **Accept** `ProcessingContext` with accumulated layer outputs
2. **Process** using specialized algorithms or AI models
3. **Store** results in Neo4j (relationships), PostgreSQL (metadata), Qdrant (embeddings)
4. **Return** enriched context for next layer
5. **Integrate** with neural pathway system for memory consolidation

---

## Layer 6: Knowledge Extraction

### Purpose
Extract structured knowledge triplets (subject-predicate-object) and event structures from processed text.

### Expected Inputs
From `context.layer_outputs[ProcessingLayer.PROCESSING]`:
- `entities`: List of named entities with types
- `concepts`: Extracted key concepts
- `embeddings`: Contextual embeddings

### Core Processing Steps

```python
class KnowledgeExtractor(ProcessingStage):
    """Layer 6: Extract structured knowledge and relationships."""

    def __init__(self):
        super().__init__("knowledge_extraction")
        self.nlp = None  # spaCy model
        self.knowledge_base = {}

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Extract knowledge triplets and event structures."""
        await self._load_model()

        chunks = context.get("chunks", [])
        nlp_data = context.layer_outputs.get(ProcessingLayer.PROCESSING, {})
        entities = nlp_data.get("entities", [])

        # Extract knowledge triplets
        triplets = await self._extract_triplets(chunks, entities)

        # Extract event structures
        events = await self._extract_events(chunks, entities)

        # Extract causal relationships
        causal_relations = await self._extract_causal_relations(chunks)

        # Extract temporal sequences
        temporal_sequences = await self._extract_temporal_sequences(chunks)

        # Store in Neo4j
        await self._store_knowledge_graph(document.id, triplets, events)

        return {
            "triplets": triplets,
            "events": events,
            "causal_relations": causal_relations,
            "temporal_sequences": temporal_sequences,
            "knowledge_count": len(triplets) + len(events),
        }

    async def _extract_triplets(self, chunks: List[Chunk], entities: List) -> List[Dict]:
        """Extract subject-predicate-object triplets."""
        triplets = []

        for chunk in chunks:
            doc = self.nlp(chunk.content)

            # Extract dependency-based triplets
            for token in doc:
                if token.dep_ in ["nsubj", "dobj", "attr"]:
                    subject = self._get_entity_or_noun(token.head, entities)
                    predicate = token.head.lemma_
                    object_ = self._get_entity_or_noun(token, entities)

                    if subject and object_:
                        triplet = {
                            "subject": subject,
                            "predicate": predicate,
                            "object": object_,
                            "confidence": 0.8,
                            "source_chunk_id": chunk.id,
                            "relation_type": "kind_of" if predicate == "be" else "related_to"
                        }
                        triplets.append(triplet)

        return self._deduplicate_triplets(triplets)

    async def _extract_events(self, chunks: List[Chunk], entities: List) -> List[Dict]:
        """Extract event structures (who, what, when, where, why)."""
        events = []

        for chunk in chunks:
            doc = self.nlp(chunk.content)

            for sent in doc.sents:
                # Find main verb (event)
                main_verb = self._find_main_verb(sent)
                if not main_verb:
                    continue

                event = {
                    "event_type": main_verb.lemma_,
                    "agent": self._find_role(sent, "agent", entities),
                    "patient": self._find_role(sent, "patient", entities),
                    "time": self._find_temporal(sent),
                    "location": self._find_location(sent, entities),
                    "confidence": 0.75,
                    "source_chunk_id": chunk.id,
                }

                if event["agent"] or event["patient"]:
                    events.append(event)

        return events

    async def _store_knowledge_graph(self, document_id: UUID, triplets: List, events: List):
        """Store extracted knowledge in Neo4j."""
        # This would integrate with knowledge_graph.py
        # CREATE nodes for entities
        # CREATE relationships for triplets
        # CREATE event nodes with properties
        pass
```

### Neo4j Storage Schema

```cypher
// Triplet storage
CREATE (s:Concept {id: $subject_id, name: $subject})
CREATE (o:Concept {id: $object_id, name: $object})
CREATE (s)-[r:RELATION {
  type: $predicate,
  confidence: $confidence,
  source: $document_id,
  extracted_at: datetime()
}]->(o)

// Event storage
CREATE (e:Event {
  id: $event_id,
  type: $event_type,
  time: $time,
  location: $location,
  confidence: $confidence
})
CREATE (agent:Concept)-[:AGENT]->(e)
CREATE (e)-[:PATIENT]->(patient:Concept)
```

### Test Expectations

From `test_processing_stages.py`:
- Extract 5+ triplets from technical content
- Identify subject-predicate-object relationships
- Extract event structures with roles (agent, patient)
- Detect causal relationships ("because", "therefore")
- Extract temporal sequences ("first", "then", "finally")
- Confidence scores between 0.0-1.0

---

## Layer 7: Pattern Recognition

### Purpose
Identify recurring linguistic patterns, argument structures, and domain-specific templates.

### Expected Inputs
- `triplets`: Knowledge triplets from Layer 6
- `events`: Event structures from Layer 6
- `chunks`: Semantic chunks from Layer 3

### Core Processing Steps

```python
class PatternRecognizer(ProcessingStage):
    """Layer 7: Identify recurring patterns and structures."""

    def __init__(self):
        super().__init__("pattern_recognition")
        self.pattern_library = {}
        self.min_pattern_frequency = 2

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Identify patterns in text structure and content."""
        chunks = context.get("chunks", [])
        knowledge_data = context.layer_outputs.get(ProcessingLayer.KNOWLEDGE, {})

        # Linguistic patterns
        linguistic_patterns = await self._find_linguistic_patterns(chunks)

        # Argument patterns
        argument_patterns = await self._find_argument_patterns(
            knowledge_data.get("triplets", [])
        )

        # Narrative structures
        narrative_patterns = await self._find_narrative_structures(chunks)

        # Anomalies
        anomalies = await self._detect_anomalies(chunks, linguistic_patterns)

        return {
            "linguistic_patterns": linguistic_patterns,
            "argument_patterns": argument_patterns,
            "narrative_patterns": narrative_patterns,
            "anomalies": anomalies,
            "pattern_count": len(linguistic_patterns) + len(argument_patterns),
        }

    async def _find_linguistic_patterns(self, chunks: List[Chunk]) -> List[Dict]:
        """Find recurring linguistic patterns (idioms, collocations)."""
        patterns = []
        ngram_freq = {}

        for chunk in chunks:
            # Extract n-grams (2-5 words)
            words = chunk.content.lower().split()
            for n in range(2, 6):
                for i in range(len(words) - n + 1):
                    ngram = tuple(words[i:i+n])
                    ngram_freq[ngram] = ngram_freq.get(ngram, 0) + 1

        # Filter patterns by frequency
        for ngram, freq in ngram_freq.items():
            if freq >= self.min_pattern_frequency:
                patterns.append({
                    "pattern": " ".join(ngram),
                    "frequency": freq,
                    "type": "collocation",
                    "confidence": min(1.0, freq / 10.0),
                })

        return sorted(patterns, key=lambda x: x["frequency"], reverse=True)

    async def _find_argument_patterns(self, triplets: List[Dict]) -> List[Dict]:
        """Find recurring argument structures."""
        argument_patterns = []
        predicate_patterns = {}

        # Group triplets by predicate
        for triplet in triplets:
            predicate = triplet["predicate"]
            pattern_key = (
                self._generalize_concept(triplet["subject"]),
                predicate,
                self._generalize_concept(triplet["object"]),
            )

            if pattern_key not in predicate_patterns:
                predicate_patterns[pattern_key] = {
                    "pattern": pattern_key,
                    "instances": [],
                    "frequency": 0,
                }

            predicate_patterns[pattern_key]["instances"].append(triplet)
            predicate_patterns[pattern_key]["frequency"] += 1

        # Filter by frequency
        for pattern_data in predicate_patterns.values():
            if pattern_data["frequency"] >= self.min_pattern_frequency:
                argument_patterns.append({
                    "pattern_type": "argument",
                    "structure": " -> ".join(str(p) for p in pattern_data["pattern"]),
                    "frequency": pattern_data["frequency"],
                    "confidence": min(1.0, pattern_data["frequency"] / 5.0),
                })

        return argument_patterns
```

### PostgreSQL Storage

```sql
CREATE TABLE pattern_library (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    pattern_type VARCHAR(50), -- linguistic, argument, narrative
    pattern_text TEXT,
    frequency INTEGER,
    confidence DECIMAL(3, 2),
    first_seen TIMESTAMP,
    last_seen TIMESTAMP,
    metadata JSONB
);

CREATE INDEX idx_pattern_type ON pattern_library(pattern_type);
CREATE INDEX idx_pattern_freq ON pattern_library(frequency DESC);
```

### Test Expectations
- Identify 3+ recurring n-gram patterns
- Detect idioms and collocations
- Find argument structures with 2+ occurrences
- Identify narrative patterns (introduction, body, conclusion)
- Flag anomalies (unusual patterns)

---

## Layer 8: Sentiment & Emotion Analysis

### Purpose
Analyze affective dimensions: sentiment, emotion categories, opinion targets, stance.

### Expected Inputs
- `chunks`: Semantic chunks from Layer 3
- `entities`: Named entities from Layer 5

### Core Processing Steps

```python
class SentimentAnalyzer(ProcessingStage):
    """Layer 8: Sentiment and emotion analysis."""

    def __init__(self):
        super().__init__("sentiment_analysis")
        self.sentiment_model = None  # Hugging Face transformer

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Analyze sentiment and emotional dimensions."""
        await self._load_model()

        chunks = context.get("chunks", [])
        entities = context.layer_outputs.get(ProcessingLayer.PROCESSING, {}).get("entities", [])

        # Overall sentiment
        overall_sentiment = await self._analyze_overall_sentiment(chunks)

        # Emotion categories
        emotions = await self._classify_emotions(chunks)

        # Opinion targets
        opinion_targets = await self._extract_opinion_targets(chunks, entities)

        # Stance detection
        stances = await self._detect_stance(chunks, entities)

        return {
            "overall_sentiment": overall_sentiment,
            "emotions": emotions,
            "opinion_targets": opinion_targets,
            "stances": stances,
            "sentiment_score": overall_sentiment["score"],
        }

    async def _analyze_overall_sentiment(self, chunks: List[Chunk]) -> Dict:
        """Analyze document-level sentiment."""
        from transformers import pipeline

        # Use pre-trained sentiment model
        classifier = pipeline("sentiment-analysis", model="distilbert-base-uncased-finetuned-sst-2-english")

        sentiments = []
        for chunk in chunks:
            result = classifier(chunk.content[:512])[0]  # Truncate to model limit
            sentiments.append({
                "label": result["label"],
                "score": result["score"],
            })

        # Aggregate sentiment
        positive_count = sum(1 for s in sentiments if s["label"] == "POSITIVE")
        negative_count = len(sentiments) - positive_count
        avg_score = sum(s["score"] for s in sentiments) / max(1, len(sentiments))

        return {
            "polarity": "positive" if positive_count > negative_count else "negative",
            "score": avg_score,
            "confidence": avg_score,
            "positive_chunks": positive_count,
            "negative_chunks": negative_count,
        }

    async def _classify_emotions(self, chunks: List[Chunk]) -> List[Dict]:
        """Classify emotion categories (joy, anger, fear, etc.)."""
        from transformers import pipeline

        # Use emotion classification model
        classifier = pipeline("text-classification", model="j-hartmann/emotion-english-distilroberta-base")

        emotions = []
        for chunk in chunks:
            result = classifier(chunk.content[:512])[0]
            emotions.append({
                "emotion": result["label"],
                "intensity": result["score"],
                "chunk_id": chunk.id,
            })

        # Aggregate by emotion type
        emotion_summary = {}
        for emotion in emotions:
            emotion_type = emotion["emotion"]
            if emotion_type not in emotion_summary:
                emotion_summary[emotion_type] = {
                    "emotion": emotion_type,
                    "average_intensity": 0.0,
                    "occurrences": 0,
                }

            emotion_summary[emotion_type]["average_intensity"] += emotion["intensity"]
            emotion_summary[emotion_type]["occurrences"] += 1

        # Finalize averages
        for emotion_data in emotion_summary.values():
            emotion_data["average_intensity"] /= emotion_data["occurrences"]

        return list(emotion_summary.values())
```

### PostgreSQL Storage

```sql
CREATE TABLE sentiment_analysis (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    chunk_id UUID REFERENCES chunks(id),
    sentiment_polarity VARCHAR(20), -- positive, negative, neutral
    sentiment_score DECIMAL(3, 2),
    emotion_category VARCHAR(50),
    emotion_intensity DECIMAL(3, 2),
    opinion_target TEXT,
    stance VARCHAR(20), -- support, oppose, neutral
    confidence DECIMAL(3, 2),
    analyzed_at TIMESTAMP DEFAULT NOW()
);
```

### Test Expectations
- Overall sentiment classification (positive/negative/neutral)
- Emotion categories (joy, anger, fear, sadness, surprise, disgust)
- Intensity scores 0.0-1.0
- Opinion targets extracted from entities
- Stance detection relative to topics

---

## Layer 9: Contextual Embedding

### Purpose
Generate dense vector representations at word, sentence, paragraph, and document levels.

### Expected Inputs
- `chunks`: Semantic chunks from Layer 3
- `normalized_text`: Cleaned text from Layer 2

### Core Processing Steps

```python
class ContextualEmbedder(ProcessingStage):
    """Layer 9: Generate contextual embeddings."""

    def __init__(self):
        super().__init__("contextual_embedding")
        self.embedding_model = None  # SentenceTransformer

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Generate multi-level embeddings."""
        await self._load_model()

        chunks = context.get("chunks", [])
        normalized_text = context.layer_outputs.get(ProcessingLayer.EXTRACTION, {}).get("normalized_content", "")

        # Word embeddings (context-aware)
        word_embeddings = await self._generate_word_embeddings(normalized_text)

        # Sentence embeddings
        sentence_embeddings = await self._generate_sentence_embeddings(normalized_text)

        # Chunk embeddings
        chunk_embeddings = await self._generate_chunk_embeddings(chunks)

        # Document embedding
        document_embedding = await self._generate_document_embedding(normalized_text)

        # Store in Qdrant
        await self._store_in_qdrant(document.id, chunk_embeddings, document_embedding)

        return {
            "word_embeddings": word_embeddings[:100],  # Sample for context
            "sentence_embeddings": sentence_embeddings[:50],
            "chunk_embeddings": chunk_embeddings,
            "document_embedding": document_embedding,
            "embedding_dimensions": len(document_embedding),
        }

    async def _load_model(self):
        """Load SentenceTransformer model."""
        if self.model is None:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer(self.ai_settings.embedding_model)

    async def _generate_chunk_embeddings(self, chunks: List[Chunk]) -> List[Dict]:
        """Generate embeddings for each chunk."""
        chunk_texts = [chunk.content for chunk in chunks]
        embeddings = self.model.encode(chunk_texts, show_progress_bar=False)

        chunk_embeddings = []
        for chunk, embedding in zip(chunks, embeddings):
            chunk_embeddings.append({
                "chunk_id": chunk.id,
                "embedding": embedding.tolist(),
                "dimension": len(embedding),
            })

        return chunk_embeddings

    async def _store_in_qdrant(self, document_id: UUID, chunk_embeddings: List, document_embedding: List):
        """Store embeddings in Qdrant vector database."""
        # Integration with Qdrant client
        # Would create collection if not exists
        # Would upsert vectors with metadata
        pass
```

### Qdrant Storage

```python
from qdrant_client import QdrantClient
from qdrant_client.models import Distance, VectorParams, PointStruct

# Initialize collection
client.create_collection(
    collection_name="document_embeddings",
    vectors_config=VectorParams(size=384, distance=Distance.COSINE),
)

# Store chunk embeddings
points = [
    PointStruct(
        id=str(chunk["chunk_id"]),
        vector=chunk["embedding"],
        payload={
            "document_id": str(document_id),
            "chunk_index": i,
            "content_preview": chunks[i].content[:200],
        }
    )
    for i, chunk in enumerate(chunk_embeddings)
]

client.upsert(collection_name="document_embeddings", points=points)
```

### Test Expectations
- Generate embeddings for all chunks
- Document embedding as average of chunk embeddings
- Embedding dimension matches model (e.g., 384 for MiniLM)
- Store in Qdrant with proper metadata
- Support semantic similarity search

---

## Layer 10: Topic Modeling

### Purpose
Discover latent themes and topic distributions across the document.

### Expected Inputs
- `chunks`: Semantic chunks from Layer 3
- `chunk_embeddings`: From Layer 9

### Core Processing Steps

```python
class TopicModeler(ProcessingStage):
    """Layer 10: Discover topics and themes."""

    def __init__(self):
        super().__init__("topic_modeling")
        self.num_topics = 5  # Configurable

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Extract topics using LDA or BERTopic."""
        chunks = context.get("chunks", [])
        chunk_embeddings = context.layer_outputs.get(ProcessingLayer.EMBEDDING, {}).get("chunk_embeddings", [])

        # Extract topics using BERTopic (more accurate than LDA)
        topics = await self._extract_topics_bertopic(chunks, chunk_embeddings)

        # Topic distributions
        topic_distributions = await self._calculate_topic_distributions(chunks, topics)

        # Key terms per topic
        key_terms = await self._extract_key_terms(topics)

        return {
            "topics": topics,
            "topic_distributions": topic_distributions,
            "key_terms": key_terms,
            "num_topics": len(topics),
        }

    async def _extract_topics_bertopic(self, chunks: List[Chunk], embeddings: List) -> List[Dict]:
        """Extract topics using BERTopic."""
        from bertopic import BERTopic

        # Prepare data
        documents = [chunk.content for chunk in chunks]
        embedding_array = np.array([emb["embedding"] for emb in embeddings])

        # Fit BERTopic model
        topic_model = BERTopic(nr_topics=self.num_topics, min_topic_size=2)
        topics_array, _ = topic_model.fit_transform(documents, embeddings=embedding_array)

        # Extract topic info
        topics = []
        for topic_id in set(topics_array):
            if topic_id == -1:  # Outlier topic
                continue

            topic_info = topic_model.get_topic(topic_id)
            topics.append({
                "topic_id": topic_id,
                "name": f"Topic {topic_id}",
                "keywords": [word for word, _ in topic_info[:10]],
                "representative_docs": topic_model.get_representative_docs(topic_id)[:3],
            })

        return topics
```

### PostgreSQL Storage

```sql
CREATE TABLE document_topics (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    topic_id INTEGER,
    topic_name VARCHAR(255),
    probability DECIMAL(3, 2),
    keywords TEXT[],
    representative_chunks UUID[],
    created_at TIMESTAMP DEFAULT NOW()
);
```

### Test Expectations
- Identify 3-10 main topics
- Topic distributions sum to 1.0
- Key terms extracted for each topic
- Representative documents/chunks identified

---

## Layer 11: Summarization & Abstraction

### Purpose
Create condensed representations at multiple levels (extractive and abstractive).

### Expected Inputs
- `chunks`: Semantic chunks from Layer 3
- `topics`: Topics from Layer 10

### Core Processing Steps

```python
class SummarizationEngine(ProcessingStage):
    """Layer 11: Generate summaries and abstractions."""

    def __init__(self):
        super().__init__("summarization")
        self.summarization_model = None

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Generate multi-level summaries."""
        await self._load_model()

        chunks = context.get("chunks", [])
        topics = context.layer_outputs.get(ProcessingLayer.TOPICS, {}).get("topics", [])

        # Extractive summary (key sentences)
        extractive_summary = await self._extract_key_sentences(chunks)

        # Abstractive summary (AI-generated)
        abstractive_summary = await self._generate_abstractive_summary(chunks)

        # Bullet points
        bullet_points = await self._generate_bullet_points(topics)

        # Keywords
        keywords = await self._extract_keywords(chunks)

        return {
            "extractive_summary": extractive_summary,
            "abstractive_summary": abstractive_summary,
            "bullet_points": bullet_points,
            "keywords": keywords,
            "summary_length": len(abstractive_summary.split()),
        }

    async def _generate_abstractive_summary(self, chunks: List[Chunk]) -> str:
        """Generate AI-powered abstractive summary."""
        from transformers import pipeline

        # Use summarization model
        summarizer = pipeline("summarization", model="facebook/bart-large-cnn")

        # Combine chunks (respecting model limits)
        full_text = " ".join(chunk.content for chunk in chunks)
        max_input_length = 1024
        text_to_summarize = full_text[:max_input_length]

        # Generate summary
        summary = summarizer(
            text_to_summarize,
            max_length=150,
            min_length=50,
            do_sample=False
        )[0]["summary_text"]

        return summary
```

### PostgreSQL Storage

```sql
CREATE TABLE document_summaries (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    summary_type VARCHAR(50), -- extractive, abstractive, bullets
    summary_text TEXT,
    summary_length INTEGER,
    compression_ratio DECIMAL(4, 2),
    generated_at TIMESTAMP DEFAULT NOW()
);
```

### Test Expectations
- Extractive: 3-5 key sentences
- Abstractive: 50-150 word summary
- Bullet points: 3-7 main points
- Keywords: 5-15 important terms
- Compression ratio: 5-20% of original

---

## Layer 12: Neural Pathway Formation

### Purpose
Create biological-inspired memory structures with synaptic weights and decay mechanisms.

### Integration with Neural Engine

This layer directly integrates with `neural_engine.py`:

```python
class NeuralPathwayFormer(ProcessingStage):
    """Layer 12: Create neural pathways with decay."""

    def __init__(self, neural_engine: NeuralEngine):
        super().__init__("neural_pathway_formation")
        self.neural_engine = neural_engine

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Create neural pathways between concepts."""
        # Get concepts and relationships
        knowledge_data = context.layer_outputs.get(ProcessingLayer.KNOWLEDGE, {})
        triplets = knowledge_data.get("triplets", [])

        # Create neural pathways using M2 pipeline
        processing_context = await self.neural_engine.process_content(
            content=document.content or "",
            metadata={"document_id": str(document.id)}
        )

        # Extract neural pathways
        neural_pathways = processing_context.neural_pathways

        # Apply decay mechanisms
        for pathway in neural_pathways:
            pathway.decay_rate = self._calculate_decay_rate(pathway)

        # Store in Neo4j with decay metadata
        await self._store_pathways_with_decay(document.id, neural_pathways)

        return {
            "pathways_created": len(neural_pathways),
            "avg_strength": sum(p.strength for p in neural_pathways) / max(1, len(neural_pathways)),
            "relation_types": list(set(p.relation_type.value for p in neural_pathways)),
        }

    def _calculate_decay_rate(self, pathway: NeuralPathway) -> float:
        """Calculate decay rate based on confidence and complexity."""
        # Base decay rate
        base_rate = 0.01  # 1% per day

        # Adjust by confidence (higher confidence = slower decay)
        confidence_factor = 1.0 - (pathway.confidence * 0.5)

        # Adjust by relation type (structural relations decay slower)
        type_factors = {
            RelationType.KIND_OF: 0.5,      # Taxonomic - slower decay
            RelationType.PART_OF: 0.6,      # Compositional - slower decay
            RelationType.CO_OCCURS_WITH: 1.5,  # Statistical - faster decay
        }
        type_factor = type_factors.get(pathway.relation_type, 1.0)

        return base_rate * confidence_factor * type_factor
```

### Neo4j Storage with Decay

```cypher
CREATE (source:Concept {id: $source_id})
CREATE (target:Concept {id: $target_id})
CREATE (source)-[pathway:NEURAL_PATHWAY {
  relation_type: $relation_type,
  strength: $strength,
  decay_rate: $decay_rate,
  last_activation: datetime(),
  activation_count: 0,
  confidence: $confidence,
  created_at: datetime(),
  source_document: $document_id
}]->(target)
```

### Test Expectations
- Create pathways for all relationships
- Assign synaptic weights (strength 0.0-1.0)
- Set decay parameters based on relation type
- Track activation patterns
- Support consolidation (strengthen frequently used pathways)

---

## Layer 13: Hierarchical Categorization

### Purpose
Organize content into taxonomic structures with inheritance relationships.

### Expected Inputs
- `topics`: Topics from Layer 10
- `concepts`: Concepts from Layer 6

### Core Processing Steps

```python
class HierarchicalCategorizer(ProcessingStage):
    """Layer 13: Build hierarchical taxonomy."""

    def __init__(self):
        super().__init__("hierarchical_categorization")
        self.taxonomy_levels = ["domain", "field", "topic", "subtopic"]

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Build hierarchical category structure."""
        topics = context.layer_outputs.get(ProcessingLayer.TOPICS, {}).get("topics", [])
        concepts = context.layer_outputs.get(ProcessingLayer.KNOWLEDGE, {}).get("concepts", [])

        # Build taxonomy tree
        taxonomy = await self._build_taxonomy(topics, concepts)

        # Assign categories
        categories = await self._assign_categories(document, taxonomy)

        # Find similarity clusters
        clusters = await self._find_similarity_clusters(concepts)

        # Identify prototype examples
        prototypes = await self._identify_prototypes(clusters)

        return {
            "taxonomy": taxonomy,
            "categories": categories,
            "clusters": clusters,
            "prototypes": prototypes,
            "hierarchy_depth": self._calculate_max_depth(taxonomy),
        }

    async def _build_taxonomy(self, topics: List, concepts: List) -> Dict:
        """Build hierarchical taxonomy from topics and concepts."""
        taxonomy = {
            "root": {
                "name": "All Topics",
                "level": 0,
                "children": []
            }
        }

        # Create top-level categories from topics
        for topic in topics:
            topic_node = {
                "name": topic.get("name", f"Topic {topic['topic_id']}"),
                "level": 1,
                "keywords": topic.get("keywords", []),
                "children": []
            }

            # Add sub-categories from related concepts
            related_concepts = self._find_related_concepts(topic, concepts)
            for concept in related_concepts:
                concept_node = {
                    "name": concept["name"],
                    "level": 2,
                    "children": []
                }
                topic_node["children"].append(concept_node)

            taxonomy["root"]["children"].append(topic_node)

        return taxonomy
```

### Neo4j Storage

```cypher
CREATE (root:TaxonomyNode {
  id: $root_id,
  name: "All Topics",
  level: 0
})

CREATE (domain:TaxonomyNode {id: $domain_id, name: $domain_name, level: 1})
CREATE (field:TaxonomyNode {id: $field_id, name: $field_name, level: 2})
CREATE (topic:TaxonomyNode {id: $topic_id, name: $topic_name, level: 3})

CREATE (root)-[:PARENT_OF]->(domain)
CREATE (domain)-[:PARENT_OF]->(field)
CREATE (field)-[:PARENT_OF]->(topic)
```

### Test Expectations
- Build 3-5 level deep taxonomy
- Assign documents to multiple categories
- Create similarity clusters
- Identify prototype examples per category
- Support feature inheritance

---

## Layer 14: Relational Mapping

### Purpose
Build comprehensive relationship network across all extracted entities and concepts.

### Expected Inputs
- All previous layer outputs
- `neural_pathways`: From Layer 12

### Core Processing Steps

```python
class RelationalMapper(ProcessingStage):
    """Layer 14: Build comprehensive relationship network."""

    def __init__(self):
        super().__init__("relational_mapping")
        self.relation_types = [rt.value for rt in RelationType]

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Build multi-relational graph."""
        # Gather all entities and concepts
        entities = context.layer_outputs.get(ProcessingLayer.PROCESSING, {}).get("entities", [])
        triplets = context.layer_outputs.get(ProcessingLayer.KNOWLEDGE, {}).get("triplets", [])
        neural_pathways = context.layer_outputs.get(ProcessingLayer.NEURAL, {}).get("neural_pathways", [])

        # Create entity-to-entity relationships
        entity_relations = await self._map_entity_relations(entities, triplets)

        # Create concept-to-concept mappings
        concept_mappings = await self._map_concept_relations(triplets)

        # Detect contradictions
        contradictions = await self._detect_contradictions(triplets)

        # Build implication chains
        implication_chains = await self._build_implication_chains(triplets)

        # Store in Neo4j
        await self._store_complete_graph(document.id, entity_relations, concept_mappings)

        return {
            "entity_relations": entity_relations,
            "concept_mappings": concept_mappings,
            "contradictions": contradictions,
            "implication_chains": implication_chains,
            "total_relations": len(entity_relations) + len(concept_mappings),
        }
```

### Neo4j Storage (Complete Graph)

```cypher
// Multi-relational graph with 11 relationship types
MATCH (s:Concept), (t:Concept)
WHERE s.id = $source_id AND t.id = $target_id

CREATE (s)-[r:RELATION {
  type: $relation_type,  // One of 11 types from RelationType
  confidence: $confidence,
  provenance: $provenance,
  created_at: datetime(),
  document_id: $document_id
}]->(t)

// Contradiction detection
MATCH (c1:Concept)-[r1:SUPPORTS]->(prop:Concept)
MATCH (c2:Concept)-[r2:CONTRADICTS]->(prop)
CREATE (c1)-[:CONFLICTS_WITH {reason: $reason}]->(c2)
```

### Test Expectations
- Map all entity-to-entity relationships
- Create concept-to-concept mappings
- Detect analogical relationships
- Find contradictions
- Build implication chains
- Support associative networks

---

## Layer 15: Quality & Confidence Assessment

### Purpose
Evaluate extraction quality and reliability across all layers.

### Expected Inputs
- All layer outputs
- Original document metadata

### Core Processing Steps

```python
class QualityAssessor(ProcessingStage):
    """Layer 15: Assess overall quality and confidence."""

    def __init__(self):
        super().__init__("quality_assessment")

    async def process(self, document: Document, context: Dict[str, Any]) -> Dict[str, Any]:
        """Comprehensive quality assessment."""
        # Confidence scores per extraction
        layer_confidence = await self._assess_layer_confidence(context)

        # Source reliability
        source_reliability = await self._assess_source_reliability(document)

        # Consistency checks
        consistency_checks = await self._perform_consistency_checks(context)

        # Contradiction flags
        contradictions = context.layer_outputs.get(ProcessingLayer.RELATIONS, {}).get("contradictions", [])

        # Uncertainty markers
        uncertainty_markers = await self._identify_uncertainty_markers(context)

        # Overall quality score
        overall_quality = await self._calculate_overall_quality(
            layer_confidence, source_reliability, consistency_checks
        )

        return {
            "overall_quality_score": overall_quality,
            "layer_confidence": layer_confidence,
            "source_reliability": source_reliability,
            "consistency_checks": consistency_checks,
            "contradiction_count": len(contradictions),
            "uncertainty_markers": uncertainty_markers,
            "quality_level": self._determine_quality_level(overall_quality),
        }

    async def _assess_layer_confidence(self, context: Dict) -> Dict:
        """Assess confidence for each processing layer."""
        layer_confidence = {}

        for layer, data in context.layer_outputs.items():
            # Calculate confidence based on layer-specific metrics
            if "confidence" in data:
                layer_confidence[layer.name] = data["confidence"]
            elif "entities" in data:
                # Average entity confidence
                entities = data["entities"]
                avg_conf = sum(e.get("confidence", 0.5) for e in entities) / max(1, len(entities))
                layer_confidence[layer.name] = avg_conf
            else:
                # Default confidence
                layer_confidence[layer.name] = 0.7

        return layer_confidence

    async def _perform_consistency_checks(self, context: Dict) -> List[Dict]:
        """Check for inconsistencies across layers."""
        checks = []

        # Check 1: Entity count consistency
        entities_layer5 = context.layer_outputs.get(ProcessingLayer.PROCESSING, {}).get("entities", [])
        triplets_layer6 = context.layer_outputs.get(ProcessingLayer.KNOWLEDGE, {}).get("triplets", [])

        entity_names = set(e.get("name", "") for e in entities_layer5)
        triplet_entities = set()
        for triplet in triplets_layer6:
            triplet_entities.add(triplet["subject"])
            triplet_entities.add(triplet["object"])

        overlap = len(entity_names.intersection(triplet_entities))
        consistency_ratio = overlap / max(1, len(entity_names))

        checks.append({
            "check": "entity_triplet_consistency",
            "passed": consistency_ratio > 0.5,
            "score": consistency_ratio,
            "message": f"{overlap}/{len(entity_names)} entities appear in triplets"
        })

        return checks
```

### PostgreSQL Storage

```sql
CREATE TABLE quality_assessments (
    id UUID PRIMARY KEY,
    document_id UUID REFERENCES documents(id),
    overall_quality_score DECIMAL(3, 2),
    quality_level VARCHAR(20), -- excellent, good, average, poor
    layer_confidence JSONB, -- Confidence per layer
    source_reliability_score DECIMAL(3, 2),
    consistency_checks JSONB, -- Array of check results
    contradiction_count INTEGER,
    uncertainty_markers TEXT[],
    assessed_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_quality_level ON quality_assessments(quality_level);
```

### Test Expectations
- Overall quality score 0.0-1.0
- Quality level (excellent/good/average/poor)
- Confidence scores for each layer
- Consistency validation across layers
- Contradiction detection and flagging
- Uncertainty identification

---

## Implementation Order & Dependencies

### Phase 1: Foundation (Layers 6-7)
**Priority**: HIGH
**Dependencies**: Layers 1-5 complete

1. **Layer 6: Knowledge Extraction**
   - Implement triplet extraction
   - Add event structure detection
   - Integrate with Neo4j storage
   - Create tests

2. **Layer 7: Pattern Recognition**
   - Implement n-gram pattern detection
   - Add argument pattern extraction
   - Create pattern library storage
   - Create tests

### Phase 2: Semantic Analysis (Layers 8-9)
**Priority**: HIGH
**Dependencies**: Layers 1-7 complete

3. **Layer 8: Sentiment Analysis**
   - Integrate Hugging Face transformers
   - Implement emotion classification
   - Add opinion target extraction
   - Create tests

4. **Layer 9: Contextual Embedding**
   - Integrate SentenceTransformer
   - Generate multi-level embeddings
   - Integrate with Qdrant storage
   - Create tests

### Phase 3: Topic & Summarization (Layers 10-11)
**Priority**: MEDIUM
**Dependencies**: Layers 1-9 complete

5. **Layer 10: Topic Modeling**
   - Integrate BERTopic
   - Implement topic extraction
   - Add topic distribution calculation
   - Create tests

6. **Layer 11: Summarization**
   - Implement extractive summarization
   - Add abstractive summarization (BART)
   - Generate bullet points
   - Create tests

### Phase 4: Neural & Relational (Layers 12-14)
**Priority**: HIGH (Core Synapse feature)
**Dependencies**: Layers 1-11 complete, Neural Engine ready

7. **Layer 12: Neural Pathway Formation**
   - Integrate with neural_engine.py
   - Implement decay mechanisms
   - Add consolidation logic
   - Create tests

8. **Layer 13: Hierarchical Categorization**
   - Build taxonomy from topics
   - Implement category assignment
   - Add similarity clustering
   - Create tests

9. **Layer 14: Relational Mapping**
   - Implement complete graph construction
   - Add contradiction detection
   - Build implication chains
   - Create tests

### Phase 5: Quality Validation (Layer 15)
**Priority**: MEDIUM
**Dependencies**: All layers 1-14 complete

10. **Layer 15: Quality Assessment**
    - Implement layer confidence scoring
    - Add consistency validation
    - Create comprehensive quality checks
    - Create tests

---

## Integration with Cognee

Cognee integration (`cognee_processor.py`) provides AI-powered enhancement for several layers:

### Layer 6: Knowledge Extraction
```python
# Use Cognee for advanced knowledge synthesis
cognee_insights = await cognee_processor.process_document(document)
knowledge_data["ai_insights"] = cognee_insights["insights"]
knowledge_data["ai_concepts"] = cognee_insights["concepts"]
knowledge_data["ai_relationships"] = cognee_insights["relationships"]
```

### Layer 11: Summarization
```python
# Use Cognee for intelligent summarization
cognee_questions = await cognee_processor.generate_questions(document)
summary_data["suggested_questions"] = cognee_questions
```

### Layer 14: Relational Mapping
```python
# Use Cognee for knowledge synthesis
concept_names = [c["name"] for c in concepts]
cognee_synthesis = await cognee_processor.synthesize_knowledge(
    concepts=concept_names,
    context=document.title
)
relational_data["ai_synthesis"] = cognee_synthesis["synthesis"]
```

---

## Testing Strategy

### Unit Tests (Per Layer)

Each layer should have comprehensive unit tests:

```python
class TestKnowledgeExtractor:
    """Test Layer 6: Knowledge extraction."""

    @pytest.mark.asyncio
    async def test_triplet_extraction(self):
        """Test extraction of subject-predicate-object triplets."""
        extractor = KnowledgeExtractor()
        content = "Python is a programming language. Python enables data science."
        document = Document(content=content, title="Test")

        result = await extractor.process(document, {"chunks": [...]})

        assert "triplets" in result
        assert len(result["triplets"]) > 0

        # Check triplet structure
        triplet = result["triplets"][0]
        assert "subject" in triplet
        assert "predicate" in triplet
        assert "object" in triplet
        assert "confidence" in triplet
        assert 0.0 <= triplet["confidence"] <= 1.0
```

### Integration Tests

Test layer interactions and data flow:

```python
@pytest.mark.asyncio
async def test_layer_6_to_12_integration():
    """Test knowledge extraction flows to neural pathway formation."""
    # Layer 6: Extract knowledge
    knowledge_result = await knowledge_extractor.process(document, context)

    # Layer 12: Create neural pathways from knowledge
    neural_result = await neural_pathway_former.process(document, context)

    # Verify pathways created from triplets
    assert neural_result["pathways_created"] > 0
    assert len(neural_result["relation_types"]) > 0
```

### Performance Tests

Ensure layers meet performance targets:

```python
@pytest.mark.asyncio
async def test_layer_performance():
    """Test layer processing performance."""
    import time

    start_time = time.time()
    result = await layer.process(large_document, context)
    end_time = time.time()

    processing_time = end_time - start_time

    # Should process in < 5 seconds per layer
    assert processing_time < 5.0
```

---

## Configuration

### Processing Settings

Add layer-specific settings to `config/settings.py`:

```python
class ProcessingSettings(BaseSettings):
    # Existing settings...

    # Layer 6: Knowledge Extraction
    knowledge_extraction_enabled: bool = True
    min_triplet_confidence: float = 0.6

    # Layer 7: Pattern Recognition
    pattern_recognition_enabled: bool = True
    min_pattern_frequency: int = 2

    # Layer 8: Sentiment Analysis
    sentiment_analysis_enabled: bool = True
    sentiment_model: str = "distilbert-base-uncased-finetuned-sst-2-english"
    emotion_model: str = "j-hartmann/emotion-english-distilroberta-base"

    # Layer 9: Contextual Embedding
    contextual_embedding_enabled: bool = True
    embedding_model: str = "all-MiniLM-L6-v2"
    embedding_dimension: int = 384

    # Layer 10: Topic Modeling
    topic_modeling_enabled: bool = True
    num_topics: int = 5
    min_topic_size: int = 2

    # Layer 11: Summarization
    summarization_enabled: bool = True
    summarization_model: str = "facebook/bart-large-cnn"
    max_summary_length: int = 150

    # Layer 12: Neural Pathways
    neural_pathways_enabled: bool = True
    pathway_decay_rate: float = 0.01
    max_pathways_per_concept: int = 50

    # Layer 13: Hierarchical Categorization
    hierarchical_categorization_enabled: bool = True
    max_taxonomy_depth: int = 5

    # Layer 14: Relational Mapping
    relational_mapping_enabled: bool = True
    detect_contradictions: bool = True

    # Layer 15: Quality Assessment
    quality_assessment_enabled: bool = True
    min_quality_threshold: float = 0.5
```

---

## Next Steps for Implementation

### Immediate Actions

1. **Create layer stub files** in `src/cortex/services/`
   - `knowledge_extractor.py`
   - `pattern_recognizer.py`
   - `sentiment_analyzer.py`
   - `contextual_embedder.py`
   - `topic_modeler.py`
   - `summarization_engine.py`
   - `neural_pathway_former.py`
   - `hierarchical_categorizer.py`
   - `relational_mapper.py`
   - `quality_assessor.py`

2. **Update ProcessingPipeline** in `processor.py`
   - Import all new stages
   - Add to self.stages list
   - Configure enable/disable per settings

3. **Create test files** in `tests/unit/`
   - One test file per layer
   - Follow existing test patterns
   - Add integration tests

4. **Install required dependencies**
   ```bash
   pip install transformers bertopic sentence-transformers
   ```

5. **Database schema updates**
   - Add tables for patterns, topics, summaries
   - Create indexes for performance
   - Add quality assessment tables

### Recommended Implementation Order

**Week 1**: Layers 6-7 (Knowledge & Patterns)
**Week 2**: Layers 8-9 (Sentiment & Embeddings)
**Week 3**: Layers 10-11 (Topics & Summaries)
**Week 4**: Layers 12-14 (Neural & Relations)
**Week 5**: Layer 15 + Integration Testing
**Week 6**: Performance Optimization & Documentation

---

## Success Criteria

### Functional Requirements
- ✅ All 15 layers implemented
- ✅ Each layer has 80%+ test coverage
- ✅ Integration with Neo4j, PostgreSQL, Qdrant
- ✅ Neural pathway decay mechanisms working
- ✅ Quality assessment validates all extractions

### Performance Requirements
- ✅ <30s total pipeline for 10-page documents
- ✅ <5s per layer processing time
- ✅ Memory usage <50MB increase per document
- ✅ Support 1000+ concurrent neural pathways

### Quality Requirements
- ✅ 80%+ extraction accuracy
- ✅ 90%+ confidence on high-quality sources
- ✅ Proper error handling and graceful degradation
- ✅ Comprehensive logging and monitoring

---

**End of Implementation Guide**

This blueprint provides complete specifications for implementing the missing 10 processing layers. Each layer integrates with the existing foundation and the neural pathway system, maintaining consistency with the project's biological-inspired architecture.
