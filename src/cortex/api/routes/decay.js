/**
 * Memory Decay API Routes
 * Handles memory decay data and temporal information
 */

const express = require('express');
const { pagination, validate, validationRules } = require('../middleware');
const { query, body, param } = require('express-validator');

const router = express.Router();

/**
 * @route GET /api/ui/decay
 * @desc Get memory decay data and predictions
 */
router.get('/',
  pagination(50, 200),
  validate([
    ...validationRules.pagination,
    query('urgency').optional().isIn(['low', 'medium', 'high', 'all']).withMessage('Invalid urgency level'),
    query('pathway_type').optional().isString().withMessage('Pathway type must be a string'),
    query('threshold').optional().isFloat({ min: 0, max: 1 }).withMessage('Threshold must be between 0 and 1'),
    query('days_ahead').optional().isInt({ min: 1, max: 365 }).withMessage('Days ahead must be between 1 and 365'),
    query('sort').optional().isIn(['urgency', 'current_strength', 'predicted_strength', 'last_accessed']).withMessage('Invalid sort field'),
    query('order').optional().isIn(['asc', 'desc']).withMessage('Order must be asc or desc')
  ]),
  async (req, res, next) => {
    try {
      const {
        urgency = 'all',
        pathway_type,
        threshold = 0.3,
        days_ahead = 30,
        sort = 'urgency',
        order = 'desc'
      } = req.query;

      const filters = {
        urgency_threshold: parseFloat(threshold),
        days_ahead: parseInt(days_ahead),
        pathway_type
      };

      const dbService = req.app.locals.dbService;
      let decayData = await dbService.getMemoryDecayData(filters);

      // Filter by urgency level if specified
      if (urgency !== 'all') {
        decayData = decayData.filter(item => item.urgency === urgency);
      }

      // Apply sorting
      decayData.sort((a, b) => {
        let aVal, bVal;
        
        switch (sort) {
          case 'urgency':
            const urgencyOrder = { high: 3, medium: 2, low: 1 };
            aVal = urgencyOrder[a.urgency] || 0;
            bVal = urgencyOrder[b.urgency] || 0;
            break;
          case 'current_strength':
            aVal = a.current_strength;
            bVal = b.current_strength;
            break;
          case 'predicted_strength':
            aVal = a.predicted_decay.days_7;
            bVal = b.predicted_decay.days_7;
            break;
          case 'last_accessed':
            aVal = new Date(a.last_accessed);
            bVal = new Date(b.last_accessed);
            break;
          default:
            aVal = a.current_strength;
            bVal = b.current_strength;
        }

        const comparison = aVal < bVal ? -1 : aVal > bVal ? 1 : 0;
        return order === 'desc' ? -comparison : comparison;
      });

      // Apply pagination
      const { limit, offset } = req.pagination;
      const paginatedData = decayData.slice(offset, offset + limit);

      // Add summary statistics
      const summary = {
        total_pathways: decayData.length,
        high_urgency: decayData.filter(d => d.urgency === 'high').length,
        medium_urgency: decayData.filter(d => d.urgency === 'medium').length,
        low_urgency: decayData.filter(d => d.urgency === 'low').length,
        avg_current_strength: decayData.reduce((sum, d) => sum + d.current_strength, 0) / decayData.length || 0,
        avg_decay_rate: decayData.reduce((sum, d) => sum + d.decay_rate, 0) / decayData.length || 0,
        pathways_at_risk: decayData.filter(d => d.predicted_decay.days_7 < parseFloat(threshold)).length
      };

      const response = {
        data: paginatedData,
        summary,
        pagination: {
          page: req.pagination.page,
          limit: req.pagination.limit,
          total: decayData.length,
          has_more: offset + limit < decayData.length
        }
      };

      res.success(response, 'Memory decay data retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/decay/:id
 * @desc Get detailed decay information for a specific pathway
 */
router.get('/:id',
  validate([validationRules.uuid]),
  async (req, res, next) => {
    try {
      const { id } = req.params;
      const dbService = req.app.locals.dbService;

      // Get pathway details
      const pathway = await dbService.findById('knowledge.entities', id);
      if (!pathway || !['pathway', 'connection', 'memory_node'].includes(pathway.type)) {
        return res.error('PATHWAY_NOT_FOUND', 'Memory pathway not found', 404);
      }

      // Calculate detailed decay predictions
      const currentStrength = parseFloat(pathway.properties?.strength || 0.5);
      const decayRate = parseFloat(pathway.properties?.decay_rate || 0.01);
      const lastAccessed = new Date(pathway.properties?.last_accessed || pathway.updated_at);
      const now = new Date();
      
      const daysSinceLastAccess = (now - lastAccessed) / (1000 * 60 * 60 * 24);
      const currentPredictedStrength = currentStrength * Math.exp(-decayRate * daysSinceLastAccess);

      // Generate predictions for different time periods
      const predictions = {};
      const timePeriods = [1, 3, 7, 14, 30, 60, 90, 180, 365];
      
      timePeriods.forEach(days => {
        predictions[`days_${days}`] = Math.max(0, currentPredictedStrength * Math.exp(-decayRate * days));
      });

      // Get pathway usage history
      const usageHistory = await dbService.db.query(`
        SELECT 
          DATE(timestamp) as date,
          COUNT(*) as activations,
          AVG(CASE WHEN tags->>'action' = 'strengthen' THEN (tags->>'boost_factor')::float ELSE 1 END) as avg_boost
        FROM analytics.user_activity
        WHERE resource_id = $1 
          AND activity_type IN ('pathway_access', 'pathway_strengthen')
          AND timestamp > NOW() - INTERVAL '90 days'
        GROUP BY DATE(timestamp)
        ORDER BY date DESC
        LIMIT 30
      `, [id]);

      // Calculate decay velocity (rate of strength loss)
      const decayVelocity = -decayRate * currentPredictedStrength;
      const halfLifeDays = Math.log(2) / decayRate;

      // Determine intervention recommendations
      const recommendations = [];
      if (predictions.days_7 < 0.3) {
        recommendations.push({
          priority: 'high',
          action: 'immediate_strengthen',
          reason: 'Critical strength loss predicted within 7 days'
        });
      }
      if (predictions.days_30 < 0.5) {
        recommendations.push({
          priority: 'medium',
          action: 'schedule_review',
          reason: 'Strength will drop below 50% within 30 days'
        });
      }
      if (daysSinceLastAccess > 14) {
        recommendations.push({
          priority: 'low',
          action: 'increase_usage',
          reason: 'Pathway has not been accessed recently'
        });
      }

      const pathwayDetails = {
        pathway: {
          id: pathway.id,
          name: pathway.name,
          type: pathway.type,
          description: pathway.description
        },
        current_state: {
          strength: currentStrength,
          predicted_current_strength: currentPredictedStrength,
          decay_rate: decayRate,
          last_accessed: lastAccessed,
          days_since_access: Math.floor(daysSinceLastAccess),
          decay_velocity: decayVelocity,
          half_life_days: halfLifeDays
        },
        predictions,
        usage_history: usageHistory.rows,
        recommendations,
        urgency: predictions.days_7 < 0.3 ? 'high' :
                predictions.days_30 < 0.5 ? 'medium' : 'low'
      };

      res.success(pathwayDetails, 'Pathway decay details retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/decay/strengthen
 * @desc Strengthen multiple pathways to prevent decay
 */
router.post('/strengthen',
  validate([
    body('pathway_ids').isArray({ min: 1 }).withMessage('Pathway IDs array is required'),
    body('pathway_ids.*').isUUID().withMessage('Each pathway ID must be a valid UUID'),
    body('boost_factor').optional().isFloat({ min: 1.0, max: 2.0 }).withMessage('Boost factor must be between 1.0 and 2.0'),
    body('reason').optional().isString().withMessage('Reason must be a string')
  ]),
  async (req, res, next) => {
    try {
      const { pathway_ids, boost_factor = 1.2, reason = 'manual_strengthen' } = req.body;
      const dbService = req.app.locals.dbService;

      const results = await dbService.strengthenPathways(pathway_ids, boost_factor, reason);

      // Log the strengthening action for analytics
      for (const pathway of results) {
        await dbService.create('analytics.user_activity', {
          user_id: req.user?.id || null, // If authentication is implemented
          activity_type: 'pathway_strengthen',
          resource_type: 'pathway',
          resource_id: pathway.id,
          properties: JSON.stringify({
            boost_factor,
            reason,
            new_strength: pathway.new_strength,
            timestamp: new Date().toISOString()
          })
        });
      }

      // Emit WebSocket events for real-time updates
      if (req.app.locals.io) {
        results.forEach(pathway => {
          req.app.locals.io.emit('decay_update', {
            pathway_id: pathway.id,
            action: 'strengthened',
            new_strength: parseFloat(pathway.new_strength),
            boost_factor,
            reason
          });
        });
      }

      const response = {
        strengthened_pathways: results.length,
        pathways: results,
        boost_factor,
        reason
      };

      res.success(response, 'Pathways strengthened successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/decay/alerts
 * @desc Get active decay alerts for pathways at risk
 */
router.get('/alerts',
  validate([
    query('severity').optional().isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity level'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ]),
  async (req, res, next) => {
    try {
      const { severity, limit = 50 } = req.query;
      const dbService = req.app.locals.dbService;

      // Get pathways at risk
      const decayData = await dbService.getMemoryDecayData({ urgency_threshold: 0.5 });
      
      // Create alerts based on urgency and predicted decay
      const alerts = decayData
        .filter(pathway => {
          if (severity) {
            const severityMap = { low: 'low', medium: 'medium', high: 'high' };
            return pathway.urgency === severityMap[severity];
          }
          return true;
        })
        .map(pathway => {
          const daysUntilCritical = Math.ceil(
            Math.log(0.1 / pathway.current_strength) / -pathway.decay_rate
          );

          return {
            id: `decay-${pathway.pathway_id}`,
            pathway_id: pathway.pathway_id,
            pathway_name: pathway.pathway_name,
            type: 'memory_decay',
            severity: pathway.urgency,
            message: `Memory pathway "${pathway.pathway_name}" is experiencing ${pathway.urgency} decay`,
            details: {
              current_strength: pathway.current_strength,
              predicted_strength_7d: pathway.predicted_decay.days_7,
              predicted_strength_30d: pathway.predicted_decay.days_30,
              days_until_critical: daysUntilCritical > 0 ? daysUntilCritical : 0,
              last_accessed: pathway.last_accessed
            },
            recommended_actions: [
              {
                action: 'strengthen',
                description: 'Manually strengthen this pathway',
                urgency: pathway.urgency
              },
              {
                action: 'review',
                description: 'Review and interact with related content',
                urgency: 'medium'
              }
            ],
            created_at: new Date().toISOString(),
            expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // 7 days
          };
        })
        .sort((a, b) => {
          const severityOrder = { high: 3, medium: 2, low: 1 };
          return severityOrder[b.severity] - severityOrder[a.severity];
        })
        .slice(0, limit);

      const alertSummary = {
        total_alerts: alerts.length,
        high_severity: alerts.filter(a => a.severity === 'high').length,
        medium_severity: alerts.filter(a => a.severity === 'medium').length,
        low_severity: alerts.filter(a => a.severity === 'low').length,
        most_critical: alerts[0] || null
      };

      const response = {
        alerts,
        summary: alertSummary
      };

      res.success(response, 'Decay alerts retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route GET /api/ui/decay/trends
 * @desc Get decay trends and historical data
 */
router.get('/trends',
  validate([
    query('period').optional().isIn(['7d', '30d', '90d', '1y']).withMessage('Invalid period'),
    query('pathway_type').optional().isString(),
    query('granularity').optional().isIn(['daily', 'weekly', 'monthly']).withMessage('Invalid granularity')
  ]),
  async (req, res, next) => {
    try {
      const { period = '30d', pathway_type, granularity = 'daily' } = req.query;
      const dbService = req.app.locals.dbService;

      // Convert period to days
      const periodDays = {
        '7d': 7,
        '30d': 30,
        '90d': 90,
        '1y': 365
      }[period] || 30;

      // Determine date truncation based on granularity
      const dateTrunc = {
        'daily': 'day',
        'weekly': 'week',
        'monthly': 'month'
      }[granularity] || 'day';

      // Get historical strengthening activities
      let strengtheningQuery = `
        SELECT 
          DATE_TRUNC($1, timestamp) as period,
          COUNT(*) as strengthening_events,
          AVG((properties->>'boost_factor')::float) as avg_boost_factor,
          COUNT(DISTINCT resource_id) as unique_pathways
        FROM analytics.user_activity
        WHERE activity_type = 'pathway_strengthen'
          AND timestamp > NOW() - INTERVAL '${periodDays} days'
      `;
      const queryParams = [dateTrunc];

      if (pathway_type) {
        strengtheningQuery += ` AND properties->>'pathway_type' = $${queryParams.length + 1}`;
        queryParams.push(pathway_type);
      }

      strengtheningQuery += ` GROUP BY DATE_TRUNC($1, timestamp) ORDER BY period`;

      const strengtheningTrends = await dbService.db.query(strengtheningQuery, queryParams);

      // Get current decay distribution
      const decayDistribution = await dbService.db.query(`
        SELECT 
          CASE 
            WHEN COALESCE((properties->>'strength')::float, 0.5) >= 0.8 THEN 'strong'
            WHEN COALESCE((properties->>'strength')::float, 0.5) >= 0.6 THEN 'moderate'
            WHEN COALESCE((properties->>'strength')::float, 0.5) >= 0.4 THEN 'weak'
            ELSE 'critical'
          END as strength_category,
          COUNT(*) as count,
          type as pathway_type
        FROM knowledge.entities
        WHERE type IN ('pathway', 'connection', 'memory_node')
        GROUP BY strength_category, type
        ORDER BY type, strength_category
      `);

      // Calculate trend metrics
      const trends = {
        period,
        granularity,
        strengthening_activity: strengtheningTrends.rows.map(row => ({
          date: row.period,
          events: parseInt(row.strengthening_events),
          avg_boost: parseFloat(row.avg_boost_factor) || 0,
          pathways_affected: parseInt(row.unique_pathways)
        })),
        decay_distribution: decayDistribution.rows.reduce((acc, row) => {
          if (!acc[row.pathway_type]) {
            acc[row.pathway_type] = {};
          }
          acc[row.pathway_type][row.strength_category] = parseInt(row.count);
          return acc;
        }, {}),
        summary: {
          total_events: strengtheningTrends.rows.reduce((sum, row) => sum + parseInt(row.strengthening_events), 0),
          avg_daily_events: strengtheningTrends.rows.length > 0 
            ? strengtheningTrends.rows.reduce((sum, row) => sum + parseInt(row.strengthening_events), 0) / strengtheningTrends.rows.length 
            : 0,
          most_active_day: strengtheningTrends.rows.reduce((max, row) => 
            parseInt(row.strengthening_events) > (max?.strengthening_events || 0) ? row : max, null)
        }
      };

      res.success(trends, 'Decay trends retrieved successfully');
    } catch (error) {
      next(error);
    }
  }
);

/**
 * @route POST /api/ui/decay/simulate
 * @desc Simulate decay scenarios for planning
 */
router.post('/simulate',
  validate([
    body('pathway_ids').optional().isArray().withMessage('Pathway IDs must be an array'),
    body('scenarios').isArray({ min: 1 }).withMessage('Scenarios array is required'),
    body('scenarios.*.name').notEmpty().withMessage('Scenario name is required'),
    body('scenarios.*.parameters').isObject().withMessage('Scenario parameters must be an object')
  ]),
  async (req, res, next) => {
    try {
      const { pathway_ids, scenarios } = req.body;
      const dbService = req.app.locals.dbService;

      // Get pathways to simulate
      let pathways;
      if (pathway_ids && pathway_ids.length > 0) {
        const query = `
          SELECT id, name, type, properties
          FROM knowledge.entities
          WHERE id = ANY($1) AND type IN ('pathway', 'connection', 'memory_node')
        `;
        const result = await dbService.db.query(query, [pathway_ids]);
        pathways = result.rows;
      } else {
        // Get a sample of pathways for simulation
        const result = await dbService.db.query(`
          SELECT id, name, type, properties
          FROM knowledge.entities
          WHERE type IN ('pathway', 'connection', 'memory_node')
          ORDER BY RANDOM()
          LIMIT 20
        `);
        pathways = result.rows;
      }

      const simulationResults = scenarios.map(scenario => {
        const { name, parameters } = scenario;
        const {
          time_period_days = 30,
          decay_rate_multiplier = 1.0,
          strengthening_frequency = 0, // days between strengthening
          strengthening_boost = 1.2
        } = parameters;

        const pathwayResults = pathways.map(pathway => {
          const initialStrength = parseFloat(pathway.properties?.strength || 0.5);
          const baseDecayRate = parseFloat(pathway.properties?.decay_rate || 0.01);
          const adjustedDecayRate = baseDecayRate * decay_rate_multiplier;

          let currentStrength = initialStrength;
          const strengtheningDays = strengthening_frequency > 0 
            ? Array.from({ length: Math.floor(time_period_days / strengthening_frequency) }, (_, i) => (i + 1) * strengthening_frequency)
            : [];

          // Simulate day by day
          const dailyStrengths = [];
          for (let day = 0; day <= time_period_days; day++) {
            if (strengtheningDays.includes(day)) {
              currentStrength = Math.min(1.0, currentStrength * strengthening_boost);
            }
            
            currentStrength *= Math.exp(-adjustedDecayRate);
            dailyStrengths.push({
              day,
              strength: Math.max(0, currentStrength)
            });
          }

          return {
            pathway_id: pathway.id,
            pathway_name: pathway.name,
            initial_strength: initialStrength,
            final_strength: currentStrength,
            strength_change: currentStrength - initialStrength,
            daily_strengths: dailyStrengths,
            strengthening_events: strengtheningDays.length
          };
        });

        const scenarioSummary = {
          avg_final_strength: pathwayResults.reduce((sum, p) => sum + p.final_strength, 0) / pathwayResults.length,
          pathways_below_threshold: pathwayResults.filter(p => p.final_strength < 0.3).length,
          total_strengthening_events: pathwayResults.reduce((sum, p) => sum + p.strengthening_events, 0)
        };

        return {
          scenario_name: name,
          parameters,
          pathways: pathwayResults,
          summary: scenarioSummary
        };
      });

      const response = {
        simulation_date: new Date().toISOString(),
        pathways_simulated: pathways.length,
        scenarios: simulationResults,
        recommendations: simulationResults.map(scenario => ({
          scenario: scenario.scenario_name,
          effectiveness: scenario.summary.avg_final_strength,
          risk_level: scenario.summary.pathways_below_threshold > pathways.length * 0.3 ? 'high' : 
                     scenario.summary.pathways_below_threshold > pathways.length * 0.1 ? 'medium' : 'low'
        }))
      };

      res.success(response, 'Decay simulation completed successfully');
    } catch (error) {
      next(error);
    }
  }
);

module.exports = router;