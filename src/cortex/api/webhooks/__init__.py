"""
Webhook Server for Synapse
Handles incoming webhooks from Slack, GitHub, and custom sources.

Features:
- Signature verification middleware
- Multi-source event routing
- Redis-based async event queue
- Integration with Cortex neural processing
- Smart notification hooks integration
"""

from .server import create_webhook_app
from .event_processor import EventProcessor
from .event_queue import EventQueue

__all__ = ['create_webhook_app', 'EventProcessor', 'EventQueue']
