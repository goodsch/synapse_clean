"""
Neural Text Processing System
"""
from .api import neural, knowledge, neural_middleware
from .core import app, create_app

__version__ = "1.0.0"

__all__ = [
    "neural",
    "knowledge", 
    "neural_middleware",
    "app",
    "create_app"
]