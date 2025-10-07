"""
Calibre-web Automated Monitor Service

This service continuously monitors your Calibre-web instance for new books
and automatically adds them to the Second Brain processing queue.
"""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Dict, Any, List, Optional, Set
import json
import os
from pathlib import Path

from ..integrations.calibre import CalibreWebIntegration
from ..services.queue_manager import queue_manager
from ..models.queue import QueuePriority

logger = logging.getLogger(__name__)

class CalibreMonitor:
    """Automated monitoring service for Calibre-web integration."""
    
    def __init__(
        self, 
        base_url: str,
        username: str = None,
        password: str = None,
        check_interval: int = 3600,  # 1 hour default
        state_file: str = "data/calibre_monitor_state.json"
    ):
        self.base_url = base_url
        self.username = username
        self.password = password
        self.check_interval = check_interval
        self.state_file = Path(state_file)
        
        # Monitoring state
        self.last_check: Optional[datetime] = None
        self.known_book_ids: Set[int] = set()
        self.running = False
        self.task: Optional[asyncio.Task] = None
        
        # Statistics
        self.total_synced = 0
        self.total_errors = 0
        self.last_sync_result: Optional[Dict[str, Any]] = None
        
        # Load previous state
        self._load_state()
    
    def _load_state(self):
        """Load monitoring state from disk."""
        try:
            if self.state_file.exists():
                with open(self.state_file, 'r') as f:
                    state = json.load(f)
                    
                if 'last_check' in state:
                    self.last_check = datetime.fromisoformat(state['last_check'])
                
                if 'known_book_ids' in state:
                    self.known_book_ids = set(state['known_book_ids'])
                
                if 'total_synced' in state:
                    self.total_synced = state['total_synced']
                    
                if 'total_errors' in state:
                    self.total_errors = state['total_errors']
                    
                logger.info(f"Loaded state: {len(self.known_book_ids)} known books, last check: {self.last_check}")
                
        except Exception as e:
            logger.warning(f"Could not load monitor state: {e}")
    
    def _save_state(self):
        """Save monitoring state to disk."""
        try:
            # Ensure directory exists
            self.state_file.parent.mkdir(parents=True, exist_ok=True)
            
            state = {
                'last_check': self.last_check.isoformat() if self.last_check else None,
                'known_book_ids': list(self.known_book_ids),
                'total_synced': self.total_synced,
                'total_errors': self.total_errors,
                'last_sync_result': self.last_sync_result
            }
            
            with open(self.state_file, 'w') as f:
                json.dump(state, f, indent=2)
                
        except Exception as e:
            logger.error(f"Could not save monitor state: {e}")
    
    async def check_for_new_books(self) -> Dict[str, Any]:
        """Check for new books and add them to the queue."""
        logger.info("Checking for new books in Calibre-web...")
        
        try:
            async with CalibreWebIntegration(self.base_url, self.username, self.password) as calibre:
                # Get recent books (more than usual to catch up if we missed some)
                books = await calibre.get_recent_books(limit=100)
                
                if not books:
                    return {
                        "status": "success",
                        "message": "No books found in library",
                        "new_books": 0,
                        "total_books": 0
                    }
                
                # Find truly new books
                current_book_ids = {book.get('id') for book in books if book.get('id')}
                new_book_ids = current_book_ids - self.known_book_ids
                
                if not new_book_ids:
                    logger.info(f"No new books found. {len(current_book_ids)} books in library.")
                    return {
                        "status": "success", 
                        "message": "No new books to sync",
                        "new_books": 0,
                        "total_books": len(current_book_ids)
                    }
                
                logger.info(f"Found {len(new_book_ids)} new books to sync")
                
                # Process new books
                new_books = [book for book in books if book.get('id') in new_book_ids]
                sync_result = await calibre.sync_recent_books(len(new_books))
                
                # Update state
                if sync_result.get("synced", 0) > 0:
                    self.known_book_ids.update(new_book_ids)
                    self.total_synced += sync_result.get("synced", 0)
                
                self.total_errors += sync_result.get("errors", 0)
                self.last_check = datetime.now()
                self.last_sync_result = sync_result
                self._save_state()
                
                return {
                    "status": "success",
                    "message": f"Processed {len(new_book_ids)} new books",
                    "new_books": len(new_book_ids),
                    "total_books": len(current_book_ids),
                    "sync_result": sync_result
                }
                
        except Exception as e:
            error_msg = f"Error checking for new books: {str(e)}"
            logger.error(error_msg)
            self.total_errors += 1
            self._save_state()
            
            return {
                "status": "error",
                "message": error_msg,
                "new_books": 0,
                "total_books": 0
            }
    
    async def _sync_new_books(self, calibre: CalibreWebIntegration, new_books: List[Dict[str, Any]]) -> Dict[str, Any]:
        """Sync new books to the queue with enhanced metadata."""
        synced_count = 0
        error_count = 0
        batch_items = []
        
        for book in new_books:
            try:
                book_id = book.get('id')
                metadata = await calibre.get_book_metadata(book_id)
                
                if not metadata:
                    logger.warning(f"Could not get metadata for book {book_id}")
                    error_count += 1
                    continue
                
                # Enhanced metadata extraction
                title = metadata.get('title', f'Book {book_id}')
                authors = metadata.get('authors', [])
                author_str = ', '.join([a.get('name', '') for a in authors]) if authors else 'Unknown Author'
                
                # Smart tagging based on metadata
                tags = self._generate_smart_tags(metadata)
                
                # Determine priority based on metadata
                priority = self._determine_priority(metadata)
                
                # Enhanced description
                description = self._create_enhanced_description(metadata)
                
                # Prepare item for batch
                item_data = {
                    'title': f"📚 {title}",
                    'description': description,
                    'tags': tags,
                    'priority': priority,
                    'added_by': 'calibre_monitor',
                    'source_type': 'ebook',
                    'metadata': {
                        'type': 'ebook',
                        'calibre_book_id': book_id,
                        'author': author_str,
                        'title_original': title,
                        'publisher': metadata.get('publisher', ''),
                        'publication_date': metadata.get('pubdate', ''),
                        'isbn': metadata.get('isbn', ''),
                        'language': self._extract_language(metadata),
                        'series': metadata.get('series', ''),
                        'series_index': metadata.get('series_index'),
                        'rating': metadata.get('rating', 0),
                        'cover_url': f"{calibre.base_url}/get_cover/{book_id}",
                        'calibre_url': f"{calibre.base_url}/book/{book_id}",
                        'formats': [f.get('format', '') for f in metadata.get('formats', [])],
                        'file_size': sum(f.get('size', 0) for f in metadata.get('formats', [])),
                        'added_date': metadata.get('timestamp', ''),
                        'last_modified': metadata.get('last_modified', ''),
                        'word_count': self._estimate_word_count(metadata),
                        'genres': [g.get('name', '') for g in metadata.get('tags', [])],
                        'identifiers': metadata.get('identifiers', {}),
                    }
                }
                
                # Try to download EPUB for text extraction
                formats = [f.get('format', '').upper() for f in metadata.get('formats', [])]
                preferred_formats = ['EPUB', 'PDF', 'MOBI', 'AZW3']
                
                for fmt in preferred_formats:
                    if fmt in formats:
                        file_path = await calibre.download_book(book_id, fmt)
                        if file_path:
                            item_data['metadata']['local_file_path'] = file_path
                            item_data['metadata']['downloaded_format'] = fmt
                            break
                
                batch_items.append(item_data)
                synced_count += 1
                logger.info(f"Prepared book for sync: {title} by {author_str}")
                
            except Exception as e:
                logger.error(f"Error processing book {book.get('id')}: {e}")
                error_count += 1
        
        # Add batch to queue
        batch_result = None
        if batch_items:
            try:
                batch_result = await queue_manager.add_batch(
                    name=f"📚 Calibre Auto-Sync - {datetime.now().strftime('%Y-%m-%d %H:%M')}",
                    items=batch_items,
                    description=f"Automated discovery of {len(batch_items)} new books from Calibre-web"
                )
                logger.info(f"Created batch {batch_result.id} with {len(batch_items)} books")
                
            except Exception as e:
                logger.error(f"Failed to create batch: {e}")
                error_count += len(batch_items)
                synced_count = 0
        
        return {
            "synced": synced_count,
            "errors": error_count,
            "batch_id": batch_result.id if batch_result else None,
            "items": len(batch_items)
        }
    
    def _generate_smart_tags(self, metadata: Dict[str, Any]) -> List[str]:
        """Generate smart tags based on book metadata."""
        tags = ['ebook', 'calibre', 'book']
        
        # Author tags (limited to avoid clutter)
        authors = metadata.get('authors', [])
        if authors:
            # Add main author
            main_author = authors[0].get('name', '').lower().replace(' ', '-')
            if main_author:
                tags.append(f"author:{main_author}")
        
        # Genre tags (limited to top 3)
        genres = metadata.get('tags', [])
        if genres:
            for genre in genres[:3]:
                genre_name = genre.get('name', '').lower().replace(' ', '-')
                if genre_name and genre_name not in tags:
                    tags.append(genre_name)
        
        # Series tag
        series = metadata.get('series', '')
        if series:
            series_tag = series.lower().replace(' ', '-')
            tags.append(f"series:{series_tag}")
        
        # Language tag
        language = self._extract_language(metadata)
        if language:
            tags.append(f"lang:{language}")
        
        # Publication decade
        pub_date = metadata.get('pubdate', '')
        if pub_date and len(pub_date) >= 4:
            try:
                year = int(pub_date[:4])
                decade = (year // 10) * 10
                tags.append(f"{decade}s")
            except ValueError:
                pass
        
        # Format tags
        formats = [f.get('format', '').lower() for f in metadata.get('formats', [])]
        if 'epub' in formats:
            tags.append('epub')
        if 'pdf' in formats:
            tags.append('pdf')
        
        return tags
    
    def _determine_priority(self, metadata: Dict[str, Any]) -> QueuePriority:
        """Determine priority based on book metadata."""
        # High priority for highly rated books
        rating = metadata.get('rating', 0)
        if rating >= 4:
            return QueuePriority.HIGH
        
        # Normal priority for average books
        if rating >= 3:
            return QueuePriority.NORMAL
        
        # Low priority for unrated or low-rated
        return QueuePriority.LOW
    
    def _create_enhanced_description(self, metadata: Dict[str, Any]) -> str:
        """Create an enhanced description from book metadata."""
        parts = []
        
        # Basic info
        title = metadata.get('title', 'Unknown Title')
        authors = metadata.get('authors', [])
        author_str = ', '.join([a.get('name', '') for a in authors]) if authors else 'Unknown Author'
        
        parts.append(f"**{title}** by {author_str}")
        
        # Publication info
        pub_date = metadata.get('pubdate', '')
        publisher = metadata.get('publisher', '')
        if pub_date or publisher:
            pub_info = []
            if publisher:
                pub_info.append(publisher)
            if pub_date:
                pub_info.append(pub_date[:4] if len(pub_date) >= 4 else pub_date)
            parts.append(f"*Published: {' • '.join(pub_info)}*")
        
        # Series info
        series = metadata.get('series', '')
        series_index = metadata.get('series_index')
        if series:
            series_text = f"**Series:** {series}"
            if series_index:
                series_text += f" (Book {series_index})"
            parts.append(series_text)
        
        # Rating
        rating = metadata.get('rating', 0)
        if rating > 0:
            stars = '⭐' * int(rating)
            parts.append(f"**Rating:** {stars} ({rating}/5)")
        
        # Genres
        genres = metadata.get('tags', [])
        if genres:
            genre_names = [g.get('name', '') for g in genres[:5]]
            parts.append(f"**Genres:** {', '.join(genre_names)}")
        
        # Comments/Description
        comments = metadata.get('comments', '')
        if comments:
            # Clean up HTML tags if present
            import re
            clean_comments = re.sub(r'<[^>]+>', '', comments)
            if len(clean_comments) > 300:
                clean_comments = clean_comments[:300] + "..."
            parts.append(f"\n{clean_comments}")
        
        return '\n\n'.join(parts)
    
    def _extract_language(self, metadata: Dict[str, Any]) -> str:
        """Extract language code from metadata."""
        languages = metadata.get('languages', [])
        if languages and len(languages) > 0:
            return languages[0].get('lang_code', '') or languages[0].get('name', '')
        return ''
    
    def _estimate_word_count(self, metadata: Dict[str, Any]) -> int:
        """Estimate word count based on file size and format."""
        formats = metadata.get('formats', [])
        total_size = sum(f.get('size', 0) for f in formats)
        
        # Rough estimation: 1MB EPUB ≈ 100,000 words
        # This is very approximate
        if total_size > 0:
            return int(total_size * 0.1)  # Very rough estimate
        
        return 0
    
    async def start_monitoring(self):
        """Start the monitoring loop."""
        if self.running:
            logger.warning("Monitor is already running")
            return
        
        self.running = True
        logger.info(f"Starting Calibre monitor - checking every {self.check_interval} seconds")
        
        # Create monitoring task
        self.task = asyncio.create_task(self._monitor_loop())
        
        return self.task
    
    async def stop_monitoring(self):
        """Stop the monitoring loop."""
        if not self.running:
            return
        
        self.running = False
        if self.task:
            self.task.cancel()
            try:
                await self.task
            except asyncio.CancelledError:
                pass
        
        logger.info("Calibre monitor stopped")
    
    async def _monitor_loop(self):
        """Main monitoring loop."""
        try:
            # Initial check
            await self.check_for_new_books()
            
            while self.running:
                await asyncio.sleep(self.check_interval)
                
                if not self.running:
                    break
                
                await self.check_for_new_books()
                
        except asyncio.CancelledError:
            logger.info("Monitor loop cancelled")
            raise
        except Exception as e:
            logger.error(f"Monitor loop error: {e}")
            self.running = False
    
    def get_status(self) -> Dict[str, Any]:
        """Get current monitoring status."""
        return {
            "running": self.running,
            "last_check": self.last_check.isoformat() if self.last_check else None,
            "check_interval": self.check_interval,
            "known_books": len(self.known_book_ids),
            "total_synced": self.total_synced,
            "total_errors": self.total_errors,
            "last_sync_result": self.last_sync_result,
            "next_check": (self.last_check + timedelta(seconds=self.check_interval)).isoformat() if self.last_check else None
        }
    
    async def force_full_sync(self, limit: int = 100) -> Dict[str, Any]:
        """Force a full sync of all books (useful for initial setup)."""
        logger.info(f"Starting full sync of up to {limit} books...")
        
        # Clear known books to force re-sync
        old_known_count = len(self.known_book_ids)
        self.known_book_ids.clear()
        
        try:
            result = await self.check_for_new_books()
            result["message"] = f"Full sync completed. Previously knew {old_known_count} books."
            return result
        except Exception as e:
            # Restore known books on error
            self._load_state()
            raise e


# Global monitor instance
calibre_monitor: Optional[CalibreMonitor] = None

async def initialize_calibre_monitor(
    base_url: str,
    username: str = None,
    password: str = None,
    check_interval: int = 3600,
    auto_start: bool = True
) -> CalibreMonitor:
    """Initialize and optionally start the Calibre monitor."""
    global calibre_monitor
    
    calibre_monitor = CalibreMonitor(
        base_url=base_url,
        username=username,
        password=password,
        check_interval=check_interval
    )
    
    if auto_start:
        await calibre_monitor.start_monitoring()
    
    return calibre_monitor

async def get_calibre_monitor() -> Optional[CalibreMonitor]:
    """Get the current monitor instance."""
    return calibre_monitor