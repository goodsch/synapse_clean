"""
Semantic Content Processor
Provides semantic analysis, embedding generation, and content understanding.
"""

import asyncio
import logging
import re
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple
import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer
import nltk
from nltk.corpus import stopwords
from nltk.tokenize import word_tokenize, sent_tokenize
from nltk.stem import WordNetLemmatizer
from nltk.tag import pos_tag
from textstat import flesch_reading_ease, flesch_kincaid_grade, automated_readability_index
import spacy
from collections import Counter
import textblob
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity


@dataclass
class SemanticAnalysis:
    """Results of semantic content analysis."""
    embeddings: List[float]
    keywords: List[str]
    entities: List[Dict[str, Any]]
    sentiment_score: float
    sentiment_label: str
    readability_score: float
    complexity_metrics: Dict[str, float]
    topics: List[Tuple[str, float]]  # (topic, confidence)
    summary: str
    language: str
    key_phrases: List[str]
    semantic_density: float
    coherence_score: float


@dataclass
class EntityExtraction:
    """Named entity extraction results."""
    text: str
    label: str
    start_pos: int
    end_pos: int
    confidence: float
    description: Optional[str] = None


class SemanticProcessor:
    """Advanced semantic analysis processor for content understanding."""
    
    def __init__(self, model_name: str = "all-MiniLM-L6-v2", 
                 spacy_model: str = "en_core_web_sm"):
        self.embedding_model = SentenceTransformer(model_name)
        self.logger = logging.getLogger(__name__)
        
        # Initialize NLP components
        self._init_nltk_resources()
        
        try:
            self.nlp = spacy.load(spacy_model)
        except OSError:
            self.logger.warning(f"SpaCy model {spacy_model} not found. Please install with: python -m spacy download {spacy_model}")
            self.nlp = None
        
        self.lemmatizer = WordNetLemmatizer()
        self.stop_words = set(stopwords.words('english'))
        
        # TF-IDF for keyword extraction
        self.tfidf_vectorizer = TfidfVectorizer(
            max_features=50,
            stop_words='english',
            ngram_range=(1, 3)
        )
    
    def _init_nltk_resources(self):
        """Download required NLTK resources."""
        resources = [
            'punkt',
            'stopwords', 
            'wordnet',
            'averaged_perceptron_tagger',
            'vader_lexicon'
        ]
        
        for resource in resources:
            try:
                nltk.data.find(f'tokenizers/{resource}')
            except LookupError:
                try:
                    nltk.download(resource, quiet=True)
                except Exception as e:
                    self.logger.warning(f"Could not download NLTK resource {resource}: {e}")
    
    async def analyze_content(self, text: str) -> SemanticAnalysis:
        """Perform comprehensive semantic analysis of text content."""
        if not text or not text.strip():
            return self._empty_analysis()
        
        # Run analysis tasks concurrently where possible
        tasks = [
            self._generate_embeddings(text),
            self._extract_keywords(text),
            self._analyze_sentiment(text),
            self._calculate_readability(text),
            self._extract_entities(text),
            self._detect_language(text),
            self._extract_key_phrases(text),
            self._calculate_semantic_density(text),
            self._calculate_coherence_score(text),
            self._generate_summary(text)
        ]
        
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Handle results and exceptions
        embeddings = results[0] if not isinstance(results[0], Exception) else []
        keywords = results[1] if not isinstance(results[1], Exception) else []
        sentiment_score, sentiment_label = results[2] if not isinstance(results[2], Exception) else (0.0, "neutral")
        readability_score, complexity_metrics = results[3] if not isinstance(results[3], Exception) else (0.0, {})
        entities = results[4] if not isinstance(results[4], Exception) else []
        language = results[5] if not isinstance(results[5], Exception) else "en"
        key_phrases = results[6] if not isinstance(results[6], Exception) else []
        semantic_density = results[7] if not isinstance(results[7], Exception) else 0.0
        coherence_score = results[8] if not isinstance(results[8], Exception) else 0.0
        summary = results[9] if not isinstance(results[9], Exception) else ""
        
        # Extract topics from keywords
        topics = [(keyword, 1.0) for keyword in keywords[:5]]
        
        return SemanticAnalysis(
            embeddings=embeddings,
            keywords=keywords,
            entities=entities,
            sentiment_score=sentiment_score,
            sentiment_label=sentiment_label,
            readability_score=readability_score,
            complexity_metrics=complexity_metrics,
            topics=topics,
            summary=summary,
            language=language,
            key_phrases=key_phrases,
            semantic_density=semantic_density,
            coherence_score=coherence_score
        )
    
    async def _generate_embeddings(self, text: str) -> List[float]:
        """Generate semantic embeddings for the text."""
        try:
            # Run in thread pool to avoid blocking
            loop = asyncio.get_event_loop()
            embeddings = await loop.run_in_executor(
                None, self.embedding_model.encode, text
            )
            return embeddings.tolist()
        except Exception as e:
            self.logger.error(f"Error generating embeddings: {e}")
            return []
    
    async def _extract_keywords(self, text: str) -> List[str]:
        """Extract important keywords using TF-IDF and linguistic analysis."""
        try:
            # Clean and preprocess text
            cleaned_text = self._clean_text(text)
            
            # TF-IDF based keyword extraction
            tfidf_matrix = self.tfidf_vectorizer.fit_transform([cleaned_text])
            feature_names = self.tfidf_vectorizer.get_feature_names_out()
            tfidf_scores = tfidf_matrix.toarray()[0]
            
            # Get top keywords by TF-IDF score
            keyword_scores = list(zip(feature_names, tfidf_scores))
            keyword_scores.sort(key=lambda x: x[1], reverse=True)
            
            # Extract top keywords
            keywords = [kw for kw, score in keyword_scores[:20] if score > 0]
            
            # Add linguistic keywords
            linguistic_keywords = await self._extract_linguistic_keywords(text)
            
            # Combine and deduplicate
            all_keywords = list(set(keywords + linguistic_keywords))
            
            return all_keywords[:15]  # Return top 15
        
        except Exception as e:
            self.logger.error(f"Error extracting keywords: {e}")
            return []
    
    async def _extract_linguistic_keywords(self, text: str) -> List[str]:
        """Extract keywords using linguistic analysis."""
        try:
            # Tokenize and tag
            tokens = word_tokenize(text.lower())
            pos_tags = pos_tag(tokens)
            
            # Extract nouns and adjectives
            keywords = []
            for word, pos in pos_tags:
                if (pos.startswith('NN') or pos.startswith('JJ')) and len(word) > 2:
                    if word not in self.stop_words:
                        lemmatized = self.lemmatizer.lemmatize(word)
                        keywords.append(lemmatized)
            
            # Count frequency and return most common
            keyword_counts = Counter(keywords)
            return [kw for kw, count in keyword_counts.most_common(10)]
        
        except Exception as e:
            self.logger.error(f"Error in linguistic keyword extraction: {e}")
            return []
    
    async def _analyze_sentiment(self, text: str) -> Tuple[float, str]:
        """Analyze sentiment of the text."""
        try:
            blob = textblob.TextBlob(text)
            polarity = blob.sentiment.polarity  # -1 to 1
            
            # Convert to 0-1 scale and determine label
            sentiment_score = (polarity + 1) / 2  # 0 to 1
            
            if polarity > 0.1:
                sentiment_label = "positive"
            elif polarity < -0.1:
                sentiment_label = "negative"
            else:
                sentiment_label = "neutral"
            
            return sentiment_score, sentiment_label
        
        except Exception as e:
            self.logger.error(f"Error analyzing sentiment: {e}")
            return 0.5, "neutral"
    
    async def _calculate_readability(self, text: str) -> Tuple[float, Dict[str, float]]:
        """Calculate readability metrics."""
        try:
            # Basic readability score (Flesch Reading Ease)
            readability = flesch_reading_ease(text)
            
            # Additional complexity metrics
            complexity_metrics = {
                'flesch_kincaid_grade': flesch_kincaid_grade(text),
                'automated_readability_index': automated_readability_index(text),
                'avg_sentence_length': self._avg_sentence_length(text),
                'avg_word_length': self._avg_word_length(text),
                'sentence_count': len(sent_tokenize(text)),
                'word_count': len(word_tokenize(text))
            }
            
            return readability, complexity_metrics
        
        except Exception as e:
            self.logger.error(f"Error calculating readability: {e}")
            return 0.0, {}
    
    async def _extract_entities(self, text: str) -> List[Dict[str, Any]]:
        """Extract named entities from text."""
        try:
            if not self.nlp:
                return []
            
            doc = self.nlp(text)
            entities = []
            
            for ent in doc.ents:
                entities.append({
                    'text': ent.text,
                    'label': ent.label_,
                    'description': spacy.explain(ent.label_),
                    'start_pos': ent.start_char,
                    'end_pos': ent.end_char,
                    'confidence': getattr(ent, 'conf', 1.0)
                })
            
            return entities
        
        except Exception as e:
            self.logger.error(f"Error extracting entities: {e}")
            return []
    
    async def _detect_language(self, text: str) -> str:
        """Detect the language of the text."""
        try:
            blob = textblob.TextBlob(text)
            return blob.detect_language()
        except Exception as e:
            self.logger.warning(f"Language detection failed: {e}")
            return "en"  # Default to English
    
    async def _extract_key_phrases(self, text: str) -> List[str]:
        """Extract key phrases using noun phrase extraction."""
        try:
            if not self.nlp:
                return []
            
            doc = self.nlp(text)
            phrases = []
            
            # Extract noun phrases
            for chunk in doc.noun_chunks:
                if len(chunk.text.split()) >= 2:  # Multi-word phrases
                    phrases.append(chunk.text.lower().strip())
            
            # Remove duplicates and return most relevant
            unique_phrases = list(set(phrases))
            return unique_phrases[:10]
        
        except Exception as e:
            self.logger.error(f"Error extracting key phrases: {e}")
            return []
    
    async def _calculate_semantic_density(self, text: str) -> float:
        """Calculate semantic density of the text."""
        try:
            words = word_tokenize(text.lower())
            content_words = [w for w in words if w not in self.stop_words and w.isalpha()]
            
            if not words:
                return 0.0
            
            # Ratio of content words to total words
            semantic_density = len(content_words) / len(words)
            return semantic_density
        
        except Exception as e:
            self.logger.error(f"Error calculating semantic density: {e}")
            return 0.0
    
    async def _calculate_coherence_score(self, text: str) -> float:
        """Calculate coherence score based on sentence similarity."""
        try:
            sentences = sent_tokenize(text)
            
            if len(sentences) < 2:
                return 1.0  # Single sentence is perfectly coherent
            
            # Generate embeddings for sentences
            sentence_embeddings = []
            for sentence in sentences:
                embedding = await self._generate_embeddings(sentence)
                if embedding:
                    sentence_embeddings.append(embedding)
            
            if len(sentence_embeddings) < 2:
                return 0.5  # Default score
            
            # Calculate pairwise similarities
            similarities = []
            for i in range(len(sentence_embeddings) - 1):
                sim = cosine_similarity(
                    [sentence_embeddings[i]], 
                    [sentence_embeddings[i + 1]]
                )[0][0]
                similarities.append(sim)
            
            # Average similarity as coherence score
            coherence = np.mean(similarities)
            return max(0.0, min(1.0, coherence))  # Clamp to [0, 1]
        
        except Exception as e:
            self.logger.error(f"Error calculating coherence: {e}")
            return 0.5
    
    async def _generate_summary(self, text: str, max_sentences: int = 3) -> str:
        """Generate a summary of the text."""
        try:
            sentences = sent_tokenize(text)
            
            if len(sentences) <= max_sentences:
                return text
            
            # Simple extractive summarization
            # Score sentences by keyword density
            keywords = await self._extract_keywords(text)
            keyword_set = set(keywords)
            
            sentence_scores = []
            for sentence in sentences:
                sentence_words = set(word_tokenize(sentence.lower()))
                score = len(sentence_words.intersection(keyword_set))
                sentence_scores.append((sentence, score))
            
            # Sort by score and take top sentences
            sentence_scores.sort(key=lambda x: x[1], reverse=True)
            top_sentences = [sent for sent, score in sentence_scores[:max_sentences]]
            
            # Return in original order
            summary_sentences = []
            for sentence in sentences:
                if sentence in top_sentences:
                    summary_sentences.append(sentence)
                    if len(summary_sentences) >= max_sentences:
                        break
            
            return " ".join(summary_sentences)
        
        except Exception as e:
            self.logger.error(f"Error generating summary: {e}")
            return text[:500] + "..." if len(text) > 500 else text
    
    def _clean_text(self, text: str) -> str:
        """Clean and normalize text for processing."""
        # Remove extra whitespace
        text = re.sub(r'\s+', ' ', text)
        
        # Remove special characters but keep punctuation
        text = re.sub(r'[^\w\s.,!?;:()\-\'"]', '', text)
        
        return text.strip()
    
    def _avg_sentence_length(self, text: str) -> float:
        """Calculate average sentence length in words."""
        sentences = sent_tokenize(text)
        if not sentences:
            return 0.0
        
        total_words = sum(len(word_tokenize(sentence)) for sentence in sentences)
        return total_words / len(sentences)
    
    def _avg_word_length(self, text: str) -> float:
        """Calculate average word length in characters."""
        words = word_tokenize(text)
        if not words:
            return 0.0
        
        total_chars = sum(len(word) for word in words if word.isalpha())
        alpha_words = [word for word in words if word.isalpha()]
        
        if not alpha_words:
            return 0.0
        
        return total_chars / len(alpha_words)
    
    def _empty_analysis(self) -> SemanticAnalysis:
        """Return empty analysis for invalid input."""
        return SemanticAnalysis(
            embeddings=[],
            keywords=[],
            entities=[],
            sentiment_score=0.5,
            sentiment_label="neutral",
            readability_score=0.0,
            complexity_metrics={},
            topics=[],
            summary="",
            language="en",
            key_phrases=[],
            semantic_density=0.0,
            coherence_score=0.0
        )
    
    async def compare_content_similarity(self, text1: str, text2: str) -> float:
        """Calculate semantic similarity between two texts."""
        try:
            embeddings1 = await self._generate_embeddings(text1)
            embeddings2 = await self._generate_embeddings(text2)
            
            if not embeddings1 or not embeddings2:
                return 0.0
            
            similarity = cosine_similarity([embeddings1], [embeddings2])[0][0]
            return max(0.0, min(1.0, similarity))
        
        except Exception as e:
            self.logger.error(f"Error calculating content similarity: {e}")
            return 0.0
    
    async def batch_analyze(self, texts: List[str]) -> List[SemanticAnalysis]:
        """Analyze multiple texts concurrently."""
        tasks = [self.analyze_content(text) for text in texts]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        # Handle exceptions
        analyses = []
        for result in results:
            if isinstance(result, Exception):
                self.logger.error(f"Error in batch analysis: {result}")
                analyses.append(self._empty_analysis())
            else:
                analyses.append(result)
        
        return analyses


# Example usage
async def main():
    """Example usage of semantic processor."""
    processor = SemanticProcessor()
    
    sample_text = """
    Artificial intelligence is transforming the way we work and live. 
    Machine learning algorithms can now process vast amounts of data 
    and extract meaningful insights. This technology has applications 
    in healthcare, finance, transportation, and many other fields. 
    However, we must also consider the ethical implications of AI 
    and ensure responsible development.
    """
    
    analysis = await processor.analyze_content(sample_text)
    
    print(f"Keywords: {analysis.keywords}")
    print(f"Sentiment: {analysis.sentiment_label} ({analysis.sentiment_score:.2f})")
    print(f"Readability: {analysis.readability_score:.2f}")
    print(f"Entities: {len(analysis.entities)}")
    print(f"Summary: {analysis.summary}")
    print(f"Language: {analysis.language}")
    print(f"Semantic Density: {analysis.semantic_density:.2f}")
    print(f"Coherence: {analysis.coherence_score:.2f}")


if __name__ == "__main__":
    asyncio.run(main())