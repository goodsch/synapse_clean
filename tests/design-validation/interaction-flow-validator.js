/**
 * Interaction Flow Validator for Synapse UI Components
 * 
 * @description Validates user interaction flows, state transitions,
 * and cross-module navigation patterns for optimal user experience
 */

class InteractionFlowValidator {
  constructor() {
    this.flowDefinitions = [];
    this.validationResults = [];
    this.stateTransitions = new Map();
    this.interactionPatterns = new Map();
  }

  /**
   * Define core interaction flows for validation
   * @returns {Array} Array of flow definitions
   */
  defineInteractionFlows() {
    return [
      {
        id: 'cortex_content_ingestion_flow',
        module: 'cortex',
        name: 'Content Ingestion and Processing Flow',
        description: 'Complete workflow from upload to taxonomy placement',
        states: [
          'upload_init',
          'file_validation',
          'processing_queue',
          'content_analysis',
          'taxonomy_suggestion',
          'user_review',
          'taxonomy_placement',
          'completion_notification'
        ],
        transitions: [
          { from: 'upload_init', to: 'file_validation', trigger: 'file_selected' },
          { from: 'file_validation', to: 'processing_queue', trigger: 'validation_passed' },
          { from: 'file_validation', to: 'upload_init', trigger: 'validation_failed' },
          { from: 'processing_queue', to: 'content_analysis', trigger: 'processing_started' },
          { from: 'content_analysis', to: 'taxonomy_suggestion', trigger: 'analysis_completed' },
          { from: 'taxonomy_suggestion', to: 'user_review', trigger: 'suggestions_generated' },
          { from: 'user_review', to: 'taxonomy_placement', trigger: 'user_approved' },
          { from: 'user_review', to: 'taxonomy_suggestion', trigger: 'user_modified' },
          { from: 'taxonomy_placement', to: 'completion_notification', trigger: 'placement_confirmed' }
        ],
        userActions: [
          'select_file',
          'confirm_upload',
          'review_suggestions',
          'modify_placement',
          'approve_placement',
          'view_result'
        ],
        validationCriteria: {
          maxFlowDuration: 120000, // 2 minutes
          maxStateTransitionTime: 10000, // 10 seconds
          requiredFeedback: ['progress_indication', 'error_handling', 'success_confirmation'],
          accessibilityRequirements: ['keyboard_navigation', 'screen_reader_support', 'focus_management']
        }
      },

      {
        id: 'cortex_taxonomy_navigation_flow',
        module: 'cortex',
        name: 'Hierarchical Taxonomy Navigation Flow',
        description: 'Navigation through multi-level taxonomy structure',
        states: [
          'root_view',
          'category_selected',
          'subcategory_drill_down',
          'content_preview',
          'content_detail',
          'breadcrumb_navigation'
        ],
        transitions: [
          { from: 'root_view', to: 'category_selected', trigger: 'category_clicked' },
          { from: 'category_selected', to: 'subcategory_drill_down', trigger: 'expand_category' },
          { from: 'subcategory_drill_down', to: 'content_preview', trigger: 'item_hovered' },
          { from: 'content_preview', to: 'content_detail', trigger: 'item_clicked' },
          { from: 'content_detail', to: 'breadcrumb_navigation', trigger: 'breadcrumb_clicked' },
          { from: 'breadcrumb_navigation', to: 'category_selected', trigger: 'parent_selected' }
        ],
        userActions: [
          'expand_node',
          'collapse_node',
          'navigate_breadcrumb',
          'preview_content',
          'select_content',
          'search_within_branch'
        ],
        validationCriteria: {
          maxFlowDuration: 60000, // 1 minute
          maxStateTransitionTime: 2000, // 2 seconds
          requiredFeedback: ['visual_hierarchy', 'current_location', 'available_actions'],
          accessibilityRequirements: ['tree_navigation', 'aria_expanded', 'keyboard_arrows']
        }
      },

      {
        id: 'neurogarden_reading_flow',
        module: 'neurogarden',
        name: 'Document Reading and Annotation Flow',
        description: 'Complete reading experience with AI assistance',
        states: [
          'document_loading',
          'reading_interface',
          'text_selection',
          'annotation_creation',
          'ai_assistance_request',
          'ai_response_review',
          'note_integration',
          'reading_progress_save'
        ],
        transitions: [
          { from: 'document_loading', to: 'reading_interface', trigger: 'document_ready' },
          { from: 'reading_interface', to: 'text_selection', trigger: 'text_highlighted' },
          { from: 'text_selection', to: 'annotation_creation', trigger: 'annotation_initiated' },
          { from: 'annotation_creation', to: 'ai_assistance_request', trigger: 'ai_help_requested' },
          { from: 'ai_assistance_request', to: 'ai_response_review', trigger: 'ai_response_received' },
          { from: 'ai_response_review', to: 'note_integration', trigger: 'response_accepted' },
          { from: 'note_integration', to: 'reading_progress_save', trigger: 'note_saved' },
          { from: 'reading_progress_save', to: 'reading_interface', trigger: 'continue_reading' }
        ],
        userActions: [
          'scroll_document',
          'highlight_text',
          'create_annotation',
          'request_ai_help',
          'review_suggestions',
          'save_note',
          'navigate_document'
        ],
        validationCriteria: {
          maxFlowDuration: 300000, // 5 minutes
          maxStateTransitionTime: 5000, // 5 seconds
          requiredFeedback: ['reading_progress', 'annotation_indicators', 'ai_status'],
          accessibilityRequirements: ['reading_order', 'text_scaling', 'high_contrast']
        }
      },

      {
        id: 'cross_module_integration_flow',
        module: 'integration',
        name: 'Cross-Module Content Integration Flow',
        description: 'Seamless workflow across Cortex and NeuroGarden',
        states: [
          'cortex_content_selection',
          'module_transition',
          'neurogarden_loading',
          'reading_session_start',
          'annotation_creation',
          'knowledge_integration',
          'taxonomy_update',
          'workflow_completion'
        ],
        transitions: [
          { from: 'cortex_content_selection', to: 'module_transition', trigger: 'open_in_reader' },
          { from: 'module_transition', to: 'neurogarden_loading', trigger: 'reader_initiated' },
          { from: 'neurogarden_loading', to: 'reading_session_start', trigger: 'reader_ready' },
          { from: 'reading_session_start', to: 'annotation_creation', trigger: 'annotation_started' },
          { from: 'annotation_creation', to: 'knowledge_integration', trigger: 'knowledge_linked' },
          { from: 'knowledge_integration', to: 'taxonomy_update', trigger: 'taxonomy_enhanced' },
          { from: 'taxonomy_update', to: 'workflow_completion', trigger: 'changes_saved' }
        ],
        userActions: [
          'select_content_cortex',
          'open_in_reader',
          'create_annotations',
          'link_knowledge',
          'update_taxonomy',
          'save_changes'
        ],
        validationCriteria: {
          maxFlowDuration: 600000, // 10 minutes
          maxStateTransitionTime: 8000, // 8 seconds
          requiredFeedback: ['module_context', 'transition_status', 'sync_indicators'],
          accessibilityRequirements: ['context_preservation', 'focus_transfer', 'state_announcement']
        }
      },

      {
        id: 'dashboard_monitoring_flow',
        module: 'dashboard',
        name: 'Real-time Monitoring and Response Flow',
        description: 'Monitoring system status with alert handling',
        states: [
          'dashboard_overview',
          'metric_monitoring',
          'alert_detection',
          'alert_investigation',
          'action_selection',
          'action_execution',
          'result_verification',
          'status_update'
        ],
        transitions: [
          { from: 'dashboard_overview', to: 'metric_monitoring', trigger: 'metrics_focused' },
          { from: 'metric_monitoring', to: 'alert_detection', trigger: 'threshold_exceeded' },
          { from: 'alert_detection', to: 'alert_investigation', trigger: 'alert_clicked' },
          { from: 'alert_investigation', to: 'action_selection', trigger: 'action_needed' },
          { from: 'action_selection', to: 'action_execution', trigger: 'action_initiated' },
          { from: 'action_execution', to: 'result_verification', trigger: 'action_completed' },
          { from: 'result_verification', to: 'status_update', trigger: 'verification_done' },
          { from: 'status_update', to: 'dashboard_overview', trigger: 'status_updated' }
        ],
        userActions: [
          'view_metrics',
          'acknowledge_alert',
          'investigate_issue',
          'select_action',
          'execute_action',
          'verify_result',
          'update_status'
        ],
        validationCriteria: {
          maxFlowDuration: 180000, // 3 minutes
          maxStateTransitionTime: 3000, // 3 seconds
          requiredFeedback: ['real_time_updates', 'alert_notifications', 'action_confirmations'],
          accessibilityRequirements: ['live_regions', 'alert_announcements', 'keyboard_shortcuts']
        }
      }
    ];
  }

  /**
   * Validate interaction flow against defined criteria
   * @param {Object} flowDefinition - Flow to validate
   * @param {Object} simulationData - Simulated user interaction data
   * @returns {Promise<Object>} Validation results
   */
  async validateInteractionFlow(flowDefinition, simulationData = {}) {
    const validationId = `flow_${flowDefinition.id}_${Date.now()}`;
    const startTime = performance.now();

    console.log(`Validating interaction flow: ${flowDefinition.name}`);

    const result = {
      validationId,
      flowId: flowDefinition.id,
      flowName: flowDefinition.name,
      module: flowDefinition.module,
      startTime: new Date().toISOString(),
      status: 'in_progress',
      validations: {
        stateTransitions: {},
        userActions: {},
        timingRequirements: {},
        feedbackMechanisms: {},
        accessibilityCompliance: {}
      },
      issues: [],
      recommendations: [],
      score: 0
    };

    try {
      // Validate state transitions
      result.validations.stateTransitions = await this.validateStateTransitions(
        flowDefinition.states,
        flowDefinition.transitions,
        simulationData.stateData
      );

      // Validate user actions
      result.validations.userActions = await this.validateUserActions(
        flowDefinition.userActions,
        simulationData.actionData
      );

      // Validate timing requirements
      result.validations.timingRequirements = await this.validateTimingRequirements(
        flowDefinition.validationCriteria,
        simulationData.timingData
      );

      // Validate feedback mechanisms
      result.validations.feedbackMechanisms = await this.validateFeedbackMechanisms(
        flowDefinition.validationCriteria.requiredFeedback,
        simulationData.feedbackData
      );

      // Validate accessibility compliance
      result.validations.accessibilityCompliance = await this.validateAccessibilityCompliance(
        flowDefinition.validationCriteria.accessibilityRequirements,
        simulationData.accessibilityData
      );

      // Calculate overall score
      result.score = this.calculateFlowScore(result.validations);
      result.status = result.score >= 80 ? 'passed' : 'failed';
      result.endTime = new Date().toISOString();
      result.duration = performance.now() - startTime;

      // Generate recommendations
      result.recommendations = this.generateFlowRecommendations(result);

      this.validationResults.push(result);
      return result;

    } catch (error) {
      console.error(`Flow validation failed: ${error.message}`);
      result.status = 'error';
      result.error = error.message;
      return result;
    }
  }

  /**
   * Validate state transitions within the flow
   * @param {Array} states - Defined states
   * @param {Array} transitions - Defined transitions
   * @param {Object} stateData - Simulation data for states
   * @returns {Promise<Object>} State transition validation results
   */
  async validateStateTransitions(states, transitions, stateData = {}) {
    const validation = {
      totalStates: states.length,
      totalTransitions: transitions.length,
      validTransitions: 0,
      invalidTransitions: [],
      orphanedStates: [],
      unreachableStates: [],
      circularDependencies: [],
      score: 0
    };

    // Check for valid state connections
    const stateConnections = new Map();
    states.forEach(state => stateConnections.set(state, { incoming: [], outgoing: [] }));

    transitions.forEach(transition => {
      if (states.includes(transition.from) && states.includes(transition.to)) {
        validation.validTransitions++;
        stateConnections.get(transition.from).outgoing.push(transition.to);
        stateConnections.get(transition.to).incoming.push(transition.from);
      } else {
        validation.invalidTransitions.push(transition);
      }
    });

    // Find orphaned states (no connections)
    stateConnections.forEach((connections, state) => {
      if (connections.incoming.length === 0 && connections.outgoing.length === 0) {
        validation.orphanedStates.push(state);
      }
    });

    // Find unreachable states (no incoming connections except start state)
    const startState = states[0]; // Assume first state is start
    stateConnections.forEach((connections, state) => {
      if (state !== startState && connections.incoming.length === 0) {
        validation.unreachableStates.push(state);
      }
    });

    // Check for circular dependencies
    validation.circularDependencies = this.detectCircularDependencies(transitions);

    // Calculate score
    const maxScore = 100;
    let penalties = 0;
    penalties += validation.invalidTransitions.length * 20;
    penalties += validation.orphanedStates.length * 15;
    penalties += validation.unreachableStates.length * 10;
    penalties += validation.circularDependencies.length * 25;

    validation.score = Math.max(0, maxScore - penalties);

    return validation;
  }

  /**
   * Detect circular dependencies in state transitions
   * @param {Array} transitions - State transitions
   * @returns {Array} Circular dependency chains
   */
  detectCircularDependencies(transitions) {
    const graph = new Map();
    const visited = new Set();
    const recursionStack = new Set();
    const cycles = [];

    // Build adjacency list
    transitions.forEach(transition => {
      if (!graph.has(transition.from)) {
        graph.set(transition.from, []);
      }
      graph.get(transition.from).push(transition.to);
    });

    // DFS to detect cycles
    const dfs = (node, path = []) => {
      if (recursionStack.has(node)) {
        const cycleStart = path.indexOf(node);
        cycles.push(path.slice(cycleStart).concat([node]));
        return;
      }

      if (visited.has(node)) return;

      visited.add(node);
      recursionStack.add(node);
      path.push(node);

      const neighbors = graph.get(node) || [];
      neighbors.forEach(neighbor => dfs(neighbor, [...path]));

      recursionStack.delete(node);
    };

    graph.forEach((_, node) => {
      if (!visited.has(node)) {
        dfs(node);
      }
    });

    return cycles;
  }

  /**
   * Validate user actions within the flow
   * @param {Array} userActions - Defined user actions
   * @param {Object} actionData - Simulation data for actions
   * @returns {Promise<Object>} User action validation results
   */
  async validateUserActions(userActions, actionData = {}) {
    const validation = {
      totalActions: userActions.length,
      implementedActions: 0,
      missingActions: [],
      actionAccessibility: {},
      actionFeedback: {},
      score: 0
    };

    // Simulate action implementation check
    userActions.forEach(action => {
      const isImplemented = actionData[action] !== undefined;
      if (isImplemented) {
        validation.implementedActions++;
        
        // Check accessibility for implemented actions
        validation.actionAccessibility[action] = this.validateActionAccessibility(
          action,
          actionData[action]
        );
        
        // Check feedback for implemented actions
        validation.actionFeedback[action] = this.validateActionFeedback(
          action,
          actionData[action]
        );
      } else {
        validation.missingActions.push(action);
      }
    });

    // Calculate score
    const implementationScore = (validation.implementedActions / validation.totalActions) * 60;
    const accessibilityScore = this.calculateAccessibilityScore(validation.actionAccessibility) * 0.25;
    const feedbackScore = this.calculateFeedbackScore(validation.actionFeedback) * 0.15;

    validation.score = implementationScore + accessibilityScore + feedbackScore;

    return validation;
  }

  validateActionAccessibility(action, actionData) {
    return {
      keyboardAccessible: actionData.keyboardSupport || false,
      screenReaderSupport: actionData.ariaLabels || false,
      focusManagement: actionData.focusHandling || false,
      colorIndependent: actionData.colorIndependent || false
    };
  }

  validateActionFeedback(action, actionData) {
    return {
      visualFeedback: actionData.visualStates || false,
      auditoryFeedback: actionData.soundFeedback || false,
      hapticFeedback: actionData.vibration || false,
      statusAnnouncement: actionData.ariaLive || false
    };
  }

  calculateAccessibilityScore(accessibilityData) {
    let totalChecks = 0;
    let passedChecks = 0;

    Object.values(accessibilityData).forEach(checks => {
      Object.values(checks).forEach(passed => {
        totalChecks++;
        if (passed) passedChecks++;
      });
    });

    return totalChecks > 0 ? (passedChecks / totalChecks) * 100 : 0;
  }

  calculateFeedbackScore(feedbackData) {
    let totalChecks = 0;
    let passedChecks = 0;

    Object.values(feedbackData).forEach(checks => {
      Object.values(checks).forEach(passed => {
        totalChecks++;
        if (passed) passedChecks++;
      });
    });

    return totalChecks > 0 ? (passedChecks / totalChecks) * 100 : 0;
  }

  /**
   * Validate timing requirements for the flow
   * @param {Object} criteria - Timing criteria
   * @param {Object} timingData - Actual timing data
   * @returns {Promise<Object>} Timing validation results
   */
  async validateTimingRequirements(criteria, timingData = {}) {
    const validation = {
      maxFlowDuration: {
        required: criteria.maxFlowDuration,
        actual: timingData.totalFlowTime || 0,
        passed: false
      },
      maxStateTransitionTime: {
        required: criteria.maxStateTransitionTime,
        actual: timingData.averageTransitionTime || 0,
        passed: false
      },
      performanceMetrics: {
        averageResponseTime: timingData.averageResponseTime || 0,
        timeToFirstInteraction: timingData.timeToFirstInteraction || 0,
        timeToCompletion: timingData.timeToCompletion || 0
      },
      score: 0
    };

    // Validate flow duration
    validation.maxFlowDuration.passed = 
      validation.maxFlowDuration.actual <= validation.maxFlowDuration.required;

    // Validate state transition time
    validation.maxStateTransitionTime.passed = 
      validation.maxStateTransitionTime.actual <= validation.maxStateTransitionTime.required;

    // Calculate score based on timing performance
    let score = 0;
    if (validation.maxFlowDuration.passed) score += 50;
    if (validation.maxStateTransitionTime.passed) score += 50;

    validation.score = score;

    return validation;
  }

  /**
   * Validate feedback mechanisms in the flow
   * @param {Array} requiredFeedback - Required feedback types
   * @param {Object} feedbackData - Actual feedback implementation
   * @returns {Promise<Object>} Feedback validation results
   */
  async validateFeedbackMechanisms(requiredFeedback, feedbackData = {}) {
    const validation = {
      requiredFeedback,
      implementedFeedback: [],
      missingFeedback: [],
      feedbackQuality: {},
      score: 0
    };

    requiredFeedback.forEach(feedbackType => {
      if (feedbackData[feedbackType]) {
        validation.implementedFeedback.push(feedbackType);
        validation.feedbackQuality[feedbackType] = this.assessFeedbackQuality(
          feedbackType,
          feedbackData[feedbackType]
        );
      } else {
        validation.missingFeedback.push(feedbackType);
      }
    });

    // Calculate score
    const implementationRate = validation.implementedFeedback.length / requiredFeedback.length;
    const qualityScore = this.calculateAverageFeedbackQuality(validation.feedbackQuality);
    
    validation.score = (implementationRate * 60) + (qualityScore * 0.4);

    return validation;
  }

  assessFeedbackQuality(feedbackType, implementation) {
    // Mock quality assessment based on feedback type
    const qualityFactors = {
      clarity: implementation.clarity || 0,
      timeliness: implementation.timeliness || 0,
      relevance: implementation.relevance || 0,
      accessibility: implementation.accessibility || 0
    };

    const averageQuality = Object.values(qualityFactors)
      .reduce((sum, val) => sum + val, 0) / Object.keys(qualityFactors).length;

    return {
      factors: qualityFactors,
      overall: averageQuality
    };
  }

  calculateAverageFeedbackQuality(feedbackQuality) {
    const qualities = Object.values(feedbackQuality).map(q => q.overall);
    return qualities.length > 0 ? 
      qualities.reduce((sum, val) => sum + val, 0) / qualities.length : 0;
  }

  /**
   * Validate accessibility compliance for the flow
   * @param {Array} requirements - Accessibility requirements
   * @param {Object} accessibilityData - Actual accessibility implementation
   * @returns {Promise<Object>} Accessibility validation results
   */
  async validateAccessibilityCompliance(requirements, accessibilityData = {}) {
    const validation = {
      requirements,
      implementedRequirements: [],
      missingRequirements: [],
      complianceLevel: {},
      score: 0
    };

    requirements.forEach(requirement => {
      if (accessibilityData[requirement]) {
        validation.implementedRequirements.push(requirement);
        validation.complianceLevel[requirement] = this.assessAccessibilityCompliance(
          requirement,
          accessibilityData[requirement]
        );
      } else {
        validation.missingRequirements.push(requirement);
      }
    });

    // Calculate score
    const implementationRate = validation.implementedRequirements.length / requirements.length;
    const complianceScore = this.calculateAverageCompliance(validation.complianceLevel);
    
    validation.score = (implementationRate * 70) + (complianceScore * 0.3);

    return validation;
  }

  assessAccessibilityCompliance(requirement, implementation) {
    // Mock compliance assessment
    return {
      level: implementation.level || 'partial', // none, partial, full
      wcagCompliance: implementation.wcagCompliance || false,
      screenReaderSupport: implementation.screenReaderSupport || false,
      keyboardNavigation: implementation.keyboardNavigation || false,
      colorContrast: implementation.colorContrast || false
    };
  }

  calculateAverageCompliance(complianceLevel) {
    const scores = Object.values(complianceLevel).map(compliance => {
      let score = 0;
      if (compliance.level === 'full') score += 25;
      else if (compliance.level === 'partial') score += 15;
      
      if (compliance.wcagCompliance) score += 25;
      if (compliance.screenReaderSupport) score += 25;
      if (compliance.keyboardNavigation) score += 25;
      
      return score;
    });

    return scores.length > 0 ? 
      scores.reduce((sum, val) => sum + val, 0) / scores.length : 0;
  }

  /**
   * Calculate overall flow validation score
   * @param {Object} validations - All validation results
   * @returns {number} Overall score (0-100)
   */
  calculateFlowScore(validations) {
    const weights = {
      stateTransitions: 0.25,
      userActions: 0.25,
      timingRequirements: 0.2,
      feedbackMechanisms: 0.15,
      accessibilityCompliance: 0.15
    };

    let totalScore = 0;
    Object.entries(weights).forEach(([category, weight]) => {
      const categoryScore = validations[category]?.score || 0;
      totalScore += categoryScore * weight;
    });

    return Math.round(totalScore);
  }

  /**
   * Generate recommendations for flow improvements
   * @param {Object} validationResult - Complete validation result
   * @returns {Array} Array of recommendations
   */
  generateFlowRecommendations(validationResult) {
    const recommendations = [];

    // State transition recommendations
    const stateValidation = validationResult.validations.stateTransitions;
    if (stateValidation.score < 80) {
      if (stateValidation.invalidTransitions.length > 0) {
        recommendations.push({
          category: 'state_transitions',
          priority: 'high',
          issue: 'Invalid state transitions detected',
          recommendation: 'Review and fix state transition definitions',
          impact: 'Prevents proper flow execution'
        });
      }
      
      if (stateValidation.orphanedStates.length > 0) {
        recommendations.push({
          category: 'state_transitions',
          priority: 'medium',
          issue: 'Orphaned states found',
          recommendation: 'Connect orphaned states or remove if unnecessary',
          impact: 'Improves flow completeness'
        });
      }
    }

    // User action recommendations
    const actionValidation = validationResult.validations.userActions;
    if (actionValidation.score < 80) {
      if (actionValidation.missingActions.length > 0) {
        recommendations.push({
          category: 'user_actions',
          priority: 'high',
          issue: 'Missing user action implementations',
          recommendation: 'Implement missing user actions: ' + actionValidation.missingActions.join(', '),
          impact: 'Enables complete user workflow'
        });
      }
    }

    // Timing recommendations
    const timingValidation = validationResult.validations.timingRequirements;
    if (timingValidation.score < 80) {
      recommendations.push({
        category: 'performance',
        priority: 'medium',
        issue: 'Flow timing requirements not met',
        recommendation: 'Optimize performance to meet timing criteria',
        impact: 'Improves user experience and task completion'
      });
    }

    // Accessibility recommendations
    const accessibilityValidation = validationResult.validations.accessibilityCompliance;
    if (accessibilityValidation.score < 90) {
      recommendations.push({
        category: 'accessibility',
        priority: 'high',
        issue: 'Accessibility compliance gaps',
        recommendation: 'Address missing accessibility requirements',
        impact: 'Ensures inclusive user experience'
      });
    }

    return recommendations;
  }

  /**
   * Run validation for all defined flows
   * @param {Object} simulationDataSet - Simulation data for all flows
   * @returns {Promise<Object>} Comprehensive validation report
   */
  async validateAllFlows(simulationDataSet = {}) {
    const flows = this.defineInteractionFlows();
    const validationPromises = flows.map(flow => 
      this.validateInteractionFlow(flow, simulationDataSet[flow.id] || {})
    );

    const results = await Promise.all(validationPromises);

    return {
      summary: {
        totalFlows: flows.length,
        passedFlows: results.filter(r => r.status === 'passed').length,
        failedFlows: results.filter(r => r.status === 'failed').length,
        averageScore: results.reduce((sum, r) => sum + r.score, 0) / results.length,
        criticalIssues: this.extractCriticalIssues(results)
      },
      moduleBreakdown: this.analyzeByModule(results),
      flowResults: results,
      recommendations: this.generateGlobalRecommendations(results)
    };
  }

  extractCriticalIssues(results) {
    return results
      .flatMap(result => result.recommendations || [])
      .filter(rec => rec.priority === 'high')
      .slice(0, 10);
  }

  analyzeByModule(results) {
    const moduleStats = {};
    
    results.forEach(result => {
      if (!moduleStats[result.module]) {
        moduleStats[result.module] = {
          totalFlows: 0,
          passedFlows: 0,
          averageScore: 0,
          scores: []
        };
      }
      
      moduleStats[result.module].totalFlows++;
      if (result.status === 'passed') {
        moduleStats[result.module].passedFlows++;
      }
      moduleStats[result.module].scores.push(result.score);
    });

    // Calculate averages
    Object.values(moduleStats).forEach(stats => {
      stats.averageScore = stats.scores.reduce((sum, score) => sum + score, 0) / stats.scores.length;
      stats.passRate = (stats.passedFlows / stats.totalFlows) * 100;
    });

    return moduleStats;
  }

  generateGlobalRecommendations(results) {
    const allRecommendations = results.flatMap(result => result.recommendations || []);
    const categoryCounts = {};
    
    allRecommendations.forEach(rec => {
      categoryCounts[rec.category] = (categoryCounts[rec.category] || 0) + 1;
    });

    return Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([category, count]) => ({
        category,
        frequency: count,
        priority: count > 3 ? 'high' : count > 1 ? 'medium' : 'low'
      }));
  }
}

module.exports = InteractionFlowValidator;