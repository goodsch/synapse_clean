# Document Viewer Fixes - Plane Issue Tracking

## Overview
This document tracks the Plane issues created for document viewer fixes identified during integration testing.

## Parent Issue
**SYNAP-54**: Document viewer integration fixes
- **State**: In Progress → `92c30329-b6d5-4007-ae06-4d34b83a51fb`
- **Module**: UI Development → `d4a07f09-2fe9-41bf-b3c5-07202d40e036`
- **URL**: http://192.168.86.60:8887/synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13/issues/SYNAP-54

## Sub-Issues

### 1. Add DOMPurify for XSS Protection
**Priority**: URGENT
**Labels**: frontend, security, high-priority
**State**: Todo

**Description**:
Install and configure DOMPurify to sanitize HTML content in the document viewer components. This addresses security vulnerability where unsanitized HTML could be rendered.

**Tasks**:
- Install DOMPurify package (`npm install dompurify @types/dompurify`)
- Add sanitization to ReaderView.vue
- Add sanitization to MetadataPanel.vue
- Add unit tests for sanitization
- Verify all user-generated content is sanitized

**Security Impact**: HIGH - Prevents XSS attacks through malicious HTML in document content

**MCP Command**:
```javascript
mcp__plane__create_issue({
  project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
  issue_data: {
    name: "Add DOMPurify for XSS protection in document viewer",
    description_html: "<p>Install and configure DOMPurify to sanitize HTML content...</p>",
    priority: "urgent",
    state: "dd91e085-8213-4161-a92d-66bb034d40ac",
    module_ids: ["d4a07f09-2fe9-41bf-b3c5-07202d40e036"],
    labels: ["frontend", "security", "high-priority"],
    parent: "SYNAP-54"
  }
})
```

---

### 2. Create 6 Missing Child Components
**Priority**: HIGH
**Labels**: frontend, testing
**State**: Todo

**Description**:
Create stub implementations for missing child components referenced in ReaderView.vue to prevent import errors and allow test suite to run.

**Components to create**:
1. **AnnotationsList.vue** - Display and manage document annotations
2. **ChatInterface.vue** - AI assistant chat interface
3. **KnowledgeGraphMini.vue** - Miniature knowledge graph visualization
4. **MetadataPanel.vue** - Document metadata display panel
5. **PathwayConnections.vue** - Neural pathway connections visualization
6. **TableOfContents.vue** - Document table of contents navigation

**Requirements**:
- Basic Vue 3 Composition API structure
- Props definition matching ReaderView usage
- Minimal template with placeholder content
- TypeScript support

**MCP Command**:
```javascript
mcp__plane__create_issue({
  project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
  issue_data: {
    name: "Create 6 missing child components for document viewer",
    description_html: "<p>Create stub implementations for missing child components...</p>",
    priority: "high",
    state: "dd91e085-8213-4161-a92d-66bb034d40ac",
    module_ids: ["d4a07f09-2fe9-41bf-b3c5-07202d40e036"],
    labels: ["frontend", "testing"],
    parent: "SYNAP-54"
  }
})
```

---

### 3. Fix Test Environment Configuration
**Priority**: HIGH
**Labels**: testing, frontend
**State**: Todo

**Description**:
Configure Jest test environment to properly handle Vue 3 components and resolve test failures.

**Issues to fix**:
- **SyntaxError**: Cannot use import statement outside a module
- **Missing transformIgnorePatterns** for node_modules
- **Vue component import errors** - .vue files not being transformed
- **Setup proper Vue test utils configuration**

**Required changes**:
- Update jest.config.js with Vue transformer
- Add transformIgnorePatterns for node_modules exclusions
- Configure @vue/test-utils properly
- Add jsdom test environment
- Ensure all Vue 3 features are supported

**MCP Command**:
```javascript
mcp__plane__create_issue({
  project_id: "67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13",
  issue_data: {
    name: "Fix test environment configuration for document viewer",
    description_html: "<p>Configure Jest test environment to properly handle Vue 3...</p>",
    priority: "high",
    state: "dd91e085-8213-4161-a92d-66bb034d40ac",
    module_ids: ["d4a07f09-2fe9-41bf-b3c5-07202d40e036"],
    labels: ["testing", "frontend"],
    parent: "SYNAP-54"
  }
})
```

---

## Implementation Order

1. **First**: Fix test environment configuration (enables testing for other fixes)
2. **Second**: Add DOMPurify for XSS protection (critical security fix)
3. **Third**: Create missing child components (enables full feature set)

## Plane Project Reference

**Project Details**:
- Project ID: `67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13`
- Project Identifier: `SYNAP`
- Base URL: `http://192.168.86.60:8887`
- Workspace: `synapse`

**State IDs**:
- Backlog: `2f308bb8-fc43-4168-bff9-d38219daf32d`
- Todo: `dd91e085-8213-4161-a92d-66bb034d40ac`
- In Progress: `92c30329-b6d5-4007-ae06-4d34b83a51fb`
- Done: `718f1edf-a65f-4125-a7fe-322a7b38ec54`

**Module IDs**:
- UI Development: `d4a07f09-2fe9-41bf-b3c5-07202d40e036`
- Backend Integration: `2952b397-f73c-4048-b804-b99a019d5af2`
- Database Setup: `6f2fddb6-f3e8-496d-b8b5-a362c7af1f4d`
- Neural Pipeline: `b04cd91b-e41b-4ac8-8ee7-e5db6d0730ef`

## Slack Notifications

**Channels to notify**:
- `#synapse-frontend` - Technical implementation details
- `#synapse-status` - Progress updates
- `#synapse-alerts` - Security vulnerability (XSS protection)

**Notification template**:
```javascript
mcp__slack-block-mcp__post_interactive_message({
  channel: "#synapse-frontend",
  text: "Document viewer fixes tracked in Plane",
  blocks: [
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: "🔧 *Document Viewer Fixes - Plane Issues Created*\n\n" +
              "Created 3 sub-issues under SYNAP-54:\n\n" +
              "1. 🚨 **URGENT**: Add DOMPurify for XSS protection\n" +
              "2. 🔨 **HIGH**: Create 6 missing child components\n" +
              "3. 🧪 **HIGH**: Fix test environment configuration\n\n" +
              "<http://192.168.86.60:8887/synapse/projects/67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13/issues/SYNAP-54|View in Plane>"
      }
    }
  ]
})
```

## Next Steps

1. ✅ Created Plane issue tracking documentation
2. ⏳ Execute MCP commands to create issues in Plane
3. ⏳ Update SYNAP-54 parent issue with sub-task links
4. ⏳ Post Slack notifications to relevant channels
5. ⏳ Begin implementation starting with test configuration
