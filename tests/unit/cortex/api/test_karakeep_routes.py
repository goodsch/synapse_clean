"""
Comprehensive Unit Tests for Karakeep API Routes

Tests cover:
- Health and configuration endpoints
- Bookmark browsing and filtering
- Tag and list operations
- Bookmark selection strategies
- Ingestion queueing
- Sync operations
- Analytics endpoints
- Error handling and validation
"""

import pytest
import asyncio
from unittest.mock import Mock, AsyncMock, patch, MagicMock
from datetime import datetime, timezone
from fastapi.testclient import TestClient
from fastapi import HTTPException, BackgroundTasks
from typing import Dict, Any, List

# Import from src
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent.parent.parent.parent.parent / "src"))

# Import from cortex package
from src.cortex.api.routes.karakeep import router
from src.cortex.integrations.karakeep import KarakeepClient, KarakeepBookmark, BookmarkSelectionCriteria


# ==================== FIXTURES ====================

@pytest.fixture
def test_client():
    """FastAPI test client"""
    from fastapi import FastAPI
    app = FastAPI()
    app.include_router(router)
    return TestClient(app)


@pytest.fixture
def mock_karakeep_client():
    """Mock Karakeep client"""
    with patch('cortex.api.routes.karakeep.create_karakeep_client') as mock:
        client = AsyncMock(spec=KarakeepClient)
        client.__aenter__.return_value = client
        client.__aexit__.return_value = None
        mock.return_value = client
        yield client


@pytest.fixture
def sample_bookmark():
    """Sample bookmark object"""
    return KarakeepBookmark(
        id='bm123',
        created_at=datetime.now(timezone.utc),
        modified_at=None,
        title='Test Bookmark',
        archived=False,
        favourited=True,
        tagging_status='tagged',
        summarization_status='summarized',
        note='Test note',
        summary='Test summary',
        tags=[{'name': 'test', 'attachedBy': 'human'}],
        content={'type': 'link', 'url': 'https://example.com'},
        assets=[]
    )


@pytest.fixture
def env_config():
    """Mock environment configuration"""
    with patch.dict('os.environ', {
        'KARAKEEP_API_URL': 'https://test.karakeep.com',
        'KARAKEEP_API_KEY': 'ak2_test_id_secret',
        'KARAKEEP_SYNC_ENABLED': 'true',
        'KARAKEEP_AUTO_SYNC_INTERVAL': '3600'
    }):
        yield


# ==================== HEALTH & CONFIG ENDPOINTS ====================

class TestHealthAndConfig:
    """Test health check and configuration endpoints"""

    def test_health_check_success(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test successful health check"""
        mock_karakeep_client.get_bookmarks.return_value = {
            'bookmarks': [sample_bookmark],
            'nextCursor': None
        }

        response = test_client.get('/karakeep/health')

        assert response.status_code == 200
        data = response.json()
        assert data['connected'] is True
        assert data['authenticated'] is True
        assert 'total_bookmarks' in data

    def test_health_check_not_configured(self, test_client):
        """Test health check when not configured"""
        with patch.dict('os.environ', {}, clear=True):
            response = test_client.get('/karakeep/health')

            assert response.status_code == 400

    def test_get_config(self, test_client, env_config):
        """Test getting current configuration"""
        response = test_client.get('/karakeep/config')

        assert response.status_code == 200
        data = response.json()
        assert data['configured'] is True
        assert data['api_url'] == 'https://test.karakeep.com'
        assert data['sync_enabled'] is True

    def test_set_config_success(self, test_client, mock_karakeep_client):
        """Test setting and validating configuration"""
        mock_karakeep_client.get_bookmarks.return_value = {
            'bookmarks': [],
            'nextCursor': None
        }

        config_data = {
            'api_url': 'https://new.karakeep.com',
            'api_key': 'ak2_new_id_secret'
        }

        response = test_client.post('/karakeep/config', json=config_data)

        assert response.status_code == 200
        data = response.json()
        assert data['success'] is True

    def test_set_config_invalid(self, test_client):
        """Test setting invalid configuration"""
        config_data = {
            'api_url': 'https://invalid.karakeep.com',
            'api_key': 'invalid_key'
        }

        with patch('cortex.api.routes.karakeep.KarakeepClient') as mock_client:
            mock_client.return_value.__aenter__.side_effect = Exception("Connection failed")

            response = test_client.post('/karakeep/config', json=config_data)

            assert response.status_code == 400


# ==================== BOOKMARK BROWSING ====================

class TestBookmarkBrowsing:
    """Test bookmark listing and browsing endpoints"""

    def test_list_bookmarks_basic(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test basic bookmark listing"""
        mock_karakeep_client.get_bookmarks.return_value = {
            'bookmarks': [sample_bookmark],
            'nextCursor': None,
            'total': 1
        }

        response = test_client.get('/karakeep/bookmarks')

        assert response.status_code == 200
        data = response.json()
        assert data['count'] == 1
        assert len(data['bookmarks']) == 1

    def test_list_bookmarks_with_filters(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test bookmark listing with filters"""
        mock_karakeep_client.get_bookmarks.return_value = {
            'bookmarks': [sample_bookmark],
            'nextCursor': None,
            'total': 1
        }

        response = test_client.get(
            '/karakeep/bookmarks',
            params={
                'limit': 25,
                'favourited': True,
                'archived': False,
                'include_content': True
            }
        )

        assert response.status_code == 200
        data = response.json()
        assert data['filters']['favourited'] is True
        assert data['filters']['archived'] is False

    def test_list_bookmarks_with_search(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test bookmark search"""
        mock_karakeep_client.search_bookmarks.return_value = {
            'bookmarks': [sample_bookmark],
            'nextCursor': None
        }

        response = test_client.get(
            '/karakeep/bookmarks',
            params={'search': 'machine learning'}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['filters']['search'] == 'machine learning'

    def test_list_bookmarks_with_tags(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test bookmark filtering by tags"""
        mock_karakeep_client.get_bookmarks_by_tag.return_value = {
            'bookmarks': [sample_bookmark],
            'nextCursor': None
        }

        response = test_client.get(
            '/karakeep/bookmarks',
            params={'tags': 'research,ml'}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['filters']['tags'] == 'research,ml'

    def test_get_bookmark_by_id(self, test_client, mock_karakeep_client, env_config, sample_bookmark):
        """Test getting specific bookmark"""
        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_get_client.return_value = mock_karakeep_client
            mock_karakeep_client.get_bookmark_by_id.return_value = sample_bookmark

            response = test_client.get('/karakeep/bookmarks/bm123')

            assert response.status_code == 200
            data = response.json()
            assert data['id'] == 'bm123'

    def test_get_bookmark_not_found(self, test_client, mock_karakeep_client, env_config):
        """Test getting non-existent bookmark"""
        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_get_client.return_value = mock_karakeep_client
            mock_karakeep_client.get_bookmark_by_id.return_value = None

            response = test_client.get('/karakeep/bookmarks/nonexistent')

            assert response.status_code == 404


# ==================== TAG & LIST OPERATIONS ====================

class TestTagsAndLists:
    """Test tag and list endpoints"""

    def test_list_tags(self, test_client, env_config):
        """Test getting all tags"""
        mock_tags = [
            {'id': 't1', 'name': 'research'},
            {'id': 't2', 'name': 'ml'}
        ]

        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_tags.return_value = mock_tags
            mock_get_client.return_value = mock_client

            response = test_client.get('/karakeep/tags')

            assert response.status_code == 200
            data = response.json()
            assert data['count'] == 2
            assert len(data['tags']) == 2

    def test_list_bookmark_lists(self, test_client, env_config):
        """Test getting all bookmark lists"""
        mock_lists = [
            {'id': 'l1', 'name': 'Reading List'},
            {'id': 'l2', 'name': 'Research'}
        ]

        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_lists.return_value = mock_lists
            mock_get_client.return_value = mock_client

            response = test_client.get('/karakeep/lists')

            assert response.status_code == 200
            data = response.json()
            assert data['count'] == 2

    def test_get_bookmarks_in_list(self, test_client, env_config, sample_bookmark):
        """Test getting bookmarks from a list"""
        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_bookmarks_in_list.return_value = [sample_bookmark]
            mock_get_client.return_value = mock_client

            response = test_client.get('/karakeep/lists/list123/bookmarks')

            assert response.status_code == 200
            data = response.json()
            assert data['list_id'] == 'list123'
            assert data['count'] == 1


# ==================== BOOKMARK SELECTION ====================

class TestBookmarkSelection:
    """Test bookmark selection strategies"""

    def test_list_selection_strategies(self, test_client):
        """Test getting available selection strategies"""
        response = test_client.get('/karakeep/selection/strategies')

        assert response.status_code == 200
        data = response.json()
        assert 'strategies' in data
        assert 'default' in data
        assert len(data['strategies']) > 0

    def test_select_bookmarks_with_strategy(self, test_client, env_config, sample_bookmark):
        """Test bookmark selection with strategy"""
        with patch('cortex.api.routes.karakeep.get_bookmark_selector') as mock_get_selector:
            mock_selector = AsyncMock()

            # Mock SelectionResult
            mock_result = Mock()
            mock_result.selected_bookmarks = [sample_bookmark]
            mock_result.total_evaluated = 100
            mock_result.criteria_used = {}
            mock_result.quality_stats = {}

            mock_selector.select_bookmarks_for_ingestion.return_value = mock_result
            mock_get_selector.return_value = mock_selector

            request_data = {
                'strategy': 'research_focused',
                'limit': 50
            }

            response = test_client.post('/karakeep/bookmarks/select', json=request_data)

            assert response.status_code == 200
            data = response.json()
            assert data['count'] == 1
            assert data['selection_strategy'] == 'research_focused'

    def test_select_bookmarks_with_custom_criteria(self, test_client, env_config, sample_bookmark):
        """Test bookmark selection with custom criteria"""
        with patch('cortex.api.routes.karakeep.get_bookmark_selector') as mock_get_selector:
            mock_selector = AsyncMock()

            mock_result = Mock()
            mock_result.selected_bookmarks = [sample_bookmark]
            mock_result.total_evaluated = 100
            mock_result.criteria_used = {}
            mock_result.quality_stats = {}

            mock_selector.select_bookmarks_by_criteria.return_value = mock_result
            mock_get_selector.return_value = mock_selector

            request_data = {
                'custom_criteria': {
                    'favourited_only': True,
                    'min_content_length': 1000
                },
                'limit': 25
            }

            response = test_client.post('/karakeep/bookmarks/select', json=request_data)

            assert response.status_code == 200
            data = response.json()
            assert data['count'] == 1

    def test_select_bookmarks_invalid_strategy(self, test_client, env_config):
        """Test bookmark selection with invalid strategy"""
        request_data = {
            'strategy': 'invalid_strategy',
            'limit': 50
        }

        response = test_client.post('/karakeep/bookmarks/select', json=request_data)

        assert response.status_code == 400

    def test_get_unprocessed_bookmarks(self, test_client, env_config, sample_bookmark):
        """Test getting unprocessed bookmarks"""
        with patch('cortex.api.routes.karakeep.get_bookmark_selector') as mock_get_selector:
            mock_selector = AsyncMock()
            mock_selector.get_unprocessed_bookmarks.return_value = [sample_bookmark]
            mock_get_selector.return_value = mock_selector

            response = test_client.get('/karakeep/bookmarks/unprocessed')

            assert response.status_code == 200
            data = response.json()
            assert data['count'] == 1

    def test_get_unprocessed_bookmarks_with_since(self, test_client, env_config, sample_bookmark):
        """Test getting unprocessed bookmarks since specific time"""
        with patch('cortex.api.routes.karakeep.get_bookmark_selector') as mock_get_selector:
            mock_selector = AsyncMock()
            mock_selector.get_unprocessed_bookmarks.return_value = [sample_bookmark]
            mock_get_selector.return_value = mock_selector

            response = test_client.get(
                '/karakeep/bookmarks/unprocessed',
                params={'since': '2025-10-01T00:00:00Z'}
            )

            assert response.status_code == 200


# ==================== INGESTION ====================

class TestIngestion:
    """Test bookmark ingestion endpoints"""

    def test_ingest_bookmarks_success(self, test_client, env_config, sample_bookmark):
        """Test successful bookmark ingestion queueing"""
        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client, \
             patch('cortex.api.routes.karakeep.QueueManager') as mock_queue_mgr:

            # Mock client
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_bookmark_by_id.return_value = sample_bookmark
            mock_get_client.return_value = mock_client

            # Mock queue manager
            mock_queue = AsyncMock()
            mock_queue_item = Mock()
            mock_queue_item.id = 'queue123'
            mock_queue_item.title = 'Test Bookmark'
            mock_queue.add_item.return_value = mock_queue_item
            mock_queue_mgr.return_value = mock_queue

            request_data = {
                'bookmark_ids': ['bm123'],
                'priority': 'high'
            }

            response = test_client.post('/karakeep/bookmarks/ingest', json=request_data)

            assert response.status_code == 200
            data = response.json()
            assert data['summary']['successfully_queued'] == 1
            assert data['summary']['errors'] == 0

    def test_ingest_bookmarks_partial_failure(self, test_client, env_config, sample_bookmark):
        """Test ingestion with some failures"""
        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client, \
             patch('cortex.api.routes.karakeep.QueueManager') as mock_queue_mgr:

            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None

            # First bookmark succeeds, second fails
            def get_bookmark_side_effect(bookmark_id):
                if bookmark_id == 'bm123':
                    return sample_bookmark
                return None

            mock_client.get_bookmark_by_id.side_effect = get_bookmark_side_effect
            mock_get_client.return_value = mock_client

            mock_queue = AsyncMock()
            mock_queue_item = Mock()
            mock_queue_item.id = 'queue123'
            mock_queue_item.title = 'Test'
            mock_queue.add_item.return_value = mock_queue_item
            mock_queue_mgr.return_value = mock_queue

            request_data = {
                'bookmark_ids': ['bm123', 'nonexistent'],
                'priority': 'normal'
            }

            response = test_client.post('/karakeep/bookmarks/ingest', json=request_data)

            assert response.status_code == 200
            data = response.json()
            assert data['summary']['successfully_queued'] == 1
            assert data['summary']['errors'] == 1


# ==================== SYNC OPERATIONS ====================

class TestSyncOperations:
    """Test sync and automation endpoints"""

    def test_manual_sync_trigger(self, test_client, env_config):
        """Test manually triggering sync"""
        response = test_client.post(
            '/karakeep/sync',
            params={'strategy': 'research_focused', 'limit': 100}
        )

        assert response.status_code == 200
        data = response.json()
        assert data['background_task'] is True
        assert data['strategy'] == 'research_focused'

    def test_manual_sync_disabled(self, test_client):
        """Test sync when disabled"""
        with patch.dict('os.environ', {'KARAKEEP_SYNC_ENABLED': 'false'}):
            response = test_client.post('/karakeep/sync')

            assert response.status_code == 400

    def test_force_sync_when_disabled(self, test_client):
        """Test force sync overrides disabled setting"""
        with patch.dict('os.environ', {'KARAKEEP_SYNC_ENABLED': 'false'}):
            response = test_client.post(
                '/karakeep/sync',
                params={'force': True}
            )

            assert response.status_code == 200

    def test_get_sync_status(self, test_client, env_config):
        """Test getting sync status"""
        response = test_client.get('/karakeep/sync/status')

        assert response.status_code == 200
        data = response.json()
        assert 'sync_enabled' in data
        assert 'sync_interval' in data


# ==================== ANALYTICS ====================

class TestAnalytics:
    """Test analytics endpoints"""

    def test_bookmark_analytics(self, test_client, env_config, sample_bookmark):
        """Test getting bookmark analytics"""
        bookmarks = [sample_bookmark] * 50  # 50 bookmarks for testing

        with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get_client:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_bookmarks.return_value = bookmarks
            mock_get_client.return_value = mock_client

            response = test_client.get('/karakeep/analytics/bookmarks')

            assert response.status_code == 200
            data = response.json()
            assert 'total_bookmarks' in data
            assert 'content_types' in data
            assert 'top_tags' in data


# ==================== ERROR HANDLING ====================

class TestErrorHandling:
    """Test error handling and edge cases"""

    def test_not_configured_error(self, test_client):
        """Test endpoints when Karakeep not configured"""
        with patch.dict('os.environ', {}, clear=True):
            with patch('cortex.api.routes.karakeep.get_karakeep_client') as mock_get:
                mock_get.return_value = None

                response = test_client.get('/karakeep/bookmarks/bm123')

                assert response.status_code == 503

    def test_api_error_handling(self, test_client, env_config):
        """Test handling of API errors"""
        with patch('cortex.api.routes.karakeep.create_karakeep_client') as mock_create:
            mock_client = AsyncMock()
            mock_client.__aenter__.return_value = mock_client
            mock_client.__aexit__.return_value = None
            mock_client.get_bookmarks.side_effect = Exception("API Error")
            mock_create.return_value = mock_client

            response = test_client.get('/karakeep/bookmarks')

            assert response.status_code == 500

    def test_invalid_datetime_format(self, test_client, env_config):
        """Test handling of invalid datetime"""
        with patch('cortex.api.routes.karakeep.get_bookmark_selector') as mock_get_selector:
            response = test_client.get(
                '/karakeep/bookmarks/unprocessed',
                params={'since': 'invalid-date'}
            )

            assert response.status_code == 400

    def test_limit_validation(self, test_client, env_config):
        """Test limit parameter validation"""
        # Test exceeding max limit
        response = test_client.get(
            '/karakeep/bookmarks',
            params={'limit': 1000}  # Max is 500
        )

        assert response.status_code == 422  # Validation error


if __name__ == '__main__':
    pytest.main([__file__, '-v', '--cov=src.cortex.api.routes.karakeep'])
