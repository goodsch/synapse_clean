"""
Mock Data Generators

Utility functions for generating realistic test data.
"""

from datetime import datetime, timezone, timedelta
from typing import List, Optional
from uuid import uuid4
import random


# Sample word lists for text generation
SAMPLE_WORDS = [
    "neural", "network", "learning", "machine", "algorithm", "model", "data",
    "training", "validation", "testing", "optimization", "gradient", "descent",
    "backpropagation", "activation", "function", "layer", "deep", "convolutional",
    "recurrent", "transformer", "attention", "embedding", "vector", "tensor",
    "batch", "epoch", "loss", "accuracy", "precision", "recall", "metrics"
]

SAMPLE_TAGS = [
    "machine-learning", "deep-learning", "neural-networks", "ai", "research",
    "tutorial", "article", "paper", "code", "implementation", "theory",
    "practice", "computer-vision", "nlp", "reinforcement-learning",
    "optimization", "mathematics", "statistics", "python", "pytorch"
]


# ==================== Text Generation ====================

def generate_random_text(
    word_count: int = 100,
    include_paragraphs: bool = True
) -> str:
    """Generate random text with specified word count"""

    words = []
    for _ in range(word_count):
        words.append(random.choice(SAMPLE_WORDS))

    if include_paragraphs:
        # Split into paragraphs of 20-30 words
        paragraphs = []
        paragraph_size = random.randint(20, 30)

        for i in range(0, len(words), paragraph_size):
            paragraph = ' '.join(words[i:i+paragraph_size])
            paragraphs.append(paragraph.capitalize() + '.')

        return '\n\n'.join(paragraphs)

    return ' '.join(words).capitalize() + '.'


def generate_random_tags(
    count: int = 5,
    custom_tags: Optional[List[str]] = None
) -> List[str]:
    """Generate random tags"""

    tag_pool = custom_tags or SAMPLE_TAGS
    return random.sample(tag_pool, min(count, len(tag_pool)))


# ==================== Timestamp Generation ====================

def generate_timestamp_range(
    start: datetime,
    count: int = 10,
    max_interval_hours: int = 24
) -> List[datetime]:
    """Generate series of timestamps"""

    timestamps = []
    current = start

    for _ in range(count):
        timestamps.append(current)
        # Random interval
        hours = random.randint(1, max_interval_hours)
        current = current + timedelta(hours=hours)

    return timestamps


def generate_recent_timestamp(days_ago: int = 7) -> datetime:
    """Generate recent timestamp"""
    days_offset = random.randint(0, days_ago)
    hours_offset = random.randint(0, 23)
    return datetime.now(timezone.utc) - timedelta(days=days_offset, hours=hours_offset)


# ==================== ID Generation ====================

def generate_document_ids(count: int = 10) -> List[str]:
    """Generate unique document IDs"""
    return [str(uuid4()) for _ in range(count)]


def generate_sequential_ids(prefix: str = "doc", count: int = 10) -> List[str]:
    """Generate sequential IDs with prefix"""
    return [f"{prefix}_{i:04d}" for i in range(count)]


# ==================== Metadata Generation ====================

def generate_document_metadata(
    title: Optional[str] = None,
    author: Optional[str] = None,
    tags: Optional[List[str]] = None
) -> dict:
    """Generate document metadata"""

    return {
        "id": str(uuid4()),
        "title": title or f"Test Document {uuid4().hex[:8]}",
        "author": author or f"Author_{random.randint(1, 100)}",
        "created_at": generate_recent_timestamp(30).isoformat(),
        "updated_at": generate_recent_timestamp(7).isoformat(),
        "tags": tags or generate_random_tags(3),
        "word_count": random.randint(500, 5000),
        "language": "en",
        "source": random.choice(["web", "pdf", "epub", "text"])
    }


# ==================== Performance Data Generation ====================

def generate_performance_metrics(
    num_samples: int = 100,
    min_ms: float = 10.0,
    max_ms: float = 500.0
) -> List[float]:
    """Generate performance metric samples"""

    return [random.uniform(min_ms, max_ms) for _ in range(num_samples)]


def generate_quality_scores(
    count: int = 10,
    min_score: float = 0.0,
    max_score: float = 1.0
) -> List[float]:
    """Generate quality scores"""

    return [random.uniform(min_score, max_score) for _ in range(count)]
