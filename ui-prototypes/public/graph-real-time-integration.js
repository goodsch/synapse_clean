/**
 * Graph Real-time Integration - Live Data Sync and API Integration
 * WebSocket feeds, REST API CRUD operations, collaborative editing
 */

class GraphRealTimeIntegration {
    constructor(graphInstance, options = {}) {
        this.graph = graphInstance;
        this.options = {
            apiBaseUrl: options.apiBaseUrl || '/api/graph',
            wsUrl: options.wsUrl || 'ws://localhost:8080/graph-updates',
            enableWebSocket: options.enableWebSocket !== false,
            enableREST: options.enableREST !== false,
            enableCollaboration: options.enableCollaboration !== false,
            syncInterval: options.syncInterval || 5000, // 5 seconds
            retryAttempts: options.retryAttempts || 3,
            retryDelay: options.retryDelay || 1000,
            ...options
        };
        
        // Connection state
        this.wsConnection = null;
        this.connectionState = 'disconnected';
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectDelay = 1000;
        
        // Sync state
        this.lastSyncTime = null;
        this.syncQueue = [];
        this.pendingOperations = new Map();
        this.operationId = 0;
        
        // Collaboration state
        this.sessionId = this.generateSessionId();
        this.userId = options.userId || 'anonymous-' + Math.random().toString(36).substr(2, 9);
        this.collaborators = new Map();
        this.cursor_positions = new Map();
        
        // Change tracking
        this.localChanges = [];
        this.remoteChanges = [];
        this.changeBuffer = new Map();
        
        // Version control
        this.currentVersion = 0;
        this.versionHistory = [];
        this.conflictResolution = options.conflictResolution || 'last-write-wins';
        
        // Performance optimization
        this.batchSize = options.batchSize || 50;
        this.batchTimeout = options.batchTimeout || 100;
        this.batchedUpdates = [];
        this.batchTimer = null;
        
        this.init();
    }

    init() {
        this.setupConnectionUI();
        this.setupEventListeners();
        
        if (this.options.enableWebSocket) {
            this.initializeWebSocket();
        }
        
        if (this.options.enableREST) {
            this.startSyncLoop();
        }
        
        console.log('🔄 Graph Real-time Integration initialized');
    }

    setupConnectionUI() {
        // Create status indicator if it doesn't exist
        let statusIndicator = document.getElementById('connection-status');
        if (!statusIndicator) {
            statusIndicator = document.createElement('div');
            statusIndicator.id = 'connection-status';
            statusIndicator.className = 'connection-status disconnected';
            statusIndicator.innerHTML = `
                <div class="status-dot"></div>
                <span class="status-text">Disconnected</span>
                <div class="collaborators-count">0 collaborators</div>
            `;
            
            // Add styles
            const styles = document.createElement('style');
            styles.textContent = `
                .connection-status {
                    position: fixed;
                    top: 10px;
                    left: 10px;
                    background: rgba(15, 15, 35, 0.95);
                    border: 1px solid #333;
                    border-radius: 6px;
                    padding: 0.5rem 1rem;
                    display: flex;
                    align-items: center;
                    gap: 0.5rem;
                    font-family: Inter, sans-serif;
                    font-size: 0.85rem;
                    backdrop-filter: blur(10px);
                    z-index: 1001;
                    transition: all 0.3s ease;
                }

                .status-dot {
                    width: 8px;
                    height: 8px;
                    border-radius: 50%;
                    background: #6b7280;
                    transition: background 0.3s ease;
                }

                .connection-status.connected .status-dot { background: #10b981; }
                .connection-status.connecting .status-dot { background: #f59e0b; animation: pulse 1s infinite; }
                .connection-status.error .status-dot { background: #ef4444; }
                .connection-status.syncing .status-dot { background: #8b5cf6; animation: pulse 0.5s infinite; }

                .status-text {
                    color: #a5b4fc;
                    font-weight: 500;
                }

                .collaborators-count {
                    color: #6b7280;
                    font-size: 0.75rem;
                    margin-left: 0.5rem;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.3; }
                }

                .sync-progress {
                    position: fixed;
                    top: 10px;
                    left: 50%;
                    transform: translateX(-50%);
                    background: rgba(139, 92, 246, 0.9);
                    color: white;
                    padding: 0.5rem 1rem;
                    border-radius: 6px;
                    font-size: 0.85rem;
                    z-index: 1002;
                    display: none;
                }

                .collaboration-cursors {
                    pointer-events: none;
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    z-index: 1000;
                }

                .collaborator-cursor {
                    position: absolute;
                    pointer-events: none;
                    transition: all 0.2s ease;
                }

                .cursor-pointer {
                    width: 0;
                    height: 0;
                    border-left: 8px solid transparent;
                    border-right: 8px solid transparent;
                    border-top: 12px solid;
                    transform: rotate(-45deg);
                }

                .cursor-label {
                    position: absolute;
                    top: -25px;
                    left: 15px;
                    background: rgba(0, 0, 0, 0.8);
                    color: white;
                    padding: 2px 6px;
                    border-radius: 3px;
                    font-size: 11px;
                    white-space: nowrap;
                }
            `;
            
            if (!document.head.querySelector('#realtime-styles')) {
                styles.id = 'realtime-styles';
                document.head.appendChild(styles);
            }
            
            document.body.appendChild(statusIndicator);
        }

        // Create sync progress indicator
        let progressIndicator = document.getElementById('sync-progress');
        if (!progressIndicator) {
            progressIndicator = document.createElement('div');
            progressIndicator.id = 'sync-progress';
            progressIndicator.className = 'sync-progress';
            document.body.appendChild(progressIndicator);
        }

        // Create collaboration cursors container
        let cursorsContainer = document.getElementById('collaboration-cursors');
        if (!cursorsContainer && this.options.enableCollaboration) {
            cursorsContainer = document.createElement('div');
            cursorsContainer.id = 'collaboration-cursors';
            cursorsContainer.className = 'collaboration-cursors';
            this.graph.container.appendChild(cursorsContainer);
        }
    }

    setupEventListeners() {
        // Listen for graph changes
        this.graph.container.addEventListener('nodeAdded', (event) => {
            this.handleLocalChange('node_added', event.detail);
        });

        this.graph.container.addEventListener('nodeUpdated', (event) => {
            this.handleLocalChange('node_updated', event.detail);
        });

        this.graph.container.addEventListener('nodeDeleted', (event) => {
            this.handleLocalChange('node_deleted', event.detail);
        });

        this.graph.container.addEventListener('linkAdded', (event) => {
            this.handleLocalChange('link_added', event.detail);
        });

        this.graph.container.addEventListener('linkUpdated', (event) => {
            this.handleLocalChange('link_updated', event.detail);
        });

        this.graph.container.addEventListener('linkDeleted', (event) => {
            this.handleLocalChange('link_deleted', event.detail);
        });

        // Listen for selection changes (for collaboration)
        if (this.options.enableCollaboration) {
            this.graph.container.addEventListener('selectionChange', (event) => {
                this.broadcastCursorPosition(event.detail);
            });

            // Mouse movement for cursor tracking
            this.graph.svg.on('mousemove', (event) => {
                const [x, y] = d3.pointer(event);
                this.broadcastCursorPosition({ x, y, type: 'cursor' });
            });
        }

        // Window visibility change
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && this.connectionState !== 'connected') {
                this.reconnect();
            }
        });

        // Before unload - send disconnect
        window.addEventListener('beforeunload', () => {
            if (this.wsConnection) {
                this.sendMessage('disconnect', { sessionId: this.sessionId });
            }
        });
    }

    // WebSocket Management
    initializeWebSocket() {
        this.updateConnectionStatus('connecting');
        
        try {
            this.wsConnection = new WebSocket(this.options.wsUrl);
            
            this.wsConnection.onopen = () => {
                console.log('📡 WebSocket connected');
                this.connectionState = 'connected';
                this.reconnectAttempts = 0;
                this.updateConnectionStatus('connected');
                
                // Send initial handshake
                this.sendMessage('handshake', {
                    sessionId: this.sessionId,
                    userId: this.userId,
                    timestamp: Date.now(),
                    graphVersion: this.currentVersion
                });
                
                // Request current collaborators
                this.sendMessage('request_collaborators', { sessionId: this.sessionId });
                
                // Process queued operations
                this.processQueuedOperations();
            };
            
            this.wsConnection.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleWebSocketMessage(data);
                } catch (error) {
                    console.error('Failed to parse WebSocket message:', error);
                }
            };
            
            this.wsConnection.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.connectionState = 'error';
                this.updateConnectionStatus('error');
            };
            
            this.wsConnection.onclose = (event) => {
                console.log('WebSocket disconnected:', event.code, event.reason);
                this.connectionState = 'disconnected';
                this.updateConnectionStatus('disconnected');
                
                // Clear collaborators
                this.collaborators.clear();
                this.updateCollaboratorsUI();
                this.clearCollaboratorCursors();
                
                // Attempt reconnection
                if (!event.wasClean && this.reconnectAttempts < this.maxReconnectAttempts) {
                    this.scheduleReconnect();
                }
            };
            
        } catch (error) {
            console.error('Failed to create WebSocket connection:', error);
            this.connectionState = 'error';
            this.updateConnectionStatus('error');
        }
    }

    scheduleReconnect() {
        this.reconnectAttempts++;
        const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1); // Exponential backoff
        
        console.log(`Attempting to reconnect in ${delay}ms (attempt ${this.reconnectAttempts})`);
        
        setTimeout(() => {
            if (this.connectionState !== 'connected') {
                this.initializeWebSocket();
            }
        }, delay);
    }

    reconnect() {
        if (this.wsConnection) {
            this.wsConnection.close();
        }
        this.reconnectAttempts = 0;
        this.initializeWebSocket();
    }

    sendMessage(type, data) {
        if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
            const message = {
                type,
                data,
                sessionId: this.sessionId,
                userId: this.userId,
                timestamp: Date.now(),
                operationId: this.generateOperationId()
            };
            
            this.wsConnection.send(JSON.stringify(message));
            return message.operationId;
        } else {
            // Queue operation for later
            this.syncQueue.push({ type, data, timestamp: Date.now() });
            return null;
        }
    }

    handleWebSocketMessage(message) {
        const { type, data, userId, timestamp, operationId } = message;
        
        // Ignore messages from ourselves
        if (userId === this.userId) return;
        
        switch (type) {
            case 'graph_update':
                this.handleRemoteGraphUpdate(data, { userId, timestamp, operationId });
                break;
                
            case 'node_added':
            case 'node_updated':
            case 'node_deleted':
            case 'link_added':
            case 'link_updated':
            case 'link_deleted':
                this.handleRemoteChange(type, data, { userId, timestamp, operationId });
                break;
                
            case 'cursor_position':
                this.updateCollaboratorCursor(userId, data);
                break;
                
            case 'collaborator_joined':
                this.handleCollaboratorJoined(data);
                break;
                
            case 'collaborator_left':
                this.handleCollaboratorLeft(data);
                break;
                
            case 'collaborators_list':
                this.updateCollaboratorsList(data.collaborators);
                break;
                
            case 'version_conflict':
                this.handleVersionConflict(data);
                break;
                
            case 'sync_request':
                this.handleSyncRequest(data);
                break;
                
            case 'batch_update':
                this.handleBatchUpdate(data);
                break;
                
            default:
                console.warn('Unknown WebSocket message type:', type);
        }
    }

    processQueuedOperations() {
        while (this.syncQueue.length > 0) {
            const operation = this.syncQueue.shift();
            this.sendMessage(operation.type, operation.data);
        }
    }

    // REST API Integration
    async apiRequest(method, endpoint, data = null) {
        const url = `${this.options.apiBaseUrl}${endpoint}`;
        const options = {
            method,
            headers: {
                'Content-Type': 'application/json',
                'X-Session-ID': this.sessionId,
                'X-User-ID': this.userId
            }
        };
        
        if (data && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
            options.body = JSON.stringify(data);
        }
        
        let attempts = 0;
        while (attempts < this.options.retryAttempts) {
            try {
                const response = await fetch(url, options);
                
                if (!response.ok) {
                    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
                }
                
                const responseData = await response.json();
                return responseData;
                
            } catch (error) {
                attempts++;
                console.error(`API request attempt ${attempts} failed:`, error);
                
                if (attempts < this.options.retryAttempts) {
                    await this.delay(this.options.retryDelay * attempts);
                } else {
                    throw error;
                }
            }
        }
    }

    // CRUD Operations
    async createNode(nodeData) {
        this.showSyncProgress('Creating node...');
        
        try {
            // Optimistic update
            const tempNode = { ...nodeData, id: nodeData.id || this.generateTempId() };
            this.graph.nodes.set(tempNode.id, tempNode);
            this.graph.updateNodes();
            
            // API call
            const result = await this.apiRequest('POST', '/nodes', nodeData);
            
            // Update with server response
            if (result.id !== tempNode.id) {
                this.graph.nodes.delete(tempNode.id);
                this.graph.nodes.set(result.id, result);
                this.graph.updateNodes();
            }
            
            // Broadcast change
            this.sendMessage('node_added', result);
            this.hideSyncProgress();
            
            return result;
            
        } catch (error) {
            // Rollback optimistic update
            this.graph.nodes.delete(tempNode.id);
            this.graph.updateNodes();
            this.hideSyncProgress();
            throw error;
        }
    }

    async updateNode(nodeId, updateData) {
        this.showSyncProgress('Updating node...');
        
        try {
            const originalNode = { ...this.graph.nodes.get(nodeId) };
            
            // Optimistic update
            const updatedNode = { ...originalNode, ...updateData };
            this.graph.nodes.set(nodeId, updatedNode);
            this.graph.updateNodes();
            
            // API call
            const result = await this.apiRequest('PUT', `/nodes/${nodeId}`, updateData);
            
            // Update with server response
            this.graph.nodes.set(nodeId, result);
            this.graph.updateNodes();
            
            // Broadcast change
            this.sendMessage('node_updated', result);
            this.hideSyncProgress();
            
            return result;
            
        } catch (error) {
            // Rollback optimistic update
            this.graph.nodes.set(nodeId, originalNode);
            this.graph.updateNodes();
            this.hideSyncProgress();
            throw error;
        }
    }

    async deleteNode(nodeId) {
        this.showSyncProgress('Deleting node...');
        
        try {
            const originalNode = this.graph.nodes.get(nodeId);
            const connectedLinks = [];
            
            // Find connected links
            this.graph.links.forEach((link, linkId) => {
                if (link.source.id === nodeId || link.target.id === nodeId) {
                    connectedLinks.push({ id: linkId, data: { ...link } });
                }
            });
            
            // Optimistic update
            this.graph.nodes.delete(nodeId);
            connectedLinks.forEach(({ id }) => this.graph.links.delete(id));
            this.graph.updateSimulation();
            
            // API call
            await this.apiRequest('DELETE', `/nodes/${nodeId}`);
            
            // Broadcast change
            this.sendMessage('node_deleted', { id: nodeId });
            this.hideSyncProgress();
            
        } catch (error) {
            // Rollback optimistic update
            this.graph.nodes.set(nodeId, originalNode);
            connectedLinks.forEach(({ id, data }) => this.graph.links.set(id, data));
            this.graph.updateSimulation();
            this.hideSyncProgress();
            throw error;
        }
    }

    async createLink(linkData) {
        this.showSyncProgress('Creating link...');
        
        try {
            // Optimistic update
            const tempLink = { ...linkData, id: linkData.id || this.generateTempId() };
            this.graph.links.set(tempLink.id, tempLink);
            this.graph.updateLinks();
            
            // API call
            const result = await this.apiRequest('POST', '/links', linkData);
            
            // Update with server response
            if (result.id !== tempLink.id) {
                this.graph.links.delete(tempLink.id);
                this.graph.links.set(result.id, result);
                this.graph.updateLinks();
            }
            
            // Broadcast change
            this.sendMessage('link_added', result);
            this.hideSyncProgress();
            
            return result;
            
        } catch (error) {
            // Rollback optimistic update
            this.graph.links.delete(tempLink.id);
            this.graph.updateLinks();
            this.hideSyncProgress();
            throw error;
        }
    }

    async updateConfidence(nodeId, confidence) {
        try {
            const updateData = { confidence };
            await this.updateNode(nodeId, updateData);
            
            // Update confidence visualization
            this.graph.nodeLayer.select(`[data-id="${nodeId}"] .confidence-ring`)
                .transition()
                .duration(500)
                .attr('stroke-width', confidence * 2)
                .attr('stroke-opacity', confidence * 0.5);
                
        } catch (error) {
            console.error('Failed to update confidence:', error);
        }
    }

    // Change Handling
    handleLocalChange(changeType, changeData) {
        const change = {
            type: changeType,
            data: changeData,
            timestamp: Date.now(),
            userId: this.userId,
            operationId: this.generateOperationId()
        };
        
        this.localChanges.push(change);
        
        // Add to batch
        this.batchedUpdates.push(change);
        this.scheduleBatchUpdate();
        
        // Immediate WebSocket broadcast for real-time collaboration
        if (this.wsConnection && this.wsConnection.readyState === WebSocket.OPEN) {
            this.sendMessage(changeType, changeData);
        }
    }

    scheduleBatchUpdate() {
        if (this.batchTimer) {
            clearTimeout(this.batchTimer);
        }
        
        this.batchTimer = setTimeout(() => {
            this.sendBatchUpdate();
        }, this.batchTimeout);
        
        // Force batch if size limit reached
        if (this.batchedUpdates.length >= this.batchSize) {
            clearTimeout(this.batchTimer);
            this.sendBatchUpdate();
        }
    }

    sendBatchUpdate() {
        if (this.batchedUpdates.length === 0) return;
        
        const batch = [...this.batchedUpdates];
        this.batchedUpdates = [];
        
        this.sendMessage('batch_update', {
            changes: batch,
            version: this.currentVersion
        });
    }

    handleRemoteChange(changeType, changeData, metadata) {
        // Check for conflicts
        if (this.hasConflict(changeType, changeData, metadata)) {
            this.resolveConflict(changeType, changeData, metadata);
            return;
        }
        
        // Apply remote change
        this.applyRemoteChange(changeType, changeData);
        
        // Add to remote changes log
        this.remoteChanges.push({
            type: changeType,
            data: changeData,
            metadata,
            timestamp: Date.now()
        });
        
        // Update version
        this.currentVersion = Math.max(this.currentVersion, metadata.version || 0) + 1;
        
        // Emit change event
        const event = new CustomEvent('remoteChange', {
            detail: { type: changeType, data: changeData, metadata }
        });
        this.graph.container.dispatchEvent(event);
    }

    applyRemoteChange(changeType, changeData) {
        switch (changeType) {
            case 'node_added':
                if (!this.graph.nodes.has(changeData.id)) {
                    this.graph.nodes.set(changeData.id, changeData);
                    this.graph.updateNodes();
                }
                break;
                
            case 'node_updated':
                if (this.graph.nodes.has(changeData.id)) {
                    this.graph.nodes.set(changeData.id, changeData);
                    this.graph.updateNodes();
                }
                break;
                
            case 'node_deleted':
                this.graph.nodes.delete(changeData.id);
                // Remove connected links
                const linksToRemove = [];
                this.graph.links.forEach((link, linkId) => {
                    if (link.source.id === changeData.id || link.target.id === changeData.id) {
                        linksToRemove.push(linkId);
                    }
                });
                linksToRemove.forEach(linkId => this.graph.links.delete(linkId));
                this.graph.updateSimulation();
                break;
                
            case 'link_added':
                if (!this.graph.links.has(changeData.id)) {
                    this.graph.links.set(changeData.id, changeData);
                    this.graph.updateLinks();
                }
                break;
                
            case 'link_updated':
                if (this.graph.links.has(changeData.id)) {
                    this.graph.links.set(changeData.id, changeData);
                    this.graph.updateLinks();
                }
                break;
                
            case 'link_deleted':
                this.graph.links.delete(changeData.id);
                this.graph.updateLinks();
                break;
        }
    }

    // Conflict Resolution
    hasConflict(changeType, changeData, metadata) {
        // Check if we have a pending local change for the same entity
        const entityId = changeData.id;
        const recentLocalChange = this.localChanges.find(change => 
            change.data.id === entityId && 
            change.timestamp > metadata.timestamp - 1000 // Within 1 second
        );
        
        return !!recentLocalChange;
    }

    resolveConflict(changeType, changeData, metadata) {
        switch (this.conflictResolution) {
            case 'last-write-wins':
                // Remote change wins if it's newer
                if (metadata.timestamp > Date.now() - 2000) {
                    this.applyRemoteChange(changeType, changeData);
                }
                break;
                
            case 'merge':
                this.mergeChanges(changeType, changeData, metadata);
                break;
                
            case 'manual':
                this.showConflictResolutionUI(changeType, changeData, metadata);
                break;
        }
    }

    mergeChanges(changeType, changeData, metadata) {
        if (changeType === 'node_updated' || changeType === 'link_updated') {
            const localEntity = this.graph.nodes.get(changeData.id) || this.graph.links.get(changeData.id);
            const mergedEntity = { ...localEntity, ...changeData };
            
            // Apply merged changes
            if (changeType === 'node_updated') {
                this.graph.nodes.set(changeData.id, mergedEntity);
                this.graph.updateNodes();
            } else {
                this.graph.links.set(changeData.id, mergedEntity);
                this.graph.updateLinks();
            }
        } else {
            // For add/delete operations, use last-write-wins
            this.applyRemoteChange(changeType, changeData);
        }
    }

    // Collaboration Features
    broadcastCursorPosition(position) {
        if (!this.options.enableCollaboration) return;
        
        this.sendMessage('cursor_position', {
            x: position.x,
            y: position.y,
            type: position.type || 'cursor',
            selection: Array.from(this.graph.selectedNodes)
        });
    }

    updateCollaboratorCursor(userId, position) {
        const cursorsContainer = document.getElementById('collaboration-cursors');
        if (!cursorsContainer) return;
        
        let cursor = cursorsContainer.querySelector(`[data-user-id="${userId}"]`);
        if (!cursor) {
            cursor = document.createElement('div');
            cursor.className = 'collaborator-cursor';
            cursor.setAttribute('data-user-id', userId);
            
            const collaborator = this.collaborators.get(userId);
            const color = collaborator?.color || this.generateUserColor(userId);
            
            cursor.innerHTML = `
                <div class="cursor-pointer" style="border-top-color: ${color}"></div>
                <div class="cursor-label" style="background: ${color}">${collaborator?.name || userId}</div>
            `;
            
            cursorsContainer.appendChild(cursor);
        }
        
        cursor.style.left = position.x + 'px';
        cursor.style.top = position.y + 'px';
        
        // Auto-hide after 3 seconds of inactivity
        clearTimeout(cursor.hideTimeout);
        cursor.hideTimeout = setTimeout(() => {
            cursor.style.opacity = '0.3';
        }, 3000);
    }

    handleCollaboratorJoined(collaboratorData) {
        this.collaborators.set(collaboratorData.userId, {
            name: collaboratorData.name || collaboratorData.userId,
            color: collaboratorData.color || this.generateUserColor(collaboratorData.userId),
            joinTime: Date.now()
        });
        
        this.updateCollaboratorsUI();
        this.showNotification(`${collaboratorData.name || collaboratorData.userId} joined the collaboration`);
    }

    handleCollaboratorLeft(collaboratorData) {
        this.collaborators.delete(collaboratorData.userId);
        this.updateCollaboratorsUI();
        
        // Remove cursor
        const cursor = document.querySelector(`[data-user-id="${collaboratorData.userId}"]`);
        if (cursor) {
            cursor.remove();
        }
        
        this.showNotification(`${collaboratorData.name || collaboratorData.userId} left the collaboration`);
    }

    updateCollaboratorsList(collaborators) {
        this.collaborators.clear();
        collaborators.forEach(collaborator => {
            this.collaborators.set(collaborator.userId, {
                name: collaborator.name || collaborator.userId,
                color: collaborator.color || this.generateUserColor(collaborator.userId),
                joinTime: collaborator.joinTime || Date.now()
            });
        });
        
        this.updateCollaboratorsUI();
    }

    updateCollaboratorsUI() {
        const statusElement = document.getElementById('connection-status');
        if (statusElement) {
            const count = this.collaborators.size;
            const countElement = statusElement.querySelector('.collaborators-count');
            if (countElement) {
                countElement.textContent = `${count} collaborator${count !== 1 ? 's' : ''}`;
            }
        }
    }

    clearCollaboratorCursors() {
        const cursorsContainer = document.getElementById('collaboration-cursors');
        if (cursorsContainer) {
            cursorsContainer.innerHTML = '';
        }
    }

    generateUserColor(userId) {
        const colors = [
            '#ef4444', '#f97316', '#f59e0b', '#84cc16', '#22c55e',
            '#10b981', '#14b8a6', '#06b6d4', '#3b82f6', '#6366f1',
            '#8b5cf6', '#a855f7', '#d946ef', '#ec4899'
        ];
        
        let hash = 0;
        for (let i = 0; i < userId.length; i++) {
            const char = userId.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32bit integer
        }
        
        return colors[Math.abs(hash) % colors.length];
    }

    // Sync and Status
    startSyncLoop() {
        setInterval(() => {
            this.syncWithServer();
        }, this.options.syncInterval);
    }

    async syncWithServer() {
        if (this.connectionState === 'syncing') return;
        
        try {
            this.updateConnectionStatus('syncing');
            
            const response = await this.apiRequest('GET', `/sync?since=${this.lastSyncTime || 0}`);
            
            if (response.changes && response.changes.length > 0) {
                response.changes.forEach(change => {
                    this.handleRemoteChange(change.type, change.data, change.metadata);
                });
            }
            
            this.lastSyncTime = response.timestamp;
            this.updateConnectionStatus('connected');
            
        } catch (error) {
            console.error('Sync failed:', error);
            this.updateConnectionStatus('error');
        }
    }

    updateConnectionStatus(status) {
        this.connectionState = status;
        const statusElement = document.getElementById('connection-status');
        
        if (statusElement) {
            statusElement.className = `connection-status ${status}`;
            const textElement = statusElement.querySelector('.status-text');
            if (textElement) {
                textElement.textContent = status.charAt(0).toUpperCase() + status.slice(1);
            }
        }
    }

    showSyncProgress(message) {
        const progressElement = document.getElementById('sync-progress');
        if (progressElement) {
            progressElement.textContent = message;
            progressElement.style.display = 'block';
        }
    }

    hideSyncProgress() {
        const progressElement = document.getElementById('sync-progress');
        if (progressElement) {
            progressElement.style.display = 'none';
        }
    }

    showNotification(message) {
        // Create temporary notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 60px;
            right: 20px;
            background: rgba(139, 92, 246, 0.9);
            color: white;
            padding: 1rem;
            border-radius: 6px;
            font-size: 0.85rem;
            z-index: 1003;
            animation: slideIn 0.3s ease-out;
        `;
        notification.textContent = message;
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideOut 0.3s ease-out';
            setTimeout(() => notification.remove(), 300);
        }, 3000);
    }

    // Utilities
    generateSessionId() {
        return 'session-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 9);
    }

    generateOperationId() {
        return ++this.operationId;
    }

    generateTempId() {
        return 'temp-' + Date.now().toString(36) + '-' + Math.random().toString(36).substr(2, 5);
    }

    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    // Public API
    async exportGraphState() {
        try {
            const response = await this.apiRequest('GET', '/export');
            return response;
        } catch (error) {
            console.error('Failed to export graph state:', error);
            throw error;
        }
    }

    async importGraphState(data) {
        try {
            this.showSyncProgress('Importing graph state...');
            const response = await this.apiRequest('POST', '/import', data);
            
            // Refresh local graph
            this.graph.setGraphData(response.graph);
            this.currentVersion = response.version;
            
            this.hideSyncProgress();
            return response;
        } catch (error) {
            this.hideSyncProgress();
            console.error('Failed to import graph state:', error);
            throw error;
        }
    }

    disconnect() {
        if (this.wsConnection) {
            this.sendMessage('disconnect', { sessionId: this.sessionId });
            this.wsConnection.close();
        }
        
        this.connectionState = 'disconnected';
        this.updateConnectionStatus('disconnected');
    }

    getConnectionInfo() {
        return {
            state: this.connectionState,
            sessionId: this.sessionId,
            userId: this.userId,
            collaborators: Array.from(this.collaborators.entries()),
            version: this.currentVersion,
            lastSync: this.lastSyncTime
        };
    }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
    module.exports = GraphRealTimeIntegration;
} else {
    window.GraphRealTimeIntegration = GraphRealTimeIntegration;
}