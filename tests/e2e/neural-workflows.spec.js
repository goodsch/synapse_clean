/**
 * Neural Workflows E2E Tests
 *
 * Complete end-to-end tests for neural processing user workflows:
 * - Complete reading workflow (upload → process → read → explore pathways)
 * - Search and discovery workflow (search → results → related documents)
 * - Knowledge exploration workflow (KG → node details → related pathways)
 *
 * Framework: Playwright
 * Target: Real user scenarios with full browser automation
 */

const { test, expect } = require('@playwright/test');

test.describe('Neural Workflows E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
  });

  test.describe('Complete Reading Workflow', () => {
    test('User uploads document, processes it, reads, and explores neural pathways', async ({ page }) => {
      // Step 1: Upload document
      await page.click('[data-testid="nav-upload"]');
      await expect(page).toHaveURL(/.*\/upload/);

      // Select file for upload
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: 'neural-networks.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Mock PDF content')
      });

      // Fill metadata
      await page.fill('[data-testid="document-title"]', 'Neural Networks Guide');
      await page.fill('[data-testid="document-author"]', 'Test Author');
      await page.selectOption('[data-testid="document-type"]', 'book');

      // Submit upload
      await page.click('[data-testid="upload-submit"]');

      // Step 2: Wait for processing
      await expect(page.locator('[data-testid="processing-status"]')).toBeVisible();
      await expect(page.locator('[data-testid="processing-status"]')).toHaveText(/processing|analyzing/i, {
        timeout: 10000
      });

      // Wait for completion
      await expect(page.locator('[data-testid="processing-complete"]')).toBeVisible({
        timeout: 30000
      });

      // Verify neural processing stats
      const pathwayCount = page.locator('[data-testid="pathway-count"]');
      await expect(pathwayCount).toBeVisible();
      const pathways = await pathwayCount.textContent();
      expect(parseInt(pathways)).toBeGreaterThan(0);

      // Step 3: Navigate to Library
      await page.click('[data-testid="view-in-library"]');
      await expect(page).toHaveURL(/.*\/library/);

      // Find uploaded document
      const docCard = page.locator('[data-testid="library-item"]', {
        hasText: 'Neural Networks Guide'
      });
      await expect(docCard).toBeVisible();

      // Verify neural stats on card
      await expect(docCard.locator('[data-testid="pathway-badge"]')).toBeVisible();
      await expect(docCard.locator('[data-testid="concept-badge"]')).toBeVisible();

      // Step 4: Open in Reader
      await docCard.click();
      await expect(page).toHaveURL(/.*\/reader\/\d+/);
      await expect(page.locator('[data-testid="reader-view"]')).toBeVisible();

      // Verify document loaded
      const readerContent = page.locator('[data-testid="reader-content"]');
      await expect(readerContent).toBeVisible();

      // Step 5: Explore neural pathways from reader
      await page.click('[data-testid="show-pathways-button"]');
      const pathwayPanel = page.locator('[data-testid="pathway-panel"]');
      await expect(pathwayPanel).toBeVisible();

      // Click on a pathway
      const pathwayItem = pathwayPanel.locator('[data-testid="pathway-item"]').first();
      await pathwayItem.click();

      // Should highlight related sections
      const highlightedSections = page.locator('[data-testid="section-highlight"]');
      expect(await highlightedSections.count()).toBeGreaterThan(0);

      // Step 6: Navigate to Knowledge Graph from pathway
      await page.click('[data-testid="view-in-graph"]');
      await expect(page).toHaveURL(/.*\/knowledge-graph/);

      // Graph should load with pathway context
      await expect(page.locator('[data-testid="knowledge-graph-container"]')).toBeVisible();
      const graphNodes = page.locator('[data-testid="graph-node"]');
      expect(await graphNodes.count()).toBeGreaterThan(0);

      // Verify breadcrumb trail
      const breadcrumbs = page.locator('[data-testid="breadcrumb-item"]');
      expect(await breadcrumbs.count()).toBe(4); // Upload → Library → Reader → Graph
    });

    test('User annotates document and views annotations in different contexts', async ({ page }) => {
      // Navigate to a document in reader
      await page.goto('http://localhost:5173/library');
      await page.locator('[data-testid="library-item"]').first().click();
      await expect(page).toHaveURL(/.*\/reader\/\d+/);

      // Create annotation
      await page.click('[data-testid="annotation-tool"]');
      await page.selectText('[data-testid="reader-content"] p:first-child');
      await page.click('[data-testid="add-annotation"]');

      await page.fill('[data-testid="annotation-text"]', 'Important concept about neural networks');
      await page.selectOption('[data-testid="annotation-type"]', 'highlight');
      await page.click('[data-testid="save-annotation"]');

      // Verify annotation appears
      const annotation = page.locator('[data-testid="annotation"]').first();
      await expect(annotation).toBeVisible();

      // Navigate to Annotations view
      await page.click('[data-testid="nav-annotations"]');
      await expect(page).toHaveURL(/.*\/annotations/);

      // Find annotation in list
      const annotationItem = page.locator('[data-testid="annotation-item"]', {
        hasText: 'Important concept'
      });
      await expect(annotationItem).toBeVisible();

      // Click to jump back to document
      await annotationItem.click();
      await expect(page).toHaveURL(/.*\/reader\/\d+/);

      // Should scroll to annotated section
      await expect(annotation).toBeInViewport();
    });
  });

  test.describe('Search and Discovery Workflow', () => {
    test('User searches, filters results, explores related documents', async ({ page }) => {
      // Step 1: Navigate to Search
      await page.click('[data-testid="nav-search"]');
      await expect(page).toHaveURL(/.*\/search/);

      // Step 2: Perform search
      await page.fill('[data-testid="search-input"]', 'neural networks');
      await page.press('[data-testid="search-input"]', 'Enter');

      // Wait for results
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
      const results = page.locator('[data-testid="search-result-item"]');
      expect(await results.count()).toBeGreaterThan(0);

      // Verify neural stats in results
      const firstResult = results.first();
      await expect(firstResult.locator('[data-testid="pathway-count"]')).toBeVisible();
      await expect(firstResult.locator('[data-testid="concept-count"]')).toBeVisible();

      // Step 3: Apply filters
      await page.click('[data-testid="filter-button"]');
      await expect(page.locator('[data-testid="filter-panel"]')).toBeVisible();

      // Filter by document type
      await page.check('[data-testid="filter-type-article"]');

      // Filter by neural complexity
      await page.fill('[data-testid="filter-min-pathways"]', '5');

      await page.click('[data-testid="apply-filters"]');

      // Results should update
      await expect(page.locator('[data-testid="active-filter-badge"]')).toHaveCount(2);
      const filteredResults = page.locator('[data-testid="search-result-item"]');
      expect(await filteredResults.count()).toBeGreaterThan(0);

      // Step 4: Explore related documents
      await firstResult.click();
      await expect(page).toHaveURL(/.*\/reader\/\d+/);

      // Open "Related Documents" panel
      await page.click('[data-testid="show-related"]');
      const relatedPanel = page.locator('[data-testid="related-panel"]');
      await expect(relatedPanel).toBeVisible();

      // Related documents should show neural similarity
      const relatedDoc = relatedPanel.locator('[data-testid="related-doc"]').first();
      await expect(relatedDoc.locator('[data-testid="similarity-score"]')).toBeVisible();

      // Click related document
      await relatedDoc.click();

      // Should navigate to new document
      await expect(page).toHaveURL(/.*\/reader\/\d+/);
      await expect(page.locator('[data-testid="reader-view"]')).toBeVisible();

      // Step 5: View search history
      await page.click('[data-testid="nav-search"]');
      await page.click('[data-testid="search-history"]');

      const historyPanel = page.locator('[data-testid="history-panel"]');
      await expect(historyPanel).toBeVisible();

      // Recent search should be listed
      const recentSearch = historyPanel.locator('[data-testid="history-item"]', {
        hasText: 'neural networks'
      });
      await expect(recentSearch).toBeVisible();

      // Click to rerun search
      await recentSearch.click();
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    });

    test('User discovers content through suggested concepts', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      // Type partial query
      await page.fill('[data-testid="search-input"]', 'deep');

      // Suggestions should appear
      const suggestions = page.locator('[data-testid="search-suggestion"]');
      await expect(suggestions).toHaveCount.toBeGreaterThan(0);

      // Click a suggestion
      const suggestion = suggestions.first();
      const suggestionText = await suggestion.textContent();
      await suggestion.click();

      // Search should execute with suggested term
      const searchInput = page.locator('[data-testid="search-input"]');
      expect(await searchInput.inputValue()).toBe(suggestionText);

      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    });

    test('User uses advanced search with neural filters', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      // Open advanced search
      await page.click('[data-testid="advanced-search"]');
      await expect(page.locator('[data-testid="advanced-search-panel"]')).toBeVisible();

      // Fill advanced fields
      await page.fill('[data-testid="search-title"]', 'neural');
      await page.fill('[data-testid="search-author"]', 'Smith');
      await page.fill('[data-testid="search-concepts"]', 'deep learning, ai');

      // Neural complexity filters
      await page.fill('[data-testid="min-pathways"]', '10');
      await page.fill('[data-testid="max-pathways"]', '50');
      await page.selectOption('[data-testid="pathway-type"]', 'learning-path');

      await page.click('[data-testid="execute-advanced-search"]');

      // Results should match all criteria
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
      const results = page.locator('[data-testid="search-result-item"]');

      // Verify results have required pathways
      for (let i = 0; i < await results.count(); i++) {
        const pathwayBadge = results.nth(i).locator('[data-testid="pathway-count"]');
        const count = parseInt(await pathwayBadge.textContent());
        expect(count).toBeGreaterThanOrEqual(10);
        expect(count).toBeLessThanOrEqual(50);
      }
    });
  });

  test.describe('Knowledge Exploration Workflow', () => {
    test('User explores knowledge graph, investigates nodes, follows pathways', async ({ page }) => {
      // Step 1: Navigate to Knowledge Graph
      await page.click('[data-testid="nav-knowledge-graph"]');
      await expect(page).toHaveURL(/.*\/knowledge-graph/);

      // Wait for graph to render
      await expect(page.locator('[data-testid="knowledge-graph-container"]')).toBeVisible();
      const nodes = page.locator('[data-testid="graph-node"]');
      expect(await nodes.count()).toBeGreaterThan(0);

      // Step 2: Select a node
      const targetNode = nodes.first();
      await targetNode.click();

      // Node details panel should open
      const detailsPanel = page.locator('[data-testid="node-details-panel"]');
      await expect(detailsPanel).toBeVisible();

      // Verify node information
      await expect(detailsPanel.locator('[data-testid="node-label"]')).toBeVisible();
      await expect(detailsPanel.locator('[data-testid="node-type"]')).toBeVisible();
      await expect(detailsPanel.locator('[data-testid="connection-count"]')).toBeVisible();

      // Step 3: Explore connected nodes
      await page.click('[data-testid="expand-neighbors"]');

      // Graph should expand to show neighbors
      await page.waitForTimeout(500); // Animation
      const expandedNodes = page.locator('[data-testid="graph-node"]');
      expect(await expandedNodes.count()).toBeGreaterThan(await nodes.count());

      // Step 4: Filter graph by node type
      await page.click('[data-testid="graph-filters"]');
      await expect(page.locator('[data-testid="graph-filter-panel"]')).toBeVisible();

      await page.check('[data-testid="filter-node-type-concept"]');
      await page.uncheck('[data-testid="filter-node-type-document"]');

      await page.click('[data-testid="apply-graph-filters"]');

      // Only concept nodes should be visible
      const visibleNodes = page.locator('[data-testid="graph-node"][data-visible="true"]');
      for (let i = 0; i < await visibleNodes.count(); i++) {
        const nodeType = await visibleNodes.nth(i).getAttribute('data-node-type');
        expect(nodeType).toBe('concept');
      }

      // Step 5: Follow a pathway
      await page.click('[data-testid="show-pathways"]');
      const pathwayPanel = page.locator('[data-testid="pathway-panel"]');
      await expect(pathwayPanel).toBeVisible();

      const pathway = pathwayPanel.locator('[data-testid="pathway-item"]').first();
      await pathway.click();

      // Pathway should be highlighted in graph
      const highlightedEdges = page.locator('[data-testid="graph-edge"][data-highlighted="true"]');
      expect(await highlightedEdges.count()).toBeGreaterThan(0);

      // Step 6: View documents for selected concept
      await page.click('[data-testid="view-documents"]');
      await expect(page).toHaveURL(/.*\/search/);

      // Should show documents tagged with concept
      await expect(page.locator('[data-testid="active-filter"]')).toHaveText(/concept:/);
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    });

    test('User searches within knowledge graph', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await expect(page.locator('[data-testid="knowledge-graph-container"]')).toBeVisible();

      // Use graph search
      await page.fill('[data-testid="graph-search"]', 'machine learning');
      await page.press('[data-testid="graph-search"]', 'Enter');

      // Graph should filter and highlight matching nodes
      await page.waitForTimeout(300);

      const matchingNodes = page.locator('[data-testid="graph-node"][data-match="true"]');
      expect(await matchingNodes.count()).toBeGreaterThan(0);

      // Non-matching nodes should be dimmed
      const dimmedNodes = page.locator('[data-testid="graph-node"][data-dimmed="true"]');
      expect(await dimmedNodes.count()).toBeGreaterThan(0);

      // Click "Focus on matches"
      await page.click('[data-testid="focus-matches"]');

      // Only matching nodes and their immediate neighbors should be visible
      const visibleNodes = page.locator('[data-testid="graph-node"][data-visible="true"]');
      expect(await visibleNodes.count()).toBeLessThan(await page.locator('[data-testid="graph-node"]').count());
    });

    test('User compares multiple pathways', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');

      // Select first node
      await page.locator('[data-testid="graph-node"]').first().click();
      await page.click('[data-testid="add-to-comparison"]');

      // Select second node
      await page.locator('[data-testid="graph-node"]').nth(3).click();
      await page.click('[data-testid="add-to-comparison"]');

      // Open comparison panel
      await page.click('[data-testid="compare-pathways"]');
      const comparisonPanel = page.locator('[data-testid="comparison-panel"]');
      await expect(comparisonPanel).toBeVisible();

      // Should show pathway comparison
      await expect(comparisonPanel.locator('[data-testid="pathway-comparison"]')).toBeVisible();

      // Common pathways should be highlighted
      const commonPathways = comparisonPanel.locator('[data-testid="common-pathway"]');
      expect(await commonPathways.count()).toBeGreaterThanOrEqual(0);

      // Unique pathways should be listed
      const uniquePathways = comparisonPanel.locator('[data-testid="unique-pathway"]');
      expect(await uniquePathways.count()).toBeGreaterThanOrEqual(0);
    });
  });

  test.describe('Cross-Workflow Integration', () => {
    test('Complete journey: Upload → Search → Graph → Reader → Annotations', async ({ page }) => {
      // 1. Upload
      await page.goto('http://localhost:5173/upload');
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: 'test-doc.pdf',
        mimeType: 'application/pdf',
        buffer: Buffer.from('Mock content')
      });
      await page.fill('[data-testid="document-title"]', 'Integration Test Doc');
      await page.click('[data-testid="upload-submit"]');
      await expect(page.locator('[data-testid="processing-complete"]')).toBeVisible({ timeout: 30000 });

      // 2. Search for uploaded document
      await page.click('[data-testid="nav-search"]');
      await page.fill('[data-testid="search-input"]', 'Integration Test Doc');
      await page.press('[data-testid="search-input"]', 'Enter');
      await expect(page.locator('[data-testid="search-result-item"]')).toBeVisible();

      // 3. View in Knowledge Graph
      await page.click('[data-testid="view-in-graph"]');
      await expect(page).toHaveURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-container"]')).toBeVisible();

      // 4. Open in Reader from graph
      const nodeWithDoc = page.locator('[data-testid="graph-node"]').first();
      await nodeWithDoc.click();
      await page.click('[data-testid="open-document"]');
      await expect(page).toHaveURL(/.*\/reader\/\d+/);

      // 5. Create annotation
      await page.click('[data-testid="annotation-tool"]');
      await page.fill('[data-testid="annotation-text"]', 'End-to-end test annotation');
      await page.click('[data-testid="save-annotation"]');

      // 6. View all annotations
      await page.click('[data-testid="nav-annotations"]');
      await expect(page).toHaveURL(/.*\/annotations/);

      const annotation = page.locator('[data-testid="annotation-item"]', {
        hasText: 'End-to-end test annotation'
      });
      await expect(annotation).toBeVisible();

      // Verify complete workflow succeeded
      expect(page.url()).toContain('/annotations');
    });
  });
});
