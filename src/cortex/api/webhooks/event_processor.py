"""
Event Processor - Async webhook event processing
Integrates with Cortex neural processing and smart notification hooks.

Epic: WEBHOOK-SERVER
Task: Event processing engine with Cortex integration
"""

import os
import json
import logging
import asyncio
import subprocess
from typing import Dict, Any, Optional
from datetime import datetime

from .event_queue import EventQueue

logger = logging.getLogger(__name__)


class EventProcessor:
    """
    Asynchronous event processor for webhook events.

    Features:
    - Multi-source event handling
    - Cortex neural processing integration
    - Smart notification hooks integration
    - Error handling and retry logic
    """

    def __init__(self, config: Dict[str, Any] = None):
        """
        Initialize event processor.

        Args:
            config: Processor configuration
        """
        self.config = config or {}

        # Initialize event queue
        redis_config = self.config.get('redis', {})
        self.event_queue = EventQueue(redis_config)

        # Cortex integration settings
        self.cortex_url = self.config.get('cortex_url', 'http://localhost:8000')

        # Smart hooks path
        self.hooks_path = self.config.get('hooks_path', '.claude/hooks/synapse-updates.sh')

        # Processing settings
        self.max_workers = self.config.get('max_workers', 4)
        self.poll_interval = self.config.get('poll_interval', 1)  # seconds

        self._running = False

    def _call_hook(self, hook_type: str, *args):
        """
        Call smart notification hook.

        Args:
            hook_type: Type of hook (work-started, progress, completed, etc.)
            *args: Hook arguments
        """
        try:
            if not os.path.exists(self.hooks_path):
                logger.warning(f"Hook script not found: {self.hooks_path}")
                return

            cmd = [self.hooks_path, hook_type] + list(args)

            result = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=10
            )

            if result.returncode != 0:
                logger.warning(f"Hook {hook_type} failed: {result.stderr}")
            else:
                logger.debug(f"Hook {hook_type} called successfully")

        except Exception as e:
            logger.error(f"Error calling hook {hook_type}: {e}")

    async def _process_slack_event(self, event: Dict[str, Any]):
        """
        Process Slack events.

        Args:
            event: Slack event data
        """
        event_type = event.get('type')
        event_data = event.get('data', {})

        logger.info(f"Processing Slack event: {event_type}")

        # Handle different Slack event types
        if event_type == 'slack.message.channels':
            # Process channel message
            text = event_data.get('text', '')
            channel = event_data.get('channel', '')
            user = event_data.get('user', '')

            logger.info(f"Slack message in {channel} from {user}: {text[:50]}...")

            # Send to Cortex for neural processing if relevant
            if 'synapse' in text.lower() or 'search' in text.lower():
                await self._send_to_cortex_processing(text, event_data)

        elif event_type == 'slack.app_mention':
            # Bot was mentioned - high priority
            text = event_data.get('text', '')
            channel = event_data.get('channel', '')

            logger.info(f"Synapse mentioned in {channel}: {text}")

            # Process mention with Cortex
            await self._send_to_cortex_processing(text, event_data, priority=True)

        elif event_type.startswith('slack.command'):
            # Slash command
            command = event_data.get('command', '')
            text = event_data.get('text', '')

            logger.info(f"Processing command: {command} {text}")

            # Execute command via Cortex
            await self._execute_command(command, text, event_data)

    async def _process_github_event(self, event: Dict[str, Any]):
        """
        Process GitHub events.

        Args:
            event: GitHub event data
        """
        event_type = event.get('type')
        event_data = event.get('data', {})

        logger.info(f"Processing GitHub event: {event_type}")

        # Handle different GitHub event types
        if event_type == 'github.push':
            # Code push event
            repository = event_data.get('repository', {}).get('full_name')
            commits = event_data.get('commits', [])

            logger.info(f"Push to {repository}: {len(commits)} commits")

            # Notify via hooks
            self._call_hook(
                'progress',
                'GITHUB-SYNC',
                str(len(commits)),
                f"Synced {len(commits)} commits from {repository}"
            )

        elif event_type == 'github.pull_request':
            # Pull request event
            action = event_data.get('action')
            pr_number = event_data.get('number')
            title = event_data.get('pull_request', {}).get('title')

            logger.info(f"PR #{pr_number} {action}: {title}")

            # Notify via hooks
            if action == 'opened':
                self._call_hook('work-started', f'PR-{pr_number}', title)
            elif action == 'closed':
                merged = event_data.get('pull_request', {}).get('merged', False)
                if merged:
                    self._call_hook('completed', f'PR-{pr_number}', title, 'Merged successfully')

    async def _process_custom_event(self, event: Dict[str, Any]):
        """
        Process custom events.

        Args:
            event: Custom event data
        """
        event_type = event.get('type')
        event_data = event.get('data', {})

        logger.info(f"Processing custom event: {event_type}")

        # Handle different custom event types
        if event_type == 'custom.neural.processing_complete':
            # Neural processing completed
            document_id = event_data.get('document_id')
            stage = event_data.get('stage')

            logger.info(f"Neural processing complete for {document_id} at stage {stage}")

            # Notify completion
            self._call_hook(
                'completed',
                f'NEURAL-{document_id}',
                f'Neural Processing Stage {stage}',
                f'Completed processing for document {document_id}'
            )

        elif event_type == 'custom.cortex.search_complete':
            # Search results ready
            search_id = event_data.get('search_id')
            results_count = len(event_data.get('results', []))

            logger.info(f"Search {search_id} complete: {results_count} results")

    async def _send_to_cortex_processing(
        self,
        text: str,
        metadata: Dict[str, Any],
        priority: bool = False
    ):
        """
        Send content to Cortex for neural processing.

        Args:
            text: Text content to process
            metadata: Additional metadata
            priority: Whether to prioritize processing
        """
        try:
            import aiohttp

            url = f"{self.cortex_url}/api/v1/process"

            payload = {
                'content': text,
                'metadata': metadata,
                'priority': priority,
                'source': 'webhook'
            }

            async with aiohttp.ClientSession() as session:
                async with session.post(url, json=payload) as response:
                    if response.status == 200:
                        result = await response.json()
                        logger.info(f"Sent to Cortex processing: {result.get('document_id')}")
                    else:
                        logger.error(f"Cortex processing failed: {response.status}")

        except Exception as e:
            logger.error(f"Error sending to Cortex: {e}")

    async def _execute_command(
        self,
        command: str,
        text: str,
        metadata: Dict[str, Any]
    ):
        """
        Execute slash command via Cortex.

        Args:
            command: Command name
            text: Command arguments
            metadata: Additional metadata
        """
        try:
            import aiohttp

            url = f"{self.cortex_url}/api/v1/command"

            payload = {
                'command': command,
                'arguments': text,
                'metadata': metadata
            }

            async with aiohttp.ClientSession() as session:
                async with session.post(url, json=payload) as response:
                    if response.status == 200:
                        result = await response.json()
                        logger.info(f"Command executed: {result}")
                    else:
                        logger.error(f"Command execution failed: {response.status}")

        except Exception as e:
            logger.error(f"Error executing command: {e}")

    async def process_event(self, event: Dict[str, Any]):
        """
        Process single event based on type.

        Args:
            event: Event data from queue
        """
        try:
            event_type = event.get('type', '')
            event_id = event.get('id')

            logger.info(f"Processing event {event_id}: {event_type}")

            # Route to appropriate handler
            if event_type.startswith('slack.'):
                await self._process_slack_event(event)
            elif event_type.startswith('github.'):
                await self._process_github_event(event)
            elif event_type.startswith('custom.'):
                await self._process_custom_event(event)
            else:
                logger.warning(f"Unknown event type: {event_type}")

            # Mark event as completed
            await self.event_queue.complete(event_id)

            logger.info(f"Event {event_id} processed successfully")

        except Exception as e:
            logger.error(f"Error processing event {event.get('id')}: {e}")

            # Retry event
            await self.event_queue.retry(event.get('id'), str(e))

    async def worker(self, worker_id: int):
        """
        Event processing worker.

        Args:
            worker_id: Worker identifier
        """
        logger.info(f"Worker {worker_id} started")

        while self._running:
            try:
                # Dequeue next event
                event = await self.event_queue.dequeue(timeout=self.poll_interval)

                if event:
                    await self.process_event(event)
                else:
                    # No events available
                    await asyncio.sleep(self.poll_interval)

            except Exception as e:
                logger.error(f"Worker {worker_id} error: {e}")
                await asyncio.sleep(self.poll_interval)

        logger.info(f"Worker {worker_id} stopped")

    async def start(self):
        """Start event processing workers"""
        if self._running:
            logger.warning("Event processor already running")
            return

        self._running = True
        logger.info(f"Starting event processor with {self.max_workers} workers")

        # Start worker tasks
        workers = [
            asyncio.create_task(self.worker(i))
            for i in range(self.max_workers)
        ]

        # Wait for all workers
        await asyncio.gather(*workers)

    async def stop(self):
        """Stop event processing workers"""
        logger.info("Stopping event processor")
        self._running = False

        # Close event queue
        await self.event_queue.close()
