/**
 * Synapse Workflow Orchestrator
 * Advanced workflow automation with state machines, event handling, and multi-agent coordination
 * Implements reliable, maintainable workflows with 99.9% reliability target
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs').promises;
const path = require('path');
const winston = require('winston');

// Import workflow components
const StateMachine = require('./state-machine');
const WorkflowEngine = require('./workflow-engine');
const EventBus = require('./event-bus');
const TransactionManager = require('./transaction-manager');
const ErrorHandler = require('./error-handler');

/**
 * Main Workflow Orchestrator Class
 * Coordinates complex multi-step processes with reliability and observability
 */
class WorkflowOrchestrator extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.orchestratorId = uuidv4();
        this.config = {
            basePath: options.basePath || process.cwd(),
            maxConcurrentWorkflows: options.maxConcurrentWorkflows || 50,
            defaultTimeout: options.defaultTimeout || 300000, // 5 minutes
            retryLimit: options.retryLimit || 3,
            checkpointInterval: options.checkpointInterval || 30000, // 30 seconds
            persistence: {
                enabled: options.persistence?.enabled !== false,
                path: options.persistence?.path || 'data/workflows',
                backupInterval: options.persistence?.backupInterval || 300000 // 5 minutes
            },
            monitoring: {
                enabled: options.monitoring?.enabled !== false,
                metricsInterval: options.monitoring?.metricsInterval || 60000, // 1 minute
                alertThresholds: {
                    errorRate: options.monitoring?.alertThresholds?.errorRate || 0.05, // 5%
                    avgExecutionTime: options.monitoring?.alertThresholds?.avgExecutionTime || 300000, // 5 minutes
                    memoryUsage: options.monitoring?.alertThresholds?.memoryUsage || 0.8 // 80%
                }
            },
            ...options
        };

        // Core components
        this.stateMachine = null;
        this.workflowEngine = null;
        this.eventBus = null;
        this.transactionManager = null;
        this.errorHandler = null;

        // Runtime state
        this.activeWorkflows = new Map();
        this.workflowDefinitions = new Map();
        this.eventListeners = new Map();
        this.metrics = {
            totalWorkflows: 0,
            completedWorkflows: 0,
            failedWorkflows: 0,
            avgExecutionTime: 0,
            errorRate: 0,
            throughput: 0,
            lastReset: Date.now()
        };

        this.isRunning = false;
        this.logger = this.createLogger();
        
        // Performance tracking
        this.performanceTracker = {
            executionTimes: [],
            memoryUsage: [],
            cpuUsage: [],
            lastCleanup: Date.now()
        };

        // Auto-initialization
        this.initialize();
    }

    /**
     * Initialize the orchestrator
     */
    async initialize() {
        try {
            this.logger.info('🚀 Initializing Workflow Orchestrator', {
                orchestratorId: this.orchestratorId,
                config: this.config
            });

            await this.createDirectories();
            await this.initializeComponents();
            await this.loadWorkflowDefinitions();
            await this.setupMonitoring();
            await this.restorePersistedState();

            this.isRunning = true;
            this.logger.info('✅ Workflow Orchestrator initialized successfully');
            
            this.emit('orchestratorReady', { orchestratorId: this.orchestratorId });

        } catch (error) {
            this.logger.error('❌ Failed to initialize Workflow Orchestrator', {
                error: error.message,
                stack: error.stack
            });
            throw error;
        }
    }

    /**
     * Create necessary directories
     */
    async createDirectories() {
        const dirs = [
            this.config.persistence.path,
            path.join(this.config.persistence.path, 'definitions'),
            path.join(this.config.persistence.path, 'instances'),
            path.join(this.config.persistence.path, 'checkpoints'),
            path.join(this.config.persistence.path, 'backups'),
            'logs/workflows'
        ];

        for (const dir of dirs) {
            const fullPath = path.join(this.config.basePath, dir);
            try {
                await fs.mkdir(fullPath, { recursive: true });
            } catch (error) {
                if (error.code !== 'EEXIST') {
                    throw error;
                }
            }
        }
    }

    /**
     * Initialize core components
     */
    async initializeComponents() {
        // State Machine for workflow states
        this.stateMachine = new StateMachine({
            states: {
                'pending': {
                    transitions: ['running', 'cancelled']
                },
                'running': {
                    transitions: ['paused', 'completed', 'failed', 'cancelled']
                },
                'paused': {
                    transitions: ['running', 'cancelled']
                },
                'completed': {
                    transitions: []
                },
                'failed': {
                    transitions: ['running', 'cancelled']
                },
                'cancelled': {
                    transitions: []
                }
            },
            initialState: 'pending'
        });

        // Workflow Engine for execution
        this.workflowEngine = new WorkflowEngine({
            orchestrator: this,
            maxConcurrent: this.config.maxConcurrentWorkflows,
            defaultTimeout: this.config.defaultTimeout
        });

        // Event Bus for decoupled communication
        this.eventBus = new EventBus({
            retryPolicy: {
                maxRetries: this.config.retryLimit,
                backoffMultiplier: 2,
                initialDelay: 1000
            }
        });

        // Transaction Manager for consistency
        this.transactionManager = new TransactionManager({
            isolationLevel: 'READ_COMMITTED',
            timeout: this.config.defaultTimeout,
            maxRetries: this.config.retryLimit
        });

        // Error Handler for resilience
        this.errorHandler = new ErrorHandler({
            retryLimit: this.config.retryLimit,
            circuitBreaker: {
                failureThreshold: 5,
                resetTimeout: 60000
            },
            compensation: {
                enabled: true,
                timeout: this.config.defaultTimeout
            }
        });

        // Wire up event handlers
        this.setupEventHandlers();
    }

    /**
     * Setup event handlers between components
     */
    setupEventHandlers() {
        // Workflow Engine Events
        this.workflowEngine.on('workflowStarted', (event) => {
            this.handleWorkflowStarted(event);
        });

        this.workflowEngine.on('workflowCompleted', (event) => {
            this.handleWorkflowCompleted(event);
        });

        this.workflowEngine.on('workflowFailed', (event) => {
            this.handleWorkflowFailed(event);
        });

        this.workflowEngine.on('stepCompleted', (event) => {
            this.handleStepCompleted(event);
        });

        // Event Bus Events
        this.eventBus.on('eventProcessed', (event) => {
            this.logger.debug('Event processed', event);
        });

        this.eventBus.on('eventFailed', (event) => {
            this.logger.error('Event processing failed', event);
        });

        // Error Handler Events
        this.errorHandler.on('errorResolved', (event) => {
            this.logger.info('Error resolved through automatic recovery', event);
        });

        this.errorHandler.on('compensationTriggered', (event) => {
            this.logger.warn('Compensation workflow triggered', event);
        });

        // State Machine Events
        this.stateMachine.on('stateTransition', (event) => {
            this.handleStateTransition(event);
        });
    }

    /**
     * Load workflow definitions from files
     */
    async loadWorkflowDefinitions() {
        const definitionsPath = path.join(this.config.basePath, this.config.persistence.path, 'definitions');
        
        try {
            const files = await fs.readdir(definitionsPath);
            
            for (const file of files) {
                if (file.endsWith('.json')) {
                    const filePath = path.join(definitionsPath, file);
                    const content = await fs.readFile(filePath, 'utf8');
                    const definition = JSON.parse(content);
                    
                    await this.registerWorkflow(definition);
                    this.logger.debug('Loaded workflow definition', { name: definition.name, file });
                }
            }

            // Load built-in SPARC workflow if not present
            if (!this.workflowDefinitions.has('sparc-pipeline')) {
                await this.createSPARCWorkflow();
            }

            // Load built-in Neural Processing workflow
            if (!this.workflowDefinitions.has('neural-processing')) {
                await this.createNeuralProcessingWorkflow();
            }

            this.logger.info('Loaded workflow definitions', {
                count: this.workflowDefinitions.size,
                definitions: Array.from(this.workflowDefinitions.keys())
            });

        } catch (error) {
            this.logger.error('Failed to load workflow definitions', {
                error: error.message,
                path: definitionsPath
            });
        }
    }

    /**
     * Create built-in SPARC workflow definition
     */
    async createSPARCWorkflow() {
        const sparcWorkflow = {
            name: 'sparc-pipeline',
            version: '1.0.0',
            description: 'Complete SPARC methodology workflow with multi-agent coordination',
            type: 'sequential',
            timeout: 3600000, // 1 hour
            retryPolicy: {
                maxRetries: 2,
                backoffMultiplier: 1.5
            },
            variables: {
                projectPath: '${input.projectPath}',
                requirements: '${input.requirements}',
                complexity: '${input.complexity || "medium"}',
                agentCount: '${input.agentCount || 8}'
            },
            steps: [
                {
                    id: 'specification',
                    name: 'Requirements Specification',
                    type: 'parallel-agent-task',
                    timeout: 900000, // 15 minutes
                    agents: [
                        { type: 'researcher', count: 2, capabilities: ['requirements-analysis', 'domain-research'] },
                        { type: 'business-analyst', count: 1, capabilities: ['stakeholder-analysis'] },
                        { type: 'domain-expert', count: 1, capabilities: ['best-practices'] }
                    ],
                    tasks: [
                        'analyze-requirements',
                        'research-domain',
                        'identify-patterns',
                        'validate-feasibility'
                    ],
                    successCriteria: {
                        completeness: 0.9,
                        clarity: 0.8,
                        feasibility: 0.85
                    },
                    outputs: ['requirements.md', 'domain-analysis.md', 'patterns.md'],
                    onError: 'retry'
                },
                {
                    id: 'pseudocode',
                    name: 'Algorithm Design',
                    type: 'parallel-agent-task',
                    dependsOn: ['specification'],
                    timeout: 600000, // 10 minutes
                    agents: [
                        { type: 'algorithm-designer', count: 2, capabilities: ['algorithm-design', 'complexity-analysis'] },
                        { type: 'data-structure-expert', count: 1, capabilities: ['data-modeling'] },
                        { type: 'performance-analyst', count: 1, capabilities: ['optimization'] }
                    ],
                    tasks: [
                        'design-core-algorithms',
                        'define-data-structures',
                        'analyze-complexity',
                        'optimize-performance'
                    ],
                    successCriteria: {
                        algorithmCompleteness: 0.95,
                        efficiencyScore: 0.8,
                        scalabilityScore: 0.85
                    },
                    outputs: ['algorithms.pseudo', 'data-structures.pseudo', 'complexity-analysis.md'],
                    onError: 'compensate'
                },
                {
                    id: 'architecture',
                    name: 'System Architecture',
                    type: 'hierarchical-agent-task',
                    dependsOn: ['pseudocode'],
                    timeout: 900000, // 15 minutes
                    agents: [
                        { type: 'system-architect', count: 1, role: 'coordinator', capabilities: ['system-design', 'scalability-design'] },
                        { type: 'component-designer', count: 2, capabilities: ['component-design', 'api-design'] },
                        { type: 'integration-specialist', count: 1, capabilities: ['integration-patterns'] },
                        { type: 'security-architect', count: 1, capabilities: ['security-design', 'threat-modeling'] }
                    ],
                    tasks: [
                        'design-system-architecture',
                        'define-components',
                        'plan-integrations',
                        'design-security'
                    ],
                    successCriteria: {
                        architectureCoherence: 0.9,
                        securityCompliance: 0.85,
                        scalabilityValidation: 0.8
                    },
                    outputs: ['system-architecture.md', 'components.md', 'security-architecture.md'],
                    onError: 'escalate'
                },
                {
                    id: 'refinement',
                    name: 'Test-Driven Development Setup',
                    type: 'mesh-agent-task',
                    dependsOn: ['architecture'],
                    timeout: 600000, // 10 minutes
                    agents: [
                        { type: 'test-architect', count: 1, capabilities: ['test-strategy', 'tdd-setup'] },
                        { type: 'qa-engineer', count: 2, capabilities: ['test-planning', 'automation-setup'] },
                        { type: 'performance-test-engineer', count: 1, capabilities: ['performance-testing'] }
                    ],
                    tasks: [
                        'define-test-strategy',
                        'create-test-cases',
                        'setup-automation',
                        'plan-performance-tests'
                    ],
                    successCriteria: {
                        testCoverageAdequacy: 0.9,
                        automationCompleteness: 0.85
                    },
                    outputs: ['test-strategy.md', 'test-cases.md', 'automation-config/'],
                    onError: 'retry'
                },
                {
                    id: 'implementation',
                    name: 'Core Implementation',
                    type: 'pipeline-agent-task',
                    dependsOn: ['refinement'],
                    timeout: 1800000, // 30 minutes
                    agents: [
                        { type: 'senior-developer', count: 2, capabilities: ['advanced-coding', 'tdd-implementation'] },
                        { type: 'backend-developer', count: 2, capabilities: ['backend-development', 'api-implementation'] },
                        { type: 'frontend-developer', count: 1, capabilities: ['frontend-development', 'ui-implementation'] },
                        { type: 'devops-engineer', count: 1, capabilities: ['infrastructure-code', 'deployment-automation'] }
                    ],
                    tasks: [
                        'implement-core-features',
                        'develop-api-layer',
                        'create-user-interface',
                        'setup-infrastructure',
                        'integrate-components'
                    ],
                    successCriteria: {
                        codeQuality: 0.85,
                        testCoverage: 0.9,
                        integrationSuccess: 0.95
                    },
                    outputs: ['src/', 'tests/', 'infrastructure/'],
                    onError: 'compensate'
                },
                {
                    id: 'testing',
                    name: 'Comprehensive Testing',
                    type: 'parallel-agent-task',
                    dependsOn: ['implementation'],
                    timeout: 900000, // 15 minutes
                    agents: [
                        { type: 'test-execution-engineer', count: 2, capabilities: ['automated-testing', 'regression-testing'] },
                        { type: 'performance-tester', count: 1, capabilities: ['performance-testing', 'load-testing'] },
                        { type: 'security-tester', count: 1, capabilities: ['security-testing', 'vulnerability-scanning'] },
                        { type: 'manual-tester', count: 1, capabilities: ['exploratory-testing', 'usability-testing'] }
                    ],
                    tasks: [
                        'execute-unit-tests',
                        'run-integration-tests',
                        'perform-performance-tests',
                        'conduct-security-tests',
                        'execute-user-acceptance-tests'
                    ],
                    successCriteria: {
                        testSuccessRate: 0.95,
                        performanceCompliance: 0.9,
                        securityClearance: 1.0,
                        userAcceptance: 0.85
                    },
                    outputs: ['test-results/', 'performance-results.json', 'security-report.md'],
                    onError: 'rollback'
                },
                {
                    id: 'completion',
                    name: 'Final Integration & Deployment',
                    type: 'hub-spoke-agent-task',
                    dependsOn: ['testing'],
                    timeout: 600000, // 10 minutes
                    agents: [
                        { type: 'integration-engineer', count: 1, role: 'hub', capabilities: ['final-integration', 'system-validation'] },
                        { type: 'documentation-specialist', count: 1, capabilities: ['technical-writing', 'api-documentation'] },
                        { type: 'release-manager', count: 1, capabilities: ['release-planning', 'version-management'] },
                        { type: 'monitoring-specialist', count: 1, capabilities: ['monitoring-setup', 'observability'] }
                    ],
                    tasks: [
                        'finalize-integration',
                        'generate-documentation',
                        'prepare-release',
                        'configure-monitoring',
                        'validate-production-readiness'
                    ],
                    successCriteria: {
                        integrationValidation: 0.95,
                        documentationCompleteness: 0.9,
                        productionReadiness: 0.95
                    },
                    outputs: ['README.md', 'API-docs/', 'release-notes.md', 'monitoring-config/'],
                    onError: 'escalate'
                }
            ],
            errorHandling: {
                globalTimeout: 7200000, // 2 hours
                compensationTimeout: 300000, // 5 minutes
                rollbackStrategy: 'checkpoint',
                escalationLevels: ['retry', 'compensate', 'rollback', 'manual']
            },
            monitoring: {
                checkpoints: ['specification', 'architecture', 'implementation', 'completion'],
                metrics: ['execution_time', 'agent_utilization', 'success_rate', 'error_rate'],
                alerts: ['step_timeout', 'high_error_rate', 'agent_failure']
            }
        };

        await this.registerWorkflow(sparcWorkflow);
        this.logger.info('Created SPARC workflow definition');
    }

    /**
     * Create built-in Neural Processing workflow definition
     */
    async createNeuralProcessingWorkflow() {
        const neuralWorkflow = {
            name: 'neural-processing',
            version: '1.0.0',
            description: 'Complete neural text processing pipeline with biological-inspired pathways',
            type: 'pipeline',
            timeout: 1800000, // 30 minutes
            retryPolicy: {
                maxRetries: 3,
                backoffMultiplier: 2
            },
            variables: {
                inputContent: '${input.content}',
                processingMode: '${input.mode || "standard"}',
                outputFormat: '${input.format || "enhanced"}',
                qualityThreshold: '${input.quality || 0.8}'
            },
            steps: [
                {
                    id: 'ingestion',
                    name: 'Content Ingestion',
                    type: 'single-agent-task',
                    timeout: 300000, // 5 minutes
                    agent: { type: 'content-ingester', capabilities: ['multi-format-parsing', 'metadata-extraction'] },
                    tasks: [
                        'parse-input-content',
                        'extract-metadata',
                        'validate-format',
                        'normalize-encoding'
                    ],
                    successCriteria: {
                        parsingSuccess: 1.0,
                        metadataCompleteness: 0.8
                    },
                    outputs: ['normalized-content', 'metadata.json'],
                    onError: 'retry'
                },
                {
                    id: 'neural-analysis',
                    name: 'Neural Pathway Analysis',
                    type: 'parallel-agent-task',
                    dependsOn: ['ingestion'],
                    timeout: 600000, // 10 minutes
                    agents: [
                        { type: 'semantic-analyzer', count: 1, capabilities: ['semantic-parsing', 'concept-extraction'] },
                        { type: 'relationship-mapper', count: 1, capabilities: ['entity-linking', 'graph-construction'] },
                        { type: 'neural-pathway-manager', count: 1, capabilities: ['pathway-creation', 'decay-modeling'] }
                    ],
                    tasks: [
                        'extract-semantic-concepts',
                        'identify-relationships',
                        'create-neural-pathways',
                        'apply-decay-algorithms'
                    ],
                    successCriteria: {
                        conceptExtraction: 0.85,
                        relationshipAccuracy: 0.8,
                        pathwayQuality: 0.75
                    },
                    outputs: ['concepts.json', 'relationships.json', 'pathways.json'],
                    onError: 'compensate'
                },
                {
                    id: 'knowledge-integration',
                    name: 'Knowledge Graph Integration',
                    type: 'sequential-agent-task',
                    dependsOn: ['neural-analysis'],
                    timeout: 480000, // 8 minutes
                    agents: [
                        { type: 'graph-integrator', count: 1, capabilities: ['graph-merging', 'conflict-resolution'] },
                        { type: 'taxonomy-builder', count: 1, capabilities: ['hierarchical-organization', 'classification'] }
                    ],
                    tasks: [
                        'integrate-with-knowledge-graph',
                        'resolve-entity-conflicts',
                        'update-hierarchical-taxonomy',
                        'strengthen-pathway-connections'
                    ],
                    successCriteria: {
                        integrationSuccess: 0.9,
                        conflictResolution: 0.85,
                        taxonomyCoherence: 0.8
                    },
                    outputs: ['updated-graph.json', 'taxonomy-updates.json'],
                    onError: 'retry'
                },
                {
                    id: 'enhancement',
                    name: 'Content Enhancement',
                    type: 'mesh-agent-task',
                    dependsOn: ['knowledge-integration'],
                    timeout: 420000, // 7 minutes
                    agents: [
                        { type: 'content-enhancer', count: 1, capabilities: ['text-enrichment', 'annotation'] },
                        { type: 'summary-generator', count: 1, capabilities: ['abstractive-summarization', 'key-point-extraction'] },
                        { type: 'insight-extractor', count: 1, capabilities: ['pattern-recognition', 'trend-analysis'] }
                    ],
                    tasks: [
                        'enhance-content-annotations',
                        'generate-intelligent-summaries',
                        'extract-actionable-insights',
                        'create-cross-references'
                    ],
                    successCriteria: {
                        enhancementQuality: 0.85,
                        summaryRelevance: 0.8,
                        insightValue: 0.75
                    },
                    outputs: ['enhanced-content.json', 'summaries.json', 'insights.json'],
                    onError: 'compensate'
                },
                {
                    id: 'output-generation',
                    name: 'Output Generation',
                    type: 'parallel-agent-task',
                    dependsOn: ['enhancement'],
                    timeout: 300000, // 5 minutes
                    agents: [
                        { type: 'format-generator', count: 1, capabilities: ['multi-format-output', 'template-processing'] },
                        { type: 'quality-validator', count: 1, capabilities: ['quality-assessment', 'consistency-checking'] }
                    ],
                    tasks: [
                        'generate-output-formats',
                        'validate-quality-metrics',
                        'ensure-consistency',
                        'package-deliverables'
                    ],
                    successCriteria: {
                        formatCompliance: 1.0,
                        qualityScore: 0.8,
                        consistencyCheck: 0.9
                    },
                    outputs: ['final-output', 'quality-report.json', 'processing-metrics.json'],
                    onError: 'retry'
                }
            ],
            errorHandling: {
                globalTimeout: 3600000, // 1 hour
                compensationTimeout: 180000, // 3 minutes
                rollbackStrategy: 'step-by-step',
                escalationLevels: ['retry', 'compensate', 'degrade', 'manual']
            },
            monitoring: {
                checkpoints: ['neural-analysis', 'knowledge-integration', 'output-generation'],
                metrics: ['processing_time', 'quality_score', 'pathway_strength', 'memory_usage'],
                alerts: ['quality_threshold_breach', 'pathway_degradation', 'memory_limit']
            }
        };

        await this.registerWorkflow(neuralWorkflow);
        this.logger.info('Created Neural Processing workflow definition');
    }

    /**
     * Register a new workflow definition
     */
    async registerWorkflow(definition) {
        // Validate workflow definition
        this.validateWorkflowDefinition(definition);

        // Store in memory
        this.workflowDefinitions.set(definition.name, {
            ...definition,
            registeredAt: new Date().toISOString(),
            version: definition.version || '1.0.0'
        });

        // Persist to disk if enabled
        if (this.config.persistence.enabled) {
            await this.persistWorkflowDefinition(definition);
        }

        this.logger.info('Registered workflow definition', {
            name: definition.name,
            version: definition.version,
            type: definition.type,
            steps: definition.steps.length
        });

        this.emit('workflowRegistered', {
            name: definition.name,
            version: definition.version,
            type: definition.type
        });
    }

    /**
     * Validate workflow definition structure
     */
    validateWorkflowDefinition(definition) {
        if (!definition.name || typeof definition.name !== 'string') {
            throw new Error('Workflow definition must have a valid name');
        }

        if (!definition.steps || !Array.isArray(definition.steps) || definition.steps.length === 0) {
            throw new Error('Workflow definition must have at least one step');
        }

        if (!definition.type || !['sequential', 'parallel', 'pipeline', 'conditional'].includes(definition.type)) {
            throw new Error('Workflow definition must have a valid type');
        }

        // Validate each step
        definition.steps.forEach((step, index) => {
            if (!step.id || typeof step.id !== 'string') {
                throw new Error(`Step ${index} must have a valid id`);
            }

            if (!step.name || typeof step.name !== 'string') {
                throw new Error(`Step ${step.id} must have a valid name`);
            }

            if (!step.type || typeof step.type !== 'string') {
                throw new Error(`Step ${step.id} must have a valid type`);
            }

            // Validate dependencies
            if (step.dependsOn) {
                if (!Array.isArray(step.dependsOn)) {
                    step.dependsOn = [step.dependsOn];
                }
                
                step.dependsOn.forEach(dep => {
                    const depExists = definition.steps.some(s => s.id === dep);
                    if (!depExists) {
                        throw new Error(`Step ${step.id} depends on non-existent step: ${dep}`);
                    }
                });
            }

            // Validate agents configuration for agent-based steps
            if (step.type.includes('agent') && !step.agents) {
                throw new Error(`Agent-based step ${step.id} must have agents configuration`);
            }
        });

        this.logger.debug('Workflow definition validated successfully', {
            name: definition.name,
            steps: definition.steps.length
        });
    }

    /**
     * Persist workflow definition to disk
     */
    async persistWorkflowDefinition(definition) {
        const filePath = path.join(
            this.config.basePath,
            this.config.persistence.path,
            'definitions',
            `${definition.name}.json`
        );

        await fs.writeFile(filePath, JSON.stringify(definition, null, 2));
    }

    /**
     * Start a new workflow instance
     */
    async startWorkflow(workflowName, input = {}, options = {}) {
        if (!this.isRunning) {
            throw new Error('Workflow Orchestrator is not running');
        }

        const definition = this.workflowDefinitions.get(workflowName);
        if (!definition) {
            throw new Error(`Workflow definition not found: ${workflowName}`);
        }

        const workflowId = uuidv4();
        const instance = {
            id: workflowId,
            name: workflowName,
            definition,
            input,
            options,
            status: 'pending',
            progress: {
                currentStep: null,
                completedSteps: [],
                failedSteps: [],
                startTime: new Date().toISOString(),
                endTime: null,
                duration: null
            },
            context: {
                variables: this.resolveVariables(definition.variables || {}, input),
                outputs: {},
                metadata: {
                    orchestratorId: this.orchestratorId,
                    priority: options.priority || 'normal',
                    tags: options.tags || []
                }
            },
            state: this.stateMachine.createInstance(),
            checkpoints: [],
            metrics: {
                stepExecutionTimes: {},
                agentUtilization: {},
                resourceUsage: {},
                errorCount: 0
            }
        };

        // Store active workflow
        this.activeWorkflows.set(workflowId, instance);
        this.metrics.totalWorkflows++;

        this.logger.info('Starting workflow instance', {
            workflowId,
            workflowName,
            input: Object.keys(input),
            priority: instance.context.metadata.priority
        });

        try {
            // Transition state to running
            await this.stateMachine.transition(instance.state, 'running');
            instance.status = 'running';

            // Start execution
            await this.workflowEngine.execute(instance);

            this.emit('workflowStarted', {
                workflowId,
                workflowName,
                startTime: instance.progress.startTime
            });

            return {
                workflowId,
                status: instance.status,
                startTime: instance.progress.startTime
            };

        } catch (error) {
            await this.handleWorkflowError(workflowId, error);
            throw error;
        }
    }

    /**
     * Pause a running workflow
     */
    async pauseWorkflow(workflowId) {
        const instance = this.activeWorkflows.get(workflowId);
        if (!instance) {
            throw new Error(`Workflow instance not found: ${workflowId}`);
        }

        if (instance.status !== 'running') {
            throw new Error(`Cannot pause workflow in status: ${instance.status}`);
        }

        try {
            await this.stateMachine.transition(instance.state, 'paused');
            instance.status = 'paused';

            await this.workflowEngine.pause(instance);
            await this.createCheckpoint(instance);

            this.logger.info('Workflow paused', { workflowId });
            
            this.emit('workflowPaused', {
                workflowId,
                pausedAt: new Date().toISOString()
            });

            return { workflowId, status: 'paused' };

        } catch (error) {
            this.logger.error('Failed to pause workflow', {
                workflowId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Resume a paused workflow
     */
    async resumeWorkflow(workflowId) {
        const instance = this.activeWorkflows.get(workflowId);
        if (!instance) {
            throw new Error(`Workflow instance not found: ${workflowId}`);
        }

        if (instance.status !== 'paused') {
            throw new Error(`Cannot resume workflow in status: ${instance.status}`);
        }

        try {
            await this.stateMachine.transition(instance.state, 'running');
            instance.status = 'running';

            await this.workflowEngine.resume(instance);

            this.logger.info('Workflow resumed', { workflowId });
            
            this.emit('workflowResumed', {
                workflowId,
                resumedAt: new Date().toISOString()
            });

            return { workflowId, status: 'running' };

        } catch (error) {
            this.logger.error('Failed to resume workflow', {
                workflowId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Cancel a workflow
     */
    async cancelWorkflow(workflowId, reason = 'User requested') {
        const instance = this.activeWorkflows.get(workflowId);
        if (!instance) {
            throw new Error(`Workflow instance not found: ${workflowId}`);
        }

        try {
            await this.stateMachine.transition(instance.state, 'cancelled');
            instance.status = 'cancelled';
            instance.progress.endTime = new Date().toISOString();
            instance.progress.cancellationReason = reason;

            await this.workflowEngine.cancel(instance);
            await this.cleanupWorkflowResources(instance);

            this.logger.info('Workflow cancelled', { workflowId, reason });
            
            this.emit('workflowCancelled', {
                workflowId,
                reason,
                cancelledAt: instance.progress.endTime
            });

            return { workflowId, status: 'cancelled', reason };

        } catch (error) {
            this.logger.error('Failed to cancel workflow', {
                workflowId,
                error: error.message
            });
            throw error;
        }
    }

    /**
     * Get workflow status
     */
    getWorkflowStatus(workflowId) {
        const instance = this.activeWorkflows.get(workflowId);
        if (!instance) {
            return null;
        }

        return {
            workflowId: instance.id,
            name: instance.name,
            status: instance.status,
            progress: {
                ...instance.progress,
                percentComplete: this.calculateProgress(instance)
            },
            context: {
                variables: instance.context.variables,
                metadata: instance.context.metadata
            },
            metrics: instance.metrics
        };
    }

    /**
     * List all workflows
     */
    listWorkflows(filters = {}) {
        const workflows = Array.from(this.activeWorkflows.values());
        
        let filtered = workflows;

        if (filters.status) {
            filtered = filtered.filter(w => w.status === filters.status);
        }

        if (filters.name) {
            filtered = filtered.filter(w => w.name === filters.name);
        }

        if (filters.priority) {
            filtered = filtered.filter(w => w.context.metadata.priority === filters.priority);
        }

        return filtered.map(instance => ({
            workflowId: instance.id,
            name: instance.name,
            status: instance.status,
            startTime: instance.progress.startTime,
            endTime: instance.progress.endTime,
            duration: instance.progress.duration,
            priority: instance.context.metadata.priority,
            percentComplete: this.calculateProgress(instance)
        }));
    }

    /**
     * Get orchestrator metrics
     */
    getMetrics() {
        const uptime = Date.now() - this.metrics.lastReset;
        const throughput = this.metrics.completedWorkflows / (uptime / 1000 / 60); // per minute

        return {
            ...this.metrics,
            throughput,
            uptime,
            activeWorkflows: this.activeWorkflows.size,
            workflowDefinitions: this.workflowDefinitions.size,
            performance: {
                avgExecutionTime: this.calculateAverageExecutionTime(),
                memoryUsage: process.memoryUsage(),
                cpuUsage: process.cpuUsage()
            },
            health: this.getHealthStatus()
        };
    }

    /**
     * Event Handlers
     */
    handleWorkflowStarted(event) {
        this.logger.debug('Workflow started event', event);
    }

    handleWorkflowCompleted(event) {
        const { workflowId } = event;
        const instance = this.activeWorkflows.get(workflowId);
        
        if (instance) {
            instance.status = 'completed';
            instance.progress.endTime = new Date().toISOString();
            instance.progress.duration = Date.now() - new Date(instance.progress.startTime).getTime();
            
            this.metrics.completedWorkflows++;
            this.updatePerformanceMetrics(instance);
            
            this.emit('workflowCompleted', {
                workflowId,
                duration: instance.progress.duration,
                completedAt: instance.progress.endTime
            });
        }
    }

    handleWorkflowFailed(event) {
        const { workflowId, error } = event;
        this.metrics.failedWorkflows++;
        this.metrics.errorRate = this.metrics.failedWorkflows / this.metrics.totalWorkflows;
        
        this.emit('workflowFailed', {
            workflowId,
            error: error.message,
            failedAt: new Date().toISOString()
        });
    }

    handleStepCompleted(event) {
        const { workflowId, stepId, duration } = event;
        const instance = this.activeWorkflows.get(workflowId);
        
        if (instance) {
            instance.progress.completedSteps.push(stepId);
            instance.metrics.stepExecutionTimes[stepId] = duration;
            
            this.emit('stepCompleted', {
                workflowId,
                stepId,
                duration,
                completedAt: new Date().toISOString()
            });
        }
    }

    handleStateTransition(event) {
        this.logger.debug('State transition', event);
    }

    /**
     * Error handling
     */
    async handleWorkflowError(workflowId, error) {
        const instance = this.activeWorkflows.get(workflowId);
        if (!instance) return;

        instance.metrics.errorCount++;
        
        try {
            const recovery = await this.errorHandler.handleError(error, {
                workflowId,
                instance,
                context: instance.context
            });

            if (recovery.resolved) {
                this.logger.info('Workflow error resolved automatically', {
                    workflowId,
                    error: error.message,
                    recovery: recovery.action
                });
            } else {
                await this.stateMachine.transition(instance.state, 'failed');
                instance.status = 'failed';
                instance.progress.endTime = new Date().toISOString();
                instance.progress.error = error.message;
                
                this.logger.error('Workflow failed', {
                    workflowId,
                    error: error.message,
                    stack: error.stack
                });
            }
        } catch (handlingError) {
            this.logger.error('Error handler failed', {
                workflowId,
                originalError: error.message,
                handlingError: handlingError.message
            });
        }
    }

    /**
     * Utility Methods
     */
    resolveVariables(variables, input) {
        const resolved = {};
        
        for (const [key, value] of Object.entries(variables)) {
            if (typeof value === 'string' && value.startsWith('${') && value.endsWith('}')) {
                const expression = value.slice(2, -1);
                try {
                    resolved[key] = this.evaluateExpression(expression, input);
                } catch (error) {
                    resolved[key] = value;
                }
            } else {
                resolved[key] = value;
            }
        }
        
        return resolved;
    }

    evaluateExpression(expression, context) {
        // Simple expression evaluator for variables like "input.key || defaultValue"
        const parts = expression.split('||').map(p => p.trim());
        
        for (const part of parts) {
            if (part.startsWith('input.')) {
                const key = part.substring(6);
                const value = this.getNestedValue(context, key);
                if (value !== undefined) {
                    return value;
                }
            } else if (part.startsWith('"') && part.endsWith('"')) {
                return part.slice(1, -1);
            } else if (!isNaN(Number(part))) {
                return Number(part);
            }
        }
        
        return parts[0];
    }

    getNestedValue(obj, path) {
        return path.split('.').reduce((current, key) => {
            return current && current[key] !== undefined ? current[key] : undefined;
        }, obj);
    }

    calculateProgress(instance) {
        const totalSteps = instance.definition.steps.length;
        const completedSteps = instance.progress.completedSteps.length;
        return Math.round((completedSteps / totalSteps) * 100);
    }

    calculateAverageExecutionTime() {
        const times = this.performanceTracker.executionTimes;
        if (times.length === 0) return 0;
        return times.reduce((sum, time) => sum + time, 0) / times.length;
    }

    updatePerformanceMetrics(instance) {
        if (instance.progress.duration) {
            this.performanceTracker.executionTimes.push(instance.progress.duration);
            
            // Keep only last 100 measurements
            if (this.performanceTracker.executionTimes.length > 100) {
                this.performanceTracker.executionTimes.shift();
            }
        }
    }

    getHealthStatus() {
        const errorRate = this.metrics.errorRate;
        const avgExecutionTime = this.calculateAverageExecutionTime();
        const memoryUsage = process.memoryUsage().heapUsed / process.memoryUsage().heapTotal;
        
        let status = 'healthy';
        
        if (errorRate > this.config.monitoring.alertThresholds.errorRate) {
            status = 'warning';
        }
        
        if (avgExecutionTime > this.config.monitoring.alertThresholds.avgExecutionTime) {
            status = 'warning';
        }
        
        if (memoryUsage > this.config.monitoring.alertThresholds.memoryUsage) {
            status = 'critical';
        }
        
        return {
            status,
            errorRate,
            avgExecutionTime,
            memoryUsage: memoryUsage * 100
        };
    }

    async createCheckpoint(instance) {
        if (!this.config.persistence.enabled) return;
        
        const checkpoint = {
            workflowId: instance.id,
            timestamp: new Date().toISOString(),
            status: instance.status,
            progress: instance.progress,
            context: instance.context,
            metrics: instance.metrics
        };
        
        const filePath = path.join(
            this.config.basePath,
            this.config.persistence.path,
            'checkpoints',
            `${instance.id}_${Date.now()}.json`
        );
        
        await fs.writeFile(filePath, JSON.stringify(checkpoint, null, 2));
        instance.checkpoints.push(checkpoint);
    }

    async cleanupWorkflowResources(instance) {
        // Remove from active workflows
        this.activeWorkflows.delete(instance.id);
        
        // Clean up temporary files if any
        // Cancel any pending agent tasks
        // Release allocated resources
        
        this.logger.debug('Workflow resources cleaned up', {
            workflowId: instance.id
        });
    }

    /**
     * Monitoring and Persistence
     */
    async setupMonitoring() {
        if (!this.config.monitoring.enabled) return;

        // Periodic metrics collection
        setInterval(() => {
            this.collectMetrics();
        }, this.config.monitoring.metricsInterval);

        // Periodic health checks
        setInterval(() => {
            this.performHealthCheck();
        }, 60000); // Every minute

        // Periodic persistence backup
        if (this.config.persistence.enabled) {
            setInterval(() => {
                this.createBackup();
            }, this.config.persistence.backupInterval);
        }

        this.logger.debug('Monitoring setup completed');
    }

    collectMetrics() {
        const currentMetrics = this.getMetrics();
        
        this.emit('metricsCollected', {
            timestamp: new Date().toISOString(),
            metrics: currentMetrics
        });

        // Check alert thresholds
        if (currentMetrics.health.status !== 'healthy') {
            this.emit('healthAlert', {
                severity: currentMetrics.health.status,
                metrics: currentMetrics.health,
                timestamp: new Date().toISOString()
            });
        }
    }

    performHealthCheck() {
        const health = this.getHealthStatus();
        
        this.emit('healthCheck', {
            timestamp: new Date().toISOString(),
            health
        });
    }

    async createBackup() {
        try {
            const backup = {
                timestamp: new Date().toISOString(),
                orchestratorId: this.orchestratorId,
                activeWorkflows: Array.from(this.activeWorkflows.entries()),
                workflowDefinitions: Array.from(this.workflowDefinitions.entries()),
                metrics: this.metrics
            };

            const filePath = path.join(
                this.config.basePath,
                this.config.persistence.path,
                'backups',
                `orchestrator_backup_${Date.now()}.json`
            );

            await fs.writeFile(filePath, JSON.stringify(backup, null, 2));
            
            this.logger.debug('Backup created', { filePath });

        } catch (error) {
            this.logger.error('Failed to create backup', { error: error.message });
        }
    }

    async restorePersistedState() {
        if (!this.config.persistence.enabled) return;

        try {
            const backupPath = path.join(this.config.basePath, this.config.persistence.path, 'backups');
            const backupFiles = await fs.readdir(backupPath);
            
            if (backupFiles.length === 0) {
                this.logger.debug('No backup files found for state restoration');
                return;
            }

            // Get the most recent backup
            const latestBackup = backupFiles
                .filter(f => f.startsWith('orchestrator_backup_'))
                .sort()
                .pop();

            if (latestBackup) {
                const backupFilePath = path.join(backupPath, latestBackup);
                const backupContent = await fs.readFile(backupFilePath, 'utf8');
                const backup = JSON.parse(backupContent);

                // Restore workflow definitions
                for (const [name, definition] of backup.workflowDefinitions) {
                    this.workflowDefinitions.set(name, definition);
                }

                // Restore active workflows in 'paused' state
                for (const [id, instance] of backup.activeWorkflows) {
                    if (instance.status === 'running') {
                        instance.status = 'paused';
                    }
                    this.activeWorkflows.set(id, instance);
                }

                this.logger.info('State restored from backup', {
                    backupFile: latestBackup,
                    workflowDefinitions: this.workflowDefinitions.size,
                    activeWorkflows: this.activeWorkflows.size
                });
            }

        } catch (error) {
            this.logger.error('Failed to restore persisted state', { error: error.message });
        }
    }

    /**
     * Create logger instance
     */
    createLogger() {
        return winston.createLogger({
            level: 'debug',
            format: winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
            ),
            defaultMeta: {
                service: 'workflow-orchestrator',
                orchestratorId: this.orchestratorId
            },
            transports: [
                new winston.transports.Console({
                    format: winston.format.combine(
                        winston.format.colorize(),
                        winston.format.simple()
                    )
                }),
                new winston.transports.File({
                    filename: path.join(this.config.basePath, 'logs/workflows/orchestrator.log')
                }),
                new winston.transports.File({
                    filename: path.join(this.config.basePath, 'logs/workflows/errors.log'),
                    level: 'error'
                })
            ]
        });
    }

    /**
     * Shutdown orchestrator gracefully
     */
    async shutdown() {
        this.logger.info('🛑 Shutting down Workflow Orchestrator...');
        
        this.isRunning = false;

        // Pause all running workflows
        for (const [workflowId, instance] of this.activeWorkflows) {
            if (instance.status === 'running') {
                try {
                    await this.pauseWorkflow(workflowId);
                } catch (error) {
                    this.logger.error('Failed to pause workflow during shutdown', {
                        workflowId,
                        error: error.message
                    });
                }
            }
        }

        // Create final backup
        if (this.config.persistence.enabled) {
            await this.createBackup();
        }

        // Shutdown components
        if (this.workflowEngine) {
            await this.workflowEngine.shutdown();
        }

        if (this.eventBus) {
            await this.eventBus.shutdown();
        }

        if (this.transactionManager) {
            await this.transactionManager.shutdown();
        }

        this.emit('orchestratorShutdown', {
            orchestratorId: this.orchestratorId,
            shutdownAt: new Date().toISOString()
        });

        this.logger.info('✅ Workflow Orchestrator shutdown complete');
    }
}

module.exports = WorkflowOrchestrator;