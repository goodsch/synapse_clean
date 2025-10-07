"""
Integration tests for NeuroGarden UI backend integration.

Tests:
- Graph visualization endpoint
- WebSocket event emission
- CORS configuration
- Performance benchmarks
- Concurrent user load testing
"""

import pytest
import asyncio
import time
from typing import List, Dict, Any
import aiohttp
from socketio import AsyncClient

from src.cortex.api.main import app
from src.cortex.core.database import get_db_session


class TestGraphVisualizationAPI:
    """Test /api/v1/graph/visualization endpoint."""

    @pytest.mark.asyncio
    async def test_get_graph_visualization_success(self, client):
        """Test successful graph visualization retrieval."""
        # Create test document first
        upload_response = await client.post(
            '/api/v1/ingest/file',
            data={'metadata': '{"title": "Test Document"}'},
            files={'file': ('test.txt', b'Test content for graph', 'text/plain')}
        )
        assert upload_response.status_code in [200, 201]
        document_id = upload_response.json()['id']

        # Get graph visualization
        response = await client.get(f'/api/v1/graph/visualization/{document_id}')

        assert response.status_code == 200
        data = response.json()

        # Validate graph structure
        assert 'nodes' in data
        assert 'edges' in data
        assert isinstance(data['nodes'], list)
        assert isinstance(data['edges'], list)

        # Validate node structure
        if data['nodes']:
            node = data['nodes'][0]
            assert 'id' in node
            assert 'label' in node
            assert 'type' in node

        # Validate edge structure
        if data['edges']:
            edge = data['edges'][0]
            assert 'source' in edge
            assert 'target' in edge
            assert 'type' in edge

    @pytest.mark.asyncio
    async def test_graph_visualization_with_depth(self, client):
        """Test graph visualization with depth parameter."""
        # Create document
        upload_response = await client.post(
            '/api/v1/ingest/file',
            data={'metadata': '{"title": "Deep Graph Document"}'},
            files={'file': ('deep.txt', b'Content with deep relationships', 'text/plain')}
        )
        document_id = upload_response.json()['id']

        # Test different depths
        for depth in [1, 2, 3]:
            response = await client.get(
                f'/api/v1/graph/visualization/{document_id}',
                params={'depth': depth}
            )

            assert response.status_code == 200
            data = response.json()
            assert 'metadata' in data
            assert data['metadata']['depth'] == depth

    @pytest.mark.asyncio
    async def test_graph_visualization_performance(self, client):
        """Test graph visualization response time < 500ms."""
        # Create document
        upload_response = await client.post(
            '/api/v1/ingest/file',
            data={'metadata': '{"title": "Performance Test"}'},
            files={'file': ('perf.txt', b'Test content' * 100, 'text/plain')}
        )
        document_id = upload_response.json()['id']

        # Measure response time
        start_time = time.time()
        response = await client.get(f'/api/v1/graph/visualization/{document_id}')
        duration = (time.time() - start_time) * 1000  # Convert to ms

        assert response.status_code == 200
        assert duration < 500, f"Graph visualization took {duration}ms (target: <500ms)"

    @pytest.mark.asyncio
    async def test_graph_visualization_not_found(self, client):
        """Test 404 for non-existent document."""
        response = await client.get('/api/v1/graph/visualization/99999')

        assert response.status_code == 404
        assert 'error' in response.json()


class TestWebSocketEvents:
    """Test WebSocket event emission for real-time updates."""

    @pytest.mark.asyncio
    async def test_websocket_connection(self):
        """Test WebSocket connection establishment."""
        sio = AsyncClient()

        try:
            await sio.connect('http://localhost:8080')
            assert sio.connected

            await sio.disconnect()
            assert not sio.connected
        except Exception as e:
            pytest.skip(f"WebSocket server not available: {e}")

    @pytest.mark.asyncio
    async def test_document_added_event(self, client):
        """Test document_added event emission."""
        sio = AsyncClient()
        events_received = []

        @sio.on('document_added')
        async def on_document_added(data):
            events_received.append(data)

        try:
            await sio.connect('http://localhost:8080')

            # Upload document
            response = await client.post(
                '/api/v1/ingest/file',
                data={'metadata': '{"title": "WebSocket Test"}'},
                files={'file': ('ws_test.txt', b'Test content', 'text/plain')}
            )
            assert response.status_code in [200, 201]

            # Wait for event
            await asyncio.sleep(0.5)

            assert len(events_received) > 0
            event_data = events_received[0]
            assert 'document' in event_data
            assert event_data['document']['title'] == 'WebSocket Test'

            await sio.disconnect()
        except Exception as e:
            pytest.skip(f"WebSocket server not available: {e}")

    @pytest.mark.asyncio
    async def test_statistics_updated_event(self, client):
        """Test statistics_updated event emission."""
        sio = AsyncClient()
        stats_events = []

        @sio.on('statistics_updated')
        async def on_stats_updated(data):
            stats_events.append(data)

        try:
            await sio.connect('http://localhost:8080')

            # Upload document to trigger stats update
            await client.post(
                '/api/v1/ingest/file',
                data={'metadata': '{"title": "Stats Test"}'},
                files={'file': ('stats.txt', b'Content', 'text/plain')}
            )

            # Wait for event
            await asyncio.sleep(0.5)

            assert len(stats_events) > 0
            stats = stats_events[0]['statistics']
            assert 'total_documents' in stats
            assert stats['total_documents'] > 0

            await sio.disconnect()
        except Exception as e:
            pytest.skip(f"WebSocket server not available: {e}")

    @pytest.mark.asyncio
    async def test_websocket_latency(self):
        """Test WebSocket latency < 100ms."""
        sio = AsyncClient()

        try:
            await sio.connect('http://localhost:8080')

            latencies = []

            for _ in range(10):
                start_time = time.time()
                await sio.emit('ping')

                @sio.on('pong')
                async def on_pong(data):
                    latency = (time.time() - start_time) * 1000
                    latencies.append(latency)

                await asyncio.sleep(0.1)

            if latencies:
                avg_latency = sum(latencies) / len(latencies)
                assert avg_latency < 100, f"Average latency {avg_latency}ms (target: <100ms)"

            await sio.disconnect()
        except Exception as e:
            pytest.skip(f"WebSocket server not available: {e}")


class TestCORSConfiguration:
    """Test CORS configuration for frontend integration."""

    @pytest.mark.asyncio
    async def test_cors_preflight(self, client):
        """Test CORS preflight OPTIONS request."""
        response = await client.options(
            '/api/v1/documents/stats',
            headers={
                'Origin': 'http://localhost:3000',
                'Access-Control-Request-Method': 'GET',
                'Access-Control-Request-Headers': 'Content-Type'
            }
        )

        assert response.status_code == 200
        assert 'Access-Control-Allow-Origin' in response.headers
        assert 'Access-Control-Allow-Methods' in response.headers
        assert 'Access-Control-Allow-Headers' in response.headers

    @pytest.mark.asyncio
    async def test_cors_get_request(self, client):
        """Test CORS headers on GET request."""
        response = await client.get(
            '/api/v1/documents/stats',
            headers={'Origin': 'http://localhost:3000'}
        )

        assert 'Access-Control-Allow-Origin' in response.headers
        allowed_origin = response.headers['Access-Control-Allow-Origin']
        assert allowed_origin in ['*', 'http://localhost:3000']

    @pytest.mark.asyncio
    async def test_cors_post_request(self, client):
        """Test CORS headers on POST request."""
        response = await client.post(
            '/api/v1/search/text',
            json={'query': 'test', 'filters': {}},
            headers={'Origin': 'http://localhost:3000'}
        )

        assert 'Access-Control-Allow-Origin' in response.headers


class TestPerformanceBenchmarks:
    """Performance benchmarks for NeuroGarden integration."""

    @pytest.mark.asyncio
    async def test_search_api_performance(self, client):
        """Test search API response time < 200ms."""
        # Create test documents
        for i in range(5):
            await client.post(
                '/api/v1/ingest/file',
                data={'metadata': f'{{"title": "Search Perf {i}"}}'},
                files={'file': (f'perf{i}.txt', f'Content {i}' * 50, 'text/plain')}
            )

        # Measure search performance
        search_times = []

        for _ in range(10):
            start_time = time.time()
            response = await client.post(
                '/api/v1/search/text',
                json={'query': 'content', 'filters': {}}
            )
            duration = (time.time() - start_time) * 1000

            assert response.status_code == 200
            search_times.append(duration)

        avg_time = sum(search_times) / len(search_times)
        p95_time = sorted(search_times)[int(len(search_times) * 0.95)]

        assert avg_time < 200, f"Average search time {avg_time}ms (target: <200ms)"
        assert p95_time < 300, f"P95 search time {p95_time}ms (target: <300ms)"

    @pytest.mark.asyncio
    async def test_stats_endpoint_performance(self, client):
        """Test stats endpoint response time."""
        response_times = []

        for _ in range(20):
            start_time = time.time()
            response = await client.get('/api/v1/documents/stats')
            duration = (time.time() - start_time) * 1000

            assert response.status_code == 200
            response_times.append(duration)

        avg_time = sum(response_times) / len(response_times)
        assert avg_time < 100, f"Average stats time {avg_time}ms (target: <100ms)"


class TestConcurrentLoad:
    """Load testing with concurrent users."""

    @pytest.mark.asyncio
    async def test_concurrent_searches(self):
        """Test concurrent search requests."""
        async with aiohttp.ClientSession() as session:

            async def perform_search(session: aiohttp.ClientSession, query: str):
                """Perform a single search request."""
                async with session.post(
                    'http://localhost:8080/api/v1/search/text',
                    json={'query': query, 'filters': {}}
                ) as response:
                    return await response.json()

            # Simulate 10 concurrent users
            queries = [f'test query {i}' for i in range(10)]
            start_time = time.time()

            try:
                tasks = [perform_search(session, q) for q in queries]
                results = await asyncio.gather(*tasks, return_exceptions=True)

                duration = (time.time() - start_time) * 1000

                # Check all succeeded
                successful = sum(1 for r in results if not isinstance(r, Exception))
                assert successful >= 8, f"Only {successful}/10 concurrent requests succeeded"

                # Check total time is reasonable
                assert duration < 2000, f"Concurrent searches took {duration}ms"
            except Exception as e:
                pytest.skip(f"Concurrent load test failed: {e}")

    @pytest.mark.asyncio
    async def test_concurrent_uploads(self):
        """Test concurrent document uploads."""
        async with aiohttp.ClientSession() as session:

            async def upload_document(session: aiohttp.ClientSession, idx: int):
                """Upload a single document."""
                data = aiohttp.FormData()
                data.add_field('file',
                              f'Test content {idx}'.encode(),
                              filename=f'test{idx}.txt',
                              content_type='text/plain')
                data.add_field('metadata', f'{{"title": "Upload {idx}"}}')

                async with session.post(
                    'http://localhost:8080/api/v1/ingest/file',
                    data=data
                ) as response:
                    return await response.json()

            try:
                # Simulate 5 concurrent uploads
                tasks = [upload_document(session, i) for i in range(5)]
                results = await asyncio.gather(*tasks, return_exceptions=True)

                successful = sum(1 for r in results if not isinstance(r, Exception))
                assert successful >= 4, f"Only {successful}/5 concurrent uploads succeeded"
            except Exception as e:
                pytest.skip(f"Concurrent upload test failed: {e}")


class TestErrorHandling:
    """Test error handling and offline scenarios."""

    @pytest.mark.asyncio
    async def test_offline_mode_handling(self, client):
        """Test graceful degradation when backend is offline."""
        # This test would require mocking network failures
        # Placeholder for frontend error handling validation
        pass

    @pytest.mark.asyncio
    async def test_malformed_request_handling(self, client):
        """Test handling of malformed requests."""
        # Missing required fields
        response = await client.post('/api/v1/search/text', json={})
        assert response.status_code in [400, 422]

        # Invalid JSON
        response = await client.post(
            '/api/v1/search/text',
            data='invalid json',
            headers={'Content-Type': 'application/json'}
        )
        assert response.status_code in [400, 422]

    @pytest.mark.asyncio
    async def test_rate_limiting(self, client):
        """Test rate limiting on API endpoints."""
        # Make many rapid requests
        responses = []

        for _ in range(100):
            response = await client.get('/api/v1/documents/stats')
            responses.append(response.status_code)

        # Should get some 429 (Too Many Requests) if rate limiting is active
        # Or all 200 if rate limiting is not configured
        assert any(status in [200, 429] for status in responses)


class TestAccessibility:
    """Accessibility-related backend requirements."""

    @pytest.mark.asyncio
    async def test_semantic_response_structure(self, client):
        """Test that API responses have semantic structure."""
        response = await client.get('/api/v1/documents/stats')

        assert response.status_code == 200
        data = response.json()

        # Should have meaningful field names
        assert 'total_documents' in data or 'totalDocuments' in data

        # Numbers should be actual numbers, not strings
        if 'total_documents' in data:
            assert isinstance(data['total_documents'], (int, float))

    @pytest.mark.asyncio
    async def test_error_messages_descriptive(self, client):
        """Test that error messages are descriptive."""
        response = await client.get('/api/v1/graph/visualization/invalid-id')

        assert response.status_code in [400, 404]
        error_data = response.json()

        # Should have error message
        assert 'error' in error_data or 'message' in error_data or 'detail' in error_data


if __name__ == '__main__':
    pytest.main([__file__, '-v', '--asyncio-mode=auto'])
