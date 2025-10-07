"""
Content Quality Assessor
Evaluates content quality across multiple dimensions with ML-based scoring.
"""

import asyncio
import logging
import re
import math
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple, Set
from datetime import datetime, timezone
from collections import Counter
import statistics

import numpy as np
from textstat import (
    flesch_reading_ease, flesch_kincaid_grade, automated_readability_index,
    coleman_liau_index, gunning_fog, smog_index, text_standard
)
from nltk.tokenize import sent_tokenize, word_tokenize
from nltk.corpus import stopwords
import nltk
import language_tool_python
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
import textblob
from urllib.parse import urlparse
import aiohttp
from bs4 import BeautifulSoup


@dataclass
class ReadabilityMetrics:
    """Comprehensive readability assessment."""
    flesch_reading_ease: float = 0.0
    flesch_kincaid_grade: float = 0.0
    automated_readability_index: float = 0.0
    coleman_liau_index: float = 0.0
    gunning_fog: float = 0.0
    smog_index: float = 0.0
    average_sentence_length: float = 0.0
    average_word_length: float = 0.0
    syllable_count: int = 0
    complex_word_ratio: float = 0.0
    reading_time_minutes: float = 0.0
    grade_level: str = ""


@dataclass
class LanguageQuality:
    """Language quality and grammar assessment."""
    grammar_errors: int = 0
    spelling_errors: int = 0
    style_issues: int = 0
    error_density: float = 0.0
    grammar_score: float = 0.0
    vocabulary_richness: float = 0.0
    sentence_variety: float = 0.0
    error_details: List[Dict] = field(default_factory=list)


@dataclass
class ContentStructure:
    """Content organization and structure quality."""
    has_title: bool = False
    has_introduction: bool = False
    has_conclusion: bool = False
    paragraph_count: int = 0
    average_paragraph_length: float = 0.0
    heading_structure: Dict[str, int] = field(default_factory=dict)
    list_count: int = 0
    link_count: int = 0
    image_count: int = 0
    structure_score: float = 0.0


@dataclass
class InformationQuality:
    """Information value and authority assessment."""
    factual_density: float = 0.0
    named_entity_count: int = 0
    citation_count: int = 0
    external_link_count: int = 0
    expertise_indicators: List[str] = field(default_factory=list)
    topic_coherence: float = 0.0
    information_depth: float = 0.0
    authority_signals: List[str] = field(default_factory=list)


@dataclass
class ContentFreshness:
    """Content freshness and currency assessment."""
    last_modified: Optional[datetime] = None
    publication_date: Optional[datetime] = None
    content_age_days: Optional[int] = None
    temporal_references: List[str] = field(default_factory=list)
    freshness_score: float = 0.0
    currency_indicators: List[str] = field(default_factory=list)


@dataclass
class TechnicalQuality:
    """Technical aspects of content quality."""
    encoding_issues: int = 0
    formatting_errors: int = 0
    broken_links: int = 0
    accessibility_score: float = 0.0
    performance_indicators: Dict[str, float] = field(default_factory=dict)
    technical_score: float = 0.0


@dataclass
class ComprehensiveQualityAssessment:
    """Complete quality assessment results."""
    overall_score: float = 0.0
    readability: ReadabilityMetrics = field(default_factory=ReadabilityMetrics)
    language: LanguageQuality = field(default_factory=LanguageQuality)
    structure: ContentStructure = field(default_factory=ContentStructure)
    information: InformationQuality = field(default_factory=InformationQuality)
    freshness: ContentFreshness = field(default_factory=ContentFreshness)
    technical: TechnicalQuality = field(default_factory=TechnicalQuality)
    
    quality_flags: List[str] = field(default_factory=list)
    improvement_suggestions: List[str] = field(default_factory=list)
    assessment_timestamp: datetime = field(default_factory=lambda: datetime.now(timezone.utc))


class QualityAssessor:
    """Advanced content quality assessment system."""
    
    def __init__(self, language: str = "en"):
        self.language = language
        self.logger = logging.getLogger(__name__)
        
        # Initialize NLP resources
        self._init_nltk_resources()
        
        # Initialize grammar checker
        try:
            self.grammar_checker = language_tool_python.LanguageTool(language)
        except Exception as e:
            self.logger.warning(f"Could not initialize grammar checker: {e}")
            self.grammar_checker = None
        
        # Common stop words
        try:
            self.stop_words = set(stopwords.words('english'))
        except:
            self.stop_words = set()
        
        # Quality thresholds
        self.thresholds = {
            'excellent': 0.85,
            'good': 0.70,
            'fair': 0.55,
            'poor': 0.40
        }
        
        # Weights for overall score calculation
        self.weights = {
            'readability': 0.25,
            'language': 0.20,
            'structure': 0.20,
            'information': 0.20,
            'freshness': 0.10,
            'technical': 0.05
        }
    
    def _init_nltk_resources(self):
        """Download required NLTK resources."""
        resources = ['punkt', 'stopwords', 'averaged_perceptron_tagger']
        
        for resource in resources:
            try:
                nltk.data.find(f'tokenizers/{resource}')
            except LookupError:
                try:
                    nltk.download(resource, quiet=True)
                except Exception as e:
                    self.logger.warning(f"Could not download NLTK resource {resource}: {e}")
    
    async def assess_quality(self, text: str, metadata: Optional[Dict] = None) -> ComprehensiveQualityAssessment:
        """Perform comprehensive quality assessment of content."""
        if not text or not text.strip():
            return ComprehensiveQualityAssessment()
        
        assessment = ComprehensiveQualityAssessment()
        
        try:
            # Run assessments concurrently where possible
            tasks = [
                self._assess_readability(text),
                self._assess_language_quality(text),
                self._assess_content_structure(text, metadata),
                self._assess_information_quality(text),
                self._assess_content_freshness(text, metadata),
                self._assess_technical_quality(text, metadata)
            ]
            
            results = await asyncio.gather(*tasks, return_exceptions=True)
            
            # Process results
            if not isinstance(results[0], Exception):
                assessment.readability = results[0]
            if not isinstance(results[1], Exception):
                assessment.language = results[1]
            if not isinstance(results[2], Exception):
                assessment.structure = results[2]
            if not isinstance(results[3], Exception):
                assessment.information = results[3]
            if not isinstance(results[4], Exception):
                assessment.freshness = results[4]
            if not isinstance(results[5], Exception):
                assessment.technical = results[5]
            
            # Calculate overall score
            assessment.overall_score = self._calculate_overall_score(assessment)
            
            # Generate quality flags and suggestions
            assessment.quality_flags = self._generate_quality_flags(assessment)
            assessment.improvement_suggestions = self._generate_improvement_suggestions(assessment)
        
        except Exception as e:
            self.logger.error(f"Error in quality assessment: {e}")
            assessment.quality_flags.append(f"assessment_error: {str(e)}")
        
        return assessment
    
    async def _assess_readability(self, text: str) -> ReadabilityMetrics:
        """Assess text readability using multiple metrics."""
        metrics = ReadabilityMetrics()
        
        try:
            # Basic readability scores
            metrics.flesch_reading_ease = flesch_reading_ease(text)
            metrics.flesch_kincaid_grade = flesch_kincaid_grade(text)
            metrics.automated_readability_index = automated_readability_index(text)
            metrics.coleman_liau_index = coleman_liau_index(text)
            metrics.gunning_fog = gunning_fog(text)
            metrics.smog_index = smog_index(text)
            
            # Text analysis
            sentences = sent_tokenize(text)
            words = word_tokenize(text)
            
            # Average lengths
            if sentences:
                metrics.average_sentence_length = len(words) / len(sentences)
            
            if words:
                alpha_words = [w for w in words if w.isalpha()]
                if alpha_words:
                    metrics.average_word_length = sum(len(w) for w in alpha_words) / len(alpha_words)
            
            # Syllable count and complex words
            metrics.syllable_count = self._count_syllables(text)
            complex_words = self._count_complex_words(words)
            if words:
                metrics.complex_word_ratio = complex_words / len([w for w in words if w.isalpha()])
            
            # Reading time estimate (average 200 WPM)
            word_count = len([w for w in words if w.isalpha()])
            metrics.reading_time_minutes = word_count / 200
            
            # Grade level
            metrics.grade_level = text_standard(text, float_output=False)
        
        except Exception as e:
            self.logger.error(f"Error in readability assessment: {e}")
        
        return metrics
    
    async def _assess_language_quality(self, text: str) -> LanguageQuality:
        """Assess language quality including grammar and style."""
        quality = LanguageQuality()
        
        try:
            # Grammar check if available
            if self.grammar_checker:
                matches = self.grammar_checker.check(text[:5000])  # Limit for performance
                
                for match in matches:
                    error_detail = {
                        'message': match.message,
                        'context': match.context,
                        'offset': match.offset,
                        'length': match.errorLength,
                        'category': match.category,
                        'rule_id': match.ruleId
                    }
                    quality.error_details.append(error_detail)
                    
                    # Categorize errors
                    if 'GRAMMAR' in match.category:
                        quality.grammar_errors += 1
                    elif 'TYPOS' in match.category:
                        quality.spelling_errors += 1
                    else:
                        quality.style_issues += 1
                
                # Calculate error density
                word_count = len(word_tokenize(text))
                if word_count > 0:
                    total_errors = quality.grammar_errors + quality.spelling_errors + quality.style_issues
                    quality.error_density = total_errors / word_count * 100  # Errors per 100 words
            
            # Grammar score (inverse of error rate)
            if quality.error_density > 0:
                quality.grammar_score = max(0.0, 1.0 - (quality.error_density / 5.0))  # 5% errors = 0 score
            else:
                quality.grammar_score = 1.0
            
            # Vocabulary richness (type-token ratio)
            words = [w.lower() for w in word_tokenize(text) if w.isalpha()]
            if words:
                unique_words = set(words)
                quality.vocabulary_richness = len(unique_words) / len(words)
            
            # Sentence variety
            sentences = sent_tokenize(text)
            if sentences:
                sentence_lengths = [len(word_tokenize(s)) for s in sentences]
                if len(sentence_lengths) > 1:
                    # Coefficient of variation
                    mean_length = statistics.mean(sentence_lengths)
                    if mean_length > 0:
                        std_dev = statistics.stdev(sentence_lengths)
                        quality.sentence_variety = std_dev / mean_length
        
        except Exception as e:
            self.logger.error(f"Error in language quality assessment: {e}")
        
        return quality
    
    async def _assess_content_structure(self, text: str, metadata: Optional[Dict] = None) -> ContentStructure:
        """Assess content organization and structure."""
        structure = ContentStructure()
        
        try:
            # Check for title
            lines = text.split('\n')
            if lines:
                first_line = lines[0].strip()
                # Simple heuristics for title detection
                if (len(first_line) < 100 and 
                    (first_line.startswith('#') or  # Markdown
                     first_line.isupper() or        # All caps
                     len(first_line.split()) <= 10)): # Short line
                    structure.has_title = True
            
            # Paragraph analysis
            paragraphs = [p.strip() for p in text.split('\n\n') if p.strip()]
            structure.paragraph_count = len(paragraphs)
            
            if paragraphs:
                paragraph_lengths = [len(word_tokenize(p)) for p in paragraphs]
                structure.average_paragraph_length = statistics.mean(paragraph_lengths)
                
                # Check for introduction (first paragraph characteristics)
                if len(paragraphs) > 0:
                    first_para = paragraphs[0]
                    intro_keywords = ['introduction', 'overview', 'summary', 'abstract']
                    if any(keyword in first_para.lower() for keyword in intro_keywords):
                        structure.has_introduction = True
                
                # Check for conclusion (last paragraph characteristics)
                if len(paragraphs) > 1:
                    last_para = paragraphs[-1]
                    conclusion_keywords = ['conclusion', 'summary', 'finally', 'in summary']
                    if any(keyword in last_para.lower() for keyword in conclusion_keywords):
                        structure.has_conclusion = True
            
            # Heading structure analysis (for Markdown)
            heading_pattern = re.compile(r'^(#{1,6})\s+(.+)$', re.MULTILINE)
            headings = heading_pattern.findall(text)
            for level, title in headings:
                level_num = len(level)
                if level_num not in structure.heading_structure:
                    structure.heading_structure[level_num] = 0
                structure.heading_structure[level_num] += 1
            
            # Count lists
            list_patterns = [
                r'^\s*[-*+]\s+',  # Unordered lists
                r'^\s*\d+\.\s+',  # Ordered lists
            ]
            for pattern in list_patterns:
                structure.list_count += len(re.findall(pattern, text, re.MULTILINE))
            
            # Count links and images (basic patterns)
            structure.link_count = len(re.findall(r'https?://\S+', text))
            structure.image_count = len(re.findall(r'!\[.*?\]\(.*?\)', text))  # Markdown images
            
            # Calculate structure score
            structure_factors = [
                1.0 if structure.has_title else 0.0,
                1.0 if structure.has_introduction else 0.0,
                1.0 if structure.has_conclusion else 0.0,
                1.0 if structure.paragraph_count >= 3 else structure.paragraph_count / 3,
                1.0 if structure.heading_structure else 0.0,
                min(1.0, structure.list_count / 2),  # Having some lists is good
                min(1.0, structure.link_count / 5),  # Having some links is good
            ]
            
            structure.structure_score = sum(structure_factors) / len(structure_factors)
        
        except Exception as e:
            self.logger.error(f"Error in structure assessment: {e}")
        
        return structure
    
    async def _assess_information_quality(self, text: str) -> InformationQuality:
        """Assess information value and authority of content."""
        info_quality = InformationQuality()
        
        try:
            # Named entity detection (basic)
            words = word_tokenize(text)
            capitalized_words = [w for w in words if w.istitle() and len(w) > 2]
            # Filter out common words
            entities = [w for w in capitalized_words if w.lower() not in self.stop_words]
            info_quality.named_entity_count = len(set(entities))
            
            # Citation patterns
            citation_patterns = [
                r'\([^)]*\d{4}[^)]*\)',  # (Author, Year)
                r'\[\d+\]',              # [1], [2], etc.
                r'doi:\s*\S+',           # DOI references
                r'http[s]?://\S+',       # URLs as citations
            ]
            
            for pattern in citation_patterns:
                info_quality.citation_count += len(re.findall(pattern, text, re.IGNORECASE))
            
            # External links
            urls = re.findall(r'https?://\S+', text)
            external_domains = set()
            for url in urls:
                try:
                    domain = urlparse(url).netloc
                    external_domains.add(domain)
                except:
                    pass
            info_quality.external_link_count = len(external_domains)
            
            # Expertise indicators
            expertise_keywords = [
                'research', 'study', 'analysis', 'data', 'evidence', 'peer-reviewed',
                'methodology', 'findings', 'results', 'conclusion', 'hypothesis',
                'experiment', 'survey', 'statistical', 'empirical'
            ]
            
            text_lower = text.lower()
            for keyword in expertise_keywords:
                if keyword in text_lower:
                    info_quality.expertise_indicators.append(keyword)
            
            # Authority signals
            authority_keywords = [
                'professor', 'phd', 'dr.', 'researcher', 'institute', 'university',
                'published', 'journal', 'conference', 'expert', 'specialist'
            ]
            
            for keyword in authority_keywords:
                if keyword in text_lower:
                    info_quality.authority_signals.append(keyword)
            
            # Topic coherence using TF-IDF
            sentences = sent_tokenize(text)
            if len(sentences) > 1:
                try:
                    vectorizer = TfidfVectorizer(max_features=100, stop_words='english')
                    tfidf_matrix = vectorizer.fit_transform(sentences)
                    
                    # Calculate average pairwise similarity
                    similarities = []
                    for i in range(len(sentences) - 1):
                        for j in range(i + 1, len(sentences)):
                            sim = cosine_similarity(
                                tfidf_matrix[i:i+1], 
                                tfidf_matrix[j:j+1]
                            )[0][0]
                            similarities.append(sim)
                    
                    if similarities:
                        info_quality.topic_coherence = statistics.mean(similarities)
                except:
                    pass
            
            # Information depth (complexity indicators)
            depth_indicators = [
                'however', 'furthermore', 'moreover', 'additionally', 'consequently',
                'therefore', 'nevertheless', 'alternatively', 'specifically',
                'particularly', 'notably', 'significantly'
            ]
            
            depth_count = sum(1 for indicator in depth_indicators if indicator in text_lower)
            word_count = len(word_tokenize(text))
            if word_count > 0:
                info_quality.information_depth = min(1.0, depth_count / (word_count / 100))
            
            # Factual density (numbers, dates, specific terms)
            factual_patterns = [
                r'\b\d{4}\b',           # Years
                r'\b\d+%\b',            # Percentages
                r'\$\d+',               # Dollar amounts
                r'\b\d+\.\d+\b',        # Decimal numbers
                r'\b[A-Z][a-z]+ \d+',   # Dates like "January 2023"
            ]
            
            factual_count = 0
            for pattern in factual_patterns:
                factual_count += len(re.findall(pattern, text))
            
            if word_count > 0:
                info_quality.factual_density = factual_count / word_count
        
        except Exception as e:
            self.logger.error(f"Error in information quality assessment: {e}")
        
        return info_quality
    
    async def _assess_content_freshness(self, text: str, metadata: Optional[Dict] = None) -> ContentFreshness:
        """Assess content freshness and currency."""
        freshness = ContentFreshness()
        
        try:
            # Extract dates from metadata if available
            if metadata:
                if 'modified_date' in metadata:
                    freshness.last_modified = metadata['modified_date']
                if 'published_date' in metadata:
                    freshness.publication_date = metadata['published_date']
            
            # Calculate content age
            if freshness.last_modified:
                age = datetime.now(timezone.utc) - freshness.last_modified
                freshness.content_age_days = age.days
            
            # Find temporal references in text
            temporal_patterns = [
                r'\b(20\d{2})\b',                    # Years
                r'\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+20\d{2}\b',
                r'\b(today|yesterday|tomorrow)\b',
                r'\b(this|last|next)\s+(week|month|year)\b',
                r'\b(recently|currently|now)\b',
            ]
            
            text_lower = text.lower()
            for pattern in temporal_patterns:
                matches = re.findall(pattern, text_lower, re.IGNORECASE)
                freshness.temporal_references.extend(matches)
            
            # Currency indicators
            currency_keywords = [
                'latest', 'recent', 'current', 'updated', 'new', 'emerging',
                'trending', 'modern', 'contemporary', '2023', '2024', '2025'
            ]
            
            for keyword in currency_keywords:
                if keyword in text_lower:
                    freshness.currency_indicators.append(keyword)
            
            # Calculate freshness score
            if freshness.content_age_days is not None:
                # Exponential decay over time
                if freshness.content_age_days <= 30:
                    freshness.freshness_score = 1.0
                elif freshness.content_age_days <= 365:
                    freshness.freshness_score = math.exp(-(freshness.content_age_days - 30) / 200)
                else:
                    freshness.freshness_score = 0.1
            else:
                # Base score on temporal references
                currency_score = min(1.0, len(freshness.currency_indicators) / 5)
                temporal_score = min(1.0, len(freshness.temporal_references) / 3)
                freshness.freshness_score = (currency_score + temporal_score) / 2
        
        except Exception as e:
            self.logger.error(f"Error in freshness assessment: {e}")
        
        return freshness
    
    async def _assess_technical_quality(self, text: str, metadata: Optional[Dict] = None) -> TechnicalQuality:
        """Assess technical aspects of content quality."""
        technical = TechnicalQuality()
        
        try:
            # Check for encoding issues
            try:
                text.encode('utf-8')
            except UnicodeEncodeError:
                technical.encoding_issues += 1
            
            # Check for formatting errors
            formatting_issues = [
                len(re.findall(r'\s{3,}', text)),      # Multiple spaces
                len(re.findall(r'\n{3,}', text)),      # Multiple newlines
                len(re.findall(r'[^\w\s]{3,}', text)), # Multiple special chars
            ]
            technical.formatting_errors = sum(formatting_issues)
            
            # Accessibility indicators
            accessibility_factors = []
            
            # Check for alt text in images (markdown)
            images = re.findall(r'!\[(.*?)\]', text)
            images_with_alt = [img for img in images if img.strip()]
            if images:
                accessibility_factors.append(len(images_with_alt) / len(images))
            
            # Check for descriptive links
            links = re.findall(r'\[([^\]]+)\]', text)
            descriptive_links = [link for link in links if len(link.split()) > 1]
            if links:
                accessibility_factors.append(len(descriptive_links) / len(links))
            
            # Average accessibility score
            if accessibility_factors:
                technical.accessibility_score = statistics.mean(accessibility_factors)
            
            # Performance indicators
            word_count = len(word_tokenize(text))
            technical.performance_indicators = {
                'word_count': word_count,
                'character_count': len(text),
                'reading_time_estimate': word_count / 200,  # Minutes at 200 WPM
                'complexity_ratio': len(set(word_tokenize(text))) / word_count if word_count > 0 else 0
            }
            
            # Overall technical score
            score_factors = [
                1.0 if technical.encoding_issues == 0 else 0.0,
                max(0.0, 1.0 - technical.formatting_errors / 10),
                technical.accessibility_score,
                1.0 if 100 <= word_count <= 10000 else 0.5,  # Reasonable length
            ]
            
            technical.technical_score = sum(score_factors) / len(score_factors)
        
        except Exception as e:
            self.logger.error(f"Error in technical quality assessment: {e}")
        
        return technical
    
    def _calculate_overall_score(self, assessment: ComprehensiveQualityAssessment) -> float:
        """Calculate weighted overall quality score."""
        try:
            # Convert readability to 0-1 scale (Flesch Reading Ease is 0-100)
            readability_score = min(1.0, assessment.readability.flesch_reading_ease / 100)
            
            # Component scores
            scores = {
                'readability': readability_score,
                'language': assessment.language.grammar_score,
                'structure': assessment.structure.structure_score,
                'information': (assessment.information.topic_coherence + 
                              assessment.information.factual_density + 
                              min(1.0, assessment.information.named_entity_count / 10)) / 3,
                'freshness': assessment.freshness.freshness_score,
                'technical': assessment.technical.technical_score
            }
            
            # Weighted average
            weighted_sum = sum(scores[component] * self.weights[component] 
                             for component in scores)
            
            return min(1.0, max(0.0, weighted_sum))
        
        except Exception as e:
            self.logger.error(f"Error calculating overall score: {e}")
            return 0.0
    
    def _generate_quality_flags(self, assessment: ComprehensiveQualityAssessment) -> List[str]:
        """Generate quality flags based on assessment results."""
        flags = []
        
        try:
            # Readability flags
            if assessment.readability.flesch_reading_ease < 30:
                flags.append("very_difficult_reading")
            elif assessment.readability.flesch_reading_ease > 90:
                flags.append("very_easy_reading")
            
            if assessment.readability.average_sentence_length > 25:
                flags.append("long_sentences")
            
            # Language flags
            if assessment.language.error_density > 2.0:
                flags.append("high_error_rate")
            
            if assessment.language.vocabulary_richness < 0.3:
                flags.append("limited_vocabulary")
            
            # Structure flags
            if not assessment.structure.has_title:
                flags.append("missing_title")
            
            if assessment.structure.paragraph_count < 2:
                flags.append("insufficient_structure")
            
            # Information flags
            if assessment.information.citation_count == 0:
                flags.append("no_citations")
            
            if assessment.information.topic_coherence < 0.3:
                flags.append("low_coherence")
            
            # Freshness flags
            if assessment.freshness.content_age_days and assessment.freshness.content_age_days > 365:
                flags.append("outdated_content")
            
            # Technical flags
            if assessment.technical.encoding_issues > 0:
                flags.append("encoding_issues")
            
            if assessment.technical.accessibility_score < 0.5:
                flags.append("poor_accessibility")
            
            # Overall quality flags
            if assessment.overall_score >= self.thresholds['excellent']:
                flags.append("excellent_quality")
            elif assessment.overall_score >= self.thresholds['good']:
                flags.append("good_quality")
            elif assessment.overall_score >= self.thresholds['fair']:
                flags.append("fair_quality")
            else:
                flags.append("poor_quality")
        
        except Exception as e:
            flags.append(f"flag_generation_error: {str(e)}")
        
        return flags
    
    def _generate_improvement_suggestions(self, assessment: ComprehensiveQualityAssessment) -> List[str]:
        """Generate actionable improvement suggestions."""
        suggestions = []
        
        try:
            # Readability suggestions
            if assessment.readability.flesch_reading_ease < 50:
                suggestions.append("Consider shortening sentences and using simpler words to improve readability")
            
            if assessment.readability.average_sentence_length > 20:
                suggestions.append("Break up long sentences to improve clarity")
            
            # Language suggestions
            if assessment.language.error_density > 1.0:
                suggestions.append("Review content for grammar and spelling errors")
            
            if assessment.language.vocabulary_richness < 0.4:
                suggestions.append("Use more varied vocabulary to enhance engagement")
            
            # Structure suggestions
            if not assessment.structure.has_title:
                suggestions.append("Add a clear, descriptive title")
            
            if not assessment.structure.has_introduction:
                suggestions.append("Add an introduction to provide context")
            
            if not assessment.structure.has_conclusion:
                suggestions.append("Add a conclusion to summarize key points")
            
            if assessment.structure.paragraph_count < 3:
                suggestions.append("Organize content into more paragraphs for better structure")
            
            # Information suggestions
            if assessment.information.citation_count == 0:
                suggestions.append("Add citations and references to support claims")
            
            if assessment.information.external_link_count == 0:
                suggestions.append("Include relevant external links for additional context")
            
            if assessment.information.topic_coherence < 0.5:
                suggestions.append("Improve topic coherence by ensuring consistent theme throughout")
            
            # Freshness suggestions
            if assessment.freshness.content_age_days and assessment.freshness.content_age_days > 180:
                suggestions.append("Consider updating content with recent information")
            
            # Technical suggestions
            if assessment.technical.accessibility_score < 0.7:
                suggestions.append("Improve accessibility by adding alt text and descriptive links")
            
            if assessment.technical.formatting_errors > 5:
                suggestions.append("Clean up formatting inconsistencies")
        
        except Exception as e:
            suggestions.append(f"Could not generate suggestions: {str(e)}")
        
        return suggestions
    
    def _count_syllables(self, text: str) -> int:
        """Count syllables in text using simple heuristic."""
        words = word_tokenize(text.lower())
        syllable_count = 0
        
        for word in words:
            if word.isalpha():
                # Simple syllable counting heuristic
                vowels = 'aeiouy'
                syllables = 0
                prev_char_vowel = False
                
                for char in word:
                    is_vowel = char in vowels
                    if is_vowel and not prev_char_vowel:
                        syllables += 1
                    prev_char_vowel = is_vowel
                
                # Handle silent 'e'
                if word.endswith('e') and syllables > 1:
                    syllables -= 1
                
                # Ensure at least 1 syllable per word
                syllables = max(1, syllables)
                syllable_count += syllables
        
        return syllable_count
    
    def _count_complex_words(self, words: List[str]) -> int:
        """Count complex words (3+ syllables)."""
        complex_count = 0
        
        for word in words:
            if word.isalpha() and len(word) > 2:
                # Simple heuristic: words with 7+ characters are often complex
                if len(word) >= 7:
                    complex_count += 1
        
        return complex_count


# Example usage
async def main():
    """Example usage of quality assessor."""
    assessor = QualityAssessor()
    
    sample_text = """
    The Impact of Artificial Intelligence on Modern Healthcare
    
    Introduction
    
    Artificial intelligence (AI) has emerged as a transformative force in healthcare,
    revolutionizing diagnosis, treatment, and patient care. This comprehensive analysis
    examines the current applications and future potential of AI technologies in
    medical settings.
    
    Current Applications
    
    AI systems are currently being deployed in various healthcare domains:
    
    1. Medical imaging and radiology
    2. Drug discovery and development  
    3. Electronic health records management
    4. Predictive analytics for patient outcomes
    
    Studies have shown that AI-powered diagnostic tools can achieve accuracy rates
    of over 90% in certain medical imaging tasks (Smith et al., 2023). However,
    challenges remain in ensuring these systems are reliable and unbiased.
    
    Conclusion
    
    While AI presents significant opportunities for improving healthcare delivery,
    careful consideration must be given to ethical implications and regulatory
    frameworks. Future research should focus on developing more robust and
    transparent AI systems.
    """
    
    assessment = await assessor.assess_quality(sample_text)
    
    print(f"Overall Quality Score: {assessment.overall_score:.2f}")
    print(f"Readability Score: {assessment.readability.flesch_reading_ease:.1f}")
    print(f"Grammar Score: {assessment.language.grammar_score:.2f}")
    print(f"Structure Score: {assessment.structure.structure_score:.2f}")
    print(f"Quality Flags: {assessment.quality_flags}")
    print(f"Improvement Suggestions: {len(assessment.improvement_suggestions)}")
    
    for suggestion in assessment.improvement_suggestions[:3]:
        print(f"  - {suggestion}")


if __name__ == "__main__":
    asyncio.run(main())