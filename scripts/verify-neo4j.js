#!/usr/bin/env node

/**
 * Neo4j Schema Verification Script
 *
 * Tests the initialized knowledge graph with various queries:
 * - Schema structure validation
 * - Full-text search
 * - Relationship traversal
 * - Semantic relationship queries
 */

const neo4j = require('neo4j-driver');
require('dotenv').config();

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', process.env.NEO4J_PASSWORD)
);

async function runQuery(session, query, description) {
  console.log(`\n🔍 ${description}`);
  console.log(`   Query: ${query.substring(0, 80)}${query.length > 80 ? '...' : ''}\n`);

  try {
    const result = await session.run(query);

    if (result.records.length === 0) {
      console.log('   No results found.');
      return [];
    }

    const records = result.records.map(record => {
      const obj = {};
      record.keys.forEach(key => {
        const value = record.get(key);
        // Handle Neo4j objects
        if (value && value.properties) {
          obj[key] = value.properties;
        } else if (value && typeof value === 'object' && value.low !== undefined) {
          // Handle Neo4j Integer
          obj[key] = value.toNumber ? value.toNumber() : value.low;
        } else {
          obj[key] = value;
        }
      });
      return obj;
    });

    console.log(`   ✓ Found ${records.length} result(s):`);
    records.forEach((record, i) => {
      console.log(`\n   ${i + 1}.`, JSON.stringify(record, null, 2).split('\n').join('\n      '));
    });

    return records;
  } catch (error) {
    console.error(`   ✗ Query failed: ${error.message}`);
    throw error;
  }
}

async function verifySchema() {
  const session = driver.session();

  try {
    console.log('\n🔬 Neo4j Schema Verification for Synapse\n');
    console.log('═'.repeat(60));

    // 1. Constraint Verification
    await runQuery(session, `
      SHOW CONSTRAINTS
    `, 'Verify Constraints');

    // 2. Index Verification
    await runQuery(session, `
      SHOW INDEXES
    `, 'Verify Indexes');

    // 3. Node Label Distribution
    await runQuery(session, `
      MATCH (n)
      RETURN labels(n)[0] as label, count(n) as count
      ORDER BY count DESC
    `, 'Node Label Distribution');

    // 4. Relationship Type Distribution
    await runQuery(session, `
      MATCH ()-[r]->()
      RETURN type(r) as relationship, count(r) as count
      ORDER BY count DESC
    `, 'Relationship Type Distribution');

    // 5. Test Concept Hierarchy
    await runQuery(session, `
      MATCH path = (entity:Concept {type: 'entity'})-[:PART_OF*]->(domain:Concept {type: 'domain'})
      RETURN
        [node IN nodes(path) | {label: node.label, type: node.type, level: node.level}] as hierarchy
    `, 'Test Concept Hierarchy (Entity → Domain)');

    // 6. Test Semantic Relationships
    await runQuery(session, `
      MATCH (c1:Concept)-[r:RELATED_TO]->(c2:Concept)
      RETURN c1.label as from_concept, r.type as relationship_type, c2.label as to_concept, r.strength as strength
      ORDER BY r.strength DESC
      LIMIT 5
    `, 'Top 5 Semantic Relationships by Strength');

    // 7. Test Document Structure
    await runQuery(session, `
      MATCH (d:Document)-[:CONTAINS]->(c:Chunk)-[:MENTIONS]->(concept:Concept)
      RETURN d.title as document, c.text as chunk, concept.label as concept, concept.type as concept_type
      LIMIT 3
    `, 'Document → Chunk → Concept Traversal');

    // 8. Test Full-text Search (Concept)
    await runQuery(session, `
      CALL db.index.fulltext.queryNodes('concept_fulltext', 'graph*')
      YIELD node, score
      RETURN node.label as label, node.description as description, score
      ORDER BY score DESC
      LIMIT 3
    `, 'Full-text Search on Concepts (keyword: "graph")');

    // 9. Test Entity Links
    await runQuery(session, `
      MATCH (c:Concept)-[:HAS_ENTITY]->(e:Entity)
      RETURN c.label as concept, e.name as entity, e.type as entity_type, e.mentions as mentions
    `, 'Concept-Entity Links');

    // 10. Test Relationship Types Breakdown
    await runQuery(session, `
      MATCH ()-[r:RELATED_TO]->()
      RETURN r.type as semantic_type, count(r) as count, avg(r.strength) as avg_strength
      ORDER BY count DESC
    `, 'Semantic Relationship Type Statistics');

    // 11. Test Graph Depth
    await runQuery(session, `
      MATCH path = (n)-[*1..5]->(m)
      RETURN length(path) as depth, count(path) as path_count
      ORDER BY depth
    `, 'Graph Depth Analysis (1-5 hops)');

    // 12. Test Chunk Context
    await runQuery(session, `
      MATCH (c:Chunk)
      RETURN c.document_id as document, c.position as position, c.text as text, c.embedding_id as embedding
      ORDER BY c.position
    `, 'Chunk Metadata and Context');

    console.log('\n' + '═'.repeat(60));
    console.log('\n✅ Schema verification complete!\n');

  } catch (error) {
    console.error('\n❌ Verification failed:', error.message);
    throw error;
  } finally {
    await session.close();
    await driver.close();
  }
}

// Run verification
verifySchema()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });