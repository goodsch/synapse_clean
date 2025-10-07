"""
Test data factory for generating consistent test data across test suites.
Provides utilities for creating realistic test documents and scenarios.
"""
import random
import string
from datetime import datetime, timedelta
from pathlib import Path
from typing import Dict, List, Any, Optional, Tuple
from faker import Faker
import json
from enum import Enum
import uuid

fake = Faker()


class DocumentType(Enum):
    """Document types for test generation."""
    ACADEMIC = "academic"
    TECHNICAL = "technical"
    NEWS = "news"
    BLOG = "blog"
    FICTION = "fiction"
    LEGAL = "legal"
    SCIENTIFIC = "scientific"
    BUSINESS = "business"


class ComplexityLevel(Enum):
    """Document complexity levels."""
    SIMPLE = "simple"
    MEDIUM = "medium"
    COMPLEX = "complex"
    EXPERT = "expert"


class DataFactory:
    """Factory for generating test data."""

    def __init__(self, seed: Optional[int] = None):
        """Initialize factory with optional seed for reproducibility."""
        if seed:
            fake.seed_instance(seed)
            random.seed(seed)
    
    def create_document_content(
        self,
        doc_type: DocumentType,
        complexity: ComplexityLevel,
        word_count: int = 500,
        include_metadata: bool = True
    ) -> Dict[str, Any]:
        """Create document content with specified characteristics."""
        
        content_generators = {
            DocumentType.ACADEMIC: self._generate_academic_content,
            DocumentType.TECHNICAL: self._generate_technical_content,
            DocumentType.NEWS: self._generate_news_content,
            DocumentType.BLOG: self._generate_blog_content,
            DocumentType.FICTION: self._generate_fiction_content,
            DocumentType.LEGAL: self._generate_legal_content,
            DocumentType.SCIENTIFIC: self._generate_scientific_content,
            DocumentType.BUSINESS: self._generate_business_content,
        }
        
        generator = content_generators[doc_type]
        content = generator(complexity, word_count)
        
        result = {
            "content": content,
            "title": self._generate_title(doc_type),
            "source_type": "text",
        }
        
        if include_metadata:
            result["metadata"] = self._generate_metadata(doc_type, complexity, word_count)
        
        return result
    
    def _generate_academic_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate academic paper content."""
        sections = [
            "# " + self._generate_academic_title(),
            "",
            "## Abstract",
            self._generate_academic_abstract(complexity),
            "",
            "## Introduction",
            self._generate_academic_introduction(complexity),
            "",
            "## Methodology",
            self._generate_methodology_section(complexity),
            "",
            "## Results",
            self._generate_results_section(complexity),
            "",
            "## Discussion",
            self._generate_discussion_section(complexity),
            "",
            "## Conclusion",
            self._generate_conclusion_section(),
            "",
            "## References",
            self._generate_references()
        ]
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    def _generate_technical_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate technical documentation content."""
        sections = [
            f"# {self._generate_technical_title()}",
            "",
            "## Overview",
            self._generate_technical_overview(complexity),
            "",
            "## Architecture",
            self._generate_architecture_section(complexity),
            "",
            "## Implementation",
            self._generate_implementation_section(complexity),
            "",
            "## API Reference",
            self._generate_api_section(complexity),
            "",
            "## Examples",
            self._generate_code_examples(complexity),
            "",
            "## Configuration",
            self._generate_configuration_section(),
        ]
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    def _generate_news_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate news article content."""
        headline = self._generate_news_headline()
        byline = f"By {fake.name()}, {fake.date()}"
        
        paragraphs = []
        paragraphs.append(headline)
        paragraphs.append(byline)
        paragraphs.append("")
        
        # Lead paragraph
        paragraphs.append(self._generate_news_lead(complexity))
        paragraphs.append("")
        
        # Body paragraphs
        num_paragraphs = max(3, word_count // 100)
        for _ in range(num_paragraphs):
            paragraphs.append(self._generate_news_paragraph(complexity))
            paragraphs.append("")
        
        content = "\n".join(paragraphs)
        return self._adjust_length(content, word_count)
    
    def _generate_blog_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate blog post content."""
        sections = [
            f"# {self._generate_blog_title()}",
            "",
            self._generate_blog_intro(),
            "",
            "## Main Points",
        ]
        
        # Add main content sections
        num_sections = 3 + (1 if complexity in [ComplexityLevel.COMPLEX, ComplexityLevel.EXPERT] else 0)
        for i in range(num_sections):
            sections.extend([
                f"### Point {i+1}: {fake.sentence()}",
                self._generate_blog_paragraph(complexity),
                ""
            ])
        
        sections.extend([
            "## Conclusion",
            self._generate_blog_conclusion(),
        ])
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    def _generate_fiction_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate fiction content."""
        title = f"# {fake.sentence()}"
        
        paragraphs = [title, ""]
        
        # Generate story paragraphs
        num_paragraphs = max(5, word_count // 80)
        for _ in range(num_paragraphs):
            paragraphs.append(self._generate_fiction_paragraph(complexity))
            paragraphs.append("")
        
        content = "\n".join(paragraphs)
        return self._adjust_length(content, word_count)
    
    def _generate_legal_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate legal document content."""
        sections = [
            f"# {self._generate_legal_title()}",
            "",
            "## Preamble",
            self._generate_legal_preamble(),
            "",
            "## Definitions",
            self._generate_legal_definitions(complexity),
            "",
            "## Terms and Conditions",
            self._generate_legal_terms(complexity),
            "",
            "## Governing Law",
            self._generate_governing_law(),
        ]
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    def _generate_scientific_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate scientific research content."""
        sections = [
            f"# {self._generate_scientific_title()}",
            "",
            "## Abstract",
            self._generate_scientific_abstract(complexity),
            "",
            "## Hypothesis",
            self._generate_hypothesis(complexity),
            "",
            "## Experimental Design",
            self._generate_experimental_design(complexity),
            "",
            "## Results and Analysis",
            self._generate_scientific_results(complexity),
            "",
            "## Statistical Significance",
            self._generate_statistical_analysis(),
            "",
            "## Conclusion",
            self._generate_scientific_conclusion(),
        ]
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    def _generate_business_content(self, complexity: ComplexityLevel, word_count: int) -> str:
        """Generate business document content."""
        sections = [
            f"# {self._generate_business_title()}",
            "",
            "## Executive Summary",
            self._generate_executive_summary(complexity),
            "",
            "## Market Analysis",
            self._generate_market_analysis(complexity),
            "",
            "## Financial Projections",
            self._generate_financial_projections(),
            "",
            "## Risk Assessment",
            self._generate_risk_assessment(),
            "",
            "## Recommendations",
            self._generate_business_recommendations(),
        ]
        
        content = "\n".join(sections)
        return self._adjust_length(content, word_count)
    
    # Title generators
    def _generate_title(self, doc_type: DocumentType) -> str:
        """Generate appropriate title for document type."""
        title_generators = {
            DocumentType.ACADEMIC: self._generate_academic_title,
            DocumentType.TECHNICAL: self._generate_technical_title,
            DocumentType.NEWS: self._generate_news_headline,
            DocumentType.BLOG: self._generate_blog_title,
            DocumentType.FICTION: lambda: fake.sentence(),
            DocumentType.LEGAL: self._generate_legal_title,
            DocumentType.SCIENTIFIC: self._generate_scientific_title,
            DocumentType.BUSINESS: self._generate_business_title,
        }
        
        return title_generators[doc_type]()
    
    def _generate_academic_title(self) -> str:
        """Generate academic paper title."""
        templates = [
            "A Study of {topic} in {domain}",
            "Analysis of {topic}: {subtitle}",
            "Investigating {topic} Through {method}",
            "The Impact of {factor} on {outcome}",
            "Towards Better {topic}: {approach}",
        ]
        
        template = random.choice(templates)
        return template.format(
            topic=fake.word().title() + " " + fake.word().title(),
            domain=fake.word().title() + " " + fake.word().title(),
            subtitle=fake.sentence(),
            method=fake.word().title() + " Analysis",
            factor=fake.word().title(),
            outcome=fake.word().title() + " Performance",
            approach=fake.word().title() + " Methodology"
        )
    
    def _generate_technical_title(self) -> str:
        """Generate technical documentation title."""
        templates = [
            "{system} API Documentation",
            "{tool} User Guide",
            "Implementing {technology} with {framework}",
            "{service} Architecture Overview",
            "Getting Started with {platform}",
        ]
        
        template = random.choice(templates)
        return template.format(
            system=fake.word().title() + "API",
            tool=fake.word().title() + "Tool",
            technology=fake.word().title(),
            framework=fake.word().title() + "Framework",
            service=fake.word().title() + "Service",
            platform=fake.word().title() + "Platform"
        )
    
    def _generate_news_headline(self) -> str:
        """Generate news headline."""
        templates = [
            "{organization} Announces {event}",
            "{location} Sees {change} in {area}",
            "Breaking: {event} Affects {group}",
            "{expert} Predicts {outcome} for {sector}",
            "New Study Reveals {finding}",
        ]
        
        template = random.choice(templates)
        return template.format(
            organization=fake.company(),
            event=fake.word().title() + " " + fake.word().title(),
            location=fake.city(),
            change=fake.word().title(),
            area=fake.word().title(),
            group=fake.word().title() + " Community",
            expert=fake.name(),
            outcome=fake.word().title() + " Changes",
            sector=fake.word().title() + " Industry",
            finding=fake.sentence()
        )
    
    def _generate_blog_title(self) -> str:
        """Generate blog post title."""
        templates = [
            "How to {action} Like a Pro",
            "{number} Ways to Improve Your {skill}",
            "The Ultimate Guide to {topic}",
            "Why {statement} Matters Now",
            "{trend}: What You Need to Know",
        ]
        
        template = random.choice(templates)
        return template.format(
            action=fake.verb().title(),
            number=random.randint(3, 10),
            skill=fake.word().title(),
            topic=fake.word().title() + " " + fake.word().title(),
            statement=fake.sentence(),
            trend=fake.word().title() + " " + fake.word().title()
        )
    
    def _generate_legal_title(self) -> str:
        """Generate legal document title."""
        templates = [
            "{type} Agreement",
            "Terms of {service}",
            "{party1} and {party2} Contract",
            "{document} Policy",
            "Legal Notice Regarding {matter}",
        ]
        
        template = random.choice(templates)
        return template.format(
            type=random.choice(["Service", "License", "Employment", "Non-Disclosure"]),
            service=fake.word().title(),
            party1=fake.company(),
            party2=fake.company(),
            document=random.choice(["Privacy", "Security", "Data", "Usage"]),
            matter=fake.word().title() + " " + fake.word().title()
        )
    
    def _generate_scientific_title(self) -> str:
        """Generate scientific paper title."""
        templates = [
            "Effects of {variable} on {outcome} in {subject}",
            "Molecular Analysis of {compound} Properties",
            "Quantum {phenomenon} in {system}",
            "Biological Mechanisms of {process}",
            "Environmental Impact of {factor}",
        ]
        
        template = random.choice(templates)
        return template.format(
            variable=fake.word().title(),
            outcome=fake.word().title() + " Response",
            subject=fake.word().title() + " Systems",
            compound=fake.word().title(),
            phenomenon=fake.word().title(),
            system=fake.word().title() + " Materials",
            process=fake.word().title() + " Formation",
            factor=fake.word().title() + " Exposure"
        )
    
    def _generate_business_title(self) -> str:
        """Generate business document title."""
        templates = [
            "{year} {type} Plan",
            "{company} Market Strategy",
            "Financial Analysis: {period}",
            "{project} Investment Proposal",
            "Quarterly Review: {department}",
        ]
        
        template = random.choice(templates)
        return template.format(
            year=datetime.now().year,
            type=random.choice(["Business", "Strategic", "Marketing", "Growth"]),
            company=fake.company(),
            period=fake.date(),
            project=fake.word().title(),
            department=fake.word().title() + " Department"
        )
    
    # Content section generators (simplified for brevity)
    def _generate_academic_abstract(self, complexity: ComplexityLevel) -> str:
        """Generate academic abstract."""
        sentences = 3 + (2 if complexity == ComplexityLevel.EXPERT else 1 if complexity == ComplexityLevel.COMPLEX else 0)
        return " ".join([fake.sentence() for _ in range(sentences)])
    
    def _generate_academic_introduction(self, complexity: ComplexityLevel) -> str:
        """Generate academic introduction."""
        paragraphs = 2 + (1 if complexity in [ComplexityLevel.COMPLEX, ComplexityLevel.EXPERT] else 0)
        return "\n\n".join([fake.paragraph() for _ in range(paragraphs)])
    
    def _generate_methodology_section(self, complexity: ComplexityLevel) -> str:
        """Generate methodology section."""
        content = [
            "This study employed a systematic approach to data collection and analysis.",
            fake.paragraph(),
        ]
        
        if complexity in [ComplexityLevel.COMPLEX, ComplexityLevel.EXPERT]:
            content.extend([
                "### Statistical Methods",
                "Statistical analysis was performed using standard deviation and correlation coefficients.",
                fake.paragraph(),
            ])
        
        return "\n\n".join(content)
    
    def _generate_results_section(self, complexity: ComplexityLevel) -> str:
        """Generate results section."""
        content = [
            f"The analysis revealed significant findings (p < 0.{random.randint(1, 5):02d}).",
            fake.paragraph(),
        ]
        
        if complexity == ComplexityLevel.EXPERT:
            content.extend([
                "### Detailed Analysis",
                f"Correlation coefficient: r = 0.{random.randint(70, 95)}",
                f"Sample size: n = {random.randint(100, 1000)}",
                fake.paragraph(),
            ])
        
        return "\n\n".join(content)
    
    def _generate_discussion_section(self, complexity: ComplexityLevel) -> str:
        """Generate discussion section."""
        return fake.paragraph() + "\n\n" + fake.paragraph()
    
    def _generate_conclusion_section(self) -> str:
        """Generate conclusion section."""
        return fake.paragraph()
    
    def _generate_references(self) -> str:
        """Generate reference list."""
        refs = []
        for i in range(random.randint(5, 15)):
            author = fake.name()
            year = random.randint(2010, 2023)
            title = fake.sentence()
            journal = fake.word().title() + " Journal"
            refs.append(f"{i+1}. {author} ({year}). {title} *{journal}*, 15(3), 123-145.")
        
        return "\n".join(refs)
    
    def _generate_technical_overview(self, complexity: ComplexityLevel) -> str:
        """Generate technical overview."""
        return fake.paragraph() + (f"\n\n{fake.paragraph()}" if complexity != ComplexityLevel.SIMPLE else "")
    
    def _generate_architecture_section(self, complexity: ComplexityLevel) -> str:
        """Generate architecture section."""
        content = [
            "The system follows a modular architecture with the following components:",
            "",
            "- **Frontend**: User interface layer",
            "- **Backend**: Business logic and API",
            "- **Database**: Data persistence layer",
        ]
        
        if complexity in [ComplexityLevel.COMPLEX, ComplexityLevel.EXPERT]:
            content.extend([
                "- **Cache**: Redis for performance optimization",
                "- **Queue**: Message processing system",
            ])
        
        return "\n".join(content)
    
    def _generate_implementation_section(self, complexity: ComplexityLevel) -> str:
        """Generate implementation details."""
        return fake.paragraph()
    
    def _generate_api_section(self, complexity: ComplexityLevel) -> str:
        """Generate API documentation."""
        endpoints = [
            "### GET /api/users\nRetrieve all users.",
            "### POST /api/users\nCreate a new user.",
        ]
        
        if complexity in [ComplexityLevel.COMPLEX, ComplexityLevel.EXPERT]:
            endpoints.extend([
                "### PUT /api/users/{id}\nUpdate user information.",
                "### DELETE /api/users/{id}\nDelete a user.",
            ])
        
        return "\n\n".join(endpoints)
    
    def _generate_code_examples(self, complexity: ComplexityLevel) -> str:
        """Generate code examples."""
        simple_example = """```python
def example_function():
    return "Hello, World!"
```"""
        
        if complexity == ComplexityLevel.SIMPLE:
            return simple_example
        
        complex_example = """```python
class DataProcessor:
    def __init__(self, config):
        self.config = config
    
    def process(self, data):
        # Process the data
        result = self._transform(data)
        return self._validate(result)
    
    def _transform(self, data):
        # Transform logic here
        pass
    
    def _validate(self, result):
        # Validation logic here
        return result
```"""
        
        return simple_example + "\n\n" + complex_example
    
    def _generate_configuration_section(self) -> str:
        """Generate configuration section."""
        return """Configuration options:

- `debug`: Enable debug mode (default: false)
- `port`: Server port (default: 8000)
- `database_url`: Database connection string"""
    
    # Additional generators for other document types...
    def _generate_news_lead(self, complexity: ComplexityLevel) -> str:
        """Generate news article lead paragraph."""
        return fake.paragraph()
    
    def _generate_news_paragraph(self, complexity: ComplexityLevel) -> str:
        """Generate news paragraph."""
        return fake.paragraph()
    
    def _generate_blog_intro(self) -> str:
        """Generate blog introduction."""
        return fake.paragraph()
    
    def _generate_blog_paragraph(self, complexity: ComplexityLevel) -> str:
        """Generate blog paragraph."""
        return fake.paragraph()
    
    def _generate_blog_conclusion(self) -> str:
        """Generate blog conclusion."""
        return fake.paragraph()
    
    def _generate_fiction_paragraph(self, complexity: ComplexityLevel) -> str:
        """Generate fiction paragraph."""
        return fake.paragraph()
    
    def _generate_legal_preamble(self) -> str:
        """Generate legal preamble."""
        return "WHEREAS, the parties wish to enter into this agreement..."
    
    def _generate_legal_definitions(self, complexity: ComplexityLevel) -> str:
        """Generate legal definitions."""
        return "For the purposes of this agreement:\n\n1. 'Service' means...\n2. 'User' means..."
    
    def _generate_legal_terms(self, complexity: ComplexityLevel) -> str:
        """Generate legal terms."""
        return fake.paragraph()
    
    def _generate_governing_law(self) -> str:
        """Generate governing law section."""
        return f"This agreement shall be governed by the laws of {fake.state()}."
    
    def _generate_scientific_abstract(self, complexity: ComplexityLevel) -> str:
        """Generate scientific abstract."""
        return fake.paragraph()
    
    def _generate_hypothesis(self, complexity: ComplexityLevel) -> str:
        """Generate hypothesis."""
        return f"We hypothesize that {fake.sentence()}"
    
    def _generate_experimental_design(self, complexity: ComplexityLevel) -> str:
        """Generate experimental design."""
        return fake.paragraph()
    
    def _generate_scientific_results(self, complexity: ComplexityLevel) -> str:
        """Generate scientific results."""
        return fake.paragraph()
    
    def _generate_statistical_analysis(self) -> str:
        """Generate statistical analysis."""
        return f"Statistical analysis shows p < 0.{random.randint(1, 5):02d} with confidence interval 95%."
    
    def _generate_scientific_conclusion(self) -> str:
        """Generate scientific conclusion."""
        return fake.paragraph()
    
    def _generate_executive_summary(self, complexity: ComplexityLevel) -> str:
        """Generate executive summary."""
        return fake.paragraph()
    
    def _generate_market_analysis(self, complexity: ComplexityLevel) -> str:
        """Generate market analysis."""
        return fake.paragraph()
    
    def _generate_financial_projections(self) -> str:
        """Generate financial projections."""
        return "Revenue projections for next 3 years:\n- Year 1: $1M\n- Year 2: $2.5M\n- Year 3: $4M"
    
    def _generate_risk_assessment(self) -> str:
        """Generate risk assessment."""
        return fake.paragraph()
    
    def _generate_business_recommendations(self) -> str:
        """Generate business recommendations."""
        return fake.paragraph()
    
    # Utility methods
    def _adjust_length(self, content: str, target_word_count: int) -> str:
        """Adjust content length to approximate target word count."""
        words = content.split()
        current_count = len(words)
        
        if current_count < target_word_count:
            # Add more content
            additional_needed = target_word_count - current_count
            additional_sentences = additional_needed // 15  # ~15 words per sentence
            
            for _ in range(additional_sentences):
                content += "\n\n" + fake.paragraph()
        
        elif current_count > target_word_count * 1.2:  # 20% tolerance
            # Truncate content
            words = words[:target_word_count]
            content = " ".join(words)
        
        return content
    
    def _generate_metadata(self, doc_type: DocumentType, complexity: ComplexityLevel, word_count: int) -> Dict[str, Any]:
        """Generate document metadata."""
        return {
            "author": fake.name(),
            "created_date": fake.date_time_between(start_date="-2y", end_date="now").isoformat(),
            "word_count": word_count,
            "language": "en",
            "document_type": doc_type.value,
            "complexity_level": complexity.value,
            "tags": [fake.word() for _ in range(random.randint(2, 6))],
            "keywords": [fake.word() for _ in range(random.randint(3, 8))],
            "source": fake.url(),
            "version": f"{random.randint(1, 3)}.{random.randint(0, 9)}",
            "last_modified": fake.date_time_between(start_date="-1m", end_date="now").isoformat(),
        }
    
    def create_batch_documents(
        self,
        count: int,
        doc_types: Optional[List[DocumentType]] = None,
        complexity_levels: Optional[List[ComplexityLevel]] = None,
        word_count_range: Tuple[int, int] = (200, 1000)
    ) -> List[Dict[str, Any]]:
        """Create a batch of test documents."""
        if doc_types is None:
            doc_types = list(DocumentType)
        
        if complexity_levels is None:
            complexity_levels = list(ComplexityLevel)
        
        documents = []
        for i in range(count):
            doc_type = random.choice(doc_types)
            complexity = random.choice(complexity_levels)
            word_count = random.randint(*word_count_range)
            
            doc = self.create_document_content(doc_type, complexity, word_count)
            doc["id"] = str(uuid.uuid4())
            documents.append(doc)
        
        return documents
    
    def create_malformed_documents(self) -> List[Dict[str, Any]]:
        """Create documents with various malformation issues for error testing."""
        return [
            # Missing required fields
            {"title": "Missing Content"},
            {"content": "Missing Title"},
            
            # Invalid data types
            {"content": 123, "title": "Invalid Content Type"},
            {"content": "Valid content", "title": 456},
            
            # Extremely long content
            {
                "content": "x" * (100 * 1024 * 1024),  # 100MB
                "title": "Extremely Long Content"
            },
            
            # Empty strings
            {"content": "", "title": ""},
            
            # Special characters
            {
                "content": "\x00\x01\x02\x03",
                "title": "Binary Content"
            },
            
            # SQL injection attempts
            {
                "content": "'; DROP TABLE documents; --",
                "title": "SQL Injection Test"
            },
            
            # XSS attempts
            {
                "content": "<script>alert('xss')</script>",
                "title": "XSS Test"
            },
            
            # Unicode edge cases
            {
                "content": "🚀💻🔥" * 1000,
                "title": "Emoji Overload"
            }
        ]
    
    def create_performance_test_dataset(self) -> Dict[str, str]:
        """Create dataset for performance testing."""
        return {
            "tiny": "Test content.",
            "small": " ".join([fake.sentence() for _ in range(100)]),  # ~1KB
            "medium": " ".join([fake.sentence() for _ in range(1000)]),  # ~10KB
            "large": " ".join([fake.sentence() for _ in range(10000)]),  # ~100KB
            "xlarge": " ".join([fake.sentence() for _ in range(100000)]),  # ~1MB
            "xxlarge": " ".join([fake.sentence() for _ in range(1000000)]),  # ~10MB
        }
    
    def save_test_dataset(self, file_path: Path, documents: List[Dict[str, Any]]):
        """Save test dataset to JSON file."""
        with open(file_path, 'w', encoding='utf-8') as f:
            json.dump(documents, f, indent=2, ensure_ascii=False)
    
    def load_test_dataset(self, file_path: Path) -> List[Dict[str, Any]]:
        """Load test dataset from JSON file."""
        with open(file_path, 'r', encoding='utf-8') as f:
            return json.load(f)


# Convenience functions
def create_simple_document(word_count: int = 500) -> Dict[str, Any]:
    """Create a simple test document."""
    factory = DataFactory()
    return factory.create_document_content(
        DocumentType.BLOG,
        ComplexityLevel.SIMPLE,
        word_count
    )


def create_complex_document(word_count: int = 1000) -> Dict[str, Any]:
    """Create a complex test document."""
    factory = DataFactory()
    return factory.create_document_content(
        DocumentType.ACADEMIC,
        ComplexityLevel.COMPLEX,
        word_count
    )


def create_test_dataset(count: int = 100, seed: int = 42) -> List[Dict[str, Any]]:
    """Create a diverse test dataset."""
    factory = DataFactory(seed=seed)
    return factory.create_batch_documents(count)


def create_edge_case_dataset() -> List[Dict[str, Any]]:
    """Create dataset with edge cases for error testing."""
    factory = DataFactory()
    return factory.create_malformed_documents()


def create_test_document(
    title: str = None,
    content: str = None,
    content_type: str = "text/plain",
    word_count: int = 500,
    doc_type: str = "blog",
    complexity: str = "simple"
) -> Dict[str, Any]:
    """
    Create a test document for production validation testing.

    Args:
        title: Document title (if not provided, auto-generated)
        content: Document content (if not provided, auto-generated)
        content_type: Content MIME type
        word_count: Number of words (approximate, used if content not provided)
        doc_type: Type of document (blog, academic, technical, etc.)
        complexity: Complexity level (simple, medium, complex, expert)

    Returns:
        Dictionary with document content, title, and metadata
    """
    # If content is provided, use it directly
    if content and title:
        return {
            "content": content,
            "title": title,
            "source_type": content_type,
            "metadata": {
                "author": "Test Author",
                "created_date": datetime.now().isoformat(),
                "word_count": len(content.split()),
                "language": "en",
                "content_type": content_type,
            }
        }

    # Otherwise generate test content
    factory = DataFactory()

    # Map string inputs to enums
    doc_type_map = {
        "academic": DocumentType.ACADEMIC,
        "technical": DocumentType.TECHNICAL,
        "news": DocumentType.NEWS,
        "blog": DocumentType.BLOG,
        "fiction": DocumentType.FICTION,
        "legal": DocumentType.LEGAL,
        "scientific": DocumentType.SCIENTIFIC,
        "business": DocumentType.BUSINESS,
    }

    complexity_map = {
        "simple": ComplexityLevel.SIMPLE,
        "medium": ComplexityLevel.MEDIUM,
        "complex": ComplexityLevel.COMPLEX,
        "expert": ComplexityLevel.EXPERT,
    }

    doc_type_enum = doc_type_map.get(doc_type.lower(), DocumentType.BLOG)
    complexity_enum = complexity_map.get(complexity.lower(), ComplexityLevel.SIMPLE)

    result = factory.create_document_content(
        doc_type_enum,
        complexity_enum,
        word_count,
        include_metadata=True
    )

    # Override title if provided
    if title:
        result["title"] = title

    result["source_type"] = content_type

    return result


def create_test_pdf(output_path: str, content: str, title: str = "Test PDF Document") -> Path:
    """
    Create a test PDF file for production validation testing.

    Args:
        output_path: Path where PDF should be saved
        content: Text content for the PDF
        title: PDF title/heading

    Returns:
        Path to the created PDF file
    """
    from reportlab.lib.pagesizes import letter
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer
    from reportlab.lib.styles import getSampleStyleSheet
    from reportlab.lib.units import inch

    output_file = Path(output_path)
    output_file.parent.mkdir(parents=True, exist_ok=True)

    # Create PDF
    doc = SimpleDocTemplate(str(output_file), pagesize=letter)
    styles = getSampleStyleSheet()
    story = []

    # Add title
    story.append(Paragraph(title, styles['Title']))
    story.append(Spacer(1, 0.2 * inch))

    # Split content into paragraphs
    paragraphs = content.split('\n\n')
    for para in paragraphs:
        if para.strip():
            # Handle markdown headings
            if para.startswith('# '):
                story.append(Paragraph(para[2:], styles['Heading1']))
            elif para.startswith('## '):
                story.append(Paragraph(para[3:], styles['Heading2']))
            elif para.startswith('### '):
                story.append(Paragraph(para[4:], styles['Heading3']))
            else:
                story.append(Paragraph(para, styles['BodyText']))
            story.append(Spacer(1, 0.1 * inch))

    # Build PDF
    doc.build(story)

    return output_file


if __name__ == "__main__":
    # Example usage
    factory = DataFactory(seed=42)

    # Create various document types
    academic_doc = factory.create_document_content(DocumentType.ACADEMIC, ComplexityLevel.COMPLEX, 800)
    technical_doc = factory.create_document_content(DocumentType.TECHNICAL, ComplexityLevel.MEDIUM, 600)
    
    # Create batch
    batch_docs = factory.create_batch_documents(10)
    
    # Save to file
    test_data_dir = Path("tests/data")
    test_data_dir.mkdir(parents=True, exist_ok=True)
    
    factory.save_test_dataset(test_data_dir / "sample_documents.json", batch_docs)
    
    print(f"Created {len(batch_docs)} test documents")
    print(f"Sample academic title: {academic_doc['title']}")
    print(f"Sample technical title: {technical_doc['title']}")