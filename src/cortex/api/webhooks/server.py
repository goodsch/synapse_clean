"""
Webhook Server - Main Application
Express-style Flask application for receiving webhooks.

Epic: WEBHOOK-SERVER
Task: Main webhook server implementation
"""

import logging
from typing import Dict, Any
from flask import Flask, jsonify, request
from flask_cors import CORS

from .routes.slack_routes import slack_bp
from .routes.github_routes import github_bp
from .routes.custom_routes import custom_bp
from .middleware.signature_verification import verify_slack_signature, verify_github_signature
from .event_queue import EventQueue

logger = logging.getLogger(__name__)


def create_webhook_app(config: Dict[str, Any] = None) -> Flask:
    """
    Create and configure webhook Flask application.

    Args:
        config: Application configuration dictionary

    Returns:
        Configured Flask application
    """
    config = config or {}

    app = Flask(__name__)

    # CORS configuration
    cors_origins = config.get('cors_origins', ['http://localhost:3000', 'http://localhost:5173'])
    CORS(app, origins=cors_origins)

    # Application configuration
    app.config.update({
        'SECRET_KEY': config.get('secret_key', 'webhook-secret-change-in-production'),
        'SLACK_SIGNING_SECRET': config.get('slack_signing_secret'),
        'GITHUB_WEBHOOK_SECRET': config.get('github_webhook_secret'),
        'MAX_CONTENT_LENGTH': config.get('max_content_length', 16 * 1024 * 1024),  # 16MB
        'JSON_SORT_KEYS': False,
    })

    # Initialize event queue
    redis_config = config.get('redis', {})
    event_queue = EventQueue(redis_config)
    app.event_queue = event_queue

    # Register blueprints
    app.register_blueprint(slack_bp, url_prefix='/webhooks/slack')
    app.register_blueprint(github_bp, url_prefix='/webhooks/github')
    app.register_blueprint(custom_bp, url_prefix='/webhooks/custom')

    # Health check endpoint
    @app.route('/health', methods=['GET'])
    def health_check():
        """Health check endpoint for monitoring"""
        return jsonify({
            'status': 'healthy',
            'service': 'synapse-webhook-server',
            'version': '1.0.0'
        })

    # Root endpoint
    @app.route('/', methods=['GET'])
    def root():
        """Root endpoint with API information"""
        return jsonify({
            'name': 'Synapse Webhook Server',
            'version': '1.0.0',
            'endpoints': {
                'slack': '/webhooks/slack',
                'github': '/webhooks/github',
                'custom': '/webhooks/custom',
                'health': '/health'
            }
        })

    # Error handlers
    @app.errorhandler(400)
    def bad_request(e):
        return jsonify({'error': 'Bad request', 'message': str(e)}), 400

    @app.errorhandler(401)
    def unauthorized(e):
        return jsonify({'error': 'Unauthorized', 'message': 'Invalid signature'}), 401

    @app.errorhandler(404)
    def not_found(e):
        return jsonify({'error': 'Not found', 'message': str(e)}), 404

    @app.errorhandler(500)
    def internal_error(e):
        logger.error(f"Internal server error: {e}")
        return jsonify({'error': 'Internal server error'}), 500

    logger.info("Webhook server application created successfully")

    return app


def run_webhook_server(
    host: str = '0.0.0.0',
    port: int = 8001,
    debug: bool = False,
    config: Dict[str, Any] = None
):
    """
    Run the webhook server.

    Args:
        host: Host to bind to
        port: Port to bind to
        debug: Enable debug mode
        config: Application configuration
    """
    app = create_webhook_app(config)

    logger.info(f"Starting webhook server on {host}:{port}")
    app.run(host=host, port=port, debug=debug)


if __name__ == '__main__':
    # Development server
    import os

    config = {
        'slack_signing_secret': os.getenv('SLACK_SIGNING_SECRET'),
        'github_webhook_secret': os.getenv('GITHUB_WEBHOOK_SECRET'),
        'redis': {
            'host': os.getenv('REDIS_HOST', 'localhost'),
            'port': int(os.getenv('REDIS_PORT', 6379)),
            'password': os.getenv('REDIS_PASSWORD', ''),
            'db': int(os.getenv('REDIS_WEBHOOK_DB', 1))
        }
    }

    run_webhook_server(
        port=int(os.getenv('WEBHOOK_PORT', 8001)),
        debug=os.getenv('DEBUG', 'false').lower() == 'true',
        config=config
    )
