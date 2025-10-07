/**
 * Database Service Layer
 * Provides high-level database operations for Synapse APIs
 */

class DatabaseService {
  constructor(dbManager) {
    this.db = dbManager;
  }

  /**
   * Pipeline Status Operations
   */
  async getPipelineStatus(filters = {}) {
    const { document_id, status, stage } = filters;
    
    let query = `
      SELECT 
        pt.id,
        pt.document_id,
        pt.task_type,
        pt.status,
        pt.progress,
        pt.result,
        pt.error_message,
        pt.started_at,
        pt.completed_at,
        pt.created_at,
        d.title as document_title,
        d.content_type as document_type
      FROM documents.processing_tasks pt
      LEFT JOIN documents.documents d ON pt.document_id = d.id
      WHERE 1=1
    `;
    const params = [];

    if (document_id) {
      query += ' AND pt.document_id = $' + (params.length + 1);
      params.push(document_id);
    }
    if (status) {
      query += ' AND pt.status = $' + (params.length + 1);
      params.push(status);
    }
    if (stage) {
      query += ' AND pt.task_type = $' + (params.length + 1);
      params.push(stage);
    }

    query += ' ORDER BY pt.created_at DESC';

    const result = await this.db.query(query, params);
    return result.rows;
  }

  async getPipelineStageMetrics() {
    const query = `
      SELECT 
        task_type as stage,
        status,
        COUNT(*) as count,
        AVG(progress) as avg_progress,
        AVG(EXTRACT(EPOCH FROM (completed_at - started_at))) as avg_duration_seconds
      FROM documents.processing_tasks
      WHERE started_at IS NOT NULL
      GROUP BY task_type, status
      ORDER BY task_type, status
    `;

    const result = await this.db.query(query);
    
    // Group by stage
    const stages = {};
    result.rows.forEach(row => {
      if (!stages[row.stage]) {
        stages[row.stage] = {
          stage: row.stage,
          total: 0,
          completed: 0,
          failed: 0,
          running: 0,
          avg_duration: 0
        };
      }
      
      stages[row.stage].total += parseInt(row.count);
      stages[row.stage][row.status] = parseInt(row.count);
      
      if (row.avg_duration_seconds && row.status === 'completed') {
        stages[row.stage].avg_duration = parseFloat(row.avg_duration_seconds);
      }
    });

    return Object.values(stages);
  }

  /**
   * Knowledge Graph Operations
   */
  async getKnowledgeGraphData(filters = {}) {
    const { limit = 1000, entity_types, relationship_types, min_confidence = 0.3 } = filters;

    // Get entities
    let entityQuery = `
      SELECT id, name, type, confidence, properties, created_at, updated_at
      FROM knowledge.entities
      WHERE confidence >= $1
    `;
    const entityParams = [min_confidence];

    if (entity_types && entity_types.length > 0) {
      entityQuery += ` AND type = ANY($${entityParams.length + 1})`;
      entityParams.push(entity_types);
    }

    entityQuery += ` ORDER BY confidence DESC LIMIT $${entityParams.length + 1}`;
    entityParams.push(limit);

    const entitiesResult = await this.db.query(entityQuery, entityParams);

    // Get relationships for these entities
    const entityIds = entitiesResult.rows.map(e => e.id);
    if (entityIds.length === 0) {
      return { nodes: [], edges: [], metadata: { total_nodes: 0, total_edges: 0, updated_at: new Date().toISOString() } };
    }

    let relationshipQuery = `
      SELECT 
        r.id,
        r.from_entity_id as source,
        r.to_entity_id as target,
        r.relationship_type as type,
        r.weight,
        r.properties,
        r.created_at,
        e1.name as source_name,
        e1.type as source_type,
        e2.name as target_name,
        e2.type as target_type
      FROM knowledge.relationships r
      JOIN knowledge.entities e1 ON r.from_entity_id = e1.id
      JOIN knowledge.entities e2 ON r.to_entity_id = e2.id
      WHERE (r.from_entity_id = ANY($1) OR r.to_entity_id = ANY($1))
        AND r.weight >= $2
    `;
    const relationshipParams = [entityIds, min_confidence];

    if (relationship_types && relationship_types.length > 0) {
      relationshipQuery += ` AND r.relationship_type = ANY($${relationshipParams.length + 1})`;
      relationshipParams.push(relationship_types);
    }

    relationshipQuery += ' ORDER BY r.weight DESC';

    const relationshipsResult = await this.db.query(relationshipQuery, relationshipParams);

    // Format as graph data
    const nodes = entitiesResult.rows.map(entity => ({
      id: entity.id,
      label: entity.name,
      type: entity.type,
      group: entity.type,
      size: Math.max(10, entity.confidence * 50),
      color: this.getNodeColor(entity.type),
      properties: entity.properties
    }));

    const edges = relationshipsResult.rows.map(rel => ({
      id: rel.id,
      source: rel.source,
      target: rel.target,
      type: rel.type,
      weight: rel.weight,
      strength: rel.weight,
      properties: rel.properties
    }));

    return {
      nodes,
      edges,
      metadata: {
        total_nodes: nodes.length,
        total_edges: edges.length,
        updated_at: new Date().toISOString()
      }
    };
  }

  getNodeColor(type) {
    const colors = {
      'person': '#FF6B6B',
      'organization': '#4ECDC4',
      'location': '#45B7D1',
      'concept': '#96CEB4',
      'event': '#FFEAA7',
      'document': '#DDA0DD',
      'topic': '#98D8C8'
    };
    return colors[type.toLowerCase()] || '#BDC3C7';
  }

  /**
   * Document Management Operations
   */
  async getDocuments(filters = {}, pagination = {}) {
    const { status, processing_status, content_type, search } = filters;
    const { limit, offset } = pagination;

    let query = `
      SELECT 
        d.id,
        d.title,
        d.content_type,
        d.file_path,
        d.file_size,
        d.status,
        d.processing_status,
        d.created_at,
        d.processed_at,
        COUNT(pt.id) as task_count,
        COUNT(CASE WHEN pt.status = 'completed' THEN 1 END) as completed_tasks,
        COUNT(CASE WHEN pt.status = 'failed' THEN 1 END) as failed_tasks
      FROM documents.documents d
      LEFT JOIN documents.processing_tasks pt ON d.id = pt.document_id
      WHERE 1=1
    `;
    const params = [];

    if (status) {
      query += ` AND d.status = $${params.length + 1}`;
      params.push(status);
    }
    if (processing_status) {
      query += ` AND d.processing_status = $${params.length + 1}`;
      params.push(processing_status);
    }
    if (content_type) {
      query += ` AND d.content_type = $${params.length + 1}`;
      params.push(content_type);
    }
    if (search) {
      query += ` AND (d.title ILIKE $${params.length + 1} OR d.content ILIKE $${params.length + 1})`;
      params.push(`%${search}%`);
    }

    query += ' GROUP BY d.id ORDER BY d.created_at DESC';

    if (limit) {
      query += ` LIMIT $${params.length + 1}`;
      params.push(limit);
    }
    if (offset) {
      query += ` OFFSET $${params.length + 1}`;
      params.push(offset);
    }

    const result = await this.db.query(query, params);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(DISTINCT d.id) as total FROM documents.documents d WHERE 1=1`;
    const countParams = [];
    let paramIndex = 0;

    if (status) {
      countQuery += ` AND d.status = $${++paramIndex}`;
      countParams.push(status);
    }
    if (processing_status) {
      countQuery += ` AND d.processing_status = $${++paramIndex}`;
      countParams.push(processing_status);
    }
    if (content_type) {
      countQuery += ` AND d.content_type = $${++paramIndex}`;
      countParams.push(content_type);
    }
    if (search) {
      countQuery += ` AND (d.title ILIKE $${++paramIndex} OR d.content ILIKE $${++paramIndex})`;
      countParams.push(`%${search}%`, `%${search}%`);
    }

    const countResult = await this.db.query(countQuery, countParams);

    return {
      documents: result.rows,
      total: parseInt(countResult.rows[0].total)
    };
  }

  async getDocumentById(id) {
    const query = `
      SELECT 
        d.*,
        ARRAY_AGG(
          DISTINCT jsonb_build_object(
            'id', pt.id,
            'task_type', pt.task_type,
            'status', pt.status,
            'progress', pt.progress,
            'error_message', pt.error_message,
            'started_at', pt.started_at,
            'completed_at', pt.completed_at
          )
        ) FILTER (WHERE pt.id IS NOT NULL) as processing_tasks,
        ARRAY_AGG(
          DISTINCT jsonb_build_object(
            'id', ov.id,
            'overlay_type', ov.overlay_type,
            'span_start', ov.span_start,
            'span_end', ov.span_end,
            'properties', ov.properties,
            'confidence', ov.confidence
          )
        ) FILTER (WHERE ov.id IS NOT NULL) as overlays
      FROM documents.documents d
      LEFT JOIN documents.processing_tasks pt ON d.id = pt.document_id
      LEFT JOIN documents.overlays ov ON d.id = ov.document_id
      WHERE d.id = $1
      GROUP BY d.id
    `;

    const result = await this.db.query(query, [id]);
    return result.rows[0] || null;
  }

  /**
   * Memory Decay Operations
   */
  async getMemoryDecayData(filters = {}) {
    const { urgency_threshold = 0.3, days_ahead = 30 } = filters;

    // This is a conceptual query - actual implementation depends on neural pathway schema
    const query = `
      WITH decay_analysis AS (
        SELECT 
          e.id as pathway_id,
          e.name as pathway_name,
          e.type as pathway_type,
          COALESCE((e.properties->>'strength')::float, 0.5) as current_strength,
          COALESCE((e.properties->>'decay_rate')::float, 0.01) as decay_rate,
          COALESCE((e.properties->>'last_accessed')::timestamp, e.updated_at) as last_accessed,
          e.updated_at
        FROM knowledge.entities e
        WHERE e.type IN ('pathway', 'connection', 'memory_node')
      )
      SELECT 
        *,
        current_strength * EXP(-decay_rate * EXTRACT(EPOCH FROM (NOW() - last_accessed)) / 86400) as predicted_strength_now,
        current_strength * EXP(-decay_rate * 7) as predicted_strength_7d,
        current_strength * EXP(-decay_rate * 30) as predicted_strength_30d,
        current_strength * EXP(-decay_rate * 90) as predicted_strength_90d,
        CASE 
          WHEN current_strength * EXP(-decay_rate * 7) < $1 THEN 'high'
          WHEN current_strength * EXP(-decay_rate * 30) < $1 THEN 'medium'
          ELSE 'low'
        END as urgency
      FROM decay_analysis
      WHERE current_strength > 0
      ORDER BY predicted_strength_7d ASC
    `;

    const result = await this.db.query(query, [urgency_threshold]);

    return result.rows.map(row => ({
      pathway_id: row.pathway_id,
      pathway_name: row.pathway_name,
      pathway_type: row.pathway_type,
      current_strength: parseFloat(row.current_strength),
      decay_rate: parseFloat(row.decay_rate),
      last_accessed: row.last_accessed,
      predicted_decay: {
        now: parseFloat(row.predicted_strength_now),
        days_7: parseFloat(row.predicted_strength_7d),
        days_30: parseFloat(row.predicted_strength_30d),
        days_90: parseFloat(row.predicted_strength_90d)
      },
      urgency: row.urgency
    }));
  }

  async strengthenPathways(pathway_ids, boost_factor = 1.2, reason = 'manual_boost') {
    const query = `
      UPDATE knowledge.entities
      SET 
        properties = properties || jsonb_build_object(
          'strength', LEAST(1.0, COALESCE((properties->>'strength')::float, 0.5) * $2),
          'last_strengthened', NOW()::text,
          'strengthen_reason', $3
        ),
        updated_at = NOW()
      WHERE id = ANY($1) AND type IN ('pathway', 'connection', 'memory_node')
      RETURNING id, name, properties->>'strength' as new_strength
    `;

    const result = await this.db.query(query, [pathway_ids, boost_factor, reason]);
    return result.rows;
  }

  /**
   * Monitoring Operations
   */
  async getSystemMetrics() {
    const queries = {
      // Database metrics
      dbStats: `
        SELECT 
          schemaname,
          COUNT(*) as table_count,
          SUM(n_tup_ins) as total_inserts,
          SUM(n_tup_upd) as total_updates,
          SUM(n_tup_del) as total_deletes,
          SUM(n_live_tup) as live_tuples
        FROM pg_stat_user_tables 
        GROUP BY schemaname
      `,

      // Processing metrics
      processingStats: `
        SELECT 
          task_type,
          status,
          COUNT(*) as count,
          AVG(progress) as avg_progress,
          MIN(created_at) as earliest,
          MAX(created_at) as latest
        FROM documents.processing_tasks
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY task_type, status
      `,

      // Recent activity
      recentActivity: `
        SELECT 
          'document' as type,
          'created' as action,
          COUNT(*) as count
        FROM documents.documents
        WHERE created_at > NOW() - INTERVAL '1 hour'
        UNION ALL
        SELECT 
          'entity' as type,
          'created' as action,
          COUNT(*) as count
        FROM knowledge.entities
        WHERE created_at > NOW() - INTERVAL '1 hour'
        UNION ALL
        SELECT 
          'relationship' as type,
          'created' as action,
          COUNT(*) as count
        FROM knowledge.relationships
        WHERE created_at > NOW() - INTERVAL '1 hour'
      `,

      // System health indicators
      healthMetrics: `
        SELECT 
          metric_name,
          metric_value,
          tags,
          timestamp
        FROM analytics.system_metrics
        WHERE timestamp > NOW() - INTERVAL '5 minutes'
        ORDER BY timestamp DESC
        LIMIT 100
      `
    };

    const results = {};
    
    for (const [key, query] of Object.entries(queries)) {
      try {
        const result = await this.db.query(query);
        results[key] = result.rows;
      } catch (error) {
        console.error(`Error executing ${key} query:`, error);
        results[key] = [];
      }
    }

    // Calculate derived metrics
    const systemHealth = {
      status: 'healthy',
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      timestamp: new Date().toISOString(),
      database: results.dbStats,
      processing: results.processingStats,
      activity: results.recentActivity,
      metrics: results.healthMetrics
    };

    // Store current metrics
    await this.storeSystemMetrics(systemHealth);

    return systemHealth;
  }

  async storeSystemMetrics(metrics) {
    try {
      await this.db.query(
        'INSERT INTO analytics.system_metrics (metric_name, metric_value, tags) VALUES ($1, $2, $3)',
        ['system_health_snapshot', 1, JSON.stringify(metrics)]
      );
    } catch (error) {
      console.error('Error storing system metrics:', error);
    }
  }

  /**
   * Generic CRUD operations
   */
  async create(table, data) {
    const columns = Object.keys(data);
    const values = Object.values(data);
    const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');

    const query = `
      INSERT INTO ${table} (${columns.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    return result.rows[0];
  }

  async update(table, id, data) {
    const columns = Object.keys(data);
    const values = Object.values(data);
    const setClause = columns.map((col, i) => `${col} = $${i + 1}`).join(', ');

    const query = `
      UPDATE ${table}
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${values.length + 1}
      RETURNING *
    `;

    const result = await this.db.query(query, [...values, id]);
    return result.rows[0];
  }

  async delete(table, id) {
    const query = `DELETE FROM ${table} WHERE id = $1 RETURNING *`;
    const result = await this.db.query(query, [id]);
    return result.rows[0];
  }

  async findById(table, id) {
    const query = `SELECT * FROM ${table} WHERE id = $1`;
    const result = await this.db.query(query, [id]);
    return result.rows[0];
  }
}

module.exports = DatabaseService;