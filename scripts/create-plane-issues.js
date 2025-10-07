#!/usr/bin/env node

/**
 * Script to create Plane issues for document viewer fixes
 * Uses Plane API directly to create and link issues
 */

const PROJECT_ID = '67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13';
const PLANE_BASE_URL = 'http://192.168.86.60:8887';
const WORKSPACE = 'synapse';

// State IDs from CLAUDE.md
const STATES = {
  BACKLOG: '2f308bb8-fc43-4168-bff9-d38219daf32d',
  TODO: 'dd91e085-8213-4161-a92d-66bb034d40ac',
  IN_PROGRESS: '92c30329-b6d5-4007-ae06-4d34b83a51fb',
  DONE: '718f1edf-a65f-4125-a7fe-322a7b38ec54',
  CANCELLED: '2d3b0598-30fc-4e52-aac7-d35c7585894a'
};

// Module IDs from CLAUDE.md
const MODULES = {
  UI_DEVELOPMENT: 'd4a07f09-2fe9-41bf-b3c5-07202d40e036',
  BACKEND_INTEGRATION: '2952b397-f73c-4048-b804-b99a019d5af2',
  DATABASE_SETUP: '6f2fddb6-f3e8-496d-b8b5-a362c7af1f4d',
  NEURAL_PIPELINE: 'b04cd91b-e41b-4ac8-8ee7-e5db6d0730ef'
};

const issues = [
  {
    name: 'Add DOMPurify for XSS protection in document viewer',
    description_html: `<p>Install and configure DOMPurify to sanitize HTML content in the document viewer components. This addresses security vulnerability where unsanitized HTML could be rendered.</p>
<h3>Tasks:</h3>
<ul>
  <li>Install DOMPurify package (<code>npm install dompurify @types/dompurify</code>)</li>
  <li>Add sanitization to ReaderView.vue</li>
  <li>Add sanitization to MetadataPanel.vue</li>
  <li>Add unit tests for sanitization</li>
  <li>Verify all user-generated content is sanitized</li>
</ul>
<h3>Security Impact:</h3>
<p>HIGH - Prevents XSS attacks through malicious HTML in document content</p>`,
    priority: 'urgent',
    state_id: STATES.TODO,
    module_ids: [MODULES.UI_DEVELOPMENT],
    labels: ['frontend', 'security', 'high-priority']
  },
  {
    name: 'Create 6 missing child components for document viewer',
    description_html: `<p>Create stub implementations for missing child components referenced in ReaderView.vue to prevent import errors and allow test suite to run.</p>
<h3>Components to create:</h3>
<ol>
  <li><strong>AnnotationsList.vue</strong> - Display and manage document annotations</li>
  <li><strong>ChatInterface.vue</strong> - AI assistant chat interface</li>
  <li><strong>KnowledgeGraphMini.vue</strong> - Miniature knowledge graph visualization</li>
  <li><strong>MetadataPanel.vue</strong> - Document metadata display panel</li>
  <li><strong>PathwayConnections.vue</strong> - Neural pathway connections visualization</li>
  <li><strong>TableOfContents.vue</strong> - Document table of contents navigation</li>
</ol>
<h3>Requirements:</h3>
<ul>
  <li>Basic Vue 3 Composition API structure</li>
  <li>Props definition matching ReaderView usage</li>
  <li>Minimal template with placeholder content</li>
  <li>TypeScript support</li>
</ul>`,
    priority: 'high',
    state_id: STATES.TODO,
    module_ids: [MODULES.UI_DEVELOPMENT],
    labels: ['frontend', 'testing']
  },
  {
    name: 'Fix test environment configuration for document viewer',
    description_html: `<p>Configure Jest test environment to properly handle Vue 3 components and resolve test failures.</p>
<h3>Issues to fix:</h3>
<ul>
  <li><strong>SyntaxError:</strong> Cannot use import statement outside a module</li>
  <li><strong>Missing transformIgnorePatterns</strong> for node_modules</li>
  <li><strong>Vue component import errors</strong> - .vue files not being transformed</li>
  <li><strong>Setup proper Vue test utils configuration</strong></li>
</ul>
<h3>Required changes:</h3>
<ul>
  <li>Update jest.config.js with Vue transformer</li>
  <li>Add transformIgnorePatterns for node_modules exclusions</li>
  <li>Configure @vue/test-utils properly</li>
  <li>Add jsdom test environment</li>
  <li>Ensure all Vue 3 features are supported</li>
</ul>`,
    priority: 'high',
    state_id: STATES.TODO,
    module_ids: [MODULES.UI_DEVELOPMENT],
    labels: ['testing', 'frontend']
  }
];

console.log('=== Plane Issue Creation Plan ===\n');
console.log(`Project ID: ${PROJECT_ID}`);
console.log(`Base URL: ${PLANE_BASE_URL}`);
console.log(`Workspace: ${WORKSPACE}`);
console.log(`Module: UI Development (${MODULES.UI_DEVELOPMENT})`);
console.log(`State: Todo (${STATES.TODO})`);
console.log('\n=== Issues to Create ===\n');

issues.forEach((issue, index) => {
  console.log(`${index + 1}. ${issue.name}`);
  console.log(`   Priority: ${issue.priority}`);
  console.log(`   Labels: ${issue.labels.join(', ')}`);
  console.log('');
});

console.log('\n=== MCP Command to Execute ===\n');
console.log('Use the following MCP tools to create these issues:\n');

issues.forEach((issue, index) => {
  console.log(`# Issue ${index + 1}: ${issue.name}`);
  console.log('mcp__plane__create_issue');
  console.log(JSON.stringify({
    project_id: PROJECT_ID,
    issue_data: {
      name: issue.name,
      description_html: issue.description_html,
      priority: issue.priority,
      state: issue.state_id,
      module_ids: issue.module_ids,
      labels: issue.labels
    }
  }, null, 2));
  console.log('\n');
});

console.log('\n=== Update Parent Issue SYNAP-54 ===\n');
console.log('After creating sub-issues, update SYNAP-54:');
console.log('mcp__plane__update_issue');
console.log(JSON.stringify({
  project_id: PROJECT_ID,
  issue_id: 'SYNAP-54',
  issue_data: {
    state: STATES.IN_PROGRESS,
    description_html: '<p>Document viewer integration fixes - broken down into 3 sub-tasks for XSS protection, component creation, and test configuration.</p>'
  }
}, null, 2));

console.log('\n=== Success! ===');
console.log('\nNext steps:');
console.log('1. Execute the MCP commands above using Plane MCP tools');
console.log('2. Link sub-issues to parent SYNAP-54');
console.log('3. Post updates to Slack #synapse-frontend channel');
console.log('4. Begin implementation of highest priority issue (XSS protection)');
