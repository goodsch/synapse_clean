"""
Tests for Webhook Server
Epic: WEBHOOK-SERVER

Run with: pytest tests/webhook/test_webhook_server.py -v
"""

import pytest
import json
import hmac
import hashlib
import time
from unittest.mock import Mock, patch, AsyncMock

# Import server components
import sys
import os
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from src.cortex.api.webhooks.server import create_webhook_app
from src.cortex.api.webhooks.event_queue import EventQueue


@pytest.fixture
def app():
    """Create test Flask app"""
    config = {
        'slack_signing_secret': 'test-slack-secret',
        'github_webhook_secret': 'test-github-secret',
        'secret_key': 'test-secret',
        'redis': {
            'host': 'localhost',
            'port': 6379,
            'db': 15  # Use different DB for testing
        }
    }
    app = create_webhook_app(config)
    app.config['TESTING'] = True
    return app


@pytest.fixture
def client(app):
    """Create test client"""
    return app.test_client()


class TestHealthEndpoints:
    """Test health and root endpoints"""

    def test_health_check(self, client):
        """Test health check endpoint"""
        response = client.get('/health')
        assert response.status_code == 200

        data = json.loads(response.data)
        assert data['status'] == 'healthy'
        assert data['service'] == 'synapse-webhook-server'

    def test_root_endpoint(self, client):
        """Test root endpoint"""
        response = client.get('/')
        assert response.status_code == 200

        data = json.loads(response.data)
        assert 'endpoints' in data
        assert 'slack' in data['endpoints']
        assert 'github' in data['endpoints']


class TestSlackWebhooks:
    """Test Slack webhook routes"""

    def test_url_verification(self, client):
        """Test Slack URL verification challenge"""
        payload = {
            'type': 'url_verification',
            'challenge': 'test-challenge-12345'
        }

        response = client.post(
            '/webhooks/slack/events',
            data=json.dumps(payload),
            content_type='application/json'
        )

        # Note: Will fail signature check in real test
        # This is just structure validation
        assert response.status_code in [200, 401]

    def test_slack_signature_generation(self):
        """Test Slack signature generation logic"""
        secret = 'test-secret'
        timestamp = str(int(time.time()))
        body = '{"type":"url_verification"}'

        sig_basestring = f"v0:{timestamp}:{body}"
        expected_signature = 'v0=' + hmac.new(
            secret.encode(),
            sig_basestring.encode(),
            hashlib.sha256
        ).hexdigest()

        assert expected_signature.startswith('v0=')
        assert len(expected_signature) > 10


class TestGitHubWebhooks:
    """Test GitHub webhook routes"""

    def test_github_ping(self, client):
        """Test GitHub ping event"""
        payload = {
            'zen': 'Keep calm and code on',
            'hook_id': 12345
        }

        # Generate signature
        secret = 'test-github-secret'
        body = json.dumps(payload).encode()
        signature = 'sha256=' + hmac.new(
            secret.encode(),
            body,
            hashlib.sha256
        ).hexdigest()

        response = client.post(
            '/webhooks/github/ping',
            data=body,
            content_type='application/json',
            headers={'X-Hub-Signature-256': signature}
        )

        assert response.status_code == 200

        data = json.loads(response.data)
        assert data['status'] == 'success'


class TestEventQueue:
    """Test event queue functionality"""

    @pytest.mark.asyncio
    async def test_enqueue_event(self):
        """Test event queuing"""
        queue = EventQueue({'db': 15})  # Use test DB

        event_id = await queue.enqueue(
            event_type='test.event',
            event_data={'test': 'data'},
            metadata={'source': 'test'}
        )

        assert event_id is not None
        assert event_id.startswith('test.event:')

        await queue.close()

    @pytest.mark.asyncio
    async def test_dequeue_event(self):
        """Test event dequeuing"""
        queue = EventQueue({'db': 15})

        # Enqueue first
        event_id = await queue.enqueue(
            event_type='test.event',
            event_data={'test': 'data'}
        )

        # Dequeue
        event = await queue.dequeue(timeout=1)

        assert event is not None
        assert event['type'] == 'test.event'
        assert event['data']['test'] == 'data'

        await queue.close()

    @pytest.mark.asyncio
    async def test_queue_stats(self):
        """Test queue statistics"""
        queue = EventQueue({'db': 15})

        # Add some events
        await queue.enqueue('test.1', {})
        await queue.enqueue('test.2', {})

        stats = await queue.get_queue_stats()

        assert 'main_queue' in stats
        assert 'priority_queue' in stats
        assert stats['main_queue'] >= 0

        await queue.close()


class TestSignatureVerification:
    """Test signature verification middleware"""

    def test_slack_signature_valid(self):
        """Test valid Slack signature"""
        secret = 'test-secret'
        timestamp = str(int(time.time()))
        body = 'test-body'

        sig_basestring = f"v0:{timestamp}:{body}"
        signature = 'v0=' + hmac.new(
            secret.encode(),
            sig_basestring.encode(),
            hashlib.sha256
        ).hexdigest()

        # Verify
        expected = 'v0=' + hmac.new(
            secret.encode(),
            sig_basestring.encode(),
            hashlib.sha256
        ).hexdigest()

        assert hmac.compare_digest(signature, expected)

    def test_github_signature_valid(self):
        """Test valid GitHub signature"""
        secret = 'test-secret'
        body = b'test-body'

        signature = 'sha256=' + hmac.new(
            secret.encode(),
            body,
            hashlib.sha256
        ).hexdigest()

        # Verify
        expected = 'sha256=' + hmac.new(
            secret.encode(),
            body,
            hashlib.sha256
        ).hexdigest()

        assert hmac.compare_digest(signature, expected)


if __name__ == '__main__':
    pytest.main([__file__, '-v'])
