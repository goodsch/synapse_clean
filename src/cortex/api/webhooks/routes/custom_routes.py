"""
Custom Webhook Routes
Handles incoming webhooks from custom sources.

Epic: WEBHOOK-SERVER
Task: Custom event routing and handling
"""

import logging
from flask import Blueprint, request, jsonify, current_app

from ..middleware.signature_verification import verify_custom_signature

logger = logging.getLogger(__name__)

custom_bp = Blueprint('custom', __name__)


@custom_bp.route('/event', methods=['POST'])
@verify_custom_signature()
async def custom_event():
    """
    Handle custom webhook events.

    Accepts generic event payload:
    {
        "event_type": "string",
        "source": "string",
        "data": {...},
        "timestamp": "ISO8601"
    }
    """
    try:
        data = request.get_json()

        event_type = data.get('event_type', 'unknown')
        source = data.get('source', 'unknown')

        logger.info(f"Received custom event: {event_type} from {source}")

        # Queue event for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type=f'custom.{source}.{event_type}',
            event_data=data.get('data', {}),
            metadata={
                'source': source,
                'timestamp': data.get('timestamp'),
                'custom_headers': dict(request.headers)
            }
        )

        return jsonify({'status': 'accepted', 'event_id': f'{source}.{event_type}'}), 202

    except Exception as e:
        logger.error(f"Error processing custom event: {e}")
        return jsonify({'error': str(e)}), 500


@custom_bp.route('/neural/processing', methods=['POST'])
@verify_custom_signature()
async def neural_processing_webhook():
    """
    Handle neural processing completion webhooks.

    Used by Cortex to notify external systems when processing completes.
    """
    try:
        data = request.get_json()

        document_id = data.get('document_id')
        processing_stage = data.get('stage')

        logger.info(f"Received neural processing webhook: {document_id} stage {processing_stage}")

        # Queue for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type='custom.neural.processing_complete',
            event_data=data,
            priority=True,
            metadata={
                'document_id': document_id,
                'stage': processing_stage
            }
        )

        return jsonify({'status': 'accepted'}), 202

    except Exception as e:
        logger.error(f"Error processing neural webhook: {e}")
        return jsonify({'error': str(e)}), 500


@custom_bp.route('/cortex/search', methods=['POST'])
@verify_custom_signature()
async def cortex_search_webhook():
    """
    Handle Cortex search result webhooks.

    Used for async search results delivery.
    """
    try:
        data = request.get_json()

        search_id = data.get('search_id')
        query = data.get('query')

        logger.info(f"Received search results webhook: {search_id}")

        # Queue for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type='custom.cortex.search_complete',
            event_data=data,
            priority=True,
            metadata={
                'search_id': search_id,
                'query': query
            }
        )

        return jsonify({'status': 'accepted'}), 202

    except Exception as e:
        logger.error(f"Error processing search webhook: {e}")
        return jsonify({'error': str(e)}), 500
