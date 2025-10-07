#!/usr/bin/env node

/**
 * Neo4j Graph Database Initialization Script
 *
 * Initializes the Synapse knowledge graph schema including:
 * - Node constraints and indexes
 * - Full-text search indexes
 * - Example nodes and relationships
 * - 11 semantic relationship types
 */

const neo4j = require('neo4j-driver');
require('dotenv').config();

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', process.env.NEO4J_PASSWORD)
);

const constraints = [
  'CREATE CONSTRAINT document_id_unique IF NOT EXISTS FOR (d:Document) REQUIRE d.id IS UNIQUE',
  'CREATE CONSTRAINT chunk_id_unique IF NOT EXISTS FOR (c:Chunk) REQUIRE c.id IS UNIQUE',
  'CREATE CONSTRAINT concept_label_unique IF NOT EXISTS FOR (c:Concept) REQUIRE c.label IS UNIQUE',
  'CREATE CONSTRAINT entity_id_unique IF NOT EXISTS FOR (e:Entity) REQUIRE e.id IS UNIQUE',
  'CREATE CONSTRAINT topic_id_unique IF NOT EXISTS FOR (t:Topic) REQUIRE t.id IS UNIQUE'
];

const indexes = [
  'CREATE INDEX concept_type_idx IF NOT EXISTS FOR (c:Concept) ON (c.type)',
  'CREATE INDEX concept_level_idx IF NOT EXISTS FOR (c:Concept) ON (c.level)',
  'CREATE INDEX document_source_idx IF NOT EXISTS FOR (d:Document) ON (d.source)',
  'CREATE INDEX document_created_idx IF NOT EXISTS FOR (d:Document) ON (d.created_at)',
  'CREATE INDEX chunk_document_idx IF NOT EXISTS FOR (c:Chunk) ON (c.document_id)',
  'CREATE INDEX chunk_position_idx IF NOT EXISTS FOR (c:Chunk) ON (c.position)',
  'CREATE INDEX entity_type_idx IF NOT EXISTS FOR (e:Entity) ON (e.type)',
  'CREATE INDEX topic_level_idx IF NOT EXISTS FOR (t:Topic) ON (t.level)'
];

const fulltextIndexes = [
  'CREATE FULLTEXT INDEX concept_fulltext IF NOT EXISTS FOR (c:Concept) ON EACH [c.label, c.description]',
  'CREATE FULLTEXT INDEX chunk_fulltext IF NOT EXISTS FOR (c:Chunk) ON EACH [c.text]',
  'CREATE FULLTEXT INDEX document_fulltext IF NOT EXISTS FOR (d:Document) ON EACH [d.title, d.content]',
  'CREATE FULLTEXT INDEX entity_fulltext IF NOT EXISTS FOR (e:Entity) ON EACH [e.name, e.description]'
];

const exampleData = `
  // Example Document
  CREATE (d:Document {
    id: 'doc-schema-example',
    title: 'Schema Documentation',
    source: 'system',
    content: 'Example document for schema validation',
    created_at: datetime(),
    metadata: '{}'
  })

  // Example Chunks
  CREATE (c1:Chunk {
    id: 'chunk-schema-example-1',
    document_id: 'doc-schema-example',
    text: 'Example chunk demonstrating schema structure',
    position: 0,
    embedding_id: 'emb-example-1'
  })
  CREATE (c2:Chunk {
    id: 'chunk-schema-example-2',
    document_id: 'doc-schema-example',
    text: 'Chunks connect to concepts through MENTIONS',
    position: 1,
    embedding_id: 'emb-example-2'
  })

  // 4-Level Concept Hierarchy
  CREATE (domain:Concept {
    id: 'concept-knowledge-systems',
    label: 'Knowledge Systems',
    type: 'domain',
    level: 0,
    description: 'Top-level domain for knowledge organization'
  })
  CREATE (category:Concept {
    id: 'concept-graph-databases',
    label: 'Graph Databases',
    type: 'category',
    level: 1,
    description: 'Graph-based data storage systems'
  })
  CREATE (topic:Concept {
    id: 'concept-property-graphs',
    label: 'Property Graphs',
    type: 'topic',
    level: 2,
    description: 'Property graph data models'
  })
  CREATE (entity_concept:Concept {
    id: 'concept-neo4j',
    label: 'Neo4j',
    type: 'entity',
    level: 3,
    description: 'Property graph database implementation'
  })

  // Entity
  CREATE (entity:Entity {
    id: 'entity-neo4j',
    name: 'Neo4j',
    type: 'technology',
    description: 'Graph database management system',
    mentions: 1
  })

  // Topics
  CREATE (root_topic:Topic {
    id: 'topic-root',
    label: 'Root Topic',
    level: 0,
    description: 'Root level topic'
  })
  CREATE (sub_topic:Topic {
    id: 'topic-databases',
    label: 'Databases',
    level: 1,
    description: 'Database systems and technologies'
  })

  // Core Relationships
  CREATE (d)-[:CONTAINS {position: 0}]->(c1)
  CREATE (d)-[:CONTAINS {position: 1}]->(c2)
  CREATE (c1)-[:MENTIONS {confidence: 0.95, context: 'schema structure'}]->(entity_concept)
  CREATE (c2)-[:MENTIONS {confidence: 0.92, context: 'relationship types'}]->(entity_concept)
  CREATE (category)-[:PART_OF {hierarchy_level: 1}]->(domain)
  CREATE (topic)-[:PART_OF {hierarchy_level: 2}]->(category)
  CREATE (entity_concept)-[:PART_OF {hierarchy_level: 3}]->(topic)
  CREATE (sub_topic)-[:PART_OF {hierarchy_level: 1}]->(root_topic)
  CREATE (entity_concept)-[:HAS_ENTITY {confidence: 1.0}]->(entity)

  // 11 Semantic Relationship Types
  CREATE (domain)-[:RELATED_TO {type: 'causal', direction: 'forward', strength: 0.85}]->(category)
  CREATE (entity_concept)-[:RELATED_TO {type: 'definitional', strength: 1.0}]->(category)
  CREATE (topic)-[:RELATED_TO {type: 'temporal', sequence: 'precedes', strength: 0.75}]->(entity_concept)
  CREATE (entity_concept)-[:RELATED_TO {type: 'comparative', aspect: 'performance', strength: 0.70}]->(domain)
  CREATE (category)-[:RELATED_TO {type: 'hierarchical', relation: 'specialization', strength: 0.90}]->(domain)
  CREATE (topic)-[:RELATED_TO {type: 'associative', context: 'commonly_used', strength: 0.65}]->(entity_concept)
  CREATE (entity_concept)-[:RELATED_TO {type: 'contradictory', aspect: 'data_model', strength: 0.80}]->(domain)
  CREATE (entity_concept)-[:RELATED_TO {type: 'exemplifies', strength: 0.95}]->(topic)
  CREATE (category)-[:RELATED_TO {type: 'prerequisite', strength: 0.85}]->(topic)
  CREATE (topic)-[:RELATED_TO {type: 'elaborates', aspect: 'implementation', strength: 0.75}]->(category)
  CREATE (entity_concept)-[:RELATED_TO {type: 'references', source: 'documentation', strength: 0.90}]->(category)
`;

async function runQuery(session, query, description) {
  try {
    console.log(`  → ${description}...`);
    await session.run(query);
    console.log(`    ✓ Success`);
    return true;
  } catch (error) {
    console.error(`    ✗ Failed: ${error.message}`);
    return false;
  }
}

async function initializeNeo4j() {
  const session = driver.session();

  try {
    console.log('\n🔧 Neo4j Schema Initialization for Synapse\n');

    // 1. Create Constraints
    console.log('📋 Creating Constraints...');
    for (const query of constraints) {
      await runQuery(session, query, query.match(/CONSTRAINT (\w+)/)[1]);
    }

    // 2. Create Indexes
    console.log('\n📊 Creating Indexes...');
    for (const query of indexes) {
      await runQuery(session, query, query.match(/INDEX (\w+)/)[1]);
    }

    // 3. Create Full-text Indexes
    console.log('\n🔍 Creating Full-text Indexes...');
    for (const query of fulltextIndexes) {
      await runQuery(session, query, query.match(/INDEX (\w+)/)[1]);
    }

    // 4. Create Example Data
    console.log('\n📝 Creating Example Data...');
    await runQuery(session, exampleData, 'Example nodes and relationships');

    // 5. Verify Setup
    console.log('\n✅ Verifying Schema...');
    const result = await session.run(`
      MATCH (n)
      RETURN labels(n)[0] as label, count(n) as count
      ORDER BY label
    `);

    console.log('\n📊 Node Counts:');
    result.records.forEach(record => {
      console.log(`  • ${record.get('label')}: ${record.get('count')}`);
    });

    // Relationship counts
    const relResult = await session.run(`
      MATCH ()-[r]->()
      RETURN type(r) as type, count(r) as count
      ORDER BY type
    `);

    console.log('\n🔗 Relationship Counts:');
    relResult.records.forEach(record => {
      console.log(`  • ${record.get('type')}: ${record.get('count')}`);
    });

    // Relationship type breakdown
    const relTypeResult = await session.run(`
      MATCH ()-[r:RELATED_TO]->()
      RETURN r.type as semantic_type, count(r) as count
      ORDER BY semantic_type
    `);

    console.log('\n🧠 Semantic Relationship Types:');
    relTypeResult.records.forEach(record => {
      console.log(`  • ${record.get('semantic_type')}: ${record.get('count')}`);
    });

    console.log('\n✅ Neo4j initialization complete!\n');

  } catch (error) {
    console.error('\n❌ Initialization failed:', error.message);
    throw error;
  } finally {
    await session.close();
    await driver.close();
  }
}

// Run initialization
initializeNeo4j()
  .then(() => process.exit(0))
  .catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
  });