/**
 * Workflow State Machine
 * Manages workflow state transitions with validation, persistence, and recovery
 * Ensures consistency and reliability in workflow execution
 */

const EventEmitter = require('events');
const { v4: uuidv4 } = require('uuid');

/**
 * State Machine Implementation
 * Handles state definitions, transitions, and validation
 */
class StateMachine extends EventEmitter {
    constructor(options = {}) {
        super();
        
        this.id = uuidv4();
        this.states = options.states || this.getDefaultStates();
        this.initialState = options.initialState || 'pending';
        this.allowSelfTransitions = options.allowSelfTransitions !== false;
        this.validateTransitions = options.validateTransitions !== false;
        this.persistState = options.persistState !== false;
        
        // State instances registry
        this.instances = new Map();
        
        // Transition history for debugging
        this.transitionHistory = new Map();
        
        // Validation and constraints
        this.constraints = options.constraints || {};
        this.guards = options.guards || {};
        this.actions = options.actions || {};
        
        // Performance monitoring
        this.metrics = {
            totalTransitions: 0,
            transitionsByState: {},
            transitionFailures: 0,
            averageTransitionTime: 0
        };

        this.validateStateDefinitions();
    }

    /**
     * Get default workflow states
     */
    getDefaultStates() {
        return {
            'pending': {
                description: 'Workflow is queued and waiting to start',
                transitions: ['running', 'cancelled'],
                metadata: {
                    terminal: false,
                    restartable: true
                }
            },
            'running': {
                description: 'Workflow is actively executing',
                transitions: ['paused', 'completed', 'failed', 'cancelled'],
                metadata: {
                    terminal: false,
                    restartable: false
                }
            },
            'paused': {
                description: 'Workflow execution is temporarily suspended',
                transitions: ['running', 'cancelled'],
                metadata: {
                    terminal: false,
                    restartable: true
                }
            },
            'completed': {
                description: 'Workflow has finished successfully',
                transitions: ['running'], // Allow restart
                metadata: {
                    terminal: true,
                    restartable: true,
                    success: true
                }
            },
            'failed': {
                description: 'Workflow has encountered an unrecoverable error',
                transitions: ['running', 'cancelled'], // Allow retry or cancel
                metadata: {
                    terminal: true,
                    restartable: true,
                    success: false
                }
            },
            'cancelled': {
                description: 'Workflow was cancelled by user or system',
                transitions: [],
                metadata: {
                    terminal: true,
                    restartable: false,
                    success: false
                }
            },
            'compensating': {
                description: 'Workflow is running compensation logic',
                transitions: ['completed', 'failed', 'cancelled'],
                metadata: {
                    terminal: false,
                    restartable: false,
                    compensation: true
                }
            },
            'rolling-back': {
                description: 'Workflow is rolling back changes',
                transitions: ['failed', 'cancelled'],
                metadata: {
                    terminal: false,
                    restartable: false,
                    rollback: true
                }
            }
        };
    }

    /**
     * Validate state definitions
     */
    validateStateDefinitions() {
        if (!this.states || typeof this.states !== 'object') {
            throw new Error('State definitions must be provided as an object');
        }

        // Validate initial state exists
        if (!this.states[this.initialState]) {
            throw new Error(`Initial state '${this.initialState}' is not defined`);
        }

        // Validate all referenced transition states exist
        for (const [stateName, stateConfig] of Object.entries(this.states)) {
            if (!stateConfig.transitions || !Array.isArray(stateConfig.transitions)) {
                throw new Error(`State '${stateName}' must have a transitions array`);
            }

            for (const transition of stateConfig.transitions) {
                if (!this.states[transition]) {
                    throw new Error(`State '${stateName}' references unknown transition state '${transition}'`);
                }
            }
        }

        // Initialize metrics for each state
        for (const stateName of Object.keys(this.states)) {
            this.metrics.transitionsByState[stateName] = 0;
        }
    }

    /**
     * Create a new state machine instance
     */
    createInstance(initialState = null) {
        const instanceId = uuidv4();
        const startState = initialState || this.initialState;
        
        const instance = {
            id: instanceId,
            currentState: startState,
            previousState: null,
            createdAt: new Date().toISOString(),
            lastTransition: null,
            transitionCount: 0,
            metadata: {
                locked: false,
                context: {},
                history: []
            }
        };

        this.instances.set(instanceId, instance);
        this.transitionHistory.set(instanceId, []);

        this.emit('instanceCreated', {
            instanceId,
            initialState: startState,
            timestamp: instance.createdAt
        });

        return instance;
    }

    /**
     * Perform state transition
     */
    async transition(instance, targetState, context = {}) {
        if (!instance || !instance.id) {
            throw new Error('Invalid state machine instance');
        }

        const instanceId = instance.id;
        const currentState = instance.currentState;
        const startTime = Date.now();

        // Validate instance exists
        if (!this.instances.has(instanceId)) {
            throw new Error(`State machine instance not found: ${instanceId}`);
        }

        // Check if instance is locked
        if (instance.metadata.locked) {
            throw new Error(`State machine instance is locked: ${instanceId}`);
        }

        // Validate target state exists
        if (!this.states[targetState]) {
            throw new Error(`Target state '${targetState}' is not defined`);
        }

        // Check self-transition
        if (currentState === targetState && !this.allowSelfTransitions) {
            throw new Error(`Self-transition to '${targetState}' is not allowed`);
        }

        // Validate transition is allowed
        if (this.validateTransitions) {
            const allowedTransitions = this.states[currentState].transitions;
            if (!allowedTransitions.includes(targetState)) {
                throw new Error(`Transition from '${currentState}' to '${targetState}' is not allowed`);
            }
        }

        // Execute pre-transition guards
        if (await this.executeGuards(instance, currentState, targetState, context) === false) {
            throw new Error(`Transition guard failed for '${currentState}' -> '${targetState}'`);
        }

        try {
            // Lock instance during transition
            instance.metadata.locked = true;

            // Execute pre-transition actions
            await this.executeActions('before', instance, currentState, targetState, context);

            // Perform the transition
            instance.previousState = currentState;
            instance.currentState = targetState;
            instance.lastTransition = new Date().toISOString();
            instance.transitionCount++;
            instance.metadata.context = { ...instance.metadata.context, ...context };

            // Add to history
            const historyEntry = {
                from: currentState,
                to: targetState,
                timestamp: instance.lastTransition,
                context: context,
                duration: Date.now() - startTime
            };

            instance.metadata.history.push(historyEntry);
            this.transitionHistory.get(instanceId).push(historyEntry);

            // Execute post-transition actions
            await this.executeActions('after', instance, currentState, targetState, context);

            // Update metrics
            this.updateMetrics(currentState, targetState, Date.now() - startTime);

            // Persist state if enabled
            if (this.persistState) {
                await this.persistInstanceState(instance);
            }

            // Emit transition event
            this.emit('stateTransition', {
                instanceId,
                from: currentState,
                to: targetState,
                timestamp: instance.lastTransition,
                context,
                duration: Date.now() - startTime
            });

            return {
                success: true,
                from: currentState,
                to: targetState,
                timestamp: instance.lastTransition,
                duration: Date.now() - startTime
            };

        } catch (error) {
            this.metrics.transitionFailures++;
            
            this.emit('transitionFailed', {
                instanceId,
                from: currentState,
                to: targetState,
                error: error.message,
                timestamp: new Date().toISOString()
            });

            throw error;
        } finally {
            // Always unlock instance
            instance.metadata.locked = false;
        }
    }

    /**
     * Execute transition guards
     */
    async executeGuards(instance, fromState, toState, context) {
        const guardKey = `${fromState}->${toState}`;
        const guard = this.guards[guardKey] || this.guards[toState];

        if (!guard) {
            return true; // No guard means transition is allowed
        }

        try {
            if (typeof guard === 'function') {
                return await guard(instance, fromState, toState, context);
            } else if (typeof guard === 'object' && guard.condition) {
                return await this.evaluateCondition(guard.condition, instance, context);
            }
            
            return true;
        } catch (error) {
            this.emit('guardError', {
                instanceId: instance.id,
                guardKey,
                error: error.message,
                timestamp: new Date().toISOString()
            });
            return false;
        }
    }

    /**
     * Execute transition actions
     */
    async executeActions(phase, instance, fromState, toState, context) {
        const actionKey = `${phase}:${fromState}->${toState}`;
        const actions = this.actions[actionKey] || this.actions[`${phase}:${toState}`];

        if (!actions) {
            return;
        }

        const actionsArray = Array.isArray(actions) ? actions : [actions];

        for (const action of actionsArray) {
            try {
                if (typeof action === 'function') {
                    await action(instance, fromState, toState, context);
                } else if (typeof action === 'object' && action.execute) {
                    await action.execute(instance, fromState, toState, context);
                }
            } catch (error) {
                this.emit('actionError', {
                    instanceId: instance.id,
                    actionKey,
                    phase,
                    error: error.message,
                    timestamp: new Date().toISOString()
                });
                
                // Continue with other actions unless critical
                if (action.critical !== false) {
                    throw error;
                }
            }
        }
    }

    /**
     * Evaluate condition expression
     */
    async evaluateCondition(condition, instance, context) {
        // Simple condition evaluation - can be extended
        if (typeof condition === 'string') {
            // Support simple expressions like "context.retry < 3"
            try {
                const fn = new Function('instance', 'context', `return ${condition}`);
                return fn(instance, context);
            } catch (error) {
                return false;
            }
        }
        
        return Boolean(condition);
    }

    /**
     * Get current state of instance
     */
    getCurrentState(instance) {
        if (!instance || !instance.id) {
            throw new Error('Invalid state machine instance');
        }

        return instance.currentState;
    }

    /**
     * Check if instance can transition to target state
     */
    canTransition(instance, targetState) {
        if (!instance || !instance.id) {
            return false;
        }

        const currentState = instance.currentState;
        
        // Check if target state exists
        if (!this.states[targetState]) {
            return false;
        }

        // Check if transition is allowed
        const allowedTransitions = this.states[currentState].transitions;
        return allowedTransitions.includes(targetState);
    }

    /**
     * Check if state is terminal
     */
    isTerminalState(stateName) {
        const state = this.states[stateName];
        return state && state.metadata && state.metadata.terminal === true;
    }

    /**
     * Check if state represents success
     */
    isSuccessState(stateName) {
        const state = this.states[stateName];
        return state && state.metadata && state.metadata.success === true;
    }

    /**
     * Check if state is restartable
     */
    isRestartableState(stateName) {
        const state = this.states[stateName];
        return state && state.metadata && state.metadata.restartable === true;
    }

    /**
     * Get allowed transitions from current state
     */
    getAllowedTransitions(instance) {
        if (!instance || !instance.id) {
            return [];
        }

        const currentState = instance.currentState;
        return this.states[currentState].transitions || [];
    }

    /**
     * Get instance transition history
     */
    getTransitionHistory(instance) {
        if (!instance || !instance.id) {
            return [];
        }

        return this.transitionHistory.get(instance.id) || [];
    }

    /**
     * Reset instance to initial state
     */
    async reset(instance, preserveHistory = false) {
        if (!instance || !instance.id) {
            throw new Error('Invalid state machine instance');
        }

        const previousState = instance.currentState;
        
        instance.currentState = this.initialState;
        instance.previousState = null;
        instance.lastTransition = new Date().toISOString();
        instance.transitionCount = 0;
        instance.metadata.context = {};

        if (!preserveHistory) {
            instance.metadata.history = [];
            this.transitionHistory.set(instance.id, []);
        }

        this.emit('instanceReset', {
            instanceId: instance.id,
            previousState,
            newState: instance.currentState,
            timestamp: instance.lastTransition,
            preserveHistory
        });

        return instance;
    }

    /**
     * Remove instance from registry
     */
    destroyInstance(instance) {
        if (!instance || !instance.id) {
            throw new Error('Invalid state machine instance');
        }

        const instanceId = instance.id;
        
        this.instances.delete(instanceId);
        this.transitionHistory.delete(instanceId);

        this.emit('instanceDestroyed', {
            instanceId,
            finalState: instance.currentState,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Update transition metrics
     */
    updateMetrics(fromState, toState, duration) {
        this.metrics.totalTransitions++;
        this.metrics.transitionsByState[fromState]++;
        
        // Update average transition time
        const totalTime = this.metrics.averageTransitionTime * (this.metrics.totalTransitions - 1) + duration;
        this.metrics.averageTransitionTime = totalTime / this.metrics.totalTransitions;
    }

    /**
     * Get state machine metrics
     */
    getMetrics() {
        return {
            ...this.metrics,
            activeInstances: this.instances.size,
            stateDistribution: this.getStateDistribution(),
            errorRate: this.metrics.totalTransitions > 0 ? 
                this.metrics.transitionFailures / this.metrics.totalTransitions : 0
        };
    }

    /**
     * Get distribution of instances across states
     */
    getStateDistribution() {
        const distribution = {};
        
        for (const stateName of Object.keys(this.states)) {
            distribution[stateName] = 0;
        }
        
        for (const instance of this.instances.values()) {
            distribution[instance.currentState]++;
        }
        
        return distribution;
    }

    /**
     * Persist instance state
     */
    async persistInstanceState(instance) {
        // This would integrate with the orchestrator's persistence layer
        // For now, we just emit an event
        this.emit('persistenceRequest', {
            instanceId: instance.id,
            state: {
                currentState: instance.currentState,
                previousState: instance.previousState,
                lastTransition: instance.lastTransition,
                transitionCount: instance.transitionCount,
                metadata: instance.metadata
            },
            timestamp: new Date().toISOString()
        });
    }

    /**
     * Restore instance from persisted state
     */
    async restoreInstance(persistedState) {
        const instance = {
            id: persistedState.instanceId,
            currentState: persistedState.currentState,
            previousState: persistedState.previousState,
            createdAt: persistedState.createdAt,
            lastTransition: persistedState.lastTransition,
            transitionCount: persistedState.transitionCount,
            metadata: persistedState.metadata || {
                locked: false,
                context: {},
                history: []
            }
        };

        this.instances.set(instance.id, instance);
        this.transitionHistory.set(instance.id, persistedState.history || []);

        this.emit('instanceRestored', {
            instanceId: instance.id,
            currentState: instance.currentState,
            timestamp: new Date().toISOString()
        });

        return instance;
    }

    /**
     * Register state transition guards
     */
    registerGuard(transition, guard) {
        this.guards[transition] = guard;
    }

    /**
     * Register state transition actions
     */
    registerAction(transition, action) {
        if (!this.actions[transition]) {
            this.actions[transition] = [];
        }
        
        if (Array.isArray(this.actions[transition])) {
            this.actions[transition].push(action);
        } else {
            this.actions[transition] = [this.actions[transition], action];
        }
    }

    /**
     * Get state definition
     */
    getStateDefinition(stateName) {
        return this.states[stateName];
    }

    /**
     * Get all state definitions
     */
    getAllStates() {
        return this.states;
    }

    /**
     * Validate state machine configuration
     */
    validateConfiguration() {
        const issues = [];

        // Check for unreachable states
        const reachableStates = new Set([this.initialState]);
        const toCheck = [this.initialState];
        
        while (toCheck.length > 0) {
            const current = toCheck.pop();
            const transitions = this.states[current].transitions;
            
            for (const transition of transitions) {
                if (!reachableStates.has(transition)) {
                    reachableStates.add(transition);
                    toCheck.push(transition);
                }
            }
        }

        for (const stateName of Object.keys(this.states)) {
            if (!reachableStates.has(stateName)) {
                issues.push({
                    type: 'unreachable_state',
                    state: stateName,
                    description: `State '${stateName}' is not reachable from initial state`
                });
            }
        }

        // Check for terminal states without exit transitions
        for (const [stateName, stateConfig] of Object.entries(this.states)) {
            if (stateConfig.metadata?.terminal && stateConfig.transitions.length > 0) {
                issues.push({
                    type: 'terminal_with_transitions',
                    state: stateName,
                    description: `Terminal state '${stateName}' has outgoing transitions`
                });
            }
        }

        return {
            valid: issues.length === 0,
            issues
        };
    }

    /**
     * Generate state machine diagram (DOT format)
     */
    generateDiagram() {
        let dot = 'digraph StateMachine {\n';
        dot += '  rankdir=LR;\n';
        dot += '  node [shape=ellipse];\n\n';

        // Mark initial state
        dot += `  "${this.initialState}" [style=bold];\n`;

        // Mark terminal states
        for (const [stateName, stateConfig] of Object.entries(this.states)) {
            if (stateConfig.metadata?.terminal) {
                dot += `  "${stateName}" [shape=doublecircle];\n`;
            }
        }

        dot += '\n';

        // Add transitions
        for (const [stateName, stateConfig] of Object.entries(this.states)) {
            for (const transition of stateConfig.transitions) {
                dot += `  "${stateName}" -> "${transition}";\n`;
            }
        }

        dot += '}\n';
        return dot;
    }
}

module.exports = StateMachine;