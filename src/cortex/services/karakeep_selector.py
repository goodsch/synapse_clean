"""
Karakeep Content Categorization and Selection Service

Intelligent bookmark selection and prioritization for ingestion into Synapse's
15-layer neural processing pipeline.

Integration points:
- Layer 1-2: Ingestion and extraction via base_ingester.py
- Layer 3-5: Processing and storage (PostgreSQL, Qdrant)
- Layer 6-15: Cognee cognification and knowledge graph

Quality scoring compatible with ingestion_sources.py QualityMetrics.

Epic: Task - Port Karakeep categorization service
"""

import logging
import asyncio
from typing import Dict, List, Optional, Set, Tuple, Any
from datetime import datetime, timezone, timedelta
from dataclasses import dataclass, field
from enum import Enum
from collections import defaultdict, Counter
import re
import numpy as np

from src.cortex.core.ingestion_sources import (
    IngestionSource,
    QualityMetrics,
    calculate_quality_score
)

logger = logging.getLogger(__name__)


class ContentType(str, Enum):
    """Content types for Karakeep bookmarks"""
    LINK = "link"
    TEXT = "text"
    ASSET = "asset"


class SelectionStrategy(Enum):
    """Bookmark selection strategies for ingestion"""
    RESEARCH_FOCUSED = "research_focused"
    LEARNING_MATERIALS = "learning_materials"
    RECENT_FAVORITES = "recent_favorites"
    COMPREHENSIVE = "comprehensive"
    QUALITY_FILTERED = "quality_filtered"
    TAG_BASED = "tag_based"
    CUSTOM = "custom"


class ContentCategory(Enum):
    """Content categories for organization and prioritization"""
    RESEARCH = "research"
    TUTORIAL = "tutorial"
    DOCUMENTATION = "documentation"
    NEWS = "news"
    REFERENCE = "reference"
    ENTERTAINMENT = "entertainment"
    PERSONAL = "personal"
    UNKNOWN = "unknown"


@dataclass
class BookmarkContent:
    """Simplified bookmark data structure for Synapse"""
    id: str
    title: Optional[str] = None
    url: Optional[str] = None
    content: str = ""
    content_length: int = 0
    content_type: ContentType = ContentType.TEXT

    # Metadata
    created_at: datetime = field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: Optional[datetime] = None
    last_accessed: Optional[datetime] = None

    # Categorization
    tags: List[str] = field(default_factory=list)
    ai_tags: List[str] = field(default_factory=list)
    human_tags: List[str] = field(default_factory=list)

    # Quality indicators
    favorited: bool = False
    summary: Optional[str] = None
    note: Optional[str] = None
    archived: bool = False

    # Synapse-specific
    source_type: str = "karakeep"
    quality_score: float = 0.0

    def __post_init__(self):
        """Calculate derived fields"""
        if not self.content_length:
            self.content_length = len(self.content)

        # Combine all tags
        if not self.tags:
            self.tags = list(set(self.human_tags + self.ai_tags))

    @property
    def all_tag_names(self) -> List[str]:
        """Get all tags (human + AI)"""
        return self.tags


@dataclass
class SelectionCriteria:
    """Criteria for selecting bookmarks for ingestion"""
    # Tag filtering
    tags: Optional[List[str]] = None
    exclude_tags: Optional[List[str]] = None

    # Content filtering
    content_types: Optional[List[ContentType]] = None
    min_content_length: int = 200
    max_content_length: Optional[int] = None

    # Date filtering
    date_range: Optional[Tuple[datetime, datetime]] = None

    # Quality filtering
    quality_threshold: float = 0.5
    favorited_only: bool = False
    ai_summary_required: bool = False

    # Search
    search_terms: Optional[List[str]] = None

    # Limits
    limit: int = 50
    include_archived: bool = False


@dataclass
class SelectionResult:
    """Result of bookmark selection operation"""
    bookmarks: List[BookmarkContent]
    total_candidates: int
    selected_count: int
    filtered_out: int
    selection_criteria: SelectionCriteria
    selection_strategy: SelectionStrategy

    # Analytics
    categories: Dict[ContentCategory, int] = field(default_factory=dict)
    quality_distribution: Dict[str, int] = field(default_factory=dict)
    processing_time: float = 0.0
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class SelectionHistory:
    """Track selection and processing history"""
    last_selection: Optional[datetime] = None
    processed_bookmark_ids: Set[str] = field(default_factory=set)
    selection_count: int = 0
    total_processed: int = 0
    average_quality: float = 0.0
    preferred_tags: List[str] = field(default_factory=list)
    avoided_tags: List[str] = field(default_factory=list)


class ContentCategorizer:
    """Categorize bookmark content into Synapse categories"""

    def __init__(self):
        self.category_keywords = {
            ContentCategory.RESEARCH: [
                'research', 'study', 'analysis', 'paper', 'academic',
                'journal', 'arxiv', 'scientific'
            ],
            ContentCategory.TUTORIAL: [
                'tutorial', 'guide', 'how-to', 'step-by-step', 'course',
                'learn', 'walkthrough', 'introduction'
            ],
            ContentCategory.DOCUMENTATION: [
                'docs', 'documentation', 'api', 'reference', 'manual',
                'specification', 'readme'
            ],
            ContentCategory.NEWS: [
                'news', 'update', 'announcement', 'breaking', 'latest',
                'release', 'blog post'
            ],
            ContentCategory.REFERENCE: [
                'cheat sheet', 'reference', 'list', 'collection', 'resources',
                'awesome', 'curated'
            ],
            ContentCategory.ENTERTAINMENT: [
                'funny', 'meme', 'entertainment', 'humor', 'fun', 'video'
            ],
            ContentCategory.PERSONAL: [
                'personal', 'blog', 'diary', 'journal', 'thoughts', 'note'
            ]
        }

    def categorize(self, bookmark: BookmarkContent) -> ContentCategory:
        """Categorize a bookmark based on content and metadata"""
        content_text = f"{bookmark.title or ''} {' '.join(bookmark.all_tag_names)}".lower()

        # Check each category for keyword matches
        for category, keywords in self.category_keywords.items():
            if any(keyword in content_text for keyword in keywords):
                return category

        # Default categorization based on content characteristics
        if bookmark.content_length > 2000 and bookmark.summary:
            return ContentCategory.RESEARCH
        elif bookmark.content_type == ContentType.TEXT:
            return ContentCategory.PERSONAL
        else:
            return ContentCategory.UNKNOWN


class QualityAssessor:
    """
    Assess content quality compatible with Synapse QualityMetrics.
    Maps to ingestion_sources.py quality scoring.
    """

    def assess_quality(self, bookmark: BookmarkContent) -> QualityMetrics:
        """
        Assess bookmark quality using Synapse QualityMetrics.

        Returns:
            QualityMetrics instance with component scores
        """
        metrics = QualityMetrics()

        # 1. Completeness based on content length
        content_length = bookmark.content_length
        if content_length > 3000:
            metrics.completeness = 1.0
        elif content_length > 1500:
            metrics.completeness = 0.85
        elif content_length > 800:
            metrics.completeness = 0.7
        elif content_length > 400:
            metrics.completeness = 0.5
        else:
            metrics.completeness = 0.3

        # 2. Readability assessment
        if bookmark.title:
            title_length = len(bookmark.title)
            # Good title length indicates quality
            if 20 < title_length < 200:
                metrics.readability += 0.3
            # Avoid clickbait indicators
            if not any(char in bookmark.title for char in ['?', '!', 'CLICK']):
                metrics.readability += 0.2
            # Summary indicates AI processing
            if bookmark.summary:
                metrics.readability += 0.5

        metrics.readability = min(1.0, metrics.readability)

        # 3. Structure quality
        has_structure = (
            bool(bookmark.title) and
            bookmark.content_length > 100
        )

        # Bonus for substantial, structured content
        if bookmark.content_type == ContentType.ASSET:
            metrics.structure = 0.9  # PDFs, images are usually structured
        elif has_structure:
            # Check for paragraph breaks, headings
            has_paragraphs = '\n\n' in bookmark.content or '\r\n\r\n' in bookmark.content
            metrics.structure = 0.8 if has_paragraphs else 0.6
        else:
            metrics.structure = 0.4

        # 4. Metadata richness
        metadata_score = 0.0

        # Human curation indicators
        if bookmark.favorited:
            metadata_score += 0.3
        if bookmark.human_tags:
            metadata_score += 0.2
        if bookmark.note:
            metadata_score += 0.2

        # AI processing indicators
        if bookmark.summary:
            metadata_score += 0.2
        if bookmark.ai_tags:
            metadata_score += 0.1

        metrics.metadata_richness = min(1.0, metadata_score)

        # Penalties for low-value content
        low_value_indicators = ['meme', 'funny', 'lol', 'entertainment']
        content_text = f"{bookmark.title or ''} {' '.join(bookmark.all_tag_names)}".lower()
        if any(indicator in content_text for indicator in low_value_indicators):
            metrics.completeness *= 0.7
            metrics.metadata_richness *= 0.7

        return metrics

    def get_overall_score(self, bookmark: BookmarkContent) -> float:
        """
        Get overall quality score (0-1) for prioritization.

        Returns:
            Overall quality score compatible with Synapse ingestion
        """
        metrics = self.assess_quality(bookmark)
        return metrics.overall_score()


class KarakeepContentSelector:
    """
    Intelligent content selection engine for Synapse ingestion.

    Integrates with:
    - Layer 1-2: Base ingester for document intake
    - Quality scoring: ingestion_sources.py QualityMetrics
    - Categorization: Synapse content categories
    """

    def __init__(self, bookmarks_source: Optional[Any] = None):
        """
        Initialize selector.

        Args:
            bookmarks_source: Optional data source (future: Karakeep client integration)
        """
        self.bookmarks_source = bookmarks_source
        self.history = SelectionHistory()
        self._categorizer = ContentCategorizer()
        self._quality_assessor = QualityAssessor()

        # Predefined selection strategies
        self.strategies = {
            SelectionStrategy.RESEARCH_FOCUSED: self._create_research_criteria,
            SelectionStrategy.LEARNING_MATERIALS: self._create_learning_criteria,
            SelectionStrategy.RECENT_FAVORITES: self._create_recent_favorites_criteria,
            SelectionStrategy.COMPREHENSIVE: self._create_comprehensive_criteria,
            SelectionStrategy.QUALITY_FILTERED: self._create_quality_criteria,
            SelectionStrategy.TAG_BASED: self._create_tag_based_criteria
        }

    async def select_bookmarks_for_ingestion(
        self,
        bookmarks: List[BookmarkContent],
        strategy: SelectionStrategy = SelectionStrategy.RESEARCH_FOCUSED,
        custom_criteria: Optional[SelectionCriteria] = None,
        exclude_processed: bool = True
    ) -> SelectionResult:
        """
        Select bookmarks for ingestion based on strategy.

        Args:
            bookmarks: List of candidate bookmarks
            strategy: Predefined selection strategy
            custom_criteria: Custom criteria (overrides strategy)
            exclude_processed: Skip already processed bookmarks

        Returns:
            SelectionResult with selected bookmarks and analytics
        """
        import time
        start_time = time.time()

        # Determine selection criteria
        if custom_criteria:
            criteria = custom_criteria
            used_strategy = SelectionStrategy.CUSTOM
        else:
            criteria = await self.strategies[strategy]()
            used_strategy = strategy

        try:
            # Filter out already processed if requested
            candidates = bookmarks
            if exclude_processed:
                candidates = [
                    b for b in candidates
                    if b.id not in self.history.processed_bookmark_ids
                ]

            # Apply advanced filtering and ranking
            selected_bookmarks = await self._advanced_selection_filter(candidates, criteria)

            # Categorize and analyze selection
            categories = self._categorize_bookmarks(selected_bookmarks)
            quality_dist = self._analyze_quality_distribution(selected_bookmarks)

            # Create result
            result = SelectionResult(
                bookmarks=selected_bookmarks,
                total_candidates=len(candidates),
                selected_count=len(selected_bookmarks),
                filtered_out=len(candidates) - len(selected_bookmarks),
                selection_criteria=criteria,
                selection_strategy=used_strategy,
                categories=categories,
                quality_distribution=quality_dist,
                processing_time=time.time() - start_time,
                metadata={
                    'avg_content_length': (
                        sum(b.content_length for b in selected_bookmarks) /
                        len(selected_bookmarks) if selected_bookmarks else 0
                    ),
                    'tag_distribution': self._analyze_tag_distribution(selected_bookmarks),
                    'type_distribution': self._analyze_type_distribution(selected_bookmarks)
                }
            )

            # Update history
            self._update_selection_history(result)

            logger.info(
                f"Selected {result.selected_count}/{result.total_candidates} bookmarks "
                f"using {used_strategy.value} strategy in {result.processing_time:.2f}s"
            )

            return result

        except Exception as e:
            logger.error(f"Bookmark selection failed: {e}", exc_info=True)
            raise

    async def prioritize_bookmarks(
        self,
        bookmarks: List[BookmarkContent]
    ) -> List[BookmarkContent]:
        """
        Prioritize bookmarks by importance for knowledge graph.

        Args:
            bookmarks: List of bookmarks to prioritize

        Returns:
            Sorted list (highest priority first)
        """
        if not bookmarks:
            return bookmarks

        # Calculate priority scores
        scored_bookmarks = []
        for bookmark in bookmarks:
            score = await self._calculate_priority_score(bookmark)
            scored_bookmarks.append((bookmark, score))

        # Sort by priority score (highest first)
        scored_bookmarks.sort(key=lambda x: x[1], reverse=True)

        return [bookmark for bookmark, score in scored_bookmarks]

    async def find_similar_bookmarks(
        self,
        reference: BookmarkContent,
        candidates: List[BookmarkContent],
        limit: int = 10
    ) -> List[BookmarkContent]:
        """
        Find bookmarks similar to a reference bookmark.

        Args:
            reference: Reference bookmark for similarity matching
            candidates: Pool of candidate bookmarks
            limit: Maximum results to return

        Returns:
            List of similar bookmarks (sorted by similarity)
        """
        # Remove the reference bookmark itself
        candidates = [b for b in candidates if b.id != reference.id]

        # Calculate similarity scores
        similar_bookmarks = []
        for candidate in candidates:
            similarity = self._calculate_similarity(reference, candidate)
            if similarity > 0.3:  # Minimum similarity threshold
                similar_bookmarks.append((candidate, similarity))

        # Sort by similarity and return top results
        similar_bookmarks.sort(key=lambda x: x[1], reverse=True)
        return [bookmark for bookmark, score in similar_bookmarks[:limit]]

    # Strategy implementation methods
    async def _create_research_criteria(self) -> SelectionCriteria:
        """Create criteria for research-focused selection"""
        exclude_tags = ['entertainment', 'social', 'memes', 'gaming']

        return SelectionCriteria(
            exclude_tags=exclude_tags,
            min_content_length=1000,
            content_types=[ContentType.LINK, ContentType.ASSET],
            limit=50,
            quality_threshold=0.6
        )

    async def _create_learning_criteria(self) -> SelectionCriteria:
        """Create criteria for learning materials"""
        return SelectionCriteria(
            min_content_length=800,
            content_types=[ContentType.LINK, ContentType.TEXT, ContentType.ASSET],
            limit=40,
            quality_threshold=0.5
        )

    async def _create_recent_favorites_criteria(self) -> SelectionCriteria:
        """Create criteria for recent favorite bookmarks"""
        since_date = datetime.now(timezone.utc) - timedelta(days=30)

        return SelectionCriteria(
            favorited_only=True,
            date_range=(since_date, datetime.now(timezone.utc)),
            min_content_length=300,
            limit=25,
            quality_threshold=0.4
        )

    async def _create_comprehensive_criteria(self) -> SelectionCriteria:
        """Create criteria for comprehensive selection"""
        return SelectionCriteria(
            min_content_length=500,
            content_types=[ContentType.LINK, ContentType.TEXT, ContentType.ASSET],
            limit=100,
            quality_threshold=0.5,
            include_archived=False
        )

    async def _create_quality_criteria(self) -> SelectionCriteria:
        """Create criteria focusing on high-quality content"""
        return SelectionCriteria(
            favorited_only=True,
            ai_summary_required=True,
            min_content_length=1500,
            limit=30,
            quality_threshold=0.7
        )

    async def _create_tag_based_criteria(self) -> SelectionCriteria:
        """Create criteria based on preferred tags from history"""
        preferred_tags = (
            self.history.preferred_tags[:5] if self.history.preferred_tags
            else ['productivity', 'tech']
        )

        return SelectionCriteria(
            tags=preferred_tags,
            exclude_tags=self.history.avoided_tags,
            min_content_length=400,
            limit=50,
            quality_threshold=0.5
        )

    # Advanced filtering and analysis methods
    async def _advanced_selection_filter(
        self,
        bookmarks: List[BookmarkContent],
        criteria: SelectionCriteria
    ) -> List[BookmarkContent]:
        """Apply advanced filtering beyond basic criteria"""
        if not bookmarks:
            return bookmarks

        filtered_bookmarks = []

        for bookmark in bookmarks:
            # Apply basic criteria filters
            if not self._meets_criteria(bookmark, criteria):
                continue

            # Content quality assessment
            quality_metrics = self._quality_assessor.assess_quality(bookmark)
            quality_score = quality_metrics.overall_score()
            bookmark.quality_score = quality_score

            if quality_score < criteria.quality_threshold:
                continue

            # Content category filtering
            category = self._categorizer.categorize(bookmark)
            if category == ContentCategory.ENTERTAINMENT and criteria.quality_threshold > 0.3:
                continue

            # Duplicate/similarity filtering
            if await self._is_too_similar_to_existing(bookmark, filtered_bookmarks):
                continue

            filtered_bookmarks.append(bookmark)

        # Prioritize and limit results
        prioritized = await self.prioritize_bookmarks(filtered_bookmarks)
        return prioritized[:criteria.limit]

    def _meets_criteria(
        self,
        bookmark: BookmarkContent,
        criteria: SelectionCriteria
    ) -> bool:
        """Check if bookmark meets basic selection criteria"""
        # Content length
        if bookmark.content_length < criteria.min_content_length:
            return False

        if criteria.max_content_length and bookmark.content_length > criteria.max_content_length:
            return False

        # Content type
        if criteria.content_types and bookmark.content_type not in criteria.content_types:
            return False

        # Tags
        if criteria.tags:
            if not any(tag in bookmark.all_tag_names for tag in criteria.tags):
                return False

        if criteria.exclude_tags:
            if any(tag in bookmark.all_tag_names for tag in criteria.exclude_tags):
                return False

        # Date range
        if criteria.date_range:
            start_date, end_date = criteria.date_range
            if not (start_date <= bookmark.created_at <= end_date):
                return False

        # Favorited only
        if criteria.favorited_only and not bookmark.favorited:
            return False

        # AI summary required
        if criteria.ai_summary_required and not bookmark.summary:
            return False

        # Archived
        if not criteria.include_archived and bookmark.archived:
            return False

        return True

    async def _calculate_priority_score(self, bookmark: BookmarkContent) -> float:
        """Calculate priority score for a bookmark"""
        score = 0.0

        # Base score from quality assessment
        score += self._quality_assessor.get_overall_score(bookmark) * 50

        # Boost for favorites
        if bookmark.favorited:
            score += 20

        # Boost for AI summary
        if bookmark.summary:
            score += 15

        # Boost for human tags
        if bookmark.human_tags:
            score += 10

        # Boost for substantial content
        if bookmark.content_length > 2000:
            score += 15
        elif bookmark.content_length > 1000:
            score += 10
        elif bookmark.content_length > 500:
            score += 5

        # Boost for research-related content
        research_indicators = ['research', 'study', 'analysis', 'paper', 'academic']
        content_text = f"{bookmark.title or ''} {' '.join(bookmark.all_tag_names)}".lower()
        if any(indicator in content_text for indicator in research_indicators):
            score += 20

        # Boost for recent content
        days_old = (datetime.now(timezone.utc) - bookmark.created_at).days
        if days_old < 7:
            score += 10
        elif days_old < 30:
            score += 5

        # Penalty for very old content (unless favorited)
        if not bookmark.favorited and days_old > 365:
            score -= 10

        return max(0, score)

    def _calculate_similarity(
        self,
        bookmark1: BookmarkContent,
        bookmark2: BookmarkContent
    ) -> float:
        """Calculate similarity score between two bookmarks (0-1)"""
        similarity = 0.0

        # Tag similarity (Jaccard coefficient)
        tags1 = set(bookmark1.all_tag_names)
        tags2 = set(bookmark2.all_tag_names)
        if tags1 and tags2:
            tag_similarity = len(tags1.intersection(tags2)) / len(tags1.union(tags2))
            similarity += tag_similarity * 0.4

        # Title similarity (word overlap)
        if bookmark1.title and bookmark2.title:
            words1 = set(bookmark1.title.lower().split())
            words2 = set(bookmark2.title.lower().split())
            if words1 and words2:
                title_similarity = len(words1.intersection(words2)) / len(words1.union(words2))
                similarity += title_similarity * 0.3

        # Content type similarity
        if bookmark1.content_type == bookmark2.content_type:
            similarity += 0.2

        # URL domain similarity (for link bookmarks)
        if (bookmark1.content_type == ContentType.LINK and
            bookmark2.content_type == ContentType.LINK and
            bookmark1.url and bookmark2.url):
            try:
                from urllib.parse import urlparse
                domain1 = urlparse(bookmark1.url).netloc
                domain2 = urlparse(bookmark2.url).netloc
                if domain1 == domain2:
                    similarity += 0.1
            except Exception:
                pass

        return similarity

    async def _is_too_similar_to_existing(
        self,
        bookmark: BookmarkContent,
        existing_bookmarks: List[BookmarkContent],
        threshold: float = 0.8
    ) -> bool:
        """Check if bookmark is too similar to already selected bookmarks"""
        for existing in existing_bookmarks:
            similarity = self._calculate_similarity(bookmark, existing)
            if similarity > threshold:
                return True
        return False

    # Analysis methods
    def _categorize_bookmarks(
        self,
        bookmarks: List[BookmarkContent]
    ) -> Dict[ContentCategory, int]:
        """Categorize bookmarks by content type"""
        categories = defaultdict(int)
        for bookmark in bookmarks:
            category = self._categorizer.categorize(bookmark)
            categories[category] += 1
        return dict(categories)

    def _analyze_quality_distribution(
        self,
        bookmarks: List[BookmarkContent]
    ) -> Dict[str, int]:
        """Analyze quality distribution of selected bookmarks"""
        distribution = defaultdict(int)
        for bookmark in bookmarks:
            quality = self._quality_assessor.get_overall_score(bookmark)
            if quality >= 0.8:
                distribution['high'] += 1
            elif quality >= 0.6:
                distribution['medium'] += 1
            else:
                distribution['low'] += 1
        return dict(distribution)

    def _analyze_tag_distribution(
        self,
        bookmarks: List[BookmarkContent]
    ) -> Dict[str, int]:
        """Analyze tag distribution in selected bookmarks"""
        tag_counts = Counter()
        for bookmark in bookmarks:
            tag_counts.update(bookmark.all_tag_names)
        return dict(tag_counts.most_common(20))

    def _analyze_type_distribution(
        self,
        bookmarks: List[BookmarkContent]
    ) -> Dict[str, int]:
        """Analyze bookmark type distribution"""
        type_counts = Counter()
        for bookmark in bookmarks:
            type_counts[bookmark.content_type.value] += 1
        return dict(type_counts)

    def _update_selection_history(self, result: SelectionResult):
        """Update selection history with latest results"""
        self.history.last_selection = datetime.now(timezone.utc)
        self.history.selection_count += 1
        self.history.total_processed += result.selected_count

        # Update preferred tags based on successful selections
        if result.bookmarks:
            all_tags = []
            for bookmark in result.bookmarks:
                all_tags.extend(bookmark.human_tags)

            tag_counts = Counter(all_tags)
            self.history.preferred_tags = [
                tag for tag, count in tag_counts.most_common(10)
            ]

        # Calculate average quality
        if result.bookmarks:
            total_quality = sum(
                self._quality_assessor.get_overall_score(b)
                for b in result.bookmarks
            )
            self.history.average_quality = total_quality / len(result.bookmarks)

    def mark_bookmarks_processed(self, bookmark_ids: List[str]):
        """Mark bookmarks as processed to avoid re-selection"""
        self.history.processed_bookmark_ids.update(bookmark_ids)

    def get_unprocessed_bookmarks(
        self,
        all_bookmarks: List[BookmarkContent]
    ) -> List[BookmarkContent]:
        """Filter to only unprocessed bookmarks"""
        return [
            b for b in all_bookmarks
            if b.id not in self.history.processed_bookmark_ids
        ]


# Convenience functions for integration
def create_bookmark_from_dict(data: Dict[str, Any]) -> BookmarkContent:
    """
    Create BookmarkContent from dictionary data.

    Args:
        data: Dictionary with bookmark fields

    Returns:
        BookmarkContent instance
    """
    # Map content type
    content_type_str = data.get('content_type', 'text').lower()
    content_type = ContentType(content_type_str) if content_type_str in ['link', 'text', 'asset'] else ContentType.TEXT

    # Parse dates
    created_at = data.get('created_at')
    if isinstance(created_at, str):
        created_at = datetime.fromisoformat(created_at.replace('Z', '+00:00'))
    elif not isinstance(created_at, datetime):
        created_at = datetime.now(timezone.utc)

    return BookmarkContent(
        id=str(data['id']),
        title=data.get('title'),
        url=data.get('url'),
        content=data.get('content', ''),
        content_length=data.get('content_length', 0),
        content_type=content_type,
        created_at=created_at,
        tags=data.get('tags', []),
        ai_tags=data.get('ai_tags', []),
        human_tags=data.get('human_tags', []),
        favorited=data.get('favorited', False),
        summary=data.get('summary'),
        note=data.get('note'),
        archived=data.get('archived', False)
    )


async def select_high_quality_bookmarks(
    bookmarks: List[BookmarkContent],
    limit: int = 50,
    quality_threshold: float = 0.7
) -> List[BookmarkContent]:
    """
    Convenience function to select high-quality bookmarks.

    Args:
        bookmarks: List of candidate bookmarks
        limit: Maximum results to return
        quality_threshold: Minimum quality score

    Returns:
        List of selected high-quality bookmarks
    """
    selector = KarakeepContentSelector()

    result = await selector.select_bookmarks_for_ingestion(
        bookmarks=bookmarks,
        strategy=SelectionStrategy.QUALITY_FILTERED,
        custom_criteria=SelectionCriteria(
            limit=limit,
            quality_threshold=quality_threshold
        )
    )

    return result.bookmarks


# Alias for backward compatibility
KarakeepBookmarkSelector = KarakeepContentSelector
