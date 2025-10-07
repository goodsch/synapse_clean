"""
GitHub Webhook Routes
Handles incoming webhooks from GitHub.

Epic: WEBHOOK-SERVER
Task: GitHub event routing and handling
"""

import logging
from flask import Blueprint, request, jsonify, current_app

from ..middleware.signature_verification import verify_github_signature

logger = logging.getLogger(__name__)

github_bp = Blueprint('github', __name__)


@github_bp.route('/events', methods=['POST'])
@verify_github_signature
async def github_events():
    """
    Handle GitHub webhook events.

    Handles various GitHub events:
    - push
    - pull_request
    - issues
    - release
    - etc.
    """
    try:
        data = request.get_json()

        # Get event type from header
        event_type = request.headers.get('X-GitHub-Event')
        delivery_id = request.headers.get('X-GitHub-Delivery')

        logger.info(f"Received GitHub event: {event_type} (delivery: {delivery_id})")

        # Determine if event should be prioritized
        priority_events = {'push', 'pull_request', 'release'}
        is_priority = event_type in priority_events

        # Queue event for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type=f'github.{event_type}',
            event_data=data,
            priority=is_priority,
            metadata={
                'delivery_id': delivery_id,
                'repository': data.get('repository', {}).get('full_name'),
                'sender': data.get('sender', {}).get('login')
            }
        )

        return jsonify({'status': 'accepted'}), 202

    except Exception as e:
        logger.error(f"Error processing GitHub event: {e}")
        return jsonify({'error': str(e)}), 500


@github_bp.route('/ping', methods=['POST'])
@verify_github_signature
def github_ping():
    """
    Handle GitHub ping events (webhook setup verification).
    """
    logger.info("Received GitHub ping event")

    data = request.get_json()

    return jsonify({
        'status': 'success',
        'message': 'Synapse webhook endpoint active',
        'zen': data.get('zen', 'Keep calm and code on')
    })
