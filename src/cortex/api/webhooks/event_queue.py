"""
Event Queue - Redis-based async event processing
Handles webhook events asynchronously for better performance.

Epic: WEBHOOK-SERVER
Task: Event queue implementation with Redis
"""

import json
import logging
import asyncio
from typing import Dict, Any, Optional, List
from datetime import datetime
import redis.asyncio as redis

logger = logging.getLogger(__name__)


class EventQueue:
    """
    Redis-based event queue for async webhook processing.

    Features:
    - Async event queuing
    - Priority-based processing
    - Event retry logic
    - Dead letter queue for failed events
    """

    def __init__(self, redis_config: Dict[str, Any] = None):
        """
        Initialize event queue.

        Args:
            redis_config: Redis connection configuration
        """
        config = redis_config or {}

        self.redis_host = config.get('host', 'localhost')
        self.redis_port = config.get('port', 6379)
        self.redis_password = config.get('password', '')
        self.redis_db = config.get('db', 1)

        # Queue names
        self.main_queue = 'synapse:webhooks:events'
        self.processing_queue = 'synapse:webhooks:processing'
        self.dlq = 'synapse:webhooks:dlq'
        self.priority_queue = 'synapse:webhooks:priority'

        # Retry configuration
        self.max_retries = config.get('max_retries', 3)
        self.retry_delay = config.get('retry_delay', 60)  # seconds

        self._redis: Optional[redis.Redis] = None

    async def _get_redis(self) -> redis.Redis:
        """Get or create Redis connection"""
        if self._redis is None:
            self._redis = await redis.Redis(
                host=self.redis_host,
                port=self.redis_port,
                password=self.redis_password if self.redis_password else None,
                db=self.redis_db,
                decode_responses=True
            )
        return self._redis

    async def enqueue(
        self,
        event_type: str,
        event_data: Dict[str, Any],
        priority: bool = False,
        metadata: Dict[str, Any] = None
    ) -> str:
        """
        Add event to queue.

        Args:
            event_type: Type of event (slack.message, github.push, etc.)
            event_data: Event payload data
            priority: Whether to use priority queue
            metadata: Additional metadata

        Returns:
            Event ID
        """
        try:
            r = await self._get_redis()

            # Generate event ID
            event_id = f"{event_type}:{datetime.utcnow().timestamp()}"

            # Create event object
            event = {
                'id': event_id,
                'type': event_type,
                'data': event_data,
                'metadata': metadata or {},
                'created_at': datetime.utcnow().isoformat(),
                'retry_count': 0,
                'status': 'queued'
            }

            # Serialize event
            event_json = json.dumps(event)

            # Add to appropriate queue
            queue_name = self.priority_queue if priority else self.main_queue
            await r.lpush(queue_name, event_json)

            logger.info(f"Event {event_id} queued to {queue_name}")

            return event_id

        except Exception as e:
            logger.error(f"Failed to enqueue event: {e}")
            raise

    async def dequeue(self, timeout: int = 5) -> Optional[Dict[str, Any]]:
        """
        Retrieve next event from queue.

        Args:
            timeout: Timeout in seconds for blocking pop

        Returns:
            Event data or None if timeout
        """
        try:
            r = await self._get_redis()

            # Try priority queue first, then main queue
            result = await r.brpop([self.priority_queue, self.main_queue], timeout=timeout)

            if not result:
                return None

            queue_name, event_json = result
            event = json.loads(event_json)

            # Move to processing queue
            event['status'] = 'processing'
            event['processing_started_at'] = datetime.utcnow().isoformat()

            await r.lpush(self.processing_queue, json.dumps(event))

            logger.info(f"Event {event['id']} dequeued from {queue_name}")

            return event

        except Exception as e:
            logger.error(f"Failed to dequeue event: {e}")
            return None

    async def complete(self, event_id: str) -> bool:
        """
        Mark event as completed and remove from processing queue.

        Args:
            event_id: Event identifier

        Returns:
            Success status
        """
        try:
            r = await self._get_redis()

            # Find and remove event from processing queue
            processing_events = await r.lrange(self.processing_queue, 0, -1)

            for event_json in processing_events:
                event = json.loads(event_json)
                if event['id'] == event_id:
                    await r.lrem(self.processing_queue, 1, event_json)
                    logger.info(f"Event {event_id} completed")
                    return True

            logger.warning(f"Event {event_id} not found in processing queue")
            return False

        except Exception as e:
            logger.error(f"Failed to complete event {event_id}: {e}")
            return False

    async def retry(self, event_id: str, error: str = None) -> bool:
        """
        Retry failed event or move to DLQ.

        Args:
            event_id: Event identifier
            error: Error message

        Returns:
            Success status
        """
        try:
            r = await self._get_redis()

            # Find event in processing queue
            processing_events = await r.lrange(self.processing_queue, 0, -1)

            for event_json in processing_events:
                event = json.loads(event_json)
                if event['id'] == event_id:
                    event['retry_count'] += 1
                    event['last_error'] = error
                    event['last_retry_at'] = datetime.utcnow().isoformat()

                    # Remove from processing queue
                    await r.lrem(self.processing_queue, 1, event_json)

                    # Check retry limit
                    if event['retry_count'] >= self.max_retries:
                        # Move to DLQ
                        event['status'] = 'failed'
                        await r.lpush(self.dlq, json.dumps(event))
                        logger.warning(f"Event {event_id} moved to DLQ after {self.max_retries} retries")
                    else:
                        # Re-queue for retry
                        event['status'] = 'retrying'
                        await r.lpush(self.main_queue, json.dumps(event))
                        logger.info(f"Event {event_id} re-queued for retry ({event['retry_count']}/{self.max_retries})")

                    return True

            logger.warning(f"Event {event_id} not found in processing queue")
            return False

        except Exception as e:
            logger.error(f"Failed to retry event {event_id}: {e}")
            return False

    async def get_queue_stats(self) -> Dict[str, int]:
        """
        Get queue statistics.

        Returns:
            Dictionary with queue lengths
        """
        try:
            r = await self._get_redis()

            stats = {
                'main_queue': await r.llen(self.main_queue),
                'priority_queue': await r.llen(self.priority_queue),
                'processing_queue': await r.llen(self.processing_queue),
                'dlq': await r.llen(self.dlq)
            }

            return stats

        except Exception as e:
            logger.error(f"Failed to get queue stats: {e}")
            return {}

    async def close(self):
        """Close Redis connection"""
        if self._redis:
            await self._redis.close()
            self._redis = None
