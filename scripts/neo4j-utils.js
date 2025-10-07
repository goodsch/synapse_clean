#!/usr/bin/env node

/**
 * Neo4j Utility Functions
 *
 * Common operations for Synapse knowledge graph:
 * - Add documents, chunks, concepts
 * - Query graph structure
 * - Full-text search
 * - Relationship management
 */

const neo4j = require('neo4j-driver');
require('dotenv').config();

const driver = neo4j.driver(
  'bolt://localhost:7687',
  neo4j.auth.basic('neo4j', process.env.NEO4J_PASSWORD)
);

/**
 * Add a new document to the knowledge graph
 */
async function addDocument(docData) {
  const session = driver.session();
  try {
    const result = await session.run(`
      CREATE (d:Document {
        id: $id,
        title: $title,
        source: $source,
        content: $content,
        created_at: datetime(),
        metadata: $metadata
      })
      RETURN d
    `, docData);

    return result.records[0].get('d').properties;
  } finally {
    await session.close();
  }
}

/**
 * Add chunks to a document
 */
async function addChunks(documentId, chunks) {
  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH (d:Document {id: $documentId})
      UNWIND $chunks as chunk
      CREATE (c:Chunk {
        id: chunk.id,
        document_id: $documentId,
        text: chunk.text,
        position: chunk.position,
        embedding_id: chunk.embedding_id
      })
      CREATE (d)-[:CONTAINS {position: chunk.position}]->(c)
      RETURN count(c) as created_count
    `, { documentId, chunks });

    return result.records[0].get('created_count').toNumber();
  } finally {
    await session.close();
  }
}

/**
 * Add a concept to the hierarchy
 */
async function addConcept(conceptData, parentLabel = null) {
  const session = driver.session();
  try {
    let query = `
      CREATE (c:Concept {
        id: $id,
        label: $label,
        type: $type,
        level: $level,
        description: $description
      })
    `;

    if (parentLabel) {
      query += `
        WITH c
        MATCH (parent:Concept {label: $parentLabel})
        CREATE (c)-[:PART_OF {hierarchy_level: $level}]->(parent)
      `;
    }

    query += ' RETURN c';

    const result = await session.run(query, { ...conceptData, parentLabel });
    return result.records[0].get('c').properties;
  } finally {
    await session.close();
  }
}

/**
 * Link chunk to concept with MENTIONS relationship
 */
async function linkChunkToConcept(chunkId, conceptLabel, confidence, context) {
  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH (c:Chunk {id: $chunkId})
      MATCH (concept:Concept {label: $conceptLabel})
      CREATE (c)-[:MENTIONS {
        confidence: $confidence,
        context: $context
      }]->(concept)
      RETURN c, concept
    `, { chunkId, conceptLabel, confidence, context });

    return result.records.length > 0;
  } finally {
    await session.close();
  }
}

/**
 * Create semantic relationship between concepts
 */
async function addSemanticRelationship(fromLabel, toLabel, relationshipData) {
  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH (from:Concept {label: $fromLabel})
      MATCH (to:Concept {label: $toLabel})
      CREATE (from)-[:RELATED_TO {
        type: $type,
        strength: $strength,
        description: $description
      }]->(to)
      RETURN from, to
    `, { fromLabel, toLabel, ...relationshipData });

    return result.records.length > 0;
  } finally {
    await session.close();
  }
}

/**
 * Full-text search on concepts
 */
async function searchConcepts(query, limit = 10) {
  const session = driver.session();
  try {
    const result = await session.run(`
      CALL db.index.fulltext.queryNodes('concept_fulltext', $query)
      YIELD node, score
      RETURN node.label as label, node.description as description, node.type as type, score
      ORDER BY score DESC
      LIMIT $limit
    `, { query, limit: neo4j.int(limit) });

    return result.records.map(record => ({
      label: record.get('label'),
      description: record.get('description'),
      type: record.get('type'),
      score: record.get('score')
    }));
  } finally {
    await session.close();
  }
}

/**
 * Find concept hierarchy path
 */
async function getConceptHierarchy(conceptLabel) {
  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH path = (concept:Concept {label: $conceptLabel})-[:PART_OF*]->(root:Concept {type: 'domain'})
      RETURN [node IN nodes(path) | {
        label: node.label,
        type: node.type,
        level: node.level
      }] as hierarchy
    `, { conceptLabel });

    if (result.records.length === 0) return null;
    return result.records[0].get('hierarchy');
  } finally {
    await session.close();
  }
}

/**
 * Find related concepts with semantic relationships
 */
async function getRelatedConcepts(conceptLabel, relationshipType = null) {
  const session = driver.session();
  try {
    let query = `
      MATCH (from:Concept {label: $conceptLabel})-[r:RELATED_TO]-(to:Concept)
    `;

    if (relationshipType) {
      query += ' WHERE r.type = $relationshipType';
    }

    query += `
      RETURN to.label as label, r.type as relationship_type, r.strength as strength, r.description as description
      ORDER BY r.strength DESC
    `;

    const result = await session.run(query, { conceptLabel, relationshipType });

    return result.records.map(record => ({
      label: record.get('label'),
      relationshipType: record.get('relationship_type'),
      strength: record.get('strength'),
      description: record.get('description')
    }));
  } finally {
    await session.close();
  }
}

/**
 * Get document statistics
 */
async function getDocumentStats(documentId) {
  const session = driver.session();
  try {
    const result = await session.run(`
      MATCH (d:Document {id: $documentId})
      OPTIONAL MATCH (d)-[:CONTAINS]->(c:Chunk)
      OPTIONAL MATCH (c)-[:MENTIONS]->(concept:Concept)
      RETURN
        d.title as title,
        count(DISTINCT c) as chunk_count,
        count(DISTINCT concept) as concept_count,
        collect(DISTINCT concept.type) as concept_types
    `, { documentId });

    if (result.records.length === 0) return null;

    const record = result.records[0];
    return {
      title: record.get('title'),
      chunkCount: record.get('chunk_count').toNumber(),
      conceptCount: record.get('concept_count').toNumber(),
      conceptTypes: record.get('concept_types')
    };
  } finally {
    await session.close();
  }
}

/**
 * Clear all data (use with caution!)
 */
async function clearAllData() {
  const session = driver.session();
  try {
    await session.run('MATCH (n) DETACH DELETE n');
    console.log('All data cleared from Neo4j');
  } finally {
    await session.close();
  }
}

// CLI Interface
if (require.main === module) {
  const command = process.argv[2];

  (async () => {
    try {
      switch (command) {
        case 'search':
          const searchQuery = process.argv[3];
          if (!searchQuery) {
            console.error('Usage: neo4j-utils.js search <query>');
            process.exit(1);
          }
          const results = await searchConcepts(searchQuery);
          console.log(JSON.stringify(results, null, 2));
          break;

        case 'hierarchy':
          const conceptLabel = process.argv[3];
          if (!conceptLabel) {
            console.error('Usage: neo4j-utils.js hierarchy <concept_label>');
            process.exit(1);
          }
          const hierarchy = await getConceptHierarchy(conceptLabel);
          console.log(JSON.stringify(hierarchy, null, 2));
          break;

        case 'related':
          const label = process.argv[3];
          const relType = process.argv[4];
          if (!label) {
            console.error('Usage: neo4j-utils.js related <concept_label> [relationship_type]');
            process.exit(1);
          }
          const related = await getRelatedConcepts(label, relType);
          console.log(JSON.stringify(related, null, 2));
          break;

        case 'doc-stats':
          const docId = process.argv[3];
          if (!docId) {
            console.error('Usage: neo4j-utils.js doc-stats <document_id>');
            process.exit(1);
          }
          const stats = await getDocumentStats(docId);
          console.log(JSON.stringify(stats, null, 2));
          break;

        case 'clear':
          console.warn('⚠️  WARNING: This will delete all data from Neo4j!');
          console.warn('Press Ctrl+C to cancel, or wait 5 seconds to proceed...');
          await new Promise(resolve => setTimeout(resolve, 5000));
          await clearAllData();
          break;

        default:
          console.log('Synapse Neo4j Utilities');
          console.log('\nAvailable commands:');
          console.log('  search <query>                  - Full-text search on concepts');
          console.log('  hierarchy <concept_label>       - Show concept hierarchy path');
          console.log('  related <concept_label> [type]  - Show related concepts');
          console.log('  doc-stats <document_id>         - Get document statistics');
          console.log('  clear                           - Clear all data (DANGEROUS)');
          console.log('\nExamples:');
          console.log('  node neo4j-utils.js search "neural network"');
          console.log('  node neo4j-utils.js hierarchy "Neo4j"');
          console.log('  node neo4j-utils.js related "Neural Networks" causal');
          console.log('  node neo4j-utils.js doc-stats doc-schema-example');
      }

      await driver.close();
      process.exit(0);
    } catch (error) {
      console.error('Error:', error.message);
      await driver.close();
      process.exit(1);
    }
  })();
}

// Export functions for use as module
module.exports = {
  driver,
  addDocument,
  addChunks,
  addConcept,
  linkChunkToConcept,
  addSemanticRelationship,
  searchConcepts,
  getConceptHierarchy,
  getRelatedConcepts,
  getDocumentStats,
  clearAllData
};