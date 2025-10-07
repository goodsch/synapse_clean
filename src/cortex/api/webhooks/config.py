"""
Webhook Server Configuration
Configuration management for webhook server.

Epic: WEBHOOK-SERVER
"""

import os
from typing import Dict, Any


def load_config() -> Dict[str, Any]:
    """
    Load webhook server configuration from environment.

    Returns:
        Configuration dictionary
    """
    return {
        # Server settings
        'host': os.getenv('WEBHOOK_HOST', '0.0.0.0'),
        'port': int(os.getenv('WEBHOOK_PORT', 8001)),
        'debug': os.getenv('DEBUG', 'false').lower() == 'true',

        # Security
        'secret_key': os.getenv('WEBHOOK_SECRET_KEY', 'webhook-secret-change-in-production'),
        'slack_signing_secret': os.getenv('SLACK_SIGNING_SECRET'),
        'github_webhook_secret': os.getenv('GITHUB_WEBHOOK_SECRET'),

        # CORS
        'cors_origins': os.getenv('CORS_ORIGINS', 'http://localhost:3000,http://localhost:5173').split(','),

        # Redis configuration
        'redis': {
            'host': os.getenv('REDIS_HOST', 'localhost'),
            'port': int(os.getenv('REDIS_PORT', 6379)),
            'password': os.getenv('REDIS_PASSWORD', ''),
            'db': int(os.getenv('REDIS_WEBHOOK_DB', 1)),
            'max_retries': int(os.getenv('REDIS_MAX_RETRIES', 3)),
            'retry_delay': int(os.getenv('REDIS_RETRY_DELAY', 60))
        },

        # Cortex integration
        'cortex_url': os.getenv('CORTEX_URL', 'http://localhost:8000'),

        # Event processing
        'max_workers': int(os.getenv('WEBHOOK_WORKERS', 4)),
        'poll_interval': float(os.getenv('WEBHOOK_POLL_INTERVAL', 1.0)),

        # Smart hooks
        'hooks_path': os.getenv('HOOKS_PATH', '.claude/hooks/synapse-updates.sh'),

        # Limits
        'max_content_length': int(os.getenv('MAX_CONTENT_LENGTH', 16 * 1024 * 1024))  # 16MB
    }


def get_logging_config() -> Dict[str, Any]:
    """
    Get logging configuration.

    Returns:
        Logging configuration dictionary
    """
    log_level = os.getenv('LOG_LEVEL', 'INFO').upper()

    return {
        'version': 1,
        'disable_existing_loggers': False,
        'formatters': {
            'standard': {
                'format': '%(asctime)s [%(levelname)s] %(name)s: %(message)s'
            },
            'detailed': {
                'format': '%(asctime)s [%(levelname)s] %(name)s:%(lineno)d: %(message)s'
            }
        },
        'handlers': {
            'console': {
                'class': 'logging.StreamHandler',
                'level': log_level,
                'formatter': 'standard',
                'stream': 'ext://sys.stdout'
            },
            'file': {
                'class': 'logging.handlers.RotatingFileHandler',
                'level': log_level,
                'formatter': 'detailed',
                'filename': 'logs/webhook_server.log',
                'maxBytes': 10 * 1024 * 1024,  # 10MB
                'backupCount': 5
            }
        },
        'root': {
            'level': log_level,
            'handlers': ['console', 'file']
        }
    }
