"""
Ingestion Package

Multi-source document ingestion system with hierarchical chunking,
quality scoring, and metadata enrichment.
"""

from .base import BaseIngester
from .karakeep import KarakeepIngester
from .webpage import WebpageIngester
from .text import TextIngester
from .pdf import PDFIngester

__all__ = ["BaseIngester", "KarakeepIngester", "WebpageIngester", "TextIngester", "PDFIngester"]
