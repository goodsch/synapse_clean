"""
Slack Webhook Routes
Handles incoming webhooks from Slack.

Epic: WEBHOOK-SERVER
Task: Slack event routing and handling
"""

import logging
from flask import Blueprint, request, jsonify, current_app

from ..middleware.signature_verification import verify_slack_signature

logger = logging.getLogger(__name__)

slack_bp = Blueprint('slack', __name__)


@slack_bp.route('/events', methods=['POST'])
@verify_slack_signature
async def slack_events():
    """
    Handle Slack event subscriptions.

    Handles various Slack events:
    - message.channels
    - app_mention
    - reaction_added
    - etc.
    """
    try:
        data = request.get_json()

        # Handle URL verification challenge
        if data.get('type') == 'url_verification':
            logger.info("Slack URL verification challenge received")
            return jsonify({'challenge': data.get('challenge')})

        # Handle event callback
        if data.get('type') == 'event_callback':
            event = data.get('event', {})
            event_type = event.get('type')

            logger.info(f"Received Slack event: {event_type}")

            # Queue event for async processing
            event_queue = current_app.event_queue
            await event_queue.enqueue(
                event_type=f'slack.{event_type}',
                event_data=event,
                metadata={
                    'team_id': data.get('team_id'),
                    'api_app_id': data.get('api_app_id'),
                    'event_id': data.get('event_id'),
                    'event_time': data.get('event_time')
                }
            )

            return jsonify({'ok': True})

        logger.warning(f"Unknown Slack event type: {data.get('type')}")
        return jsonify({'ok': False, 'error': 'Unknown event type'}), 400

    except Exception as e:
        logger.error(f"Error processing Slack event: {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500


@slack_bp.route('/interactions', methods=['POST'])
@verify_slack_signature
async def slack_interactions():
    """
    Handle Slack interactive components.

    Handles:
    - Button clicks
    - Modal submissions
    - Dropdown selections
    """
    try:
        import json

        # Slack sends interactions as form-encoded JSON
        payload = json.loads(request.form.get('payload'))

        interaction_type = payload.get('type')
        logger.info(f"Received Slack interaction: {interaction_type}")

        # Queue interaction for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type=f'slack.interaction.{interaction_type}',
            event_data=payload,
            priority=True,  # Interactions need faster processing
            metadata={
                'team_id': payload.get('team', {}).get('id'),
                'user_id': payload.get('user', {}).get('id'),
                'trigger_id': payload.get('trigger_id')
            }
        )

        return jsonify({'ok': True})

    except Exception as e:
        logger.error(f"Error processing Slack interaction: {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500


@slack_bp.route('/commands', methods=['POST'])
@verify_slack_signature
async def slack_commands():
    """
    Handle Slack slash commands.

    Example: /synapse search "neural pathways"
    """
    try:
        command = request.form.get('command')
        text = request.form.get('text')
        user_id = request.form.get('user_id')
        channel_id = request.form.get('channel_id')

        logger.info(f"Received Slack command: {command} {text}")

        # Queue command for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type=f'slack.command{command}',
            event_data={
                'command': command,
                'text': text,
                'user_id': user_id,
                'channel_id': channel_id,
                'response_url': request.form.get('response_url')
            },
            priority=True,
            metadata={
                'team_id': request.form.get('team_id'),
                'trigger_id': request.form.get('trigger_id')
            }
        )

        # Return immediate acknowledgment
        return jsonify({
            'response_type': 'in_channel',
            'text': f"Processing command: {command} {text}..."
        })

    except Exception as e:
        logger.error(f"Error processing Slack command: {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500


@slack_bp.route('/options', methods=['POST'])
@verify_slack_signature
async def slack_options():
    """
    Handle Slack options load requests (for dynamic menus).
    """
    try:
        data = request.get_json()

        logger.info("Received Slack options load request")

        # Queue for async processing
        event_queue = current_app.event_queue
        await event_queue.enqueue(
            event_type='slack.options_load',
            event_data=data,
            priority=True
        )

        # Return default options (can be replaced with dynamic loading)
        return jsonify({
            'options': [
                {'text': {'type': 'plain_text', 'text': 'Option 1'}, 'value': 'opt1'},
                {'text': {'type': 'plain_text', 'text': 'Option 2'}, 'value': 'opt2'}
            ]
        })

    except Exception as e:
        logger.error(f"Error processing Slack options load: {e}")
        return jsonify({'ok': False, 'error': str(e)}), 500
