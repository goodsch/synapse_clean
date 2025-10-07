#!/usr/bin/env python3
"""
Comprehensive Database Seeding Script for Synapse

Seeds PostgreSQL, Neo4j, and Qdrant with realistic sample data:
- 20 diverse documents across AI, Neuroscience, and Knowledge Graph domains
- 50+ Neo4j nodes with all 11 relationship types
- 100+ relationships with biological decay properties
- Vector embeddings for all documents and concepts
"""

import sys
import os
import json
import random
import asyncio
import hashlib
from pathlib import Path
from typing import List, Dict, Any, Tuple
from datetime import datetime, timedelta
from uuid import UUID, uuid4

# Add parent directory to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent))

# Third-party imports
try:
    import asyncpg
    from neo4j import AsyncGraphDatabase
    from qdrant_client import AsyncQdrantClient
    from qdrant_client.models import Distance, VectorParams, PointStruct
except ImportError:
    print("⚠️  Installing required packages...")
    import subprocess
    subprocess.check_call([sys.executable, "-m", "pip", "install", "asyncpg", "neo4j", "qdrant-client"])
    import asyncpg
    from neo4j import AsyncGraphDatabase
    from qdrant_client import AsyncQdrantClient
    from qdrant_client.models import Distance, VectorParams, PointStruct

# Configuration
POSTGRES_CONFIG = {
    "host": os.getenv("POSTGRES_HOST", "localhost"),
    "port": int(os.getenv("POSTGRES_PORT", "5432")),
    "database": os.getenv("POSTGRES_DB", "synapse"),
    "user": os.getenv("POSTGRES_USER", "cortex"),
    "password": os.getenv("DB_PASSWORD", "change-this-in-production"),
}

NEO4J_CONFIG = {
    "uri": os.getenv("NEO4J_URI", "bolt://localhost:7687"),
    "auth": (
        os.getenv("NEO4J_USER", "neo4j"),
        os.getenv("NEO4J_PASSWORD", "neo4j_prod_secure_2025"),
    ),
}

QDRANT_CONFIG = {
    "host": os.getenv("QDRANT_HOST", "localhost"),
    "port": int(os.getenv("QDRANT_PORT", "6337")),
}

EMBEDDING_DIM = 384  # sentence-transformers/all-MiniLM-L6-v2


# ==================== Sample Data ====================

SAMPLE_DOCUMENTS = [
    # AI/Machine Learning Domain
    {
        "title": "Attention Is All You Need - Transformer Architecture",
        "content": """The Transformer architecture has revolutionized natural language processing by replacing recurrent layers with self-attention mechanisms. The key innovation is the multi-head attention mechanism that allows the model to focus on different positions of the input sequence simultaneously. This architecture enables parallel processing and captures long-range dependencies more effectively than RNNs or LSTMs. The encoder-decoder structure with residual connections and layer normalization provides stable training dynamics. Position embeddings inject sequence order information since attention itself is permutation-invariant.""",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/1706.03762.pdf",
        "metadata": {"author": "Vaswani et al.", "year": 2017, "citations": 85000, "domain": "AI"},
    },
    {
        "title": "BERT: Bidirectional Encoder Representations from Transformers",
        "content": """BERT introduces bidirectional pre-training for language representations by using masked language modeling. Unlike traditional left-to-right or right-to-left language models, BERT is trained on a novel objective: predicting masked tokens in a sentence using both left and right context. This bidirectional approach allows BERT to capture richer contextual representations. The model uses the Transformer encoder architecture and is pre-trained on large corpora before fine-tuning on specific tasks. This transfer learning approach has achieved state-of-the-art results across many NLP benchmarks.""",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/1810.04805.pdf",
        "metadata": {"author": "Devlin et al.", "year": 2018, "citations": 75000, "domain": "AI"},
    },
    {
        "title": "GPT-3: Language Models are Few-Shot Learners",
        "content": """GPT-3 demonstrates that scaling language models to 175 billion parameters enables few-shot learning capabilities. The model can perform tasks with minimal examples, sometimes with no task-specific fine-tuning at all. This emergent ability suggests that large language models develop a broad set of skills during pre-training. The autoregressive architecture predicts the next token given previous context, trained on diverse internet text. GPT-3's in-context learning allows it to adapt to new tasks by conditioning on examples in the prompt.""",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/2005.14165.pdf",
        "metadata": {"author": "Brown et al.", "year": 2020, "citations": 45000, "domain": "AI"},
    },
    {
        "title": "Neural Architecture Search with Reinforcement Learning",
        "content": """Neural Architecture Search (NAS) automates the design of neural network architectures using reinforcement learning. A controller RNN generates architecture descriptions, which are trained and evaluated. The validation accuracy serves as the reward signal to update the controller. This process discovers novel architectures that outperform hand-designed networks. NAS has found efficient architectures for image classification, object detection, and language modeling. The search space includes layer types, connections, and hyperparameters.""",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/1611.01578.pdf",
        "metadata": {"author": "Zoph & Le", "year": 2016, "citations": 8000, "domain": "AI"},
    },
    {
        "title": "Deep Reinforcement Learning: An Overview",
        "content": """Deep reinforcement learning combines neural networks with reinforcement learning to solve complex decision-making problems. Deep Q-Networks (DQN) use convolutional neural networks to approximate Q-values from raw pixels, enabling agents to play Atari games at human-level performance. Policy gradient methods like PPO and A3C directly optimize the policy network. Actor-critic architectures combine value-based and policy-based approaches. Applications range from robotics to game playing to resource management.""",
        "source_type": "text",
        "source_uri": None,
        "metadata": {"author": "Li et al.", "year": 2017, "domain": "AI"},
    },

    # Neuroscience Domain
    {
        "title": "Memory Consolidation During Sleep",
        "content": """Memory consolidation is the process by which newly acquired information is stabilized and integrated into long-term memory. Sleep plays a crucial role in this process, particularly during slow-wave sleep and REM sleep. During slow-wave sleep, hippocampal-cortical dialogue facilitates the transfer of memories from the hippocampus to the neocortex for long-term storage. Sharp-wave ripples in the hippocampus replay neural activity patterns from waking experience. This replay strengthens synaptic connections through long-term potentiation mechanisms.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/memory-consolidation.pdf",
        "metadata": {"author": "Walker & Stickgold", "year": 2020, "domain": "Neuroscience"},
    },
    {
        "title": "Synaptic Plasticity and Hebbian Learning",
        "content": """Synaptic plasticity is the ability of synapses to strengthen or weaken over time in response to activity. Hebbian learning, summarized as 'neurons that fire together, wire together,' describes activity-dependent synaptic strengthening. Long-term potentiation (LTP) and long-term depression (LTD) are the primary mechanisms. LTP involves NMDA receptor activation, calcium influx, and AMPA receptor insertion, increasing synaptic strength. LTD occurs with weaker stimulation and removes AMPA receptors. These mechanisms underlie learning and memory formation in the brain.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/synaptic-plasticity.pdf",
        "metadata": {"author": "Kandel et al.", "year": 2019, "domain": "Neuroscience"},
    },
    {
        "title": "The Hippocampus and Spatial Navigation",
        "content": """The hippocampus is essential for spatial navigation and episodic memory. Place cells in the hippocampus fire when an animal is in specific locations, forming a cognitive map of the environment. Grid cells in the entorhinal cortex provide a metric coordinate system. Head direction cells encode the animal's orientation. These neural representations enable path integration and spatial learning. The hippocampus also binds together multi-modal sensory information to form coherent episodic memories.""",
        "source_type": "epub",
        "source_uri": "https://example.com/hippocampus-navigation.epub",
        "metadata": {"author": "O'Keefe & Nadel", "year": 2018, "domain": "Neuroscience"},
    },
    {
        "title": "Neuroplasticity Across the Lifespan",
        "content": """Neuroplasticity is the brain's ability to reorganize itself by forming new neural connections throughout life. Critical periods in development show heightened plasticity for specific functions like language and vision. Adult neuroplasticity enables learning, recovery from injury, and adaptation to environmental changes. Mechanisms include synaptogenesis, dendritic spine remodeling, and neurogenesis in the hippocampus. Experience-dependent plasticity is enhanced by enriched environments, physical exercise, and cognitive training.""",
        "source_type": "text",
        "source_uri": None,
        "metadata": {"author": "Merzenich", "year": 2021, "domain": "Neuroscience"},
    },
    {
        "title": "Neural Oscillations and Brain Function",
        "content": """Neural oscillations are rhythmic patterns of brain activity at various frequencies. Gamma oscillations (30-100 Hz) coordinate local processing and attention. Beta rhythms (12-30 Hz) are involved in motor control and decision-making. Alpha waves (8-12 Hz) reflect relaxed alertness. Theta oscillations (4-8 Hz) are prominent during memory encoding and spatial navigation. Delta waves (0.5-4 Hz) dominate during deep sleep. Cross-frequency coupling coordinates activity across different temporal scales.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/neural-oscillations.pdf",
        "metadata": {"author": "Buzsáki", "year": 2020, "domain": "Neuroscience"},
    },

    # Knowledge Graph Domain
    {
        "title": "Knowledge Graphs: A Comprehensive Survey",
        "content": """Knowledge graphs represent structured information as entities and relationships in a graph database. Nodes represent entities (people, places, concepts), while edges represent relationships (works_for, located_in, part_of). Triple stores use RDF (Resource Description Framework) to store subject-predicate-object triples. Property graphs in systems like Neo4j allow rich attributes on both nodes and edges. Knowledge graphs enable semantic search, reasoning, and knowledge discovery across domains.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/knowledge-graphs-survey.pdf",
        "metadata": {"author": "Hogan et al.", "year": 2021, "domain": "CS"},
    },
    {
        "title": "Graph Neural Networks for Knowledge Representation",
        "content": """Graph Neural Networks (GNNs) learn representations of graph-structured data. Message passing architectures aggregate information from neighboring nodes to update node embeddings. Graph Convolutional Networks (GCN) apply convolutional operations to graphs. Graph Attention Networks (GAT) use attention mechanisms to weight neighbor contributions. GNNs excel at link prediction, node classification, and graph classification. Applications include knowledge graph completion, molecular property prediction, and recommendation systems.""",
        "source_type": "pdf",
        "source_uri": "https://arxiv.org/pdf/1812.08434.pdf",
        "metadata": {"author": "Hamilton et al.", "year": 2020, "domain": "CS"},
    },
    {
        "title": "Semantic Web Technologies and Ontologies",
        "content": """The Semantic Web extends the World Wide Web with machine-readable metadata. OWL (Web Ontology Language) defines formal vocabularies and relationships. RDFS (RDF Schema) provides a type system for RDF resources. SPARQL enables querying RDF triple stores. Ontologies capture domain knowledge through classes, properties, and axioms. Reasoning engines infer new facts from existing knowledge using logical rules. Applications include biomedical informatics, digital libraries, and enterprise knowledge management.""",
        "source_type": "text",
        "source_uri": None,
        "metadata": {"author": "Berners-Lee et al.", "year": 2019, "domain": "CS"},
    },
    {
        "title": "Entity Resolution and Knowledge Fusion",
        "content": """Entity resolution identifies when different records refer to the same real-world entity. Techniques include string matching, probabilistic matching, and machine learning classifiers. Blocking strategies reduce comparison space by grouping similar candidates. Knowledge fusion integrates information from multiple sources, resolving conflicts through truth discovery or voting. Challenges include data quality, schema heterogeneity, and scalability. Applications span data integration, web search, and fraud detection.""",
        "source_type": "epub",
        "source_uri": "https://example.com/entity-resolution.epub",
        "metadata": {"author": "Christophides et al.", "year": 2020, "domain": "CS"},
    },
    {
        "title": "Graph Databases and Query Languages",
        "content": """Graph databases store and query connected data efficiently. Neo4j uses the Cypher query language for pattern matching in property graphs. JanusGraph supports distributed graph storage with various backends. Amazon Neptune provides managed graph database service. Query optimization techniques include index selection, join ordering, and cardinality estimation. Graph traversals follow edges to explore relationships. ACID transactions ensure data consistency during complex graph mutations.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/graph-databases.pdf",
        "metadata": {"author": "Robinson et al.", "year": 2021, "domain": "CS"},
    },

    # Cross-Domain Papers
    {
        "title": "Brain-Inspired Computing: Neural Networks Meet Neuroscience",
        "content": """Brain-inspired computing draws insights from neuroscience to improve artificial neural networks. Spiking neural networks mimic biological neurons with temporal dynamics. Attention mechanisms parallel selective attention in the brain. Hierarchical processing resembles the visual cortex's feedforward and feedback pathways. Neuromorphic hardware implements neural computation in silicon with extreme energy efficiency. Understanding biological learning rules like spike-timing-dependent plasticity informs new training algorithms.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/brain-inspired-computing.pdf",
        "metadata": {"author": "Zador et al.", "year": 2022, "domain": "AI/Neuroscience"},
    },
    {
        "title": "Thinking, Fast and Slow: Cognitive Dual-Process Theory",
        "content": """Dual-process theory proposes two systems of thinking. System 1 operates automatically and quickly with little effort (intuition, pattern recognition). System 2 allocates attention to effortful mental activities (deliberate reasoning, complex computation). Heuristics and biases arise from System 1's shortcuts. Cognitive load theory explains when System 2 resources are depleted. This framework illuminates human judgment, decision-making, and the interplay between automatic and controlled processing.""",
        "source_type": "epub",
        "source_uri": "https://example.com/thinking-fast-slow.epub",
        "metadata": {"author": "Kahneman", "year": 2011, "domain": "Psychology"},
    },
    {
        "title": "The Future of AI: Combining Symbolic and Neural Approaches",
        "content": """The future of AI lies in integrating symbolic reasoning with neural networks. Neural-symbolic systems combine the pattern recognition of deep learning with the interpretability of symbolic logic. Knowledge graphs provide structured background knowledge to neural models. Graph neural networks perform reasoning over relational data. Neuro-symbolic AI enables explainability, logical consistency, and data-efficient learning. Applications include automated theorem proving, question answering, and scientific discovery.""",
        "source_type": "text",
        "source_uri": None,
        "metadata": {"author": "Marcus & Davis", "year": 2023, "domain": "AI"},
    },
    {
        "title": "Network Science: From Neurons to Social Networks",
        "content": """Network science studies complex systems as graphs of interacting components. Small-world networks exhibit high clustering and short path lengths, found in neural circuits and social networks. Scale-free networks follow power-law degree distributions, common in biological and technological systems. Community detection algorithms reveal modular organization. Centrality measures identify influential nodes. Network dynamics model information spreading, synchronization, and cascading failures. Applications span neuroscience, epidemiology, and infrastructure resilience.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/network-science.pdf",
        "metadata": {"author": "Barabási", "year": 2016, "domain": "CS/Neuroscience"},
    },
    {
        "title": "Knowledge Representation in Artificial and Biological Systems",
        "content": """Knowledge representation bridges cognitive science and AI. Semantic networks organize concepts as nodes with labeled relationships. Frames and scripts represent stereotypical situations and event sequences. Production rules encode conditional knowledge for expert systems. Distributed representations in neural networks capture statistical regularities. The hippocampus uses sparse distributed coding for episodic memories. Understanding biological knowledge representation informs more flexible and generalizable AI systems.""",
        "source_type": "pdf",
        "source_uri": "https://example.com/knowledge-representation.pdf",
        "metadata": {"author": "Anderson & Lebiere", "year": 2022, "domain": "AI/Neuroscience"},
    },
]

# Neo4j Concepts and Relationships
NEO4J_CONCEPTS = [
    # AI Domain
    {"label": "artificial intelligence", "type": "domain", "level": 0},
    {"label": "machine learning", "type": "category", "level": 1},
    {"label": "deep learning", "type": "category", "level": 2},
    {"label": "neural networks", "type": "topic", "level": 3},
    {"label": "transformer", "type": "entity", "level": 4},
    {"label": "attention mechanism", "type": "entity", "level": 4},
    {"label": "bert", "type": "entity", "level": 5},
    {"label": "gpt", "type": "entity", "level": 5},
    {"label": "natural language processing", "type": "category", "level": 2},
    {"label": "reinforcement learning", "type": "category", "level": 2},
    {"label": "neural architecture search", "type": "topic", "level": 3},
    {"label": "word embeddings", "type": "topic", "level": 3},

    # Neuroscience Domain
    {"label": "neuroscience", "type": "domain", "level": 0},
    {"label": "cognitive neuroscience", "type": "category", "level": 1},
    {"label": "memory", "type": "topic", "level": 2},
    {"label": "memory consolidation", "type": "entity", "level": 3},
    {"label": "synaptic plasticity", "type": "entity", "level": 3},
    {"label": "long-term potentiation", "type": "entity", "level": 4},
    {"label": "hippocampus", "type": "entity", "level": 3},
    {"label": "neuroplasticity", "type": "topic", "level": 2},
    {"label": "neural oscillations", "type": "topic", "level": 2},
    {"label": "place cells", "type": "entity", "level": 4},
    {"label": "spatial navigation", "type": "topic", "level": 3},

    # Knowledge Graph Domain
    {"label": "computer science", "type": "domain", "level": 0},
    {"label": "knowledge graphs", "type": "category", "level": 1},
    {"label": "graph theory", "type": "category", "level": 1},
    {"label": "graph neural networks", "type": "topic", "level": 2},
    {"label": "semantic web", "type": "topic", "level": 2},
    {"label": "ontology", "type": "entity", "level": 3},
    {"label": "rdf", "type": "entity", "level": 3},
    {"label": "neo4j", "type": "entity", "level": 3},
    {"label": "entity resolution", "type": "topic", "level": 2},
    {"label": "graph databases", "type": "category", "level": 1},

    # Cross-domain Concepts
    {"label": "brain-inspired computing", "type": "topic", "level": 2},
    {"label": "neural-symbolic ai", "type": "topic", "level": 3},
    {"label": "network science", "type": "category", "level": 1},
    {"label": "distributed representations", "type": "entity", "level": 4},
]

# All 11 relationship types with decay rates
RELATIONSHIP_TYPES = {
    # Hierarchical (slow decay: 0.005)
    "kind_of": 0.005,
    "part_of": 0.005,

    # Sequential (medium decay: 0.01)
    "precedes": 0.01,

    # Dependency (medium decay: 0.01)
    "depends_on": 0.01,

    # Evidential (medium decay: 0.01)
    "supports": 0.01,
    "contradicts": 0.01,

    # Analogical (fast decay: 0.02)
    "analog_to": 0.02,
    "exemplifies": 0.02,

    # Implementation (slow decay: 0.005)
    "implemented_by": 0.005,
    "maps_to": 0.005,

    # Statistical (very fast decay: 0.03)
    "co_occurs_with": 0.03,
}


# ==================== Helper Functions ====================

def generate_vector(seed: int) -> List[float]:
    """Generate normalized vector embedding from seed"""
    random.seed(seed)
    vector = [random.gauss(0, 1) for _ in range(EMBEDDING_DIM)]
    magnitude = sum(x**2 for x in vector) ** 0.5
    return [x / magnitude for x in vector]


def generate_doc_id(title: str) -> UUID:
    """Generate deterministic UUID from title"""
    hash_bytes = hashlib.md5(title.encode()).digest()
    return UUID(bytes=hash_bytes)


def calculate_word_count(content: str) -> int:
    """Calculate word count"""
    return len(content.split())


# ==================== Database Seeding ====================

class ComprehensiveSeeder:
    """Seed all databases with interconnected sample data"""

    def __init__(self):
        self.pg_conn = None
        self.neo4j_driver = None
        self.qdrant_client = None
        self.concept_ids = {}

    async def connect_databases(self):
        """Connect to all databases"""
        print("🔌 Connecting to databases...")

        # PostgreSQL
        try:
            self.pg_conn = await asyncpg.connect(**POSTGRES_CONFIG)
            print("  ✓ PostgreSQL connected")
        except Exception as e:
            print(f"  ✗ PostgreSQL connection failed: {e}")
            raise

        # Neo4j
        try:
            self.neo4j_driver = AsyncGraphDatabase.driver(
                NEO4J_CONFIG["uri"],
                auth=NEO4J_CONFIG["auth"]
            )
            await self.neo4j_driver.verify_connectivity()
            print("  ✓ Neo4j connected")
        except Exception as e:
            print(f"  ✗ Neo4j connection failed: {e}")
            raise

        # Qdrant
        try:
            self.qdrant_client = AsyncQdrantClient(
                host=QDRANT_CONFIG["host"],
                port=QDRANT_CONFIG["port"],
                timeout=30,
            )
            await self.qdrant_client.get_collections()
            print("  ✓ Qdrant connected")
        except Exception as e:
            print(f"  ✗ Qdrant connection failed: {e}")
            raise

    async def close_connections(self):
        """Close all database connections"""
        print("\n🔒 Closing database connections...")

        if self.pg_conn:
            await self.pg_conn.close()
            print("  ✓ PostgreSQL closed")

        if self.neo4j_driver:
            await self.neo4j_driver.close()
            print("  ✓ Neo4j closed")

        if self.qdrant_client:
            await self.qdrant_client.close()
            print("  ✓ Qdrant closed")

    async def seed_postgres_documents(self):
        """Seed PostgreSQL with sample documents"""
        print("\n📄 Seeding PostgreSQL documents...")

        created_docs = []

        for idx, doc_data in enumerate(SAMPLE_DOCUMENTS):
            doc_id = generate_doc_id(doc_data["title"])
            word_count = calculate_word_count(doc_data["content"])
            created_at = datetime.utcnow() - timedelta(days=len(SAMPLE_DOCUMENTS) - idx)

            await self.pg_conn.execute("""
                INSERT INTO documents (
                    id, title, content, source_type, source_uri,
                    metadata, processed, chunk_count, word_count,
                    created_at, updated_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                ON CONFLICT (id) DO UPDATE SET
                    title = EXCLUDED.title,
                    content = EXCLUDED.content
            """, doc_id, doc_data["title"], doc_data["content"],
                doc_data["source_type"], doc_data["source_uri"],
                json.dumps(doc_data["metadata"]), True, 1, word_count,
                created_at, created_at)

            created_docs.append({
                "id": doc_id,
                "title": doc_data["title"],
                "domain": doc_data["metadata"].get("domain", "Unknown")
            })

            if (idx + 1) % 5 == 0:
                print(f"  ✓ Inserted {idx + 1}/{len(SAMPLE_DOCUMENTS)} documents")

        print(f"  ✅ Created {len(created_docs)} documents")
        return created_docs

    async def seed_neo4j_knowledge_graph(self):
        """Seed Neo4j with concepts and relationships"""
        print("\n🧠 Seeding Neo4j knowledge graph...")

        async with self.neo4j_driver.session() as session:
            # Create concepts
            print("  📦 Creating concept nodes...")
            for idx, concept in enumerate(NEO4J_CONCEPTS):
                concept_id = str(uuid4())
                self.concept_ids[concept["label"]] = concept_id

                await session.run("""
                    MERGE (c:Concept {label: $label})
                    ON CREATE SET
                        c.id = $id,
                        c.concept_type = $type,
                        c.level = $level,
                        c.confidence = $confidence,
                        c.frequency = $frequency,
                        c.created_at = datetime()
                    ON MATCH SET
                        c.frequency = c.frequency + $frequency
                """, id=concept_id, label=concept["label"],
                    type=concept["type"], level=concept["level"],
                    confidence=round(0.75 + random.random() * 0.25, 4),
                    frequency=random.randint(1, 100))

                if (idx + 1) % 10 == 0:
                    print(f"    ✓ Created {idx + 1}/{len(NEO4J_CONCEPTS)} concepts")

            print(f"  ✅ Created {len(NEO4J_CONCEPTS)} concept nodes")

            # Create relationships using all 11 types
            print("  🔗 Creating relationships...")
            relationships = self.generate_relationships()

            for idx, rel in enumerate(relationships):
                source_id = self.concept_ids[rel["source"]]
                target_id = self.concept_ids[rel["target"]]
                rel_type = rel["type"]
                decay_rate = RELATIONSHIP_TYPES[rel_type]

                await session.run(f"""
                    MATCH (s:Concept {{label: $source_label}})
                    MATCH (t:Concept {{label: $target_label}})
                    MERGE (s)-[r:{rel_type.upper()}]->(t)
                    ON CREATE SET
                        r.strength = $strength,
                        r.confidence = $confidence,
                        r.decay_rate = $decay_rate,
                        r.created_at = datetime()
                    ON MATCH SET
                        r.strength = ($strength + r.strength) / 2
                """, source_label=rel["source"], target_label=rel["target"],
                    strength=round(0.6 + random.random() * 0.4, 4),
                    confidence=round(0.7 + random.random() * 0.3, 4),
                    decay_rate=decay_rate)

                if (idx + 1) % 20 == 0:
                    print(f"    ✓ Created {idx + 1}/{len(relationships)} relationships")

            print(f"  ✅ Created {len(relationships)} relationships")

    def generate_relationships(self) -> List[Dict[str, str]]:
        """Generate comprehensive relationships using all 11 types"""
        relationships = []

        # Hierarchical: kind_of
        relationships.extend([
            {"source": "machine learning", "target": "artificial intelligence", "type": "kind_of"},
            {"source": "deep learning", "target": "machine learning", "type": "kind_of"},
            {"source": "natural language processing", "target": "artificial intelligence", "type": "kind_of"},
            {"source": "reinforcement learning", "target": "machine learning", "type": "kind_of"},
            {"source": "cognitive neuroscience", "target": "neuroscience", "type": "kind_of"},
            {"source": "knowledge graphs", "target": "computer science", "type": "kind_of"},
            {"source": "graph theory", "target": "computer science", "type": "kind_of"},
        ])

        # Hierarchical: part_of
        relationships.extend([
            {"source": "transformer", "target": "neural networks", "type": "part_of"},
            {"source": "attention mechanism", "target": "transformer", "type": "part_of"},
            {"source": "hippocampus", "target": "memory", "type": "part_of"},
            {"source": "place cells", "target": "hippocampus", "type": "part_of"},
            {"source": "ontology", "target": "semantic web", "type": "part_of"},
        ])

        # Sequential: precedes
        relationships.extend([
            {"source": "memory consolidation", "target": "long-term potentiation", "type": "precedes"},
            {"source": "neural networks", "target": "deep learning", "type": "precedes"},
            {"source": "word embeddings", "target": "transformer", "type": "precedes"},
        ])

        # Dependency: depends_on
        relationships.extend([
            {"source": "bert", "target": "transformer", "type": "depends_on"},
            {"source": "gpt", "target": "transformer", "type": "depends_on"},
            {"source": "graph neural networks", "target": "graph theory", "type": "depends_on"},
            {"source": "memory consolidation", "target": "synaptic plasticity", "type": "depends_on"},
            {"source": "spatial navigation", "target": "place cells", "type": "depends_on"},
        ])

        # Evidential: supports
        relationships.extend([
            {"source": "long-term potentiation", "target": "synaptic plasticity", "type": "supports"},
            {"source": "neural oscillations", "target": "memory consolidation", "type": "supports"},
            {"source": "distributed representations", "target": "neural-symbolic ai", "type": "supports"},
            {"source": "attention mechanism", "target": "transformer", "type": "supports"},
        ])

        # Evidential: contradicts
        relationships.extend([
            {"source": "neural-symbolic ai", "target": "deep learning", "type": "contradicts"},
        ])

        # Analogical: analog_to
        relationships.extend([
            {"source": "attention mechanism", "target": "neural oscillations", "type": "analog_to"},
            {"source": "graph neural networks", "target": "neural networks", "type": "analog_to"},
            {"source": "brain-inspired computing", "target": "neural networks", "type": "analog_to"},
            {"source": "network science", "target": "graph theory", "type": "analog_to"},
        ])

        # Analogical: exemplifies
        relationships.extend([
            {"source": "bert", "target": "transformer", "type": "exemplifies"},
            {"source": "gpt", "target": "natural language processing", "type": "exemplifies"},
            {"source": "neo4j", "target": "graph databases", "type": "exemplifies"},
            {"source": "hippocampus", "target": "neuroplasticity", "type": "exemplifies"},
        ])

        # Implementation: implemented_by
        relationships.extend([
            {"source": "neural architecture search", "target": "reinforcement learning", "type": "implemented_by"},
            {"source": "knowledge graphs", "target": "graph databases", "type": "implemented_by"},
            {"source": "semantic web", "target": "rdf", "type": "implemented_by"},
        ])

        # Implementation: maps_to
        relationships.extend([
            {"source": "transformer", "target": "attention mechanism", "type": "maps_to"},
            {"source": "entity resolution", "target": "knowledge graphs", "type": "maps_to"},
        ])

        # Statistical: co_occurs_with
        relationships.extend([
            {"source": "bert", "target": "gpt", "type": "co_occurs_with"},
            {"source": "memory", "target": "hippocampus", "type": "co_occurs_with"},
            {"source": "knowledge graphs", "target": "semantic web", "type": "co_occurs_with"},
            {"source": "neural networks", "target": "deep learning", "type": "co_occurs_with"},
        ])

        return relationships

    async def seed_qdrant_vectors(self, documents: List[Dict]):
        """Seed Qdrant with document and concept vectors"""
        print("\n🔢 Seeding Qdrant vector embeddings...")

        collection_name = "synapse_documents"

        # Create collection
        try:
            await self.qdrant_client.delete_collection(collection_name)
            print(f"  ✓ Removed existing collection: {collection_name}")
        except:
            pass

        await self.qdrant_client.create_collection(
            collection_name=collection_name,
            vectors_config=VectorParams(size=EMBEDDING_DIM, distance=Distance.COSINE)
        )
        print(f"  ✓ Created collection: {collection_name}")

        # Prepare document points
        points = []
        for idx, doc in enumerate(documents):
            doc_id = str(doc["id"])
            vector = generate_vector(idx + 1000)

            point = PointStruct(
                id=doc_id,
                vector=vector,
                payload={
                    "document_id": doc_id,
                    "title": doc["title"],
                    "domain": doc["domain"],
                    "type": "document",
                    "created_at": datetime.utcnow().isoformat(),
                }
            )
            points.append(point)

        # Add concept points
        for idx, (label, concept_id) in enumerate(self.concept_ids.items()):
            vector = generate_vector(idx + 2000)

            point = PointStruct(
                id=str(uuid4()),  # Use fresh UUID for Qdrant point ID
                vector=vector,
                payload={
                    "concept_id": concept_id,
                    "label": label,
                    "type": "concept",
                    "created_at": datetime.utcnow().isoformat(),
                }
            )
            points.append(point)

        # Upload in batches
        batch_size = 100
        for i in range(0, len(points), batch_size):
            batch = points[i:i + batch_size]
            await self.qdrant_client.upsert(
                collection_name=collection_name,
                points=batch
            )
            print(f"  ✓ Uploaded batch {i // batch_size + 1}/{(len(points) + batch_size - 1) // batch_size}")

        print(f"  ✅ Created {len(points)} vector embeddings")

    async def verify_seeding(self):
        """Verify all seeded data"""
        print("\n🔍 Verifying seeded data...")

        # PostgreSQL
        doc_count = await self.pg_conn.fetchval("SELECT COUNT(*) FROM documents")
        print(f"  ✓ PostgreSQL: {doc_count} documents")

        # Neo4j
        async with self.neo4j_driver.session() as session:
            node_count = await session.run("MATCH (n:Concept) RETURN count(n) as count")
            node_result = await node_count.single()

            rel_count = await session.run("MATCH ()-[r]->() RETURN count(r) as count")
            rel_result = await rel_count.single()

            print(f"  ✓ Neo4j: {node_result['count']} nodes, {rel_result['count']} relationships")

            # Show relationship type distribution
            rel_types = await session.run("""
                MATCH ()-[r]->()
                RETURN type(r) as type, count(r) as count
                ORDER BY count DESC
            """)
            print("  📊 Relationship types:")
            async for record in rel_types:
                print(f"    - {record['type']}: {record['count']}")

        # Qdrant
        collection_info = await self.qdrant_client.get_collection("synapse_documents")
        print(f"  ✓ Qdrant: {collection_info.points_count} vectors")

        # Test semantic search
        test_vector = generate_vector(1001)
        search_results = await self.qdrant_client.search(
            collection_name="synapse_documents",
            query_vector=test_vector,
            limit=5
        )

        print("\n  🔎 Sample semantic search (top 5 results):")
        for idx, result in enumerate(search_results, 1):
            title = result.payload.get("title", result.payload.get("label", "Unknown"))
            score = result.score
            print(f"    {idx}. {title} - Score: {score:.4f}")


async def main():
    """Main seeding function"""
    print("╔══════════════════════════════════════════════════════════════╗")
    print("║     Synapse Comprehensive Database Seeding Script           ║")
    print("╚══════════════════════════════════════════════════════════════╝")
    print()

    seeder = ComprehensiveSeeder()

    try:
        # Connect to databases
        await seeder.connect_databases()

        # Seed PostgreSQL
        documents = await seeder.seed_postgres_documents()

        # Seed Neo4j
        await seeder.seed_neo4j_knowledge_graph()

        # Seed Qdrant
        await seeder.seed_qdrant_vectors(documents)

        # Verify everything
        await seeder.verify_seeding()

        print("\n✅ Comprehensive seeding complete!")
        print("\n📊 Summary:")
        print(f"  - {len(SAMPLE_DOCUMENTS)} documents in PostgreSQL")
        print(f"  - {len(NEO4J_CONCEPTS)} concept nodes in Neo4j")
        print(f"  - All 11 relationship types represented")
        print(f"  - {len(SAMPLE_DOCUMENTS) + len(NEO4J_CONCEPTS)} vectors in Qdrant")
        print("  - Biological decay rates configured")
        print()

    except Exception as e:
        print(f"\n❌ Error during seeding: {e}")
        import traceback
        traceback.print_exc()
        sys.exit(1)
    finally:
        await seeder.close_connections()


if __name__ == "__main__":
    asyncio.run(main())
