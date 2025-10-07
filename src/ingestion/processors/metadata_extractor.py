"""
Comprehensive Metadata Extractor
Extracts rich metadata from various content types with caching and validation.
"""

import asyncio
import logging
import mimetypes
import hashlib
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Union, Tuple
import json
import re
from dataclasses import dataclass, field, asdict
from urllib.parse import urlparse, parse_qs
import tempfile
import os

import aiofiles
import aiohttp
import magic
from PIL import Image, ExifTags
import mutagen
from mutagen.id3 import ID3NoHeaderError
import pypdf
import docx
from bs4 import BeautifulSoup
import chardet
import pycountry
import exifread
from dateutil import parser as date_parser


@dataclass
class FileSystemMetadata:
    """File system level metadata."""
    path: str
    size: int
    created_at: datetime
    modified_at: datetime
    accessed_at: datetime
    permissions: str
    owner: Optional[str] = None
    group: Optional[str] = None
    is_symlink: bool = False
    symlink_target: Optional[str] = None


@dataclass
class ContentMetadata:
    """Content-specific metadata."""
    title: Optional[str] = None
    description: Optional[str] = None
    author: Optional[str] = None
    authors: List[str] = field(default_factory=list)
    subject: Optional[str] = None
    keywords: List[str] = field(default_factory=list)
    language: Optional[str] = None
    created_date: Optional[datetime] = None
    modified_date: Optional[datetime] = None
    published_date: Optional[datetime] = None
    version: Optional[str] = None
    generator: Optional[str] = None
    format_version: Optional[str] = None


@dataclass
class TechnicalMetadata:
    """Technical format metadata."""
    mime_type: Optional[str] = None
    encoding: Optional[str] = None
    file_format: Optional[str] = None
    format_version: Optional[str] = None
    compression: Optional[str] = None
    encryption: bool = False
    checksum_md5: Optional[str] = None
    checksum_sha256: Optional[str] = None
    validation_errors: List[str] = field(default_factory=list)


@dataclass
class MediaMetadata:
    """Media-specific metadata."""
    width: Optional[int] = None
    height: Optional[int] = None
    duration: Optional[float] = None
    bitrate: Optional[int] = None
    sample_rate: Optional[int] = None
    channels: Optional[int] = None
    color_depth: Optional[int] = None
    color_space: Optional[str] = None
    codec: Optional[str] = None
    fps: Optional[float] = None
    orientation: Optional[str] = None


@dataclass
class WebMetadata:
    """Web-specific metadata."""
    url: Optional[str] = None
    domain: Optional[str] = None
    canonical_url: Optional[str] = None
    og_title: Optional[str] = None
    og_description: Optional[str] = None
    og_image: Optional[str] = None
    og_type: Optional[str] = None
    twitter_card: Optional[str] = None
    twitter_title: Optional[str] = None
    twitter_description: Optional[str] = None
    meta_robots: Optional[str] = None
    sitemap_priority: Optional[float] = None
    last_crawled: Optional[datetime] = None
    response_code: Optional[int] = None
    response_time: Optional[float] = None
    headers: Dict[str, str] = field(default_factory=dict)


@dataclass
class DocumentStructure:
    """Document structure metadata."""
    page_count: Optional[int] = None
    word_count: Optional[int] = None
    character_count: Optional[int] = None
    paragraph_count: Optional[int] = None
    section_count: Optional[int] = None
    footnote_count: Optional[int] = None
    table_count: Optional[int] = None
    image_count: Optional[int] = None
    hyperlink_count: Optional[int] = None
    toc_depth: Optional[int] = None
    has_index: bool = False


@dataclass
class QualityMetrics:
    """Content quality assessment metrics."""
    completeness_score: float = 0.0
    readability_score: float = 0.0
    accuracy_score: float = 0.0
    freshness_score: float = 0.0
    uniqueness_score: float = 0.0
    authority_score: float = 0.0
    overall_quality: float = 0.0
    quality_flags: List[str] = field(default_factory=list)


@dataclass
class ComprehensiveMetadata:
    """Complete metadata collection."""
    extraction_timestamp: datetime
    source_path: str
    content_type: str
    
    filesystem: Optional[FileSystemMetadata] = None
    content: Optional[ContentMetadata] = None
    technical: Optional[TechnicalMetadata] = None
    media: Optional[MediaMetadata] = None
    web: Optional[WebMetadata] = None
    structure: Optional[DocumentStructure] = None
    quality: Optional[QualityMetrics] = None
    
    custom_fields: Dict[str, Any] = field(default_factory=dict)
    extraction_errors: List[str] = field(default_factory=list)
    
    def to_dict(self) -> Dict[str, Any]:
        """Convert to dictionary with datetime serialization."""
        result = {}
        for key, value in asdict(self).items():
            if isinstance(value, datetime):
                result[key] = value.isoformat()
            else:
                result[key] = value
        return result


class MetadataExtractor:
    """Comprehensive metadata extraction from various content types."""
    
    def __init__(self, cache_enabled: bool = True, cache_dir: Optional[str] = None):
        self.cache_enabled = cache_enabled
        self.cache_dir = Path(cache_dir) if cache_dir else Path(tempfile.gettempdir()) / "metadata_cache"
        self.logger = logging.getLogger(__name__)
        
        if self.cache_enabled:
            self.cache_dir.mkdir(exist_ok=True)
        
        # Initialize extractors
        self.extractors = {
            'text': self._extract_text_metadata,
            'pdf': self._extract_pdf_metadata,
            'docx': self._extract_docx_metadata,
            'html': self._extract_html_metadata,
            'image': self._extract_image_metadata,
            'audio': self._extract_audio_metadata,
            'video': self._extract_video_metadata,
            'web': self._extract_web_metadata,
        }
    
    async def extract_metadata(self, source: Union[str, Path]) -> ComprehensiveMetadata:
        """Extract comprehensive metadata from source."""
        start_time = datetime.now(timezone.utc)
        source_path = str(source)
        
        # Check cache first
        if self.cache_enabled:
            cached_metadata = await self._get_cached_metadata(source_path)
            if cached_metadata:
                return cached_metadata
        
        metadata = ComprehensiveMetadata(
            extraction_timestamp=start_time,
            source_path=source_path,
            content_type="unknown"
        )
        
        try:
            # Determine content type and extract metadata
            if isinstance(source, str) and source.startswith(('http://', 'https://')):
                # Web content
                metadata.content_type = "web"
                await self._extract_web_content_metadata(source, metadata)
            else:
                # File content
                path = Path(source)
                if not path.exists():
                    raise FileNotFoundError(f"Source not found: {source}")
                
                # Extract filesystem metadata
                metadata.filesystem = await self._extract_filesystem_metadata(path)
                
                # Extract technical metadata
                metadata.technical = await self._extract_technical_metadata(path)
                
                # Determine content type from file
                content_type = await self._determine_content_type(path)
                metadata.content_type = content_type
                
                # Extract format-specific metadata
                if content_type in self.extractors:
                    await self.extractors[content_type](path, metadata)
            
            # Calculate quality metrics
            metadata.quality = await self._calculate_quality_metrics(metadata)
            
            # Cache the result
            if self.cache_enabled:
                await self._cache_metadata(source_path, metadata)
        
        except Exception as e:
            error_msg = f"Error extracting metadata from {source}: {str(e)}"
            self.logger.error(error_msg)
            metadata.extraction_errors.append(error_msg)
        
        return metadata
    
    async def _extract_filesystem_metadata(self, path: Path) -> FileSystemMetadata:
        """Extract filesystem-level metadata."""
        stat = path.stat()
        
        # Get owner and group if available (Unix-like systems)
        owner = None
        group = None
        try:
            import pwd
            import grp
            owner = pwd.getpwuid(stat.st_uid).pw_name
            group = grp.getgrgid(stat.st_gid).gr_name
        except (ImportError, KeyError):
            pass
        
        # Check if symlink
        is_symlink = path.is_symlink()
        symlink_target = str(path.readlink()) if is_symlink else None
        
        return FileSystemMetadata(
            path=str(path),
            size=stat.st_size,
            created_at=datetime.fromtimestamp(stat.st_ctime, timezone.utc),
            modified_at=datetime.fromtimestamp(stat.st_mtime, timezone.utc),
            accessed_at=datetime.fromtimestamp(stat.st_atime, timezone.utc),
            permissions=oct(stat.st_mode)[-3:],
            owner=owner,
            group=group,
            is_symlink=is_symlink,
            symlink_target=symlink_target
        )
    
    async def _extract_technical_metadata(self, path: Path) -> TechnicalMetadata:
        """Extract technical format metadata."""
        try:
            # MIME type detection
            mime_type = magic.from_file(str(path), mime=True)
            
            # Encoding detection for text files
            encoding = None
            if mime_type.startswith('text/'):
                encoding = await self._detect_encoding(path)
            
            # Calculate checksums
            md5_hash, sha256_hash = await self._calculate_checksums(path)
            
            # File format analysis
            file_format = path.suffix.lower().lstrip('.')
            
            return TechnicalMetadata(
                mime_type=mime_type,
                encoding=encoding,
                file_format=file_format,
                checksum_md5=md5_hash,
                checksum_sha256=sha256_hash
            )
        
        except Exception as e:
            self.logger.error(f"Error extracting technical metadata: {e}")
            return TechnicalMetadata()
    
    async def _determine_content_type(self, path: Path) -> str:
        """Determine content type for extractor selection."""
        mime_type = magic.from_file(str(path), mime=True)
        extension = path.suffix.lower()
        
        # Mapping of MIME types and extensions to content types
        if mime_type == 'application/pdf' or extension == '.pdf':
            return 'pdf'
        elif extension in ['.docx', '.doc']:
            return 'docx'
        elif mime_type.startswith('text/') or extension in ['.txt', '.md', '.rst']:
            return 'text'
        elif mime_type.startswith('image/'):
            return 'image'
        elif mime_type.startswith('audio/'):
            return 'audio'
        elif mime_type.startswith('video/'):
            return 'video'
        elif mime_type == 'text/html' or extension in ['.html', '.htm']:
            return 'html'
        else:
            return 'text'  # Default fallback
    
    async def _extract_text_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from text files."""
        try:
            encoding = metadata.technical.encoding or 'utf-8'
            
            async with aiofiles.open(path, 'r', encoding=encoding) as f:
                content = await f.read()
            
            # Analyze content structure
            lines = content.split('\n')
            paragraphs = [p.strip() for p in content.split('\n\n') if p.strip()]
            words = content.split()
            
            # Try to extract title (first line or heading)
            title = None
            if lines:
                first_line = lines[0].strip()
                if first_line:
                    # Check for markdown heading
                    if first_line.startswith('#'):
                        title = first_line.lstrip('#').strip()
                    else:
                        title = first_line[:100]  # Limit title length
            
            # Language detection
            language = await self._detect_language(content[:1000])  # Sample for speed
            
            metadata.content = ContentMetadata(
                title=title,
                language=language
            )
            
            metadata.structure = DocumentStructure(
                word_count=len(words),
                character_count=len(content),
                paragraph_count=len(paragraphs)
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"Text metadata extraction error: {str(e)}")
    
    async def _extract_pdf_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from PDF files."""
        try:
            async with aiofiles.open(path, 'rb') as f:
                pdf_data = await f.read()
            
            reader = pypdf.PdfReader(io.BytesIO(pdf_data))
            
            # Basic PDF info
            info = reader.metadata
            page_count = len(reader.pages)
            
            # Extract text for analysis
            full_text = ""
            for page in reader.pages:
                full_text += page.extract_text()
            
            # Content metadata
            metadata.content = ContentMetadata(
                title=info.title if info and info.title else None,
                author=info.author if info and info.author else None,
                subject=info.subject if info and info.subject else None,
                created_date=info.creation_date if info and info.creation_date else None,
                modified_date=info.modification_date if info and info.modification_date else None,
                generator=info.producer if info and info.producer else None
            )
            
            # Structure metadata
            words = full_text.split()
            metadata.structure = DocumentStructure(
                page_count=page_count,
                word_count=len(words),
                character_count=len(full_text)
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"PDF metadata extraction error: {str(e)}")
    
    async def _extract_docx_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from DOCX files."""
        try:
            doc = docx.Document(str(path))
            
            # Core properties
            core_props = doc.core_properties
            
            # Extract text content
            full_text = ""
            paragraph_count = 0
            for paragraph in doc.paragraphs:
                if paragraph.text.strip():
                    full_text += paragraph.text + "\n"
                    paragraph_count += 1
            
            # Count other elements
            table_count = len(doc.tables)
            image_count = 0
            hyperlink_count = 0
            
            # Count images and hyperlinks in paragraphs
            for paragraph in doc.paragraphs:
                for run in paragraph.runs:
                    if run.element.xpath('.//a:blip'):
                        image_count += 1
                    if run.element.xpath('.//w:hyperlink'):
                        hyperlink_count += 1
            
            metadata.content = ContentMetadata(
                title=core_props.title,
                author=core_props.author,
                subject=core_props.subject,
                keywords=core_props.keywords.split(',') if core_props.keywords else [],
                language=core_props.language,
                created_date=core_props.created,
                modified_date=core_props.modified,
                version=core_props.revision
            )
            
            words = full_text.split()
            metadata.structure = DocumentStructure(
                word_count=len(words),
                character_count=len(full_text),
                paragraph_count=paragraph_count,
                table_count=table_count,
                image_count=image_count,
                hyperlink_count=hyperlink_count
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"DOCX metadata extraction error: {str(e)}")
    
    async def _extract_html_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from HTML files."""
        try:
            async with aiofiles.open(path, 'r', encoding='utf-8') as f:
                content = await f.read()
            
            soup = BeautifulSoup(content, 'html.parser')
            
            # Basic HTML metadata
            title = soup.find('title')
            description_meta = soup.find('meta', attrs={'name': 'description'})
            author_meta = soup.find('meta', attrs={'name': 'author'})
            keywords_meta = soup.find('meta', attrs={'name': 'keywords'})
            language = soup.find('html', attrs={'lang': True})
            
            # Count structural elements
            paragraph_count = len(soup.find_all('p'))
            image_count = len(soup.find_all('img'))
            hyperlink_count = len(soup.find_all('a', href=True))
            table_count = len(soup.find_all('table'))
            
            # Extract text content
            text_content = soup.get_text()
            words = text_content.split()
            
            metadata.content = ContentMetadata(
                title=title.text.strip() if title else None,
                description=description_meta.get('content') if description_meta else None,
                author=author_meta.get('content') if author_meta else None,
                keywords=keywords_meta.get('content').split(',') if keywords_meta else [],
                language=language.get('lang') if language else None
            )
            
            metadata.structure = DocumentStructure(
                word_count=len(words),
                character_count=len(text_content),
                paragraph_count=paragraph_count,
                table_count=table_count,
                image_count=image_count,
                hyperlink_count=hyperlink_count
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"HTML metadata extraction error: {str(e)}")
    
    async def _extract_image_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from image files."""
        try:
            with Image.open(path) as img:
                width, height = img.size
                color_mode = img.mode
                
                # EXIF data
                exif_data = {}
                if hasattr(img, '_getexif') and img._getexif():
                    exif = img._getexif()
                    for tag_id, value in exif.items():
                        tag = ExifTags.TAGS.get(tag_id, tag_id)
                        exif_data[tag] = value
                
                # Extract common metadata
                title = exif_data.get('ImageDescription')
                author = exif_data.get('Artist')
                created_date = None
                
                if 'DateTime' in exif_data:
                    try:
                        created_date = date_parser.parse(exif_data['DateTime'])
                    except:
                        pass
                
                metadata.content = ContentMetadata(
                    title=title,
                    author=author,
                    created_date=created_date
                )
                
                metadata.media = MediaMetadata(
                    width=width,
                    height=height,
                    color_space=color_mode,
                    orientation=exif_data.get('Orientation')
                )
        
        except Exception as e:
            metadata.extraction_errors.append(f"Image metadata extraction error: {str(e)}")
    
    async def _extract_audio_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from audio files."""
        try:
            audio_file = mutagen.File(str(path))
            
            if audio_file is None:
                return
            
            # Common tags
            title = audio_file.get('TIT2', [None])[0] or audio_file.get('TITLE', [None])[0]
            artist = audio_file.get('TPE1', [None])[0] or audio_file.get('ARTIST', [None])[0]
            album = audio_file.get('TALB', [None])[0] or audio_file.get('ALBUM', [None])[0]
            date = audio_file.get('TDRC', [None])[0] or audio_file.get('DATE', [None])[0]
            
            # Technical info
            duration = audio_file.info.length if hasattr(audio_file.info, 'length') else None
            bitrate = audio_file.info.bitrate if hasattr(audio_file.info, 'bitrate') else None
            sample_rate = audio_file.info.sample_rate if hasattr(audio_file.info, 'sample_rate') else None
            channels = audio_file.info.channels if hasattr(audio_file.info, 'channels') else None
            
            metadata.content = ContentMetadata(
                title=str(title) if title else None,
                author=str(artist) if artist else None,
                description=str(album) if album else None,
                published_date=date_parser.parse(str(date)) if date else None
            )
            
            metadata.media = MediaMetadata(
                duration=duration,
                bitrate=bitrate,
                sample_rate=sample_rate,
                channels=channels
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"Audio metadata extraction error: {str(e)}")
    
    async def _extract_video_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from video files (basic support)."""
        try:
            # This would require additional libraries like python-ffmpeg
            # For now, just extract basic file info
            stat = path.stat()
            
            metadata.media = MediaMetadata(
                # Would need proper video library to extract these
                duration=None,
                width=None,
                height=None,
                fps=None,
                codec=None
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"Video metadata extraction error: {str(e)}")
    
    async def _extract_web_metadata(self, path: Path, metadata: ComprehensiveMetadata):
        """Extract metadata from web URLs (placeholder)."""
        # This would be handled by _extract_web_content_metadata
        pass
    
    async def _extract_web_content_metadata(self, url: str, metadata: ComprehensiveMetadata):
        """Extract metadata from web content."""
        try:
            start_time = datetime.now()
            
            timeout = aiohttp.ClientTimeout(total=30)
            async with aiohttp.ClientSession(timeout=timeout) as session:
                async with session.get(url) as response:
                    response_time = (datetime.now() - start_time).total_seconds()
                    content = await response.text()
                    headers = dict(response.headers)
            
            soup = BeautifulSoup(content, 'html.parser')
            
            # Parse URL
            parsed_url = urlparse(url)
            
            # Extract Open Graph metadata
            og_title = soup.find('meta', property='og:title')
            og_description = soup.find('meta', property='og:description')
            og_image = soup.find('meta', property='og:image')
            og_type = soup.find('meta', property='og:type')
            
            # Extract Twitter Card metadata
            twitter_card = soup.find('meta', name='twitter:card')
            twitter_title = soup.find('meta', name='twitter:title')
            twitter_description = soup.find('meta', name='twitter:description')
            
            # Extract basic metadata
            title = soup.find('title')
            description_meta = soup.find('meta', name='description')
            author_meta = soup.find('meta', name='author')
            canonical_link = soup.find('link', rel='canonical')
            
            # Extract text content for analysis
            text_content = soup.get_text()
            words = text_content.split()
            
            metadata.content = ContentMetadata(
                title=title.text.strip() if title else None,
                description=description_meta.get('content') if description_meta else None,
                author=author_meta.get('content') if author_meta else None
            )
            
            metadata.web = WebMetadata(
                url=url,
                domain=parsed_url.netloc,
                canonical_url=canonical_link.get('href') if canonical_link else None,
                og_title=og_title.get('content') if og_title else None,
                og_description=og_description.get('content') if og_description else None,
                og_image=og_image.get('content') if og_image else None,
                og_type=og_type.get('content') if og_type else None,
                twitter_card=twitter_card.get('content') if twitter_card else None,
                twitter_title=twitter_title.get('content') if twitter_title else None,
                twitter_description=twitter_description.get('content') if twitter_description else None,
                response_code=response.status,
                response_time=response_time,
                headers=headers,
                last_crawled=datetime.now(timezone.utc)
            )
            
            metadata.structure = DocumentStructure(
                word_count=len(words),
                character_count=len(text_content)
            )
        
        except Exception as e:
            metadata.extraction_errors.append(f"Web metadata extraction error: {str(e)}")
    
    async def _detect_encoding(self, path: Path) -> Optional[str]:
        """Detect text file encoding."""
        try:
            async with aiofiles.open(path, 'rb') as f:
                raw_data = await f.read(10000)  # Read first 10KB
            
            result = chardet.detect(raw_data)
            return result['encoding'] if result['confidence'] > 0.7 else 'utf-8'
        
        except Exception:
            return 'utf-8'
    
    async def _detect_language(self, text: str) -> Optional[str]:
        """Detect text language."""
        try:
            import langdetect
            detected_lang = langdetect.detect(text)
            
            # Convert to full language name if possible
            try:
                lang = pycountry.languages.get(alpha_2=detected_lang)
                return lang.name if lang else detected_lang
            except:
                return detected_lang
        
        except:
            return None
    
    async def _calculate_checksums(self, path: Path) -> Tuple[str, str]:
        """Calculate MD5 and SHA256 checksums."""
        md5_hash = hashlib.md5()
        sha256_hash = hashlib.sha256()
        
        async with aiofiles.open(path, 'rb') as f:
            async for chunk in self._read_chunks(f, 8192):
                md5_hash.update(chunk)
                sha256_hash.update(chunk)
        
        return md5_hash.hexdigest(), sha256_hash.hexdigest()
    
    async def _read_chunks(self, file, chunk_size: int = 8192):
        """Async generator for reading file chunks."""
        while True:
            chunk = await file.read(chunk_size)
            if not chunk:
                break
            yield chunk
    
    async def _calculate_quality_metrics(self, metadata: ComprehensiveMetadata) -> QualityMetrics:
        """Calculate content quality metrics."""
        metrics = QualityMetrics()
        
        try:
            # Completeness score
            completeness_factors = []
            if metadata.content:
                completeness_factors.extend([
                    1.0 if metadata.content.title else 0.0,
                    1.0 if metadata.content.description else 0.0,
                    1.0 if metadata.content.author else 0.0,
                    1.0 if metadata.content.language else 0.0
                ])
            
            if completeness_factors:
                metrics.completeness_score = sum(completeness_factors) / len(completeness_factors)
            
            # Freshness score based on modification time
            if metadata.filesystem and metadata.filesystem.modified_at:
                days_old = (datetime.now(timezone.utc) - metadata.filesystem.modified_at).days
                metrics.freshness_score = max(0.0, 1.0 - (days_old / 365))  # Linear decay over a year
            
            # Overall quality (weighted average)
            metrics.overall_quality = (
                metrics.completeness_score * 0.3 +
                metrics.readability_score * 0.2 +
                metrics.accuracy_score * 0.2 +
                metrics.freshness_score * 0.2 +
                metrics.authority_score * 0.1
            )
            
            # Quality flags
            if metrics.completeness_score < 0.5:
                metrics.quality_flags.append("incomplete_metadata")
            if metrics.freshness_score < 0.3:
                metrics.quality_flags.append("outdated_content")
            if metadata.extraction_errors:
                metrics.quality_flags.append("extraction_errors")
        
        except Exception as e:
            self.logger.error(f"Error calculating quality metrics: {e}")
        
        return metrics
    
    async def _get_cached_metadata(self, source_path: str) -> Optional[ComprehensiveMetadata]:
        """Retrieve cached metadata if available and valid."""
        try:
            cache_key = hashlib.sha256(source_path.encode()).hexdigest()
            cache_file = self.cache_dir / f"{cache_key}.json"
            
            if not cache_file.exists():
                return None
            
            # Check if source file is newer than cache
            if not source_path.startswith('http'):
                source_stat = Path(source_path).stat()
                cache_stat = cache_file.stat()
                
                if source_stat.st_mtime > cache_stat.st_mtime:
                    return None
            
            # Load cached metadata
            async with aiofiles.open(cache_file, 'r') as f:
                data = json.loads(await f.read())
            
            # TODO: Convert back to ComprehensiveMetadata object
            # This would require custom deserialization
            return None  # Placeholder
        
        except Exception as e:
            self.logger.warning(f"Error loading cached metadata: {e}")
            return None
    
    async def _cache_metadata(self, source_path: str, metadata: ComprehensiveMetadata):
        """Cache extracted metadata."""
        try:
            cache_key = hashlib.sha256(source_path.encode()).hexdigest()
            cache_file = self.cache_dir / f"{cache_key}.json"
            
            async with aiofiles.open(cache_file, 'w') as f:
                await f.write(json.dumps(metadata.to_dict(), indent=2, default=str))
        
        except Exception as e:
            self.logger.warning(f"Error caching metadata: {e}")


# Example usage
async def main():
    """Example usage of metadata extractor."""
    extractor = MetadataExtractor()
    
    # Test with a text file
    test_file = Path("sample.txt")
    
    if test_file.exists():
        metadata = await extractor.extract_metadata(test_file)
        
        print(f"Source: {metadata.source_path}")
        print(f"Content Type: {metadata.content_type}")
        
        if metadata.content:
            print(f"Title: {metadata.content.title}")
            print(f"Language: {metadata.content.language}")
        
        if metadata.structure:
            print(f"Word Count: {metadata.structure.word_count}")
        
        if metadata.quality:
            print(f"Overall Quality: {metadata.quality.overall_quality:.2f}")
        
        print(f"Extraction Errors: {len(metadata.extraction_errors)}")


if __name__ == "__main__":
    asyncio.run(main())