"""
Signature Verification Middleware
Verifies webhook signatures from Slack, GitHub, and custom sources.

Epic: WEBHOOK-SERVER
Task: Security middleware for webhook verification
"""

import hmac
import hashlib
import time
import logging
from typing import Optional, Callable
from functools import wraps
from flask import request, jsonify, current_app

logger = logging.getLogger(__name__)


def verify_slack_signature(f: Callable) -> Callable:
    """
    Decorator to verify Slack webhook signatures.

    Uses Slack's signature verification algorithm:
    https://api.slack.com/authentication/verifying-requests-from-slack

    Args:
        f: Route function to wrap

    Returns:
        Wrapped function with signature verification
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # Get signing secret from config
        signing_secret = current_app.config.get('SLACK_SIGNING_SECRET')

        if not signing_secret:
            logger.warning("SLACK_SIGNING_SECRET not configured - skipping verification")
            return f(*args, **kwargs)

        # Get signature from headers
        slack_signature = request.headers.get('X-Slack-Signature')
        slack_timestamp = request.headers.get('X-Slack-Request-Timestamp')

        if not slack_signature or not slack_timestamp:
            logger.error("Missing Slack signature headers")
            return jsonify({'error': 'Missing signature headers'}), 401

        # Check timestamp to prevent replay attacks (5 minutes)
        current_timestamp = int(time.time())
        if abs(current_timestamp - int(slack_timestamp)) > 60 * 5:
            logger.error("Slack request timestamp too old")
            return jsonify({'error': 'Request timestamp too old'}), 401

        # Get request body
        body = request.get_data(as_text=True)

        # Construct signature base string
        sig_basestring = f"v0:{slack_timestamp}:{body}"

        # Calculate expected signature
        expected_signature = 'v0=' + hmac.new(
            signing_secret.encode(),
            sig_basestring.encode(),
            hashlib.sha256
        ).hexdigest()

        # Compare signatures (constant-time comparison)
        if not hmac.compare_digest(expected_signature, slack_signature):
            logger.error("Invalid Slack signature")
            return jsonify({'error': 'Invalid signature'}), 401

        logger.debug("Slack signature verified successfully")
        return f(*args, **kwargs)

    return decorated_function


def verify_github_signature(f: Callable) -> Callable:
    """
    Decorator to verify GitHub webhook signatures.

    Uses GitHub's signature verification algorithm:
    https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries

    Args:
        f: Route function to wrap

    Returns:
        Wrapped function with signature verification
    """
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # Get webhook secret from config
        webhook_secret = current_app.config.get('GITHUB_WEBHOOK_SECRET')

        if not webhook_secret:
            logger.warning("GITHUB_WEBHOOK_SECRET not configured - skipping verification")
            return f(*args, **kwargs)

        # Get signature from headers
        github_signature = request.headers.get('X-Hub-Signature-256')

        if not github_signature:
            logger.error("Missing GitHub signature header")
            return jsonify({'error': 'Missing signature header'}), 401

        # Get request body
        body = request.get_data()

        # Calculate expected signature
        expected_signature = 'sha256=' + hmac.new(
            webhook_secret.encode(),
            body,
            hashlib.sha256
        ).hexdigest()

        # Compare signatures (constant-time comparison)
        if not hmac.compare_digest(expected_signature, github_signature):
            logger.error("Invalid GitHub signature")
            return jsonify({'error': 'Invalid signature'}), 401

        logger.debug("GitHub signature verified successfully")
        return f(*args, **kwargs)

    return decorated_function


def verify_custom_signature(
    secret_key: Optional[str] = None,
    header_name: str = 'X-Webhook-Signature'
) -> Callable:
    """
    Decorator factory for custom webhook signature verification.

    Uses HMAC-SHA256 for signature verification.

    Args:
        secret_key: Secret key for signature verification (optional, uses config)
        header_name: Name of signature header

    Returns:
        Decorator function
    """
    def decorator(f: Callable) -> Callable:
        @wraps(f)
        def decorated_function(*args, **kwargs):
            # Get secret key
            key = secret_key or current_app.config.get('SECRET_KEY')

            if not key:
                logger.warning("No secret key configured - skipping verification")
                return f(*args, **kwargs)

            # Get signature from headers
            signature = request.headers.get(header_name)

            if not signature:
                logger.error(f"Missing signature header: {header_name}")
                return jsonify({'error': 'Missing signature header'}), 401

            # Get request body
            body = request.get_data()

            # Calculate expected signature
            expected_signature = hmac.new(
                key.encode(),
                body,
                hashlib.sha256
            ).hexdigest()

            # Compare signatures (constant-time comparison)
            if not hmac.compare_digest(expected_signature, signature):
                logger.error("Invalid custom signature")
                return jsonify({'error': 'Invalid signature'}), 401

            logger.debug("Custom signature verified successfully")
            return f(*args, **kwargs)

        return decorated_function

    return decorator


def verify_webhook_signature(
    source: str,
    secret_key: Optional[str] = None
) -> Callable:
    """
    Universal webhook signature verifier.

    Automatically selects verification method based on source.

    Args:
        source: Webhook source ('slack', 'github', 'custom')
        secret_key: Secret key for custom verification

    Returns:
        Appropriate verification decorator
    """
    if source == 'slack':
        return verify_slack_signature
    elif source == 'github':
        return verify_github_signature
    elif source == 'custom':
        return verify_custom_signature(secret_key)
    else:
        logger.warning(f"Unknown webhook source: {source}")
        # Return pass-through decorator for unknown sources
        def passthrough(f):
            return f
        return passthrough
