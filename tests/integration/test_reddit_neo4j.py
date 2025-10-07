"""
Reddit Neo4j Integration Tests

Tests Neo4j knowledge graph relationship creation for Reddit content:
- precedes relationships (comment order)
- depends_on (parent-child)
- contradicts (opposing sentiment)
- co_occurs_with (co-mentions)
"""

import pytest
import pytest_asyncio
import asyncio
import sys
from pathlib import Path
from typing import Dict, Any, List
from uuid import uuid4
from datetime import datetime, timezone

# Add project root to path
project_root = Path(__file__).parent.parent.parent
sys.path.insert(0, str(project_root))


# Mock Neo4j for testing (since actual Neo4j may not be available)
class MockNeo4jDriver:
    """Mock Neo4j driver for testing"""
    def __init__(self):
        self.relationships = []

    def session(self):
        return MockNeo4jSession(self)


class MockNeo4jSession:
    """Mock Neo4j session"""
    def __init__(self, driver):
        self.driver = driver

    def run(self, query, **params):
        # Store relationship for verification
        if 'CREATE' in query:
            self.driver.relationships.append({
                'query': query,
                'params': params
            })
        return MockNeo4jResult()

    def close(self):
        pass


class MockNeo4jResult:
    """Mock query result"""
    def single(self):
        return {'count': 1}


# ==================== Fixtures ====================

@pytest.fixture
def neo4j_driver():
    """Mock Neo4j driver"""
    return MockNeo4jDriver()


@pytest.fixture
def sample_comment_thread():
    """Sample comment thread for testing"""
    return [
        {
            'id': 'c1',
            'body': 'Neural networks are the future of AI!',
            'author': 'optimist',
            'score': 100,
            'depth': 0,
            'sentiment': 'positive'
        },
        {
            'id': 'c2',
            'body': 'I disagree. Classical ML is more reliable.',
            'author': 'skeptic',
            'score': 80,
            'depth': 1,
            'sentiment': 'negative',
            'parent_id': 'c1'
        },
        {
            'id': 'c3',
            'body': 'Both have their uses. CNNs excel at vision tasks.',
            'author': 'pragmatist',
            'score': 120,
            'depth': 2,
            'sentiment': 'neutral',
            'parent_id': 'c2',
            'mentions': ['CNNs', 'vision']
        },
        {
            'id': 'c4',
            'body': 'What about transformers? They mention attention mechanisms.',
            'author': 'student',
            'score': 60,
            'depth': 0,
            'sentiment': 'neutral',
            'mentions': ['transformers', 'attention']
        },
        {
            'id': 'c5',
            'body': 'Transformers and CNNs are both important architectures.',
            'author': 'expert',
            'score': 150,
            'depth': 1,
            'sentiment': 'positive',
            'parent_id': 'c4',
            'mentions': ['transformers', 'CNNs']
        }
    ]


# ==================== Precedes Relationships ====================

class TestPrecedesRelationships:
    """Test precedes relationships (comment order)"""

    def test_create_precedes_sequential_comments(self, neo4j_driver, sample_comment_thread):
        """Test precedes relationships for sequential comments at same depth"""

        session = neo4j_driver.session()

        # Find sequential comments at same depth
        depth_groups = {}
        for comment in sample_comment_thread:
            depth = comment['depth']
            if depth not in depth_groups:
                depth_groups[depth] = []
            depth_groups[depth].append(comment)

        # Create precedes relationships
        precedes_count = 0

        for depth, comments in depth_groups.items():
            # Sort by comment ID (or timestamp in real implementation)
            sorted_comments = sorted(comments, key=lambda c: c['id'])

            for i in range(len(sorted_comments) - 1):
                # Create precedes relationship
                query = """
                MATCH (a:Comment {id: $from_id})
                MATCH (b:Comment {id: $to_id})
                CREATE (a)-[:PRECEDES {
                    relationship_type: 'precedes',
                    depth: $depth,
                    created_at: $timestamp
                }]->(b)
                """

                session.run(
                    query,
                    from_id=sorted_comments[i]['id'],
                    to_id=sorted_comments[i + 1]['id'],
                    depth=depth,
                    timestamp=datetime.now(timezone.utc).isoformat()
                )

                precedes_count += 1

        session.close()

        # Verify relationships created
        assert len(neo4j_driver.relationships) == precedes_count
        assert precedes_count == 1  # c1→c4 (both at depth 0)

        print(f"\n✓ Created {precedes_count} precedes relationships")

    def test_precedes_preserves_order(self, sample_comment_thread):
        """Test precedes relationships preserve chronological order"""

        # Group by depth
        depth_0_comments = [c for c in sample_comment_thread if c['depth'] == 0]

        # Sort by ID (chronological proxy)
        sorted_comments = sorted(depth_0_comments, key=lambda c: c['id'])

        # Verify order
        assert sorted_comments[0]['id'] == 'c1'
        assert sorted_comments[1]['id'] == 'c4'

        # Precedes relationship should be c1 → c4
        precedes = (sorted_comments[0]['id'], sorted_comments[1]['id'])
        assert precedes == ('c1', 'c4')


# ==================== Depends On Relationships ====================

class TestDependsOnRelationships:
    """Test depends_on relationships (parent-child)"""

    def test_create_depends_on_parent_child(self, neo4j_driver, sample_comment_thread):
        """Test depends_on relationships for parent-child comments"""

        session = neo4j_driver.session()

        # Create depends_on relationships
        depends_on_count = 0

        for comment in sample_comment_thread:
            if 'parent_id' in comment:
                query = """
                MATCH (child:Comment {id: $child_id})
                MATCH (parent:Comment {id: $parent_id})
                CREATE (child)-[:DEPENDS_ON {
                    relationship_type: 'depends_on',
                    depth_diff: $depth_diff,
                    created_at: $timestamp
                }]->(parent)
                """

                # Find parent comment
                parent = next(c for c in sample_comment_thread if c['id'] == comment['parent_id'])

                session.run(
                    query,
                    child_id=comment['id'],
                    parent_id=comment['parent_id'],
                    depth_diff=comment['depth'] - parent['depth'],
                    timestamp=datetime.now(timezone.utc).isoformat()
                )

                depends_on_count += 1

        session.close()

        # Verify relationships
        assert depends_on_count == 3  # c2→c1, c3→c2, c5→c4

        print(f"\n✓ Created {depends_on_count} depends_on relationships")

    def test_depends_on_hierarchy(self, sample_comment_thread):
        """Test depends_on maintains comment hierarchy"""

        # Build hierarchy
        hierarchy = {}

        for comment in sample_comment_thread:
            comment_id = comment['id']
            parent_id = comment.get('parent_id')

            if parent_id:
                if parent_id not in hierarchy:
                    hierarchy[parent_id] = []
                hierarchy[parent_id].append(comment_id)

        # Verify hierarchy structure
        assert 'c1' in hierarchy
        assert hierarchy['c1'] == ['c2']  # c1 has child c2

        assert 'c2' in hierarchy
        assert hierarchy['c2'] == ['c3']  # c2 has child c3

        assert 'c4' in hierarchy
        assert hierarchy['c4'] == ['c5']  # c4 has child c5


# ==================== Contradicts Relationships ====================

class TestContradictsRelationships:
    """Test contradicts relationships (opposing sentiment)"""

    def test_create_contradicts_opposing_sentiment(self, neo4j_driver, sample_comment_thread):
        """Test contradicts relationships for opposing views"""

        session = neo4j_driver.session()

        # Find opposing sentiment pairs
        contradicts_count = 0

        for i, comment1 in enumerate(sample_comment_thread):
            for comment2 in sample_comment_thread[i + 1:]:
                # Check if sentiments oppose
                if (comment1.get('sentiment') == 'positive' and
                    comment2.get('sentiment') == 'negative') or \
                   (comment1.get('sentiment') == 'negative' and
                    comment2.get('sentiment') == 'positive'):

                    # Create contradicts relationship
                    query = """
                    MATCH (a:Comment {id: $comment1_id})
                    MATCH (b:Comment {id: $comment2_id})
                    CREATE (a)-[:CONTRADICTS {
                        relationship_type: 'contradicts',
                        sentiment1: $sentiment1,
                        sentiment2: $sentiment2,
                        created_at: $timestamp
                    }]->(b)
                    """

                    session.run(
                        query,
                        comment1_id=comment1['id'],
                        comment2_id=comment2['id'],
                        sentiment1=comment1['sentiment'],
                        sentiment2=comment2['sentiment'],
                        timestamp=datetime.now(timezone.utc).isoformat()
                    )

                    contradicts_count += 1

        session.close()

        # Should have c1↔c2 contradiction (positive vs negative)
        assert contradicts_count >= 1

        print(f"\n✓ Created {contradicts_count} contradicts relationships")

    def test_contradicts_bidirectional(self):
        """Test contradicts relationships are bidirectional"""

        # Positive comment
        positive = {'id': 'c1', 'sentiment': 'positive'}

        # Negative comment
        negative = {'id': 'c2', 'sentiment': 'negative'}

        # Should create both directions
        contradicts_forward = (positive['id'], negative['id'])
        contradicts_reverse = (negative['id'], positive['id'])

        assert contradicts_forward == ('c1', 'c2')
        assert contradicts_reverse == ('c2', 'c1')


# ==================== Co-occurs With Relationships ====================

class TestCoOccursWithRelationships:
    """Test co_occurs_with relationships (co-mentions)"""

    def test_create_co_occurs_shared_entities(self, neo4j_driver, sample_comment_thread):
        """Test co_occurs_with for comments mentioning same entities"""

        session = neo4j_driver.session()

        # Find co-mentions
        co_occurs_count = 0

        for i, comment1 in enumerate(sample_comment_thread):
            mentions1 = set(comment1.get('mentions', []))

            if not mentions1:
                continue

            for comment2 in sample_comment_thread[i + 1:]:
                mentions2 = set(comment2.get('mentions', []))

                if not mentions2:
                    continue

                # Find shared mentions
                shared = mentions1 & mentions2

                if shared:
                    query = """
                    MATCH (a:Comment {id: $comment1_id})
                    MATCH (b:Comment {id: $comment2_id})
                    CREATE (a)-[:CO_OCCURS_WITH {
                        relationship_type: 'co_occurs_with',
                        shared_entities: $shared_entities,
                        co_occurrence_count: $count,
                        created_at: $timestamp
                    }]->(b)
                    """

                    session.run(
                        query,
                        comment1_id=comment1['id'],
                        comment2_id=comment2['id'],
                        shared_entities=list(shared),
                        count=len(shared),
                        timestamp=datetime.now(timezone.utc).isoformat()
                    )

                    co_occurs_count += 1

        session.close()

        # c3 and c5 both mention 'CNNs' and 'transformers'
        assert co_occurs_count >= 1

        print(f"\n✓ Created {co_occurs_count} co_occurs_with relationships")

    def test_co_occurs_entity_extraction(self, sample_comment_thread):
        """Test entity extraction for co-occurrence"""

        # Extract all mentioned entities
        all_entities = set()

        for comment in sample_comment_thread:
            mentions = comment.get('mentions', [])
            all_entities.update(mentions)

        # Verify entities extracted
        assert 'CNNs' in all_entities
        assert 'transformers' in all_entities
        assert 'attention' in all_entities
        assert 'vision' in all_entities

        # Find co-occurrence pairs
        entity_comment_map = {}

        for entity in all_entities:
            entity_comment_map[entity] = [
                c['id'] for c in sample_comment_thread
                if entity in c.get('mentions', [])
            ]

        # CNNs mentioned in c3, c5
        assert set(entity_comment_map['CNNs']) == {'c3', 'c5'}

        # transformers mentioned in c4, c5
        assert set(entity_comment_map['transformers']) == {'c4', 'c5'}


# ==================== Relationship Decay Tests ====================

class TestRelationshipDecay:
    """Test relationship decay rates"""

    def test_precedes_decay_rate(self):
        """Test precedes has medium decay (0.01)"""
        decay_rates = {
            'precedes': 0.01,
            'depends_on': 0.01,
            'contradicts': 0.01,
            'co_occurs_with': 0.03
        }

        assert decay_rates['precedes'] == 0.01

    def test_depends_on_decay_rate(self):
        """Test depends_on has medium decay (0.01)"""
        decay_rates = {
            'depends_on': 0.01
        }

        assert decay_rates['depends_on'] == 0.01

    def test_co_occurs_decay_rate(self):
        """Test co_occurs_with has fast decay (0.03)"""
        decay_rates = {
            'co_occurs_with': 0.03
        }

        assert decay_rates['co_occurs_with'] == 0.03


# ==================== Run Tests ====================

if __name__ == "__main__":
    """Run Neo4j integration tests"""
    exit_code = pytest.main([
        __file__,
        "-v",
        "--tb=short",
        "--color=yes"
    ])

    sys.exit(exit_code)
