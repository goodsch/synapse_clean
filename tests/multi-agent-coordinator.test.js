/**
 * Multi-Agent Coordinator Tests
 * Comprehensive test suite for coordination system validation
 */

const MultiAgentCoordinator = require('../src/coordination/multi-agent-coordinator');

describe('MultiAgentCoordinator', () => {
    let coordinator;
    
    beforeEach(async () => {
        coordinator = new MultiAgentCoordinator({
            maxAgents: 10,
            monitoring: false, // Disable monitoring for tests
            faultTolerance: true
        });
        await coordinator.initialize();
    });
    
    afterEach(async () => {
        if (coordinator) {
            await coordinator.shutdown();
        }
    });
    
    describe('Initialization', () => {
        test('should initialize coordinator successfully', () => {
            expect(coordinator).toBeDefined();
            expect(coordinator.isRunning).toBe(true);
            expect(coordinator.agents.size).toBe(0);
        });
        
        test('should have correct configuration', () => {
            expect(coordinator.config.maxAgents).toBe(10);
            expect(coordinator.config.faultTolerance).toBe(true);
            expect(coordinator.config.coordinationOverhead).toBe(0.05);
        });
        
        test('should have all coordination patterns available', () => {
            const expectedPatterns = [
                'master-worker',
                'peer-to-peer', 
                'hierarchical',
                'mesh',
                'pipeline',
                'scatter-gather'
            ];
            
            expectedPatterns.forEach(pattern => {
                expect(coordinator.patterns[pattern]).toBeDefined();
                expect(typeof coordinator.patterns[pattern]).toBe('function');
            });
        });
    });
    
    describe('Agent Registration', () => {
        test('should register agent successfully', async () => {
            const agentConfig = {
                type: 'test-agent',
                capabilities: ['testing', 'validation'],
                resources: { cpu: 1, memory: 256 }
            };
            
            const agentId = await coordinator.registerAgent(agentConfig);
            
            expect(agentId).toBeDefined();
            expect(coordinator.agents.has(agentId)).toBe(true);
            
            const agent = coordinator.agents.get(agentId);
            expect(agent.type).toBe('test-agent');
            expect(agent.status).toBe('ready');
            expect(agent.capabilities).toEqual(['testing', 'validation']);
        });
        
        test('should generate unique agent IDs', async () => {
            const agentConfig = {
                type: 'duplicate-test',
                capabilities: ['testing']
            };
            
            const agentId1 = await coordinator.registerAgent(agentConfig);
            const agentId2 = await coordinator.registerAgent(agentConfig);
            
            expect(agentId1).not.toBe(agentId2);
            expect(coordinator.agents.size).toBe(2);
        });
        
        test('should initialize agent with default values', async () => {
            const agentConfig = {
                type: 'minimal-agent'
            };
            
            const agentId = await coordinator.registerAgent(agentConfig);
            const agent = coordinator.agents.get(agentId);
            
            expect(agent.capabilities).toEqual([]);
            expect(agent.dependencies).toEqual([]);
            expect(agent.resources).toEqual({});
            expect(agent.tasks.size).toBe(0);
        });
    });
    
    describe('Workflow Coordination', () => {
        let testAgents;
        
        beforeEach(async () => {
            // Register test agents
            testAgents = [];
            for (let i = 0; i < 3; i++) {
                const agentId = await coordinator.registerAgent({
                    type: 'worker-agent',
                    capabilities: ['task-execution', 'data-processing'],
                    resources: { cpu: 1, memory: 256 }
                });
                testAgents.push(agentId);
            }
        });
        
        test('should create workflow successfully', async () => {
            const workflowConfig = {
                name: 'Test Workflow',
                pattern: 'master-worker',
                tasks: [
                    {
                        id: 'task-1',
                        requiredCapabilities: ['task-execution'],
                        priority: 'high'
                    },
                    {
                        id: 'task-2',
                        requiredCapabilities: ['data-processing'],
                        priority: 'medium'
                    }
                ]
            };
            
            const workflowId = await coordinator.coordinateWorkflow(workflowConfig);
            
            expect(workflowId).toBeDefined();
            expect(coordinator.workflowStates.has(workflowId)).toBe(true);
            
            const workflow = coordinator.workflowStates.get(workflowId);
            expect(workflow.name).toBe('Test Workflow');
            expect(workflow.pattern).toBe('master-worker');
            expect(workflow.status).toBe('executing');
        });
        
        test('should distribute tasks to appropriate agents', async () => {
            const workflowConfig = {
                name: 'Task Distribution Test',
                pattern: 'master-worker',
                tasks: [
                    {
                        id: 'execution-task',
                        requiredCapabilities: ['task-execution'],
                        priority: 'high'
                    }
                ]
            };
            
            const workflowId = await coordinator.coordinateWorkflow(workflowConfig);
            
            // Wait a bit for task distribution
            await new Promise(resolve => setTimeout(resolve, 100));
            
            const workflow = coordinator.workflowStates.get(workflowId);
            expect(workflow.assignedAgents.size).toBeGreaterThan(0);
            
            // Check that at least one agent has the task
            let taskAssigned = false;
            for (const agentId of testAgents) {
                const agent = coordinator.agents.get(agentId);
                if (agent.tasks.size > 0) {
                    taskAssigned = true;
                    expect(agent.status).toBe('running');
                    break;
                }
            }
            expect(taskAssigned).toBe(true);
        });
        
        test('should handle unsupported coordination pattern', async () => {
            const workflowConfig = {
                name: 'Invalid Pattern Test',
                pattern: 'nonexistent-pattern',
                tasks: []
            };
            
            await expect(coordinator.coordinateWorkflow(workflowConfig))
                .rejects
                .toThrow('Unsupported coordination pattern: nonexistent-pattern');
        });
    });
    
    describe('Agent Selection', () => {
        let agents;
        
        beforeEach(async () => {
            agents = {};
            
            // Register diverse agents
            agents.generalist = await coordinator.registerAgent({
                type: 'generalist',
                capabilities: ['general-processing'],
                resources: { cpu: 1, memory: 256 }
            });
            
            agents.specialist = await coordinator.registerAgent({
                type: 'specialist',
                capabilities: ['specialized-task', 'advanced-processing'],
                resources: { cpu: 2, memory: 512 }
            });
            
            agents.highPerformance = await coordinator.registerAgent({
                type: 'high-performance',
                capabilities: ['specialized-task', 'performance-critical'],
                resources: { cpu: 4, memory: 1024 }
            });
        });
        
        test('should select agent with matching capabilities', async () => {
            const task = {
                id: 'specialized-task',
                requiredCapabilities: ['specialized-task'],
                priority: 'medium'
            };
            
            const selectedAgent = await coordinator.selectOptimalAgent(task);
            
            expect(selectedAgent).toBeDefined();
            expect(selectedAgent.capabilities).toContain('specialized-task');
            // Should prefer specialist or high-performance over generalist
            expect(selectedAgent.id).not.toBe(agents.generalist);
        });
        
        test('should select agent with best capability match', async () => {
            const task = {
                id: 'performance-task',
                requiredCapabilities: ['specialized-task', 'performance-critical'],
                priority: 'high'
            };
            
            const selectedAgent = await coordinator.selectOptimalAgent(task);
            
            expect(selectedAgent).toBeDefined();
            expect(selectedAgent.id).toBe(agents.highPerformance);
        });
        
        test('should return null when no suitable agent available', async () => {
            // Mark all agents as busy
            for (const agentId of Object.values(agents)) {
                const agent = coordinator.agents.get(agentId);
                agent.status = 'busy';
            }
            
            const task = {
                id: 'impossible-task',
                requiredCapabilities: ['impossible-capability'],
                priority: 'low'
            };
            
            const selectedAgent = await coordinator.selectOptimalAgent(task);
            expect(selectedAgent).toBeNull();
        });
    });
    
    describe('Performance Monitoring', () => {
        beforeEach(() => {
            // Enable monitoring for these tests
            coordinator.config.monitoring = true;
            coordinator.startPerformanceMonitoring();
        });
        
        test('should collect performance metrics', () => {
            coordinator.collectPerformanceMetrics();
            
            expect(coordinator.performanceMetrics.size).toBeGreaterThan(0);
            
            const latestMetrics = Array.from(coordinator.performanceMetrics.values()).pop();
            expect(latestMetrics).toHaveProperty('timestamp');
            expect(latestMetrics).toHaveProperty('uptime');
            expect(latestMetrics).toHaveProperty('activeAgents');
            expect(latestMetrics).toHaveProperty('totalAgents');
            expect(latestMetrics).toHaveProperty('coordinationOverhead');
        });
        
        test('should calculate coordination overhead', () => {
            const overhead = coordinator.calculateCoordinationOverhead();
            
            expect(typeof overhead).toBe('number');
            expect(overhead).toBeGreaterThanOrEqual(0);
            expect(overhead).toBeLessThanOrEqual(100);
        });
        
        test('should limit stored metrics', () => {
            // Simulate many metric collections
            for (let i = 0; i < 150; i++) {
                coordinator.performanceMetrics.set(Date.now() + i, {
                    timestamp: Date.now() + i,
                    testData: i
                });
            }
            
            coordinator.collectPerformanceMetrics();
            
            // Should limit to 100 measurements
            expect(coordinator.performanceMetrics.size).toBeLessThanOrEqual(101);
        });
    });
    
    describe('Communication', () => {
        let agentId;
        
        beforeEach(async () => {
            agentId = await coordinator.registerAgent({
                type: 'communication-test-agent',
                capabilities: ['testing']
            });
        });
        
        test('should send message to agent', async () => {
            const message = {
                type: 'test-message',
                data: 'Hello, Agent!'
            };
            
            const result = await coordinator.sendMessageToAgent(agentId, message);
            
            expect(result).toBe(true);
            expect(coordinator.messageQueue.length).toBeGreaterThan(0);
            
            const queuedMessage = coordinator.messageQueue.find(m => m.to === agentId);
            expect(queuedMessage).toBeDefined();
            expect(queuedMessage.message).toEqual(message);
        });
        
        test('should broadcast message to all agents', async () => {
            // Register multiple agents
            const agent2 = await coordinator.registerAgent({
                type: 'broadcast-test-agent-2',
                capabilities: ['testing']
            });
            
            const message = {
                type: 'broadcast-test',
                data: 'Broadcast to all!'
            };
            
            const result = await coordinator.broadcastMessage(message);
            
            expect(result).toBe(2); // Should succeed for both agents
            
            // Check that messages were queued for both agents
            const messages = coordinator.messageQueue.filter(m => m.message.type === 'broadcast-test');
            expect(messages.length).toBe(2);
        });
        
        test('should handle message to non-existent agent', async () => {
            const message = {
                type: 'test-message',
                data: 'Message to nowhere'
            };
            
            const result = await coordinator.sendMessageToAgent('non-existent-id', message);
            
            expect(result).toBe(false);
        });
    });
    
    describe('Task Management', () => {
        let agentId;
        
        beforeEach(async () => {
            agentId = await coordinator.registerAgent({
                type: 'task-test-agent',
                capabilities: ['task-execution', 'data-processing'],
                resources: { cpu: 2, memory: 512 }
            });
        });
        
        test('should assign task to agent', async () => {
            const task = {
                id: 'test-task-1',
                name: 'Test Task',
                requiredCapabilities: ['task-execution'],
                priority: 'medium',
                estimatedTime: 5000
            };
            
            const result = await coordinator.assignTaskToAgent(agentId, task);
            
            expect(result).toBe(true);
            
            const agent = coordinator.agents.get(agentId);
            expect(agent.status).toBe('running');
            expect(agent.tasks.has('test-task-1')).toBe(true);
            
            const assignedTask = agent.tasks.get('test-task-1');
            expect(assignedTask.assignedTo).toBe(agentId);
            expect(assignedTask.status).toBe('assigned');
        });
        
        test('should handle task completion', async () => {
            const task = {
                id: 'completion-test-task',
                name: 'Completion Test',
                requiredCapabilities: ['task-execution']
            };
            
            await coordinator.assignTaskToAgent(agentId, task);
            
            const result = {
                success: true,
                data: 'Task completed successfully'
            };
            
            await coordinator.handleTaskCompletion(agentId, 'completion-test-task', result);
            
            const agent = coordinator.agents.get(agentId);
            expect(agent.tasks.has('completion-test-task')).toBe(false);
            expect(agent.metrics.tasksCompleted).toBe(1);
        });
        
        test('should not assign task to non-existent agent', async () => {
            const task = {
                id: 'impossible-assignment',
                name: 'Impossible Task'
            };
            
            const result = await coordinator.assignTaskToAgent('non-existent-agent', task);
            
            expect(result).toBe(false);
        });
    });
    
    describe('Status and Health', () => {
        test('should return comprehensive coordination status', async () => {
            // Register some agents and workflows for a realistic status
            await coordinator.registerAgent({
                type: 'status-test-agent',
                capabilities: ['testing']
            });
            
            const status = coordinator.getCoordinationStatus();
            
            expect(status).toHaveProperty('coordinatorId');
            expect(status).toHaveProperty('isRunning', true);
            expect(status).toHaveProperty('uptime');
            expect(status.agents).toHaveProperty('total');
            expect(status.agents).toHaveProperty('active');
            expect(status.agents).toHaveProperty('ready');
            expect(status.workflows).toHaveProperty('total');
            expect(status.workflows).toHaveProperty('active');
            expect(status.workflows).toHaveProperty('completed');
            expect(status.performance).toBeDefined();
            expect(status.health).toHaveProperty('status', 'healthy');
        });
        
        test('should track system uptime', () => {
            const status = coordinator.getCoordinationStatus();
            
            expect(status.uptime).toBeGreaterThan(0);
            expect(typeof status.uptime).toBe('number');
        });
    });
    
    describe('Shutdown', () => {
        test('should shutdown gracefully', async () => {
            // Register an agent to make shutdown more realistic
            await coordinator.registerAgent({
                type: 'shutdown-test-agent',
                capabilities: ['testing']
            });
            
            await coordinator.shutdown();
            
            expect(coordinator.isRunning).toBe(false);
            expect(coordinator.agents.size).toBe(0);
            expect(coordinator.workflowStates.size).toBe(0);
            expect(coordinator.performanceMetrics.size).toBe(0);
        });
        
        test('should clear all data on shutdown', async () => {
            // Add some data
            await coordinator.registerAgent({
                type: 'data-test-agent',
                capabilities: ['testing']
            });
            
            coordinator.performanceMetrics.set(Date.now(), { test: 'data' });
            coordinator.dependencyGraph.set('test-key', { test: 'dependency' });
            
            await coordinator.shutdown();
            
            expect(coordinator.agents.size).toBe(0);
            expect(coordinator.workflowStates.size).toBe(0);
            expect(coordinator.dependencyGraph.size).toBe(0);
            expect(coordinator.resourcePool.size).toBe(0);
            expect(coordinator.performanceMetrics.size).toBe(0);
            expect(coordinator.communicationChannels.size).toBe(0);
        });
    });
    
    describe('Error Handling', () => {
        test('should handle invalid agent configuration gracefully', async () => {
            const invalidConfig = null;
            
            await expect(coordinator.registerAgent(invalidConfig))
                .rejects
                .toThrow();
        });
        
        test('should handle workflow creation errors', async () => {
            const invalidWorkflow = {
                pattern: 'invalid-pattern',
                tasks: 'not-an-array'
            };
            
            await expect(coordinator.coordinateWorkflow(invalidWorkflow))
                .rejects
                .toThrow();
        });
        
        test('should handle task completion for non-existent task', async () => {
            const agentId = await coordinator.registerAgent({
                type: 'error-test-agent',
                capabilities: ['testing']
            });
            
            // Should not throw error, but should handle gracefully
            await expect(coordinator.handleTaskCompletion(agentId, 'non-existent-task', {}))
                .resolves
                .not
                .toThrow();
        });
    });
    
    describe('Load Balancing', () => {
        let agents;
        
        beforeEach(async () => {
            agents = [];
            for (let i = 0; i < 3; i++) {
                const agentId = await coordinator.registerAgent({
                    type: `load-test-agent-${i}`,
                    capabilities: ['load-testing'],
                    resources: { cpu: 1, memory: 256 }
                });
                agents.push(agentId);
            }
        });
        
        test('should distribute tasks evenly among agents', async () => {
            const tasks = [];
            for (let i = 0; i < 6; i++) {
                tasks.push({
                    id: `load-task-${i}`,
                    requiredCapabilities: ['load-testing'],
                    priority: 'medium'
                });
            }
            
            // Assign all tasks
            const assignments = [];
            for (const task of tasks) {
                const selectedAgent = await coordinator.selectOptimalAgent(task);
                if (selectedAgent) {
                    await coordinator.assignTaskToAgent(selectedAgent.id, task);
                    assignments.push(selectedAgent.id);
                }
            }
            
            // Check that tasks are distributed
            expect(assignments.length).toBe(6);
            
            // Verify load distribution
            const loadCounts = new Map();
            for (const agentId of agents) {
                const agent = coordinator.agents.get(agentId);
                loadCounts.set(agentId, agent.tasks.size);
            }
            
            const loads = Array.from(loadCounts.values());
            const maxLoad = Math.max(...loads);
            const minLoad = Math.min(...loads);
            
            // Load should be reasonably balanced (max difference of 1-2 tasks)
            expect(maxLoad - minLoad).toBeLessThanOrEqual(2);
        });
    });
});

describe('Coordination Patterns', () => {
    let coordinator;
    
    beforeEach(async () => {
        coordinator = new MultiAgentCoordinator({
            maxAgents: 10,
            monitoring: false
        });
        await coordinator.initialize();
    });
    
    afterEach(async () => {
        await coordinator.shutdown();
    });
    
    describe('Master-Worker Pattern', () => {
        test('should initialize master-worker pattern', () => {
            const workflow = {
                id: 'test-workflow',
                name: 'Master-Worker Test',
                pattern: 'master-worker',
                tasks: []
            };
            
            coordinator.initMasterWorkerPattern(workflow);
            
            expect(workflow.coordinationPattern.type).toBe('master-worker');
            expect(workflow.coordinationPattern.master).toBeNull();
            expect(workflow.coordinationPattern.workers).toBeInstanceOf(Set);
            expect(workflow.coordinationPattern.taskQueue).toBeInstanceOf(Array);
        });
    });
    
    describe('Mesh Pattern', () => {
        test('should initialize mesh pattern', () => {
            const workflow = {
                id: 'mesh-test',
                name: 'Mesh Test',
                pattern: 'mesh',
                tasks: []
            };
            
            coordinator.initMeshPattern(workflow);
            
            expect(workflow.coordinationPattern.type).toBe('mesh');
            expect(workflow.coordinationPattern.nodes).toBeInstanceOf(Set);
            expect(workflow.coordinationPattern.connections).toBeInstanceOf(Map);
            expect(workflow.coordinationPattern.broadcastProtocol).toBe('flooding');
        });
    });
    
    describe('Pipeline Pattern', () => {
        test('should initialize pipeline pattern', () => {
            const workflow = {
                id: 'pipeline-test',
                name: 'Pipeline Test',
                pattern: 'pipeline',
                tasks: []
            };
            
            coordinator.initPipelinePattern(workflow);
            
            expect(workflow.coordinationPattern.type).toBe('pipeline');
            expect(workflow.coordinationPattern.stages).toBeInstanceOf(Array);
            expect(workflow.coordinationPattern.currentStage).toBe(0);
            expect(workflow.coordinationPattern.buffer).toBeInstanceOf(Map);
        });
    });
});