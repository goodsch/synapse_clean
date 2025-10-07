import aiohttp
import asyncio
from typing import List, Dict, Any, Optional, Union
from datetime import datetime
import os
from urllib.parse import urljoin

from ..services.queue_manager import queue_manager
from ..models.queue import QueuePriority, ContentType


class CalibreWebIntegration:
    """Integration with Calibre-web for automated ebook ingestion."""
    
    def __init__(self, base_url: str = "http://localhost:8083", username: str = None, password: str = None):
        self.base_url = base_url.rstrip('/')
        self.username = username
        self.password = password
        self.session = None
        self.authenticated = False
        
    async def __aenter__(self):
        self.session = aiohttp.ClientSession()
        if self.username and self.password:
            await self.authenticate()
        return self
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.session:
            await self.session.close()
    
    async def authenticate(self) -> bool:
        """Authenticate with Calibre-Web Automated."""
        try:
            # First get the login page to establish a session
            login_url = urljoin(self.base_url, '/login')
            async with self.session.get(login_url) as response:
                if response.status != 200:
                    print(f"Failed to access login page: {response.status}")
                    return False
                
                # Get any CSRF token if present
                login_page = await response.text()
                csrf_token = None
                
                # Look for CSRF token in the HTML
                import re
                csrf_match = re.search(r'<input[^>]*name=["\']csrf_token["\'][^>]*value=["\']([^"\']+)["\']', login_page)
                if csrf_match:
                    csrf_token = csrf_match.group(1)
                    print(f"Found CSRF token for authentication")
            
            # Attempt login with proper form data
            login_data = {
                'username': self.username,
                'password': self.password,
                'submit': 'Sign in',
                'next': '/'
            }
            
            if csrf_token:
                login_data['csrf_token'] = csrf_token
            
            async with self.session.post(login_url, data=login_data) as response:
                # Check if login was successful
                # CWA redirects on successful login
                if response.status in [200, 302]:
                    # Check if we're redirected away from login page
                    final_url = str(response.url)
                    self.authenticated = '/login' not in final_url
                    
                    if self.authenticated:
                        print(f"✅ Successfully authenticated with Calibre-Web Automated")
                    else:
                        print(f"❌ Authentication failed - still on login page")
                        response_text = await response.text()
                        if 'password' in response_text.lower() or 'username' in response_text.lower():
                            print("Login form still present - check credentials")
                        
                    return self.authenticated
                else:
                    print(f"Login POST failed with status {response.status}")
                    return False
                
        except Exception as e:
            print(f"Calibre-web authentication failed: {e}")
            return False
    
    async def get_recent_books(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Get recently added books from Calibre-web using OPDS feed."""
        try:
            # Use OPDS feed which works much better than web scraping
            opds_url = f"{self.base_url}/opds/new"
            print(f"Fetching books from OPDS: {opds_url}")
            
            # Use aiohttp's built-in BasicAuth instead of manual headers
            auth = None
            if self.username and self.password:
                auth = aiohttp.BasicAuth(self.username, self.password)
            
            async with self.session.get(opds_url, auth=auth) as response:
                if response.status != 200:
                    print(f"OPDS request failed with status {response.status}")
                    response_text = await response.text()
                    print(f"Response content (first 200 chars): {response_text[:200]}")
                    return []
                
                xml_content = await response.text()
                print(f"Got OPDS response ({len(xml_content)} chars)")
                
                # Parse OPDS XML feed
                books = await self._parse_opds_feed(xml_content, limit)
                print(f"Parsed {len(books)} books from OPDS feed")
                return books
                
        except Exception as e:
            print(f"OPDS fetch failed: {e}")
            return []
    
    async def _parse_opds_feed(self, xml_content: str, limit: int) -> List[Dict[str, Any]]:
        """Parse OPDS XML feed and extract book information."""
        try:
            import xml.etree.ElementTree as ET
            
            # Parse XML
            root = ET.fromstring(xml_content)
            
            # Define namespaces
            namespaces = {
                'atom': 'http://www.w3.org/2005/Atom',
                'dc': 'http://purl.org/dc/terms/',
                'dcterms': 'http://purl.org/dc/terms/'
            }
            
            books = []
            entries = root.findall('atom:entry', namespaces)
            
            for entry in entries[:limit]:
                try:
                    # Extract basic info
                    title_elem = entry.find('atom:title', namespaces)
                    title = title_elem.text if title_elem is not None else 'Unknown Title'
                    
                    id_elem = entry.find('atom:id', namespaces)
                    book_id = None
                    if id_elem is not None:
                        # Extract book ID from UUID or URL
                        id_text = id_elem.text
                        import re
                        # Look for numeric book ID in download links
                        download_links = entry.findall('.//atom:link[@rel="http://opds-spec.org/acquisition"]', namespaces)
                        for link in download_links:
                            href = link.get('href', '')
                            match = re.search(r'/download/(\d+)/', href)
                            if match:
                                book_id = int(match.group(1))
                                break
                    
                    # Extract author
                    author_elem = entry.find('atom:author/atom:name', namespaces)
                    author = author_elem.text if author_elem is not None else 'Unknown Author'
                    
                    # Extract updated date
                    updated_elem = entry.find('atom:updated', namespaces)
                    updated = updated_elem.text if updated_elem is not None else None
                    
                    # Extract download links and formats
                    formats = []
                    download_links = entry.findall('.//atom:link[@rel="http://opds-spec.org/acquisition"]', namespaces)
                    for link in download_links:
                        mime_type = link.get('type', '')
                        size = link.get('length', '0')
                        href = link.get('href', '')
                        
                        # Convert MIME type to format
                        format_name = 'UNKNOWN'
                        if 'epub' in mime_type:
                            format_name = 'EPUB'
                        elif 'pdf' in mime_type:
                            format_name = 'PDF'
                        elif 'mobi' in mime_type:
                            format_name = 'MOBI'
                        elif 'docx' in mime_type:
                            format_name = 'DOCX'
                        elif 'txt' in mime_type:
                            format_name = 'TXT'
                        
                        formats.append({
                            'format': format_name,
                            'size': int(size) if size.isdigit() else 0,
                            'download_url': href
                        })
                    
                    # Extract summary/description if available
                    summary_elem = entry.find('atom:summary', namespaces)
                    summary = summary_elem.text if summary_elem is not None else ''
                    
                    book_data = {
                        'id': book_id,
                        'title': title,
                        'authors': [{'name': author}],
                        'timestamp': updated,
                        'formats': formats,
                        'summary': summary
                    }
                    
                    books.append(book_data)
                    
                except Exception as e:
                    print(f"Error parsing OPDS entry: {e}")
                    continue
            
            return books
            
        except Exception as e:
            print(f"Error parsing OPDS XML: {e}")
            return []
        
        # Fallback to old method if OPDS fails
        for endpoint in endpoints_to_try:
            try:
                api_url = urljoin(self.base_url, endpoint)
                print(f"Trying Calibre API endpoint: {api_url}")
                
                async with self.session.get(api_url) as response:
                    print(f"Response status: {response.status}")
                    if response.status == 200:
                        try:
                            data = await response.json()
                            print(f"Response data keys: {data.keys() if isinstance(data, dict) else 'Not a dict'}")
                            
                            # Handle different response formats
                            books = []
                            if isinstance(data, dict):
                                if 'data' in data:
                                    books = data['data']
                                elif 'books' in data:
                                    books = data['books'] 
                                elif 'results' in data:
                                    books = data['results']
                                else:
                                    # Sometimes the whole response is the books list
                                    if isinstance(data, dict) and 'id' in data:
                                        books = [data]  # Single book
                            elif isinstance(data, list):
                                books = data
                            
                            if books:
                                print(f"Found {len(books)} books via {endpoint}")
                                return books[:limit]
                        except Exception as json_error:
                            print(f"JSON parsing error for {endpoint}: {json_error}")
                            # Try to get raw text to debug
                            text_content = await response.text()
                            print(f"Raw response (first 200 chars): {text_content[:200]}")
                    
                    elif response.status == 404:
                        print(f"Endpoint {endpoint} not found (404)")
                    else:
                        print(f"Endpoint {endpoint} returned status {response.status}")
                        
            except Exception as e:
                print(f"Error trying endpoint {endpoint}: {e}")
                continue
        
        print("All API endpoints failed, trying web scraping approach...")
        return await self._try_web_scraping(limit)
    
    async def _try_web_scraping(self, limit: int = 50) -> List[Dict[str, Any]]:
        """Fallback method to scrape books from the web interface."""
        try:
            # Try to access the main page
            async with self.session.get(self.base_url) as response:
                if response.status != 200:
                    print(f"Cannot access Calibre-web homepage: {response.status}")
                    return []
                
                html_content = await response.text()
                print(f"Successfully accessed Calibre-web homepage ({len(html_content)} chars)")
                
                # Look for indicators that this is actually Calibre-web
                if 'calibre' not in html_content.lower() and 'library' not in html_content.lower():
                    print("This doesn't appear to be a Calibre-web instance")
                    return []
                
                # Basic parsing to extract book information
                # This is a simple approach - in production you'd use BeautifulSoup
                books = []
                
                # Look for common patterns in Calibre-web HTML
                import re
                
                # Try to find book references in the HTML
                book_patterns = [
                    r'/book/(\d+)',  # Book ID pattern
                    r'book-id["\']:\s*["\']?(\d+)',  # JavaScript book ID
                    r'data-book-id["\']:\s*["\']?(\d+)',  # HTML5 data attribute
                ]
                
                book_ids = set()
                for pattern in book_patterns:
                    matches = re.findall(pattern, html_content)
                    for match in matches:
                        try:
                            book_ids.add(int(match))
                        except ValueError:
                            continue
                
                print(f"Found {len(book_ids)} potential book IDs via web scraping")
                
                # Convert to the format expected by the rest of the system
                for book_id in list(book_ids)[:limit]:
                    books.append({
                        'id': book_id,
                        'title': f'Book {book_id}',  # We'll get real titles later
                        'timestamp': None
                    })
                
                return books
                
        except Exception as e:
            print(f"Web scraping failed: {e}")
            return []
    
    async def get_book_metadata(self, book_id: int) -> Optional[Dict[str, Any]]:
        """Get detailed metadata for a specific book."""
        # Try different metadata endpoints
        endpoints_to_try = [
            f'/ajax/book/{book_id}',  # Standard
            f'/api/book/{book_id}',   # API format
            f'/book/{book_id}',       # Direct book page (will need scraping)
        ]
        
        for endpoint in endpoints_to_try:
            try:
                api_url = urljoin(self.base_url, endpoint)
                
                # Use BasicAuth for metadata endpoints too
                auth = None
                if self.username and self.password:
                    auth = aiohttp.BasicAuth(self.username, self.password)
                
                async with self.session.get(api_url, auth=auth) as response:
                    if response.status == 200:
                        if endpoint.endswith(f'/book/{book_id}'):  # HTML page
                            # This would need HTML parsing
                            html_content = await response.text()
                            return await self._extract_metadata_from_html(html_content, book_id)
                        else:
                            return await response.json()
                    elif response.status == 404:
                        continue
                        
            except Exception as e:
                print(f"Failed to get book metadata for {book_id} from {endpoint}: {e}")
                continue
        
        # If all else fails, return minimal metadata
        return {
            'id': book_id,
            'title': f'Book {book_id}',
            'authors': [{'name': 'Unknown Author'}],
            'tags': [],
            'formats': [],
            'rating': 0,
            'comments': 'Metadata could not be retrieved'
        }
    
    async def _extract_metadata_from_html(self, html_content: str, book_id: int) -> Dict[str, Any]:
        """Extract metadata from HTML book page."""
        import re
        
        # Basic HTML parsing - you could use BeautifulSoup for better parsing
        title_match = re.search(r'<title[^>]*>([^<]+)</title>', html_content, re.IGNORECASE)
        title = title_match.group(1) if title_match else f'Book {book_id}'
        
        # Clean up the title (remove "Calibre-Web" suffix if present)
        title = re.sub(r'\s*-\s*Calibre[- ]?Web.*$', '', title).strip()
        
        return {
            'id': book_id,
            'title': title,
            'authors': [{'name': 'Unknown Author'}],
            'tags': [],
            'formats': [],
            'rating': 0,
            'comments': f'Book page accessed successfully',
            'publisher': '',
            'pubdate': '',
            'isbn': '',
            'series': '',
            'languages': [{'name': 'English'}]
        }
    
    async def download_book(self, book_id: int, format: str = 'EPUB', target_path: Optional[str] = None) -> Any:
        """Download a book file and return the local path or success status."""
        try:
            # Try OPDS-style download URL first (often works better with auth)
            opds_download_url = urljoin(self.base_url, f'/opds/download/{book_id}/{format}')
            regular_download_url = urljoin(self.base_url, f'/download/{book_id}/{format}')
            
            # Use BasicAuth for downloads like we do for OPDS
            auth = None
            if self.username and self.password:
                auth = aiohttp.BasicAuth(self.username, self.password)
                print(f"DEBUG: Using BasicAuth with username: {self.username}")
            else:
                print(f"DEBUG: No credentials available - username: {self.username}, has_password: {bool(self.password)}")
            
            # Try OPDS download first
            for download_url, url_type in [(opds_download_url, "OPDS"), (regular_download_url, "regular")]:
                print(f"DEBUG: Attempting {url_type} download for book {book_id} from {download_url}")
                
                async with self.session.get(download_url, auth=auth) as response:
                    print(f"DEBUG: {url_type} download response status: {response.status}")
                    print(f"DEBUG: Response headers: {dict(response.headers)}")
                    
                    if response.status != 200:
                        print(f"DEBUG: {url_type} download failed with status {response.status}")
                        continue  # Try next URL
                    
                    # Check content type to ensure we're getting a file, not HTML
                    content_type = response.headers.get('content-type', '').lower()
                    print(f"DEBUG: Content type: {content_type}")
                    
                    if 'text/html' in content_type:
                        content_preview = await response.text()
                        print(f"DEBUG: Got HTML instead of EPUB file from {url_type}: {content_preview[:200]}")
                        continue  # Try next URL
                    
                    # Success! Process the file
                    if target_path:
                        os.makedirs(os.path.dirname(target_path), exist_ok=True)
                        
                        # Write file to target path
                        content_data = await response.read()
                        print(f"DEBUG: Downloaded {len(content_data)} bytes from {url_type}")
                        
                        # Basic validation - EPUB files should start with PK (zip signature)
                        if len(content_data) < 4 or content_data[:2] != b'PK':
                            print(f"DEBUG: Downloaded file from {url_type} doesn't appear to be a valid EPUB (zip) file")
                            print(f"DEBUG: First 50 bytes: {content_data[:50]}")
                            continue  # Try next URL
                        
                        with open(target_path, 'wb') as f:
                            f.write(content_data)
                        
                        print(f"DEBUG: Successfully downloaded and validated book from {url_type} to {target_path}")
                        return True
                    else:
                        # Legacy behavior - create local file path
                        content_disposition = response.headers.get('Content-Disposition', '')
                        filename = f"book_{book_id}.{format.lower()}"
                        
                        if 'filename=' in content_disposition:
                            filename = content_disposition.split('filename=')[1].strip('"\'')
                        
                        local_path = os.path.join('data/raw', filename)
                        os.makedirs(os.path.dirname(local_path), exist_ok=True)
                        
                        # Write file
                        with open(local_path, 'wb') as f:
                            async for chunk in response.content.iter_chunked(8192):
                                f.write(chunk)
                        
                        return local_path
            
            # If we get here, both download methods failed
            print(f"DEBUG: All download methods failed for book {book_id}")
            return False if target_path else None
                
        except Exception as e:
            print(f"DEBUG: Failed to download book {book_id}: {e}")
        
        return False if target_path else None
    
    async def sync_recent_books(self, limit: int = 20) -> Dict[str, Any]:
        """Sync recent books to Second Brain queue."""
        
        try:
            # Get recent books
            books = await self.get_recent_books(limit)
            
            if not books:
                return {"message": "No books found", "synced": 0, "errors": 0}
            
            synced_count = 0
            error_count = 0
            batch_items = []
            
            for book in books:
                try:
                    # Use data directly from OPDS instead of fetching metadata separately
                    book_id = book.get('id')
                    
                    # Prepare queue item data using OPDS data
                    title = book.get('title', f'Book {book_id}')
                    authors = book.get('authors', [])
                    author_str = ', '.join([a.get('name', '') for a in authors]) if authors else 'Unknown Author'
                    
                    # Create tags from book metadata
                    tags = ['ebook', 'calibre']
                    if authors:
                        tags.extend([f"author:{a.get('name', '').lower()}" for a in authors[:2]])
                    
                    # Prepare item for batch using OPDS data
                    item_data = {
                        'title': f"{title} - {author_str}",
                        'description': book.get('summary', ''),
                        'tags': tags,
                        'priority': QueuePriority.LOW,
                        'added_by': 'calibre_sync',
                        'metadata': {
                            'calibre_book_id': book_id,
                            'author': author_str,
                            'publisher': '',
                            'publication_date': '',
                            'isbn': '',
                            'language': '',
                            'series': '',
                            'rating': 0,
                            'cover_url': urljoin(self.base_url, f'/get_cover/{book_id}') if book_id else '',
                            'formats': [f.get('format', '') for f in book.get('formats', [])],
                            'file_size': sum(f.get('size', 0) for f in book.get('formats', [])),
                            'added_date': book.get('timestamp', ''),
                        }
                    }
                    
                    # Note: source_type can be stored in metadata instead
                    
                    batch_items.append(item_data)
                    synced_count += 1
                    
                except Exception as e:
                    print(f"Error processing book {book.get('id')}: {e}")
                    error_count += 1
            
            # Add batch to queue if we have items
            batch_result = None
            if batch_items:
                batch_result = await queue_manager.add_batch(
                    name=f"Calibre Sync - {datetime.now().strftime('%Y-%m-%d %H:%M')}",
                    items=batch_items,
                    description=f"Automated sync of {len(batch_items)} books from Calibre-web"
                )
            
            return {
                "message": f"Successfully synced {synced_count} books from Calibre-web",
                "synced": synced_count,
                "errors": error_count,
                "batch_id": batch_result.id if batch_result else None,
                "total_books_found": len(books)
            }
            
        except Exception as e:
            return {
                "message": f"Calibre sync failed: {str(e)}",
                "synced": 0,
                "errors": 1
            }
    
    async def setup_auto_sync(self, interval_hours: int = 24):
        """Set up automatic syncing (would need a scheduler in production)."""
        # This is a placeholder for auto-sync setup
        # In production, you'd use something like APScheduler or Celery
        pass
    
    async def get_reading_recommendations(self, user_preferences: Dict[str, Any] = None) -> List[Dict[str, Any]]:
        """Get book recommendations based on reading history and preferences."""
        try:
            # This would analyze your Second Brain knowledge graph
            # to recommend books based on topics you're interested in
            
            # For now, return recently added unread books
            books = await self.get_recent_books(10)
            recommendations = []
            
            for book in books:
                metadata = await self.get_book_metadata(book.get('id'))
                if metadata:
                    recommendations.append({
                        'book_id': book.get('id'),
                        'title': metadata.get('title'),
                        'author': ', '.join([a.get('name', '') for a in metadata.get('authors', [])]),
                        'genres': [g.get('name', '') for g in metadata.get('tags', [])],
                        'rating': metadata.get('rating', 0),
                        'cover_url': urljoin(self.base_url, f'/get_cover/{book.get("id")}'),
                        'reason': 'Recently added to library'
                    })
            
            return recommendations
            
        except Exception as e:
            print(f"Failed to get recommendations: {e}")
            return []


async def sync_calibre_books(base_url: str, username: str = None, password: str = None, limit: int = 20):
    """Convenience function to sync Calibre books."""
    async with CalibreWebIntegration(base_url, username, password) as calibre:
        return await calibre.sync_recent_books(limit)