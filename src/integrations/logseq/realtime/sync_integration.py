"""
Integration between LogseqSyncEngine and WebSocket Real-time Events

This module demonstrates how to integrate real-time WebSocket events
with the existing LogseqSyncEngine.
"""

import asyncio
import logging
from typing import Optional, List, Dict, Any
from uuid import UUID

from ..sync_engine import LogseqSyncEngine, SyncResult, SyncDirection
from .websocket_server import WebSocketManager, LogseqRealtimeSync, EventType


class RealtimeSyncEngine(LogseqSyncEngine):
    """
    Extended LogseqSyncEngine with real-time WebSocket event broadcasting.

    Emits events for:
    - Sync start/completion
    - Page updates
    - Block changes
    - Link modifications
    """

    def __init__(self,
                 logseq_db_path: str,
                 ws_manager: Optional[WebSocketManager] = None,
                 ingestion_config: Optional[Any] = None):
        """
        Initialize realtime sync engine.

        Args:
            logseq_db_path: Path to Logseq database
            ws_manager: WebSocket manager (creates one if None)
            ingestion_config: Ingestion configuration
        """
        super().__init__(logseq_db_path, ingestion_config)

        # WebSocket integration
        self.ws_manager = ws_manager or WebSocketManager()
        self.realtime_sync = LogseqRealtimeSync(self.ws_manager, self)

        # Track if we own the WebSocket manager (for cleanup)
        self._owns_ws_manager = ws_manager is None

    async def start_realtime(self):
        """Start WebSocket server for real-time events"""
        if self._owns_ws_manager:
            await self.ws_manager.start()
            self.logger.info("Real-time WebSocket server started")

    async def stop_realtime(self):
        """Stop WebSocket server"""
        if self._owns_ws_manager:
            await self.ws_manager.stop()
            self.logger.info("Real-time WebSocket server stopped")

    async def sync_to_synapse(self,
                             page_ids: Optional[List[int]] = None) -> SyncResult:
        """
        Sync Logseq pages to Synapse with real-time events.

        Emits:
        - SYNC_STARTED before sync begins
        - PAGE_UPDATED for each page synced
        - SYNC_COMPLETED when finished
        """
        # Emit sync started event
        await self.realtime_sync.emit_sync_started(
            sync_type="to_synapse",
            metadata={'page_ids': page_ids}
        )

        try:
            # Perform actual sync
            result = await super().sync_to_synapse(page_ids)

            # Emit completion event
            await self.realtime_sync.emit_sync_completed(
                sync_type="to_synapse",
                result={
                    'status': result.status.value,
                    'pages_synced': result.pages_synced,
                    'blocks_synced': result.blocks_synced,
                    'chunks_created': result.chunks_created,
                    'sync_time': result.sync_time
                }
            )

            return result

        except Exception as e:
            # Emit error event
            await self.realtime_sync.emit_error(
                error_type="sync_to_synapse_failed",
                error_message=str(e),
                context={'page_ids': page_ids}
            )
            raise

    async def sync_from_synapse(self,
                               document_ids: Optional[List[UUID]] = None) -> SyncResult:
        """
        Sync Synapse documents to Logseq with real-time events.

        Emits:
        - SYNC_STARTED before sync begins
        - PAGE_UPDATED for each page updated
        - SYNC_COMPLETED when finished
        """
        # Emit sync started event
        await self.realtime_sync.emit_sync_started(
            sync_type="from_synapse",
            metadata={'document_ids': [str(d) for d in (document_ids or [])]}
        )

        try:
            # Perform actual sync
            result = await super().sync_from_synapse(document_ids)

            # Emit completion event
            await self.realtime_sync.emit_sync_completed(
                sync_type="from_synapse",
                result={
                    'status': result.status.value,
                    'pages_synced': result.pages_synced,
                    'blocks_synced': result.blocks_synced,
                    'sync_time': result.sync_time
                }
            )

            return result

        except Exception as e:
            # Emit error event
            await self.realtime_sync.emit_error(
                error_type="sync_from_synapse_failed",
                error_message=str(e),
                context={'document_ids': [str(d) for d in (document_ids or [])]}
            )
            raise

    async def _sync_page_to_synapse(self, page: Any, result: SyncResult):
        """Override to emit page update events"""
        # Get page state before sync
        state_key = f"page:{page.uuid}"
        old_state = self._sync_state.get(state_key)

        # Perform sync
        await super()._sync_page_to_synapse(page, result)

        # Get new state
        new_state = self._sync_state.get(state_key)

        # Emit page updated event
        if new_state:
            await self.realtime_sync.emit_page_updated(
                page_id=page.uuid,
                page_name=page.name,
                changes={
                    'was_new': old_state is None,
                    'blocks_count': len(page.blocks),
                    'synapse_document_id': str(new_state.synapse_document_id)
                },
                namespace=page.namespace
            )

            # Emit block changed events for each block
            for block in page.blocks:
                await self.realtime_sync.emit_block_changed(
                    block_id=block.uuid,
                    page_id=page.uuid,
                    content=block.content[:100] + "..." if len(block.content) > 100 else block.content,
                    change_type='updated' if old_state else 'created'
                )


class RealtimeSyncService:
    """
    Service for managing real-time sync engine lifecycle.

    Provides easy setup and teardown of WebSocket server with sync engine.
    """

    def __init__(self,
                 logseq_db_path: str,
                 ws_host: str = "0.0.0.0",
                 ws_port: int = 8765):
        """
        Initialize realtime sync service.

        Args:
            logseq_db_path: Path to Logseq database
            ws_host: WebSocket server host
            ws_port: WebSocket server port
        """
        self.logseq_db_path = logseq_db_path
        self.ws_host = ws_host
        self.ws_port = ws_port

        self.ws_manager: Optional[WebSocketManager] = None
        self.sync_engine: Optional[RealtimeSyncEngine] = None
        self.logger = logging.getLogger(__name__)

    async def start(self):
        """Start WebSocket server and sync engine"""
        self.logger.info(
            f"Starting realtime sync service on {self.ws_host}:{self.ws_port}"
        )

        # Create WebSocket manager
        self.ws_manager = WebSocketManager(self.ws_host, self.ws_port)

        # Create sync engine with WebSocket integration
        self.sync_engine = RealtimeSyncEngine(
            logseq_db_path=self.logseq_db_path,
            ws_manager=self.ws_manager
        )

        # Start WebSocket server
        await self.ws_manager.start()

        self.logger.info("Realtime sync service started successfully")

    async def stop(self):
        """Stop WebSocket server and cleanup"""
        self.logger.info("Stopping realtime sync service")

        if self.ws_manager:
            await self.ws_manager.stop()

        self.logger.info("Realtime sync service stopped")

    async def sync_to_synapse(self,
                             page_ids: Optional[List[int]] = None) -> SyncResult:
        """Perform sync to Synapse with real-time events"""
        if not self.sync_engine:
            raise RuntimeError("Sync service not started")

        return await self.sync_engine.sync_to_synapse(page_ids)

    async def sync_from_synapse(self,
                               document_ids: Optional[List[UUID]] = None) -> SyncResult:
        """Perform sync from Synapse with real-time events"""
        if not self.sync_engine:
            raise RuntimeError("Sync service not started")

        return await self.sync_engine.sync_from_synapse(document_ids)

    async def full_sync(self) -> SyncResult:
        """Perform full bidirectional sync with real-time events"""
        if not self.sync_engine:
            raise RuntimeError("Sync service not started")

        return await self.sync_engine.full_sync()

    def get_stats(self) -> Dict[str, Any]:
        """Get WebSocket connection statistics"""
        if not self.ws_manager:
            return {}

        return self.ws_manager.get_stats()


# Example usage
async def main():
    """Example: Run realtime sync service"""
    logging.basicConfig(
        level=logging.INFO,
        format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
    )

    # Create service
    service = RealtimeSyncService(
        logseq_db_path="/path/to/logseq/logseq.db",
        ws_host="0.0.0.0",
        ws_port=8765
    )

    try:
        # Start service
        await service.start()

        # Perform sync (will emit real-time events)
        result = await service.sync_to_synapse()
        print(f"Sync result: {result}")

        # Print WebSocket stats
        stats = service.get_stats()
        print(f"WebSocket stats: {stats}")

        # Keep running to maintain WebSocket connections
        await asyncio.Event().wait()

    except KeyboardInterrupt:
        logging.info("Shutting down...")
    finally:
        await service.stop()


if __name__ == "__main__":
    asyncio.run(main())
