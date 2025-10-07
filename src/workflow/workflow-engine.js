/**
 * Workflow Engine
 * Executes workflow instances with multi-agent coordination, parallel processing, and error recovery
 * Implements robust execution patterns with comprehensive monitoring and state management
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');
const { spawn } = require('child_process');
const path = require('path');

/**
 * Workflow Engine Implementation
 * Handles workflow execution, agent coordination, and step processing
 */
class WorkflowEngine extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.id = uuidv4();
        this.orchestrator = options.orchestrator;
        this.config = {
            maxConcurrent: options.maxConcurrent || 10,
            defaultTimeout: options.defaultTimeout || 300000, // 5 minutes
            agentTimeout: options.agentTimeout || 600000, // 10 minutes
            stepRetries: options.stepRetries || 3,
            parallelism: {
                maxAgentsPerStep: options.maxAgentsPerStep || 8,
                maxStepsInParallel: options.maxStepsInParallel || 4,
                resourceThrottling: options.resourceThrottling !== false
            },
            coordination: {
                patterns: ['sequential', 'parallel', 'pipeline', 'mesh', 'hierarchical', 'hub-spoke'],
                defaultPattern: options.defaultCoordinationPattern || 'parallel',
                communicationTimeout: options.communicationTimeout || 30000
            },
            performance: {
                enableProfiling: options.enableProfiling !== false,
                memoryThreshold: options.memoryThreshold || 0.8, // 80%
                cpuThreshold: options.cpuThreshold || 0.9 // 90%
            },
            ...options
        };

        // Runtime state
        this.activeExecutions = new Map();
        this.executionQueue = [];
        this.agentPool = new Map();
        this.resourceMonitor = new Map();
        
        // Performance tracking
        this.executionMetrics = {
            totalExecutions: 0,
            completedExecutions: 0,
            failedExecutions: 0,
            averageExecutionTime: 0,
            stepMetrics: {},
            agentUtilization: {},
            resourceUsage: {
                memory: [],
                cpu: [],
                agents: []
            }
        };

        // Execution strategies
        this.executionStrategies = new Map([
            ['sequential', this.executeSequential.bind(this)],
            ['parallel', this.executeParallel.bind(this)],
            ['pipeline', this.executePipeline.bind(this)],
            ['conditional', this.executeConditional.bind(this)],
            ['mesh', this.executeMesh.bind(this)],
            ['hierarchical', this.executeHierarchical.bind(this)],
            ['hub-spoke', this.executeHubSpoke.bind(this)]
        ]);

        // Agent coordination patterns
        this.coordinationPatterns = new Map([
            ['single-agent-task', this.executeSingleAgentTask.bind(this)],
            ['parallel-agent-task', this.executeParallelAgentTask.bind(this)],
            ['sequential-agent-task', this.executeSequentialAgentTask.bind(this)],
            ['mesh-agent-task', this.executeMeshAgentTask.bind(this)],
            ['hierarchical-agent-task', this.executeHierarchicalAgentTask.bind(this)],
            ['pipeline-agent-task', this.executePipelineAgentTask.bind(this)],
            ['hub-spoke-agent-task', this.executeHubSpokeAgentTask.bind(this)]
        ]);

        this.isRunning = false;
        this.initialize();
    }

    /**
     * Initialize the workflow engine
     */
    async initialize() {
        this.isRunning = true;
        
        // Start resource monitoring
        this.startResourceMonitoring();
        
        // Start execution queue processor
        this.startQueueProcessor();
        
        this.emit('engineInitialized', {
            engineId: this.id,
            config: this.config,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Execute a workflow instance
     */
    async execute(workflowInstance) {
        if (!this.isRunning) {
            throw new Error('Workflow engine is not running');
        }

        const executionId = uuidv4();
        const execution = {
            id: executionId,
            workflowId: workflowInstance.id,
            instance: workflowInstance,
            status: 'starting',
            startTime: Date.now(),
            endTime: null,
            currentStep: null,
            executedSteps: [],
            activeAgents: new Map(),
            resources: {
                memory: 0,
                cpu: 0,
                agents: 0
            },
            metrics: {
                stepTimes: {},
                agentMetrics: {},
                resourcePeaks: {}
            }
        };

        this.activeExecutions.set(executionId, execution);
        this.executionMetrics.totalExecutions++;

        try {
            this.emit('workflowStarted', {
                executionId,
                workflowId: workflowInstance.id,
                workflowName: workflowInstance.name,
                timestamp: new Date().toISOString()
            });

            execution.status = 'running';
            
            // Execute based on workflow type
            const strategy = this.executionStrategies.get(workflowInstance.definition.type);
            if (!strategy) {
                throw new Error(`Unsupported workflow type: ${workflowInstance.definition.type}`);
            }

            await strategy(execution);

            // Mark as completed
            execution.status = 'completed';
            execution.endTime = Date.now();
            workflowInstance.progress.endTime = new Date().toISOString();
            workflowInstance.progress.duration = execution.endTime - execution.startTime;

            this.executionMetrics.completedExecutions++;
            this.updateExecutionMetrics(execution);

            this.emit('workflowCompleted', {
                executionId,
                workflowId: workflowInstance.id,
                duration: execution.endTime - execution.startTime,
                timestamp: new Date().toISOString()
            });

        } catch (error) {
            execution.status = 'failed';
            execution.endTime = Date.now();
            execution.error = error.message;

            this.executionMetrics.failedExecutions++;

            this.emit('workflowFailed', {
                executionId,
                workflowId: workflowInstance.id,
                error: error.message,
                timestamp: new Date().toISOString()
            });

            throw error;

        } finally {
            // Cleanup resources
            await this.cleanupExecution(execution);
            this.activeExecutions.delete(executionId);
        }
    }

    /**
     * Pause workflow execution
     */
    async pause(workflowInstance) {
        const execution = this.findExecutionByWorkflowId(workflowInstance.id);
        if (!execution) {
            throw new Error(`No active execution found for workflow: ${workflowInstance.id}`);
        }

        execution.status = 'pausing';

        // Pause all active agents
        for (const [agentId, agent] of execution.activeAgents) {
            await this.pauseAgent(agent);
        }

        execution.status = 'paused';
        
        this.emit('executionPaused', {
            executionId: execution.id,
            workflowId: workflowInstance.id,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Resume workflow execution
     */
    async resume(workflowInstance) {
        const execution = this.findExecutionByWorkflowId(workflowInstance.id);
        if (!execution) {
            throw new Error(`No active execution found for workflow: ${workflowInstance.id}`);
        }

        if (execution.status !== 'paused') {
            throw new Error(`Cannot resume execution in status: ${execution.status}`);
        }

        execution.status = 'resuming';

        // Resume all paused agents
        for (const [agentId, agent] of execution.activeAgents) {
            await this.resumeAgent(agent);
        }

        execution.status = 'running';
        
        this.emit('executionResumed', {
            executionId: execution.id,
            workflowId: workflowInstance.id,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Cancel workflow execution
     */
    async cancel(workflowInstance) {
        const execution = this.findExecutionByWorkflowId(workflowInstance.id);
        if (!execution) {
            return; // Already cleaned up
        }

        execution.status = 'cancelling';

        // Cancel all active agents
        for (const [agentId, agent] of execution.activeAgents) {
            await this.cancelAgent(agent);
        }

        execution.status = 'cancelled';
        execution.endTime = Date.now();

        this.emit('executionCancelled', {
            executionId: execution.id,
            workflowId: workflowInstance.id,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Sequential execution strategy
     */
    async executeSequential(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;

        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            
            // Check dependencies
            if (!this.areDependenciesSatisfied(step, execution.executedSteps)) {
                throw new Error(`Dependencies not satisfied for step: ${step.id}`);
            }

            // Execute step
            await this.executeStep(execution, step);
            execution.executedSteps.push(step.id);
            
            // Update progress
            instance.progress.completedSteps.push(step.id);
            instance.progress.currentStep = i < steps.length - 1 ? steps[i + 1].id : null;
        }
    }

    /**
     * Parallel execution strategy
     */
    async executeParallel(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        // Group steps by dependency levels
        const dependencyLevels = this.buildDependencyLevels(steps);
        
        for (const level of dependencyLevels) {
            // Execute all steps in this level in parallel
            const stepPromises = level.map(step => this.executeStep(execution, step));
            
            await Promise.all(stepPromises);
            
            // Update executed steps
            for (const step of level) {
                execution.executedSteps.push(step.id);
                instance.progress.completedSteps.push(step.id);
            }
        }
    }

    /**
     * Pipeline execution strategy
     */
    async executePipeline(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        let currentData = instance.input;
        
        for (const step of steps) {
            // Pass output from previous step as input to current step
            step.input = currentData;
            
            const result = await this.executeStep(execution, step);
            currentData = result.output || currentData;
            
            execution.executedSteps.push(step.id);
            instance.progress.completedSteps.push(step.id);
        }
        
        // Store final output
        instance.context.outputs.final = currentData;
    }

    /**
     * Conditional execution strategy
     */
    async executeConditional(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        for (const step of steps) {
            // Check step condition
            if (step.condition && !this.evaluateCondition(step.condition, instance.context)) {
                continue; // Skip this step
            }
            
            // Check dependencies
            if (!this.areDependenciesSatisfied(step, execution.executedSteps)) {
                continue; // Skip if dependencies not met
            }
            
            await this.executeStep(execution, step);
            execution.executedSteps.push(step.id);
            instance.progress.completedSteps.push(step.id);
        }
    }

    /**
     * Mesh execution strategy (full collaboration)
     */
    async executeMesh(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        // All steps can communicate with each other
        // Execute with maximum coordination
        const coordination = {
            pattern: 'mesh',
            communication: 'full',
            synchronization: 'event-driven'
        };
        
        await this.executeWithCoordination(execution, steps, coordination);
    }

    /**
     * Hierarchical execution strategy
     */
    async executeHierarchical(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        // Find coordinator step (marked with role: 'coordinator' or type containing 'coordinator')
        const coordinatorStep = steps.find(step => 
            step.role === 'coordinator' || 
            step.type.includes('coordinator') ||
            step.agents?.some(agent => agent.role === 'coordinator' || agent.role === 'hub')
        );
        
        if (!coordinatorStep) {
            throw new Error('Hierarchical execution requires a coordinator step');
        }
        
        // Execute coordinator first
        await this.executeStep(execution, coordinatorStep);
        
        // Execute other steps with coordinator oversight
        const otherSteps = steps.filter(step => step.id !== coordinatorStep.id);
        await this.executeWithCoordination(execution, otherSteps, {
            pattern: 'hierarchical',
            coordinator: coordinatorStep.id,
            communication: 'hub-spoke'
        });
    }

    /**
     * Hub-Spoke execution strategy
     */
    async executeHubSpoke(execution) {
        const { instance } = execution;
        const steps = instance.definition.steps;
        
        // Find hub step
        const hubStep = steps.find(step => 
            step.role === 'hub' || 
            step.agents?.some(agent => agent.role === 'hub')
        );
        
        if (!hubStep) {
            throw new Error('Hub-spoke execution requires a hub step');
        }
        
        // Execute hub step first
        await this.executeStep(execution, hubStep);
        
        // Execute spoke steps in parallel, coordinated by hub
        const spokeSteps = steps.filter(step => step.id !== hubStep.id);
        await this.executeWithCoordination(execution, spokeSteps, {
            pattern: 'hub-spoke',
            hub: hubStep.id,
            spokes: spokeSteps.map(s => s.id)
        });
    }

    /**
     * Execute step with appropriate agent coordination
     */
    async executeStep(execution, step) {
        const startTime = Date.now();
        execution.currentStep = step.id;
        
        this.emit('stepStarted', {
            executionId: execution.id,
            workflowId: execution.workflowId,
            stepId: step.id,
            stepName: step.name,
            timestamp: new Date().toISOString()
        });

        try {
            // Check resource limits
            await this.checkResourceLimits(execution, step);
            
            // Execute based on step type
            const coordinator = this.coordinationPatterns.get(step.type);
            if (!coordinator) {
                throw new Error(`Unsupported step type: ${step.type}`);
            }

            const result = await coordinator(execution, step);
            
            const duration = Date.now() - startTime;
            execution.metrics.stepTimes[step.id] = duration;

            // Validate success criteria if defined
            if (step.successCriteria && !this.validateSuccessCriteria(step.successCriteria, result)) {
                throw new Error(`Step ${step.id} did not meet success criteria`);
            }

            this.emit('stepCompleted', {
                executionId: execution.id,
                workflowId: execution.workflowId,
                stepId: step.id,
                result,
                duration,
                timestamp: new Date().toISOString()
            });

            return result;

        } catch (error) {
            const duration = Date.now() - startTime;
            execution.metrics.stepTimes[step.id] = duration;
            
            this.emit('stepFailed', {
                executionId: execution.id,
                workflowId: execution.workflowId,
                stepId: step.id,
                error: error.message,
                duration,
                timestamp: new Date().toISOString()
            });

            // Handle step error based on onError policy
            await this.handleStepError(execution, step, error);
            
            throw error;
        }
    }

    /**
     * Single agent task execution
     */
    async executeSingleAgentTask(execution, step) {
        const agent = await this.spawnAgent(step.agent, step, execution);
        
        try {
            const result = await this.executeAgentTasks(agent, step.tasks, step, execution);
            return result;
        } finally {
            await this.terminateAgent(agent);
        }
    }

    /**
     * Parallel agent task execution
     */
    async executeParallelAgentTask(execution, step) {
        const agents = [];
        
        // Spawn all required agents
        for (const agentConfig of step.agents) {
            const count = agentConfig.count || 1;
            for (let i = 0; i < count; i++) {
                const agent = await this.spawnAgent(agentConfig, step, execution);
                agents.push(agent);
            }
        }

        try {
            // Distribute tasks among agents
            const taskGroups = this.distributeTasks(step.tasks, agents);
            
            // Execute tasks in parallel
            const results = await Promise.all(
                taskGroups.map(({ agent, tasks }) => 
                    this.executeAgentTasks(agent, tasks, step, execution)
                )
            );

            // Combine results
            return this.combineResults(results);

        } finally {
            // Terminate all agents
            await Promise.all(agents.map(agent => this.terminateAgent(agent)));
        }
    }

    /**
     * Sequential agent task execution
     */
    async executeSequentialAgentTask(execution, step) {
        const results = [];
        
        for (const agentConfig of step.agents) {
            const agent = await this.spawnAgent(agentConfig, step, execution);
            
            try {
                const result = await this.executeAgentTasks(agent, step.tasks, step, execution);
                results.push(result);
            } finally {
                await this.terminateAgent(agent);
            }
        }

        return this.combineResults(results);
    }

    /**
     * Mesh agent task execution (full coordination)
     */
    async executeMeshAgentTask(execution, step) {
        const agents = [];
        
        // Spawn all agents
        for (const agentConfig of step.agents) {
            const count = agentConfig.count || 1;
            for (let i = 0; i < count; i++) {
                const agent = await this.spawnAgent(agentConfig, step, execution);
                agents.push(agent);
            }
        }

        try {
            // Setup coordination between all agents
            await this.setupMeshCoordination(agents, step, execution);
            
            // Execute tasks with full coordination
            const results = await this.executeCoordinatedTasks(agents, step.tasks, step, execution);
            
            return this.combineResults(results);

        } finally {
            await Promise.all(agents.map(agent => this.terminateAgent(agent)));
        }
    }

    /**
     * Hierarchical agent task execution
     */
    async executeHierarchicalAgentTask(execution, step) {
        const agents = [];
        let coordinatorAgent = null;
        
        // Spawn agents and identify coordinator
        for (const agentConfig of step.agents) {
            const count = agentConfig.count || 1;
            for (let i = 0; i < count; i++) {
                const agent = await this.spawnAgent(agentConfig, step, execution);
                agents.push(agent);
                
                if (agentConfig.role === 'coordinator' || agentConfig.role === 'hub') {
                    coordinatorAgent = agent;
                }
            }
        }

        if (!coordinatorAgent) {
            coordinatorAgent = agents[0]; // Default to first agent
        }

        try {
            // Setup hierarchical coordination
            await this.setupHierarchicalCoordination(coordinatorAgent, agents, step, execution);
            
            // Execute tasks with coordinator oversight
            const results = await this.executeHierarchicalTasks(coordinatorAgent, agents, step.tasks, step, execution);
            
            return this.combineResults(results);

        } finally {
            await Promise.all(agents.map(agent => this.terminateAgent(agent)));
        }
    }

    /**
     * Pipeline agent task execution
     */
    async executePipelineAgentTask(execution, step) {
        const agents = [];
        let currentData = step.input || execution.instance.input;
        
        // Execute agents in sequence, passing data through pipeline
        for (const agentConfig of step.agents) {
            const agent = await this.spawnAgent(agentConfig, step, execution);
            agents.push(agent);
            
            try {
                const result = await this.executeAgentTasks(agent, step.tasks, step, execution, currentData);
                currentData = result.output || result.data || currentData;
            } finally {
                await this.terminateAgent(agent);
            }
        }

        return { output: currentData, pipelineResults: agents.length };
    }

    /**
     * Hub-spoke agent task execution
     */
    async executeHubSpokeAgentTask(execution, step) {
        const agents = [];
        let hubAgent = null;
        
        // Spawn agents and identify hub
        for (const agentConfig of step.agents) {
            const count = agentConfig.count || 1;
            for (let i = 0; i < count; i++) {
                const agent = await this.spawnAgent(agentConfig, step, execution);
                agents.push(agent);
                
                if (agentConfig.role === 'hub' || agentConfig.role === 'coordinator') {
                    hubAgent = agent;
                }
            }
        }

        if (!hubAgent) {
            hubAgent = agents[0]; // Default to first agent
        }

        try {
            // Setup hub-spoke coordination
            await this.setupHubSpokeCoordination(hubAgent, agents, step, execution);
            
            // Execute tasks with hub coordination
            const results = await this.executeHubSpokeTasks(hubAgent, agents, step.tasks, step, execution);
            
            return this.combineResults(results);

        } finally {
            await Promise.all(agents.map(agent => this.terminateAgent(agent)));
        }
    }

    /**
     * Spawn an agent with Claude Code's Task tool
     */
    async spawnAgent(agentConfig, step, execution) {
        const agentId = uuidv4();
        const agent = {
            id: agentId,
            type: agentConfig.type,
            capabilities: agentConfig.capabilities || [],
            resources: agentConfig.resources || {},
            role: agentConfig.role || 'worker',
            status: 'starting',
            spawnedAt: Date.now(),
            executionId: execution.id,
            stepId: step.id,
            process: null,
            communication: {
                inbox: [],
                outbox: [],
                coordinationChannel: null
            },
            metrics: {
                tasksCompleted: 0,
                executionTime: 0,
                errors: 0
            }
        };

        // Add to execution's active agents
        execution.activeAgents.set(agentId, agent);
        
        // Spawn agent process using Claude Code's Task tool pattern
        const taskDescription = this.buildAgentTaskDescription(agentConfig, step, execution);
        
        try {
            // This would typically invoke Claude Code's Task tool
            // For now, we simulate the agent spawning
            agent.process = await this.createAgentProcess(agent, taskDescription);
            agent.status = 'ready';
            
            this.emit('agentSpawned', {
                agentId,
                agentType: agent.type,
                executionId: execution.id,
                stepId: step.id,
                timestamp: new Date().toISOString()
            });

            return agent;

        } catch (error) {
            execution.activeAgents.delete(agentId);
            throw new Error(`Failed to spawn agent ${agentConfig.type}: ${error.message}`);
        }
    }

    /**
     * Build agent task description for Claude Code's Task tool
     */
    buildAgentTaskDescription(agentConfig, step, execution) {
        const workflowContext = execution.instance.context;
        const stepContext = {
            stepId: step.id,
            stepName: step.name,
            stepType: step.type,
            tasks: step.tasks,
            successCriteria: step.successCriteria,
            timeout: step.timeout || execution.instance.definition.timeout
        };

        return `Execute ${agentConfig.type} agent for ${step.name}.
        
Agent Configuration:
- Type: ${agentConfig.type}
- Capabilities: ${agentConfig.capabilities?.join(', ') || 'general'}
- Role: ${agentConfig.role || 'worker'}
- Resources: CPU ${agentConfig.resources?.cpu || 1}, Memory ${agentConfig.resources?.memory || 256}MB

Step Context:
- Step ID: ${step.id}
- Step Type: ${step.type}
- Tasks: ${step.tasks?.join(', ') || 'as defined in step'}
- Timeout: ${step.timeout || 'default'}

Coordination Requirements:
- Use hooks for pre-task, post-task, and session management
- Store progress in memory with key: synapse/workflow/${execution.workflowId}/${step.id}/${agentConfig.type}
- Notify coordination bus of task completion
- Follow error handling strategy: ${step.onError || 'default'}

Success Criteria: ${JSON.stringify(step.successCriteria || 'complete all tasks successfully')}

Expected Outputs: ${step.outputs?.join(', ') || 'task completion status and results'}`;
    }

    /**
     * Create agent process (simulated for now)
     */
    async createAgentProcess(agent, taskDescription) {
        // In actual implementation, this would use Claude Code's Task tool
        // For now, we create a mock process
        return {
            id: agent.id,
            type: agent.type,
            taskDescription,
            status: 'running',
            startTime: Date.now(),
            // Mock process methods
            send: (message) => this.handleAgentMessage(agent, message),
            terminate: () => this.handleAgentTermination(agent)
        };
    }

    /**
     * Execute agent tasks
     */
    async executeAgentTasks(agent, tasks, step, execution, inputData = null) {
        agent.status = 'executing';
        const startTime = Date.now();

        try {
            // Prepare task execution context
            const taskContext = {
                agent: agent,
                step: step,
                execution: execution,
                inputData: inputData,
                tasks: tasks
            };

            // Execute coordination hooks
            await this.executeHooks('pre-task', agent, taskContext);

            // Execute tasks based on agent type and coordination pattern
            const result = await this.executeTasksWithAgent(agent, tasks, taskContext);

            // Execute post-task hooks
            await this.executeHooks('post-task', agent, { ...taskContext, result });

            // Update metrics
            const duration = Date.now() - startTime;
            agent.metrics.executionTime += duration;
            agent.metrics.tasksCompleted += tasks.length;

            return result;

        } catch (error) {
            agent.metrics.errors++;
            throw error;
        } finally {
            agent.status = 'idle';
        }
    }

    /**
     * Execute tasks with specific agent
     */
    async executeTasksWithAgent(agent, tasks, context) {
        // This is where we would integrate with Claude Code's actual agent execution
        // For now, we simulate task execution
        
        const results = [];
        
        for (const task of tasks) {
            const taskResult = await this.simulateTaskExecution(agent, task, context);
            results.push(taskResult);
        }

        return {
            agent: agent.id,
            tasks: tasks,
            results: results,
            success: results.every(r => r.success),
            output: this.aggregateTaskResults(results)
        };
    }

    /**
     * Simulate task execution (placeholder for actual implementation)
     */
    async simulateTaskExecution(agent, task, context) {
        // Simulate task execution time based on complexity
        const executionTime = Math.random() * 5000 + 1000; // 1-6 seconds
        await new Promise(resolve => setTimeout(resolve, executionTime));

        // Simulate task success/failure based on agent capabilities
        const hasRequiredCapability = context.step.agents?.some(agentConfig => 
            agentConfig.type === agent.type && 
            agentConfig.capabilities?.some(cap => task.includes(cap.replace('-', '_')))
        );

        const successProbability = hasRequiredCapability ? 0.9 : 0.7;
        const success = Math.random() < successProbability;

        return {
            task,
            agentId: agent.id,
            success,
            duration: executionTime,
            output: success ? `${task} completed successfully` : `${task} failed`,
            timestamp: new Date().toISOString()
        };
    }

    /**
     * Execute coordination hooks
     */
    async executeHooks(phase, agent, context) {
        try {
            // This would integrate with Claude-Flow hooks
            // For now, we just emit events for monitoring
            this.emit('hookExecuted', {
                phase,
                agentId: agent.id,
                agentType: agent.type,
                executionId: context.execution.id,
                stepId: context.step.id,
                timestamp: new Date().toISOString()
            });
        } catch (error) {
            // Hook failures should not stop execution
            this.emit('hookFailed', {
                phase,
                agentId: agent.id,
                error: error.message,
                timestamp: new Date().toISOString()
            });
        }
    }

    /**
     * Setup coordination patterns
     */
    async setupMeshCoordination(agents, step, execution) {
        // Setup full mesh communication between agents
        for (const agent of agents) {
            agent.communication.coordinationChannel = 'mesh';
            agent.communication.peers = agents.filter(a => a.id !== agent.id).map(a => a.id);
        }
    }

    async setupHierarchicalCoordination(coordinator, agents, step, execution) {
        // Setup hierarchical communication
        coordinator.communication.coordinationChannel = 'hierarchical-root';
        coordinator.communication.subordinates = agents.filter(a => a.id !== coordinator.id).map(a => a.id);
        
        for (const agent of agents) {
            if (agent.id !== coordinator.id) {
                agent.communication.coordinationChannel = 'hierarchical-worker';
                agent.communication.coordinator = coordinator.id;
            }
        }
    }

    async setupHubSpokeCoordination(hub, agents, step, execution) {
        // Setup hub-spoke communication
        hub.communication.coordinationChannel = 'hub';
        hub.communication.spokes = agents.filter(a => a.id !== hub.id).map(a => a.id);
        
        for (const agent of agents) {
            if (agent.id !== hub.id) {
                agent.communication.coordinationChannel = 'spoke';
                agent.communication.hub = hub.id;
            }
        }
    }

    /**
     * Execute coordinated tasks with different patterns
     */
    async executeCoordinatedTasks(agents, tasks, step, execution) {
        // Execute tasks with full coordination between agents
        return Promise.all(
            agents.map(agent => this.executeAgentTasks(agent, tasks, step, execution))
        );
    }

    async executeHierarchicalTasks(coordinator, agents, tasks, step, execution) {
        // Coordinator delegates tasks to subordinates
        const subordinates = agents.filter(a => a.id !== coordinator.id);
        const taskGroups = this.distributeTasks(tasks, subordinates);
        
        // Execute coordinator oversight
        const coordinatorPromise = this.executeAgentTasks(coordinator, ['coordinate-execution'], step, execution);
        
        // Execute subordinate tasks
        const subordinatePromises = taskGroups.map(({ agent, tasks }) => 
            this.executeAgentTasks(agent, tasks, step, execution)
        );

        const [coordinatorResult, ...subordinateResults] = await Promise.all([
            coordinatorPromise,
            ...subordinatePromises
        ]);

        return [coordinatorResult, ...subordinateResults];
    }

    async executeHubSpokeTasks(hub, agents, tasks, step, execution) {
        // Hub coordinates all spoke agents
        const spokes = agents.filter(a => a.id !== hub.id);
        
        // Hub starts coordination
        const hubPromise = this.executeAgentTasks(hub, ['hub-coordination'], step, execution);
        
        // Spokes execute tasks in parallel
        const spokePromises = spokes.map(spoke => 
            this.executeAgentTasks(spoke, tasks, step, execution)
        );

        const [hubResult, ...spokeResults] = await Promise.all([
            hubPromise,
            ...spokePromises
        ]);

        return [hubResult, ...spokeResults];
    }

    /**
     * Utility methods
     */
    distributeTasks(tasks, agents) {
        const taskGroups = [];
        const tasksPerAgent = Math.ceil(tasks.length / agents.length);
        
        for (let i = 0; i < agents.length; i++) {
            const startIndex = i * tasksPerAgent;
            const endIndex = Math.min(startIndex + tasksPerAgent, tasks.length);
            const agentTasks = tasks.slice(startIndex, endIndex);
            
            if (agentTasks.length > 0) {
                taskGroups.push({
                    agent: agents[i],
                    tasks: agentTasks
                });
            }
        }
        
        return taskGroups;
    }

    combineResults(results) {
        const combinedResult = {
            success: results.every(r => r && r.success),
            results: results,
            totalTasks: results.reduce((sum, r) => sum + (r?.results?.length || 0), 0),
            totalDuration: results.reduce((sum, r) => sum + (r?.duration || 0), 0),
            outputs: results.map(r => r?.output).filter(o => o),
            errors: results.filter(r => !r?.success).map(r => r?.error || 'Unknown error')
        };

        return combinedResult;
    }

    aggregateTaskResults(taskResults) {
        return {
            completedTasks: taskResults.filter(r => r.success).length,
            failedTasks: taskResults.filter(r => !r.success).length,
            totalDuration: taskResults.reduce((sum, r) => sum + r.duration, 0),
            outputs: taskResults.map(r => r.output)
        };
    }

    areDependenciesSatisfied(step, executedSteps) {
        if (!step.dependsOn || step.dependsOn.length === 0) {
            return true;
        }
        
        return step.dependsOn.every(dep => executedSteps.includes(dep));
    }

    buildDependencyLevels(steps) {
        const levels = [];
        const remaining = [...steps];
        const completed = new Set();
        
        while (remaining.length > 0) {
            const currentLevel = [];
            
            for (let i = remaining.length - 1; i >= 0; i--) {
                const step = remaining[i];
                
                if (!step.dependsOn || step.dependsOn.every(dep => completed.has(dep))) {
                    currentLevel.push(step);
                    completed.add(step.id);
                    remaining.splice(i, 1);
                }
            }
            
            if (currentLevel.length === 0) {
                throw new Error('Circular dependency detected in workflow steps');
            }
            
            levels.push(currentLevel);
        }
        
        return levels;
    }

    evaluateCondition(condition, context) {
        // Simple condition evaluation - extend as needed
        try {
            const fn = new Function('context', `return ${condition}`);
            return fn(context);
        } catch (error) {
            return false;
        }
    }

    validateSuccessCriteria(criteria, result) {
        for (const [criterion, threshold] of Object.entries(criteria)) {
            const value = this.extractMetricValue(criterion, result);
            if (value < threshold) {
                return false;
            }
        }
        return true;
    }

    extractMetricValue(criterion, result) {
        // Extract metric value from result based on criterion name
        switch (criterion) {
            case 'completeness':
            case 'success_rate':
                return result.success ? 1.0 : 0.0;
            case 'task_completion_rate':
                return result.results ? 
                    result.results.filter(r => r.success).length / result.results.length : 0.0;
            default:
                return result[criterion] || 0.0;
        }
    }

    async handleStepError(execution, step, error) {
        const errorPolicy = step.onError || 'retry';
        
        switch (errorPolicy) {
            case 'retry':
                // Retry logic would be implemented here
                break;
            case 'compensate':
                // Compensation logic would be implemented here
                break;
            case 'rollback':
                // Rollback logic would be implemented here
                break;
            case 'escalate':
                // Escalation logic would be implemented here
                break;
            default:
                // Continue with error
                break;
        }
    }

    async checkResourceLimits(execution, step) {
        const currentMemory = process.memoryUsage().heapUsed / 1024 / 1024; // MB
        const memoryThreshold = this.config.performance.memoryThreshold * 1024; // MB
        
        if (currentMemory > memoryThreshold) {
            throw new Error(`Memory usage ${currentMemory}MB exceeds threshold ${memoryThreshold}MB`);
        }
        
        if (execution.activeAgents.size >= this.config.parallelism.maxAgentsPerStep) {
            throw new Error(`Active agent count ${execution.activeAgents.size} exceeds limit ${this.config.parallelism.maxAgentsPerStep}`);
        }
    }

    /**
     * Agent management methods
     */
    async pauseAgent(agent) {
        agent.status = 'paused';
        // Implementation for pausing agent execution
    }

    async resumeAgent(agent) {
        agent.status = 'running';
        // Implementation for resuming agent execution
    }

    async cancelAgent(agent) {
        agent.status = 'cancelling';
        
        if (agent.process && agent.process.terminate) {
            await agent.process.terminate();
        }
        
        agent.status = 'cancelled';
    }

    async terminateAgent(agent) {
        agent.status = 'terminating';
        
        if (agent.process && agent.process.terminate) {
            await agent.process.terminate();
        }
        
        agent.status = 'terminated';
        
        this.emit('agentTerminated', {
            agentId: agent.id,
            agentType: agent.type,
            metrics: agent.metrics,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Resource monitoring and management
     */
    startResourceMonitoring() {
        setInterval(() => {
            this.collectResourceMetrics();
        }, 30000); // Every 30 seconds
    }

    collectResourceMetrics() {
        const memoryUsage = process.memoryUsage();
        const cpuUsage = process.cpuUsage();
        
        this.executionMetrics.resourceUsage.memory.push({
            timestamp: Date.now(),
            heapUsed: memoryUsage.heapUsed,
            heapTotal: memoryUsage.heapTotal,
            external: memoryUsage.external
        });
        
        this.executionMetrics.resourceUsage.cpu.push({
            timestamp: Date.now(),
            user: cpuUsage.user,
            system: cpuUsage.system
        });
        
        this.executionMetrics.resourceUsage.agents.push({
            timestamp: Date.now(),
            active: this.agentPool.size,
            executions: this.activeExecutions.size
        });
        
        // Keep only last 100 measurements
        ['memory', 'cpu', 'agents'].forEach(metric => {
            if (this.executionMetrics.resourceUsage[metric].length > 100) {
                this.executionMetrics.resourceUsage[metric] = 
                    this.executionMetrics.resourceUsage[metric].slice(-100);
            }
        });
    }

    startQueueProcessor() {
        // Process execution queue
        setInterval(() => {
            this.processExecutionQueue();
        }, 1000);
    }

    processExecutionQueue() {
        while (this.executionQueue.length > 0 && 
               this.activeExecutions.size < this.config.maxConcurrent) {
            const queuedExecution = this.executionQueue.shift();
            this.execute(queuedExecution.instance).catch(error => {
                this.emit('queuedExecutionFailed', {
                    workflowId: queuedExecution.instance.id,
                    error: error.message
                });
            });
        }
    }

    /**
     * Utility and helper methods
     */
    findExecutionByWorkflowId(workflowId) {
        for (const execution of this.activeExecutions.values()) {
            if (execution.workflowId === workflowId) {
                return execution;
            }
        }
        return null;
    }

    updateExecutionMetrics(execution) {
        const duration = execution.endTime - execution.startTime;
        
        // Update average execution time
        const totalTime = this.executionMetrics.averageExecutionTime * 
                         (this.executionMetrics.completedExecutions - 1) + duration;
        this.executionMetrics.averageExecutionTime = totalTime / this.executionMetrics.completedExecutions;
        
        // Update step metrics
        for (const [stepId, stepTime] of Object.entries(execution.metrics.stepTimes)) {
            if (!this.executionMetrics.stepMetrics[stepId]) {
                this.executionMetrics.stepMetrics[stepId] = {
                    totalExecutions: 0,
                    totalTime: 0,
                    averageTime: 0,
                    minTime: Infinity,
                    maxTime: 0
                };
            }
            
            const stepMetrics = this.executionMetrics.stepMetrics[stepId];
            stepMetrics.totalExecutions++;
            stepMetrics.totalTime += stepTime;
            stepMetrics.averageTime = stepMetrics.totalTime / stepMetrics.totalExecutions;
            stepMetrics.minTime = Math.min(stepMetrics.minTime, stepTime);
            stepMetrics.maxTime = Math.max(stepMetrics.maxTime, stepTime);
        }
    }

    async cleanupExecution(execution) {
        // Cleanup any remaining resources
        for (const [agentId, agent] of execution.activeAgents) {
            if (agent.status !== 'terminated') {
                await this.terminateAgent(agent);
            }
        }
        
        execution.activeAgents.clear();
    }

    handleAgentMessage(agent, message) {
        agent.communication.inbox.push({
            timestamp: Date.now(),
            message
        });
        
        this.emit('agentMessage', {
            agentId: agent.id,
            message,
            timestamp: new Date().toISOString()
        });
    }

    handleAgentTermination(agent) {
        this.emit('agentTerminated', {
            agentId: agent.id,
            agentType: agent.type,
            finalStatus: agent.status,
            metrics: agent.metrics,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Get engine metrics and status
     */
    getMetrics() {
        return {
            ...this.executionMetrics,
            activeExecutions: this.activeExecutions.size,
            queuedExecutions: this.executionQueue.length,
            activeAgents: this.agentPool.size,
            resourceUsage: {
                memory: process.memoryUsage(),
                cpu: process.cpuUsage()
            },
            throughput: this.calculateThroughput()
        };
    }

    calculateThroughput() {
        // Calculate executions per minute
        const uptime = Date.now() - (this.startTime || Date.now());
        const uptimeMinutes = uptime / (1000 * 60);
        return uptimeMinutes > 0 ? this.executionMetrics.completedExecutions / uptimeMinutes : 0;
    }

    /**
     * Shutdown workflow engine
     */
    async shutdown() {
        this.isRunning = false;
        
        // Cancel all active executions
        for (const execution of this.activeExecutions.values()) {
            try {
                await this.cancel(execution.instance);
            } catch (error) {
                // Log but continue shutdown
            }
        }
        
        this.activeExecutions.clear();
        this.executionQueue.length = 0;
        this.agentPool.clear();
        
        this.emit('engineShutdown', {
            engineId: this.id,
            timestamp: new Date().toISOString()
        });
    }
}

module.exports = WorkflowEngine;