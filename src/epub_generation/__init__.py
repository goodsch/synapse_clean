"""EPUB Generation Module for Synapse Neural Text Processing.

This module provides functionality to generate EPUB 3.0 files from neural pathways,
including content formatting, metadata embedding, and visualization.
"""

from .builders.epub_builder import EPUBBuilder
from .formatters.content_formatter import ContentFormatter
from .formatters.neural_formatter import NeuralPathwayFormatter

__version__ = "1.0.0"
__all__ = [
    "EPUBBuilder",
    "ContentFormatter",
    "NeuralPathwayFormatter",
]
