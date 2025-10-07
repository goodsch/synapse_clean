"""
Logseq Test Data Fixtures

Provides comprehensive test data for Logseq integration tests:
- Sample Logseq databases (SQLite)
- Sample Synapse documents and chunks
- Mock Neo4j graph data
- Test configuration
"""

import json
from typing import Dict, List, Any
from uuid import uuid4
from datetime import datetime, timezone


# ==================== Sample Logseq Database Schema ====================

LOGSEQ_SCHEMA_SQL = """
-- Pages table
CREATE TABLE IF NOT EXISTS pages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    original_name TEXT,
    journal INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    properties TEXT
);

-- Blocks table
CREATE TABLE IF NOT EXISTS blocks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT UNIQUE NOT NULL,
    page_id INTEGER NOT NULL,
    parent_id INTEGER,
    left_id INTEGER,
    content TEXT NOT NULL,
    format TEXT DEFAULT 'markdown',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    properties TEXT,
    FOREIGN KEY (page_id) REFERENCES pages(id) ON DELETE CASCADE
);

-- Page links table
CREATE TABLE IF NOT EXISTS page_links (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    from_page_id INTEGER NOT NULL,
    to_page_id INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (from_page_id) REFERENCES pages(id) ON DELETE CASCADE,
    FOREIGN KEY (to_page_id) REFERENCES pages(id) ON DELETE CASCADE,
    UNIQUE(from_page_id, to_page_id)
);

-- Full-text search index
CREATE VIRTUAL TABLE IF NOT EXISTS blocks_fts USING fts5(
    content,
    uuid UNINDEXED
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_pages_uuid ON pages(uuid);
CREATE INDEX IF NOT EXISTS idx_pages_updated ON pages(updated_at);
CREATE INDEX IF NOT EXISTS idx_blocks_uuid ON blocks(uuid);
CREATE INDEX IF NOT EXISTS idx_blocks_page ON blocks(page_id);
CREATE INDEX IF NOT EXISTS idx_page_links_from ON page_links(from_page_id);
CREATE INDEX IF NOT EXISTS idx_page_links_to ON page_links(to_page_id);
"""


# ==================== Sample Data Generators ====================

def generate_sample_pages(count: int = 10) -> List[Dict[str, Any]]:
    """Generate sample Logseq pages"""
    now = int(datetime.now(timezone.utc).timestamp() * 1000)

    topics = [
        "Machine Learning Fundamentals",
        "Neural Network Architectures",
        "Natural Language Processing",
        "Computer Vision Techniques",
        "Reinforcement Learning",
        "Deep Learning Optimization",
        "Transfer Learning Strategies",
        "Attention Mechanisms",
        "Generative Models",
        "AI Ethics and Safety"
    ]

    pages = []
    for i in range(min(count, len(topics))):
        pages.append({
            'uuid': str(uuid4()),
            'name': topics[i],
            'original_name': topics[i],
            'journal': 0,
            'created_at': now - (count - i) * 86400000,  # Spread over days
            'updated_at': now - (count - i) * 3600000,   # Spread over hours
            'properties': json.dumps({
                'tags': ['ai', 'machine-learning'] if i % 2 == 0 else ['deep-learning', 'research'],
                'author': 'Research Team',
                'status': 'active',
                'priority': 'high' if i < 3 else 'medium'
            })
        })

    return pages


def generate_sample_blocks(page_id: int, count: int = 5) -> List[Dict[str, Any]]:
    """Generate sample Logseq blocks for a page"""
    now = int(datetime.now(timezone.utc).timestamp() * 1000)

    content_templates = [
        "This is a fundamental concept in {topic}. It provides the foundation for understanding advanced techniques.",
        "Key insights: The algorithm works by iteratively optimizing the objective function using gradient descent.",
        "Implementation details: Use batch normalization and dropout for better generalization.",
        "Practical applications include image classification, object detection, and semantic segmentation.",
        "Research findings: Recent studies show a 15% improvement in accuracy using this approach.",
        "Historical context: This technique was introduced in 2014 and has been widely adopted since.",
        "Mathematical formulation: Let f(x) = ∑(w_i * x_i + b) represent the linear transformation.",
        "Experimental results: Achieved 92% accuracy on the test dataset after 50 epochs of training.",
        "Limitations: Computationally expensive for very large datasets, requires GPU acceleration.",
        "Future directions: Exploring attention mechanisms and transformer-based architectures."
    ]

    blocks = []
    for i in range(count):
        blocks.append({
            'uuid': str(uuid4()),
            'page_id': page_id,
            'parent_id': None,
            'left_id': None,
            'content': content_templates[i % len(content_templates)].format(topic="machine learning"),
            'format': 'markdown',
            'created_at': now - (count - i) * 3600000,
            'updated_at': now - (count - i) * 1800000,
            'properties': json.dumps({
                'concept': f'concept-{i}',
                'importance': 'high' if i < 2 else 'medium',
                'references': [str(uuid4())]
            })
        })

    return blocks


def generate_sample_synapse_documents(count: int = 5) -> List[Dict[str, Any]]:
    """Generate sample Synapse documents"""
    titles = [
        "Introduction to Neural Networks",
        "Convolutional Neural Networks for Computer Vision",
        "Recurrent Neural Networks and LSTM",
        "Transformer Architecture and Attention",
        "Generative Adversarial Networks"
    ]

    documents = []
    for i in range(min(count, len(titles))):
        doc_id = str(uuid4())
        documents.append({
            'id': doc_id,
            'title': titles[i],
            'content': f"Comprehensive guide to {titles[i].lower()}. This document covers theory, implementation, and applications.",
            'source_type': 'logseq',
            'source_id': str(uuid4()),
            'metadata': {
                'tags': ['ai', 'deep-learning', 'tutorial'],
                'author': 'AI Research Team',
                'page_name': titles[i],
                'logseq_page_uuid': str(uuid4()),
                'created_at': datetime.now(timezone.utc).isoformat(),
                'updated_at': datetime.now(timezone.utc).isoformat()
            },
            'created_at': datetime.now(timezone.utc),
            'updated_at': datetime.now(timezone.utc)
        })

    return documents


def generate_sample_synapse_chunks(document_id: str, count: int = 3) -> List[Dict[str, Any]]:
    """Generate sample Synapse chunks for a document"""
    chunk_contents = [
        "Neural networks consist of interconnected layers of nodes (neurons) that process information.",
        "The forward pass computes predictions by passing input through the network layers.",
        "Backpropagation updates weights by computing gradients of the loss function.",
        "Activation functions introduce non-linearity, enabling networks to learn complex patterns.",
        "Regularization techniques like dropout prevent overfitting on training data."
    ]

    chunks = []
    for i in range(min(count, len(chunk_contents))):
        chunks.append({
            'id': str(uuid4()),
            'document_id': document_id,
            'content': chunk_contents[i],
            'chunk_index': i,
            'metadata': {
                'block_uuid': str(uuid4()),
                'page_section': f'Section {i + 1}',
                'word_count': len(chunk_contents[i].split()),
                'created_at': datetime.now(timezone.utc).isoformat()
            }
        })

    return chunks


# ==================== Mock Neo4j Graph Data ====================

def generate_mock_neo4j_relationships(page_count: int = 5) -> List[Dict[str, Any]]:
    """Generate mock Neo4j relationships for testing"""
    relationship_types = [
        'LINKS_TO',
        'RELATED_TO',
        'DEPENDS_ON',
        'REFERENCES',
        'PART_OF'
    ]

    relationships = []
    page_uuids = [str(uuid4()) for _ in range(page_count)]

    # Create various relationship patterns
    for i in range(page_count - 1):
        relationships.append({
            'type': relationship_types[i % len(relationship_types)],
            'from_uuid': page_uuids[i],
            'to_uuid': page_uuids[i + 1],
            'properties': {
                'weight': 0.8 + (i * 0.05),
                'created_at': datetime.now(timezone.utc).isoformat()
            }
        })

    # Add some cross-references
    if page_count >= 4:
        relationships.append({
            'type': 'REFERENCES',
            'from_uuid': page_uuids[0],
            'to_uuid': page_uuids[3],
            'properties': {
                'weight': 0.75,
                'created_at': datetime.now(timezone.utc).isoformat()
            }
        })

    return relationships


# ==================== Test Configuration ====================

TEST_CONFIG = {
    'logseq': {
        'db_path': ':memory:',  # Use in-memory DB for tests
        'max_page_size': 1000,
        'max_block_size': 5000,
        'sync_batch_size': 100,
        'enable_fts': True
    },
    'synapse': {
        'api_url': 'http://localhost:8000',
        'timeout': 30,
        'retry_attempts': 3,
        'chunk_size': 512,
        'overlap': 50
    },
    'sync': {
        'conflict_resolution': 'prefer_latest',  # or 'prefer_logseq', 'prefer_synapse', 'manual'
        'sync_interval': 300,  # seconds
        'incremental': True,
        'bidirectional': True,
        'sync_neo4j_relationships': True
    },
    'performance': {
        'max_sync_time': 60,  # seconds
        'max_query_time': 1,  # seconds
        'batch_size': 100,
        'concurrent_workers': 4
    }
}


# ==================== Sample Sync Scenarios ====================

SYNC_SCENARIOS = {
    'simple_page_sync': {
        'description': 'Sync a single page with no blocks',
        'logseq_pages': 1,
        'logseq_blocks': 0,
        'expected_synapse_docs': 1,
        'expected_synapse_chunks': 0
    },
    'page_with_blocks': {
        'description': 'Sync a page with multiple blocks',
        'logseq_pages': 1,
        'logseq_blocks': 5,
        'expected_synapse_docs': 1,
        'expected_synapse_chunks': 5
    },
    'multiple_pages': {
        'description': 'Sync multiple pages with blocks',
        'logseq_pages': 10,
        'logseq_blocks': 50,
        'expected_synapse_docs': 10,
        'expected_synapse_chunks': 50
    },
    'incremental_sync': {
        'description': 'Incremental sync only changed items',
        'logseq_pages': 100,
        'changed_pages': 10,
        'expected_synced': 10
    },
    'conflict_resolution': {
        'description': 'Handle sync conflicts',
        'conflicted_pages': 3,
        'resolution_strategy': 'prefer_latest'
    },
    'large_dataset': {
        'description': 'Sync large dataset',
        'logseq_pages': 1000,
        'logseq_blocks': 5000,
        'max_time_seconds': 60
    }
}


# ==================== Export All ====================

__all__ = [
    'LOGSEQ_SCHEMA_SQL',
    'generate_sample_pages',
    'generate_sample_blocks',
    'generate_sample_synapse_documents',
    'generate_sample_synapse_chunks',
    'generate_mock_neo4j_relationships',
    'TEST_CONFIG',
    'SYNC_SCENARIOS'
]
