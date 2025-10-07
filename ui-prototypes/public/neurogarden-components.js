/**
 * NeuroGarden Reader - Modular Components
 * Additional components for enhanced reading and collaboration features
 */

/**
 * Annotation System Component
 * Handles creation, display, and management of annotations
 */
class AnnotationSystem {
    constructor(readerInstance) {
        this.reader = readerInstance;
        this.annotations = new Map();
        this.currentSelection = null;
        this.annotationTypes = ['highlight', 'note', 'connection', 'question'];
        
        this.initializeAnnotationSystem();
    }

    initializeAnnotationSystem() {
        this.setupAnnotationModal();
        this.setupAnnotationUI();
        this.loadExistingAnnotations();
    }

    setupAnnotationModal() {
        const modal = document.getElementById('annotation-modal');
        if (!modal) return;

        // Save annotation button
        document.getElementById('save-annotation')?.addEventListener('click', () => {
            this.saveCurrentAnnotation();
        });

        // Cancel annotation button
        document.getElementById('cancel-annotation')?.addEventListener('click', () => {
            this.cancelAnnotation();
        });

        // Annotation type selector
        document.getElementById('annotation-type-select')?.addEventListener('change', (e) => {
            this.updateAnnotationPreview(e.target.value);
        });
    }

    setupAnnotationUI() {
        // Annotation type buttons in collaboration panel
        document.querySelectorAll('.annotation-type').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const type = e.target.dataset.type;
                this.setActiveAnnotationType(type);
            });
        });
    }

    showAnnotationModal(selectedText, range) {
        const modal = document.getElementById('annotation-modal');
        const preview = document.getElementById('annotation-preview');
        
        preview.textContent = `"${selectedText}"`;
        this.currentSelection = { text: selectedText, range };
        
        modal.classList.remove('hidden');
        document.getElementById('annotation-text').focus();
    }

    saveCurrentAnnotation() {
        if (!this.currentSelection) return;

        const type = document.getElementById('annotation-type-select').value;
        const text = document.getElementById('annotation-text').value;
        const tags = document.getElementById('annotation-tags-input').value.split(',').map(t => t.trim()).filter(t => t);

        const annotation = {
            id: Date.now().toString(),
            type,
            selectedText: this.currentSelection.text,
            note: text,
            tags,
            timestamp: Date.now(),
            author: 'Current User', // Would be dynamic in real app
            position: this.calculateAnnotationPosition(this.currentSelection.range)
        };

        this.annotations.set(annotation.id, annotation);
        this.renderAnnotation(annotation);
        this.updateAnnotationsList();
        
        this.cancelAnnotation();
        
        // Notify collaboration system
        if (this.reader.collaboration.isActive) {
            this.broadcastAnnotation(annotation);
        }
    }

    calculateAnnotationPosition(range) {
        const container = document.getElementById('document-content');
        const containerRect = container.getBoundingClientRect();
        const rangeRect = range.getBoundingClientRect();
        
        return {
            top: rangeRect.top - containerRect.top + container.scrollTop,
            left: rangeRect.left - containerRect.left,
            width: rangeRect.width,
            height: rangeRect.height
        };
    }

    renderAnnotation(annotation) {
        // Create visual annotation marker in the document
        const marker = document.createElement('span');
        marker.className = `annotation-marker annotation-${annotation.type}`;
        marker.textContent = annotation.type === 'highlight' ? '' : '✏️';
        marker.dataset.annotationId = annotation.id;
        
        marker.addEventListener('click', () => {
            this.showAnnotationDetails(annotation.id);
        });

        // Find and highlight the text (simplified implementation)
        this.highlightTextInDocument(annotation.selectedText, marker);
    }

    highlightTextInDocument(text, marker) {
        const content = document.getElementById('document-content');
        const walker = document.createTreeWalker(
            content,
            NodeFilter.SHOW_TEXT,
            null,
            false
        );

        let node;
        while (node = walker.nextNode()) {
            const index = node.textContent.indexOf(text);
            if (index !== -1) {
                const range = document.createRange();
                range.setStart(node, index);
                range.setEnd(node, index + text.length);
                
                const span = document.createElement('span');
                span.className = 'annotation-highlight';
                span.appendChild(marker.cloneNode(true));
                
                range.surroundContents(span);
                break;
            }
        }
    }

    showAnnotationDetails(annotationId) {
        const annotation = this.annotations.get(annotationId);
        if (!annotation) return;

        const modal = document.createElement('div');
        modal.className = 'annotation-detail-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${annotation.type.charAt(0).toUpperCase() + annotation.type.slice(1)} Annotation</h3>
                    <button class="close-btn" onclick="this.closest('.annotation-detail-modal').remove()">×</button>
                </div>
                <div class="modal-body">
                    <div class="annotation-text">"${annotation.selectedText}"</div>
                    ${annotation.note ? `<div class="annotation-note">${annotation.note}</div>` : ''}
                    <div class="annotation-meta">
                        <span>By ${annotation.author}</span>
                        <span>${new Date(annotation.timestamp).toLocaleDateString()}</span>
                    </div>
                    ${annotation.tags.length > 0 ? `
                        <div class="annotation-tags">
                            ${annotation.tags.map(tag => `<span class="tag">${tag}</span>`).join('')}
                        </div>
                    ` : ''}
                </div>
                <div class="modal-actions">
                    <button class="modal-btn secondary" onclick="this.closest('.annotation-detail-modal').remove()">Close</button>
                    <button class="modal-btn primary" onclick="NeuroGarden.editAnnotation('${annotationId}')">Edit</button>
                    <button class="modal-btn danger" onclick="NeuroGarden.deleteAnnotation('${annotationId}')">Delete</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
        
        // Close on background click
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                modal.remove();
            }
        });
    }

    updateAnnotationsList() {
        const container = document.getElementById('annotations-list');
        if (!container) return;

        const annotations = Array.from(this.annotations.values())
            .sort((a, b) => b.timestamp - a.timestamp);

        container.innerHTML = annotations.map(annotation => `
            <div class="annotation-item" data-id="${annotation.id}">
                <div class="annotation-header">
                    <span class="annotation-type-badge ${annotation.type}">${annotation.type}</span>
                    <span class="annotation-date">${new Date(annotation.timestamp).toLocaleDateString()}</span>
                </div>
                <div class="annotation-preview">"${annotation.selectedText}"</div>
                ${annotation.note ? `<div class="annotation-note-preview">${annotation.note}</div>` : ''}
                <div class="annotation-actions">
                    <button onclick="NeuroGarden.viewAnnotation('${annotation.id}')">View</button>
                    <button onclick="NeuroGarden.editAnnotation('${annotation.id}')">Edit</button>
                </div>
            </div>
        `).join('');
    }

    cancelAnnotation() {
        document.getElementById('annotation-modal').classList.add('hidden');
        document.getElementById('annotation-text').value = '';
        document.getElementById('annotation-tags-input').value = '';
        this.currentSelection = null;
    }

    loadExistingAnnotations() {
        // Load annotations from storage or server
        const saved = localStorage.getItem('neurogarden-annotations');
        if (saved) {
            const annotations = JSON.parse(saved);
            annotations.forEach(annotation => {
                this.annotations.set(annotation.id, annotation);
                this.renderAnnotation(annotation);
            });
            this.updateAnnotationsList();
        }
    }

    saveAnnotations() {
        const annotations = Array.from(this.annotations.values());
        localStorage.setItem('neurogarden-annotations', JSON.stringify(annotations));
    }

    broadcastAnnotation(annotation) {
        // Send annotation to collaboration system
        console.log('Broadcasting annotation:', annotation);
        // This would integrate with WebSocket or WebRTC for real-time collaboration
    }
}

/**
 * Citation Network Component
 * Handles citation tracking and network visualization
 */
class CitationNetwork {
    constructor(readerInstance) {
        this.reader = readerInstance;
        this.citations = new Map();
        this.network = null;
        
        this.initializeCitationNetwork();
    }

    initializeCitationNetwork() {
        this.extractCitations();
        this.buildCitationNetwork();
    }

    extractCitations() {
        // Extract citations from document content
        const content = document.getElementById('document-content');
        if (!content) return;

        // Find all references to authors, institutions, and papers
        const entities = content.querySelectorAll('.entity-person, .entity-organization');
        
        entities.forEach(entity => {
            const name = entity.dataset.entity;
            const type = entity.className.includes('person') ? 'person' : 'organization';
            
            if (!this.citations.has(name)) {
                this.citations.set(name, {
                    name,
                    type,
                    mentions: 0,
                    context: [],
                    relatedPapers: []
                });
            }
            
            const citation = this.citations.get(name);
            citation.mentions++;
            citation.context.push(this.getEntityContext(entity));
        });
    }

    getEntityContext(element) {
        // Get surrounding text for context
        const paragraph = element.closest('p');
        return paragraph ? paragraph.textContent.trim() : '';
    }

    buildCitationNetwork() {
        const networkData = this.prepareCitationNetworkData();
        this.renderCitationNetwork(networkData);
    }

    prepareCitationNetworkData() {
        const nodes = [];
        const edges = [];
        
        // Add current document as central node
        nodes.push({
            id: 'current-doc',
            label: 'Current Document',
            group: 'document',
            size: 30
        });

        // Add citation nodes
        this.citations.forEach((citation, name) => {
            nodes.push({
                id: name,
                label: name,
                group: citation.type,
                size: Math.min(citation.mentions * 5 + 10, 25),
                title: `Mentioned ${citation.mentions} times`
            });

            // Connect to current document
            edges.push({
                from: 'current-doc',
                to: name,
                width: citation.mentions,
                label: `${citation.mentions} mentions`
            });
        });

        // Add connections between related entities
        const entities = Array.from(this.citations.keys());
        for (let i = 0; i < entities.length; i++) {
            for (let j = i + 1; j < entities.length; j++) {
                if (this.areEntitiesRelated(entities[i], entities[j])) {
                    edges.push({
                        from: entities[i],
                        to: entities[j],
                        width: 1,
                        color: { color: '#666' }
                    });
                }
            }
        }

        return { nodes, edges };
    }

    areEntitiesRelated(entity1, entity2) {
        // Simple heuristic: entities are related if they appear in the same paragraph
        const citation1 = this.citations.get(entity1);
        const citation2 = this.citations.get(entity2);
        
        return citation1.context.some(context1 => 
            citation2.context.some(context2 => context1 === context2)
        );
    }

    renderCitationNetwork(data) {
        const container = document.createElement('div');
        container.id = 'citation-network';
        container.style.cssText = 'width: 100%; height: 400px; border: 1px solid #333; margin: 1rem 0;';

        // Add to references tab
        const referencesTab = document.getElementById('references-tab');
        if (referencesTab) {
            referencesTab.innerHTML = '<h4>Citation Network</h4>';
            referencesTab.appendChild(container);
        }

        const options = {
            groups: {
                person: { color: { background: '#ef4444' }, font: { color: 'white' } },
                organization: { color: { background: '#10b981' }, font: { color: 'white' } },
                document: { color: { background: '#8b5cf6' }, font: { color: 'white' } }
            },
            physics: {
                stabilization: { iterations: 100 }
            }
        };

        this.network = new vis.Network(container, data, options);
        
        this.network.on('click', (params) => {
            if (params.nodes.length > 0) {
                this.handleCitationClick(params.nodes[0]);
            }
        });
    }

    handleCitationClick(nodeId) {
        const citation = this.citations.get(nodeId);
        if (citation) {
            this.showCitationDetails(citation);
        }
    }

    showCitationDetails(citation) {
        const modal = document.createElement('div');
        modal.className = 'citation-detail-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${citation.name}</h3>
                    <button class="close-btn" onclick="this.closest('.citation-detail-modal').remove()">×</button>
                </div>
                <div class="modal-body">
                    <div class="citation-stats">
                        <div class="stat">
                            <label>Type:</label>
                            <span>${citation.type}</span>
                        </div>
                        <div class="stat">
                            <label>Mentions:</label>
                            <span>${citation.mentions}</span>
                        </div>
                    </div>
                    <div class="citation-contexts">
                        <h4>Context:</h4>
                        ${citation.context.slice(0, 3).map(context => `
                            <div class="context-item">"...${context.substring(0, 200)}..."</div>
                        `).join('')}
                    </div>
                </div>
                <div class="modal-actions">
                    <button class="modal-btn primary" onclick="NeuroGarden.searchRelatedPapers('${citation.name}')">Find Related Papers</button>
                    <button class="modal-btn secondary" onclick="this.closest('.citation-detail-modal').remove()">Close</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }
}

/**
 * Concept Map Generator Component
 * Automatically generates concept maps from document content
 */
class ConceptMapGenerator {
    constructor(readerInstance) {
        this.reader = readerInstance;
        this.concepts = new Map();
        this.relationships = [];
        
        this.initializeConceptMapping();
    }

    initializeConceptMapping() {
        this.extractConcepts();
        this.identifyRelationships();
        this.generateConceptMap();
    }

    extractConcepts() {
        const content = document.getElementById('document-content');
        if (!content) return;

        // Extract concepts from entity-concept spans
        const conceptEntities = content.querySelectorAll('.entity-concept');
        
        conceptEntities.forEach(entity => {
            const concept = entity.dataset.entity;
            if (!this.concepts.has(concept)) {
                this.concepts.set(concept, {
                    name: concept,
                    frequency: 0,
                    context: [],
                    relatedConcepts: new Set()
                });
            }
            
            const conceptData = this.concepts.get(concept);
            conceptData.frequency++;
            conceptData.context.push(this.getConceptContext(entity));
        });

        // Extract additional concepts using NLP-like patterns
        this.extractImplicitConcepts(content.textContent);
    }

    extractImplicitConcepts(text) {
        // Simple pattern matching for technical terms
        const patterns = [
            /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\s+(?:mechanism|process|system|method|approach|technique)\b/g,
            /\b(?:the|a)\s+([a-z]+(?:\s+[a-z]+)*)\s+(?:of|in|for)\s+\w+/g
        ];

        patterns.forEach(pattern => {
            let match;
            while ((match = pattern.exec(text)) !== null) {
                const concept = match[1].toLowerCase();
                if (concept.length > 3 && !this.concepts.has(concept)) {
                    this.concepts.set(concept, {
                        name: concept,
                        frequency: 1,
                        context: [match[0]],
                        relatedConcepts: new Set(),
                        implicit: true
                    });
                }
            }
        });
    }

    getConceptContext(element) {
        const sentence = this.findContainingSentence(element);
        return sentence || element.closest('p')?.textContent.trim() || '';
    }

    findContainingSentence(element) {
        const paragraph = element.closest('p');
        if (!paragraph) return null;

        const text = paragraph.textContent;
        const elementText = element.textContent;
        const elementIndex = text.indexOf(elementText);
        
        // Find sentence boundaries
        const sentences = text.split(/[.!?]+/);
        let currentIndex = 0;
        
        for (const sentence of sentences) {
            if (currentIndex + sentence.length > elementIndex) {
                return sentence.trim();
            }
            currentIndex += sentence.length + 1;
        }
        
        return null;
    }

    identifyRelationships() {
        const concepts = Array.from(this.concepts.keys());
        
        // Identify relationships based on co-occurrence in sentences
        concepts.forEach(concept1 => {
            concepts.forEach(concept2 => {
                if (concept1 !== concept2) {
                    const relationship = this.findRelationship(concept1, concept2);
                    if (relationship) {
                        this.relationships.push(relationship);
                        this.concepts.get(concept1).relatedConcepts.add(concept2);
                        this.concepts.get(concept2).relatedConcepts.add(concept1);
                    }
                }
            });
        });
    }

    findRelationship(concept1, concept2) {
        const concept1Data = this.concepts.get(concept1);
        const concept2Data = this.concepts.get(concept2);
        
        // Check if concepts appear in the same context
        const sharedContexts = concept1Data.context.filter(context1 =>
            concept2Data.context.some(context2 => 
                this.calculateSimilarity(context1, context2) > 0.7
            )
        );

        if (sharedContexts.length > 0) {
            return {
                from: concept1,
                to: concept2,
                type: this.determineRelationshipType(concept1, concept2, sharedContexts[0]),
                strength: sharedContexts.length,
                context: sharedContexts[0]
            };
        }

        return null;
    }

    calculateSimilarity(text1, text2) {
        const words1 = new Set(text1.toLowerCase().split(/\W+/));
        const words2 = new Set(text2.toLowerCase().split(/\W+/));
        const intersection = new Set([...words1].filter(x => words2.has(x)));
        const union = new Set([...words1, ...words2]);
        
        return intersection.size / union.size;
    }

    determineRelationshipType(concept1, concept2, context) {
        const contextLower = context.toLowerCase();
        
        if (contextLower.includes('cause') || contextLower.includes('result')) {
            return 'causal';
        } else if (contextLower.includes('part of') || contextLower.includes('component')) {
            return 'part-of';
        } else if (contextLower.includes('similar') || contextLower.includes('like')) {
            return 'similar';
        } else if (contextLower.includes('enable') || contextLower.includes('facilitate')) {
            return 'enables';
        } else {
            return 'related';
        }
    }

    generateConceptMap() {
        const mapData = this.prepareConceptMapData();
        this.renderConceptMap(mapData);
    }

    prepareConceptMapData() {
        const nodes = Array.from(this.concepts.entries()).map(([name, data]) => ({
            id: name,
            label: name,
            size: Math.min(data.frequency * 3 + 10, 30),
            color: data.implicit ? '#666' : '#f59e0b',
            title: `Frequency: ${data.frequency}${data.implicit ? ' (implicit)' : ''}`
        }));

        const edges = this.relationships.map(rel => ({
            from: rel.from,
            to: rel.to,
            label: rel.type,
            width: rel.strength,
            title: rel.context
        }));

        return { nodes, edges };
    }

    renderConceptMap(data) {
        // Create concept map container
        const container = document.createElement('div');
        container.id = 'concept-map';
        container.style.cssText = 'width: 100%; height: 500px; border: 1px solid #333; margin: 1rem 0;';

        // Add to insights tab
        const insightsTab = document.getElementById('insights-tab');
        if (insightsTab) {
            const title = document.createElement('h4');
            title.textContent = 'Concept Map';
            insightsTab.insertBefore(title, insightsTab.firstChild);
            insightsTab.insertBefore(container, insightsTab.firstChild.nextSibling);
        }

        const options = {
            layout: {
                improvedLayout: true
            },
            physics: {
                forceAtlas2Based: {
                    gravitationalConstant: -26,
                    centralGravity: 0.005,
                    springLength: 230,
                    springConstant: 0.18
                },
                maxVelocity: 146,
                solver: 'forceAtlas2Based',
                timestep: 0.35,
                stabilization: { iterations: 150 }
            }
        };

        const network = new vis.Network(container, data, options);
        
        network.on('click', (params) => {
            if (params.nodes.length > 0) {
                this.handleConceptClick(params.nodes[0]);
            }
        });
    }

    handleConceptClick(conceptName) {
        const concept = this.concepts.get(conceptName);
        if (concept) {
            this.showConceptDetails(concept);
        }
    }

    showConceptDetails(concept) {
        const modal = document.createElement('div');
        modal.className = 'concept-detail-modal';
        modal.innerHTML = `
            <div class="modal-content">
                <div class="modal-header">
                    <h3>${concept.name}</h3>
                    <button class="close-btn" onclick="this.closest('.concept-detail-modal').remove()">×</button>
                </div>
                <div class="modal-body">
                    <div class="concept-stats">
                        <div class="stat">
                            <label>Frequency:</label>
                            <span>${concept.frequency}</span>
                        </div>
                        <div class="stat">
                            <label>Related Concepts:</label>
                            <span>${concept.relatedConcepts.size}</span>
                        </div>
                    </div>
                    <div class="related-concepts">
                        <h4>Related Concepts:</h4>
                        <div class="concept-tags">
                            ${Array.from(concept.relatedConcepts).slice(0, 10).map(related => 
                                `<span class="concept-tag" onclick="NeuroGarden.focusConcept('${related}')">${related}</span>`
                            ).join('')}
                        </div>
                    </div>
                    <div class="concept-contexts">
                        <h4>Key Contexts:</h4>
                        ${concept.context.slice(0, 3).map(context => `
                            <div class="context-item">"${context}"</div>
                        `).join('')}
                    </div>
                </div>
                <div class="modal-actions">
                    <button class="modal-btn primary" onclick="NeuroGarden.exploreConceptNetwork('${concept.name}')">Explore Network</button>
                    <button class="modal-btn secondary" onclick="this.closest('.concept-detail-modal').remove()">Close</button>
                </div>
            </div>
        `;
        
        document.body.appendChild(modal);
    }
}

// Global NeuroGarden utility object for component interaction
window.NeuroGarden = {
    // Annotation methods
    viewAnnotation: (id) => {
        if (window.readerApp?.annotationSystem) {
            window.readerApp.annotationSystem.showAnnotationDetails(id);
        }
    },

    editAnnotation: (id) => {
        console.log('Edit annotation:', id);
        // Implementation for editing annotations
    },

    deleteAnnotation: (id) => {
        if (window.readerApp?.annotationSystem) {
            window.readerApp.annotationSystem.annotations.delete(id);
            window.readerApp.annotationSystem.updateAnnotationsList();
            window.readerApp.annotationSystem.saveAnnotations();
        }
    },

    // Citation methods
    searchRelatedPapers: (entityName) => {
        console.log('Searching related papers for:', entityName);
        // Implementation for searching related papers
    },

    // Concept map methods
    focusConcept: (conceptName) => {
        console.log('Focus concept:', conceptName);
        // Implementation for focusing on a concept
    },

    exploreConceptNetwork: (conceptName) => {
        console.log('Explore concept network:', conceptName);
        // Implementation for exploring concept network
    }
};

// Export components for use in main application
window.NeuroGardenComponents = {
    AnnotationSystem,
    CitationNetwork,
    ConceptMapGenerator
};