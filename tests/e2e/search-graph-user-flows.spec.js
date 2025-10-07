/**
 * Search-Knowledge Graph E2E User Flows
 *
 * Complete end-to-end tests for user journeys between Search and Knowledge Graph.
 * Tests realistic user workflows with full browser automation.
 *
 * Framework: Playwright
 * SYNAP-57 & SYNAP-58 Integration
 */

const { test, expect } = require('@playwright/test');

test.describe('Search-Knowledge Graph User Flows', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
  });

  test.describe('Discovery Flow: Search → Graph → Reader', () => {
    test('User discovers document through search, explores graph, and reads', async ({ page }) => {
      // Step 1: User searches for topic
      await page.click('[data-testid="search-button"]');
      await page.fill('[data-testid="search-input"]', 'neural networks');
      await page.press('[data-testid="search-input"]', 'Enter');

      // Wait for search results
      await page.waitForSelector('[data-testid="search-results"]');
      const resultCount = await page.locator('[data-testid="search-result-item"]').count();
      expect(resultCount).toBeGreaterThan(0);

      // Step 2: User clicks "View in Knowledge Graph" for a result
      const firstResult = page.locator('[data-testid="search-result-item"]').first();
      await firstResult.locator('[data-testid="view-in-graph-button"]').click();

      // Should navigate to knowledge graph
      await page.waitForURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-view"]')).toBeVisible();

      // Graph should highlight nodes related to search
      const highlightedNodes = page.locator('[data-testid="graph-node"][data-highlighted="true"]');
      expect(await highlightedNodes.count()).toBeGreaterThan(0);

      // Step 3: User explores graph and finds related concept
      await page.locator('[data-testid="graph-node"]').nth(2).click();
      await expect(page.locator('[data-testid="node-details-panel"]')).toBeVisible();

      // Step 4: User clicks "View documents" for concept
      await page.locator('[data-testid="node-documents-button"]').click();

      // Should navigate back to search with concept filter
      await page.waitForURL(/.*\/search/);
      const conceptFilter = page.locator('[data-testid="active-filter"]');
      expect(await conceptFilter.textContent()).toContain('concept:');

      // Step 5: User opens document in reader
      await page.locator('[data-testid="search-result-item"]').first().click();
      await page.waitForURL(/.*\/reader\/\d+/);
      await expect(page.locator('[data-testid="reader-view"]')).toBeVisible();

      // Verify breadcrumb trail
      const breadcrumbs = page.locator('[data-testid="breadcrumb-item"]');
      expect(await breadcrumbs.count()).toBe(3); // Search → Graph → Reader
    });

    test('User uses quick search in graph to find related concepts', async ({ page }) => {
      // Navigate directly to knowledge graph
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Use quick search in graph
      await page.fill('[data-testid="graph-quick-search"]', 'machine learning');
      await page.press('[data-testid="graph-quick-search"]', 'Enter');

      // Graph should filter and highlight matching nodes
      await page.waitForTimeout(500); // Allow animation
      const visibleNodes = page.locator('[data-testid="graph-node"][data-visible="true"]');
      expect(await visibleNodes.count()).toBeGreaterThan(0);

      // Click "Full search results" button
      await page.click('[data-testid="full-search-button"]');

      // Should navigate to search with graph context
      await page.waitForURL(/.*\/search/);
      expect(page.url()).toContain('from=graph');
      expect(page.url()).toContain('q=machine+learning');
    });
  });

  test.describe('Exploration Flow: Graph → Search → Refined Graph', () => {
    test('User explores graph, searches for details, refines graph view', async ({ page }) => {
      // Step 1: Start at knowledge graph
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Step 2: User selects a cluster of nodes
      await page.click('[data-testid="graph-node"]', { position: { x: 5, y: 5 } });
      await page.keyboard.down('Shift');
      await page.click('[data-testid="graph-node"]', { position: { x: 100, y: 100 } });
      await page.keyboard.up('Shift');

      // Multiple nodes should be selected
      const selectedNodes = page.locator('[data-testid="graph-node"][data-selected="true"]');
      expect(await selectedNodes.count()).toBeGreaterThan(1);

      // Step 3: User searches for documents containing selected concepts
      await page.click('[data-testid="search-selected-button"]');

      // Should navigate to search with selected concepts
      await page.waitForURL(/.*\/search/);
      expect(page.url()).toContain('from=graph');
      expect(page.url()).toContain('concepts=');

      // Search results should match selected concepts
      await page.waitForSelector('[data-testid="search-results"]');
      const activeFilters = page.locator('[data-testid="active-filter"]');
      expect(await activeFilters.count()).toBeGreaterThan(0);

      // Step 4: User refines search with additional filter
      await page.click('[data-testid="filter-date-range"]');
      await page.fill('[data-testid="date-from"]', '2024-01-01');
      await page.fill('[data-testid="date-to"]', '2024-12-31');
      await page.click('[data-testid="apply-filters"]');

      // Results should be filtered
      await page.waitForSelector('[data-testid="search-results"]');

      // Step 5: User returns to graph with refined filters
      await page.click('[data-testid="back-to-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Graph should reflect search filters
      const graphInfo = page.locator('[data-testid="graph-info"]');
      expect(await graphInfo.textContent()).toContain('Filtered');
    });

    test('User pivots between search and graph multiple times', async ({ page }) => {
      // Start with search
      await page.goto('http://localhost:5173/search?q=cognition');
      await page.waitForSelector('[data-testid="search-results"]');

      // Navigate to graph
      await page.click('[data-testid="view-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Navigate to search from graph node
      await page.click('[data-testid="graph-node"]');
      await page.click('[data-testid="node-search-button"]');
      await page.waitForURL(/.*\/search/);

      // Navigate back to graph
      await page.click('[data-testid="back-to-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Navigate to search from edge
      await page.click('[data-testid="graph-edge"]');
      await page.click('[data-testid="edge-search-button"]');
      await page.waitForURL(/.*\/search/);

      // Verify navigation history maintained
      const historyCount = await page.evaluate(() => window.history.length);
      expect(historyCount).toBeGreaterThan(3);

      // Verify browser back button works correctly
      await page.goBack();
      expect(page.url()).toContain('/knowledge-graph');

      await page.goBack();
      expect(page.url()).toContain('/search');
    });
  });

  test.describe('State Preservation Across Navigation', () => {
    test('Search scroll position is preserved when returning from graph', async ({ page }) => {
      // Perform search with many results
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Scroll down in results
      const resultsContainer = page.locator('[data-testid="search-results"]');
      await resultsContainer.evaluate(el => el.scrollTop = 1000);

      // Navigate to graph
      await page.click('[data-testid="view-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Navigate back to search
      await page.goBack();
      await page.waitForURL(/.*\/search/);
      await page.waitForSelector('[data-testid="search-results"]');

      // Scroll position should be restored
      const scrollTop = await resultsContainer.evaluate(el => el.scrollTop);
      expect(scrollTop).toBeGreaterThan(900); // Allow small variance
    });

    test('Graph zoom and pan state is preserved when returning from search', async ({ page }) => {
      // Navigate to graph
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Zoom in
      await page.click('[data-testid="zoom-in-button"]');
      await page.click('[data-testid="zoom-in-button"]');

      // Pan to new position
      const graphCanvas = page.locator('[data-testid="graph-canvas"]');
      await graphCanvas.hover();
      await page.mouse.down();
      await page.mouse.move(200, 200);
      await page.mouse.up();

      // Get current transform
      const transform1 = await graphCanvas.evaluate(el =>
        el.getAttribute('transform')
      );

      // Navigate to search
      await page.click('[data-testid="graph-search-button"]');
      await page.waitForURL(/.*\/search/);

      // Navigate back to graph
      await page.goBack();
      await page.waitForURL(/.*\/knowledge-graph/);
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Transform should be preserved
      const transform2 = await graphCanvas.evaluate(el =>
        el.getAttribute('transform')
      );
      expect(transform2).toBe(transform1);
    });

    test('Search filters are preserved in URL and restored', async ({ page }) => {
      // Navigate to search with filters
      await page.goto('http://localhost:5173/search');
      await page.waitForSelector('[data-testid="search-view"]');

      // Apply multiple filters
      await page.click('[data-testid="filter-type"]');
      await page.click('[data-testid="type-document"]');

      await page.click('[data-testid="filter-tags"]');
      await page.click('[data-testid="tag-neuroscience"]');

      await page.click('[data-testid="filter-pathways"]');

      // Perform search
      await page.fill('[data-testid="search-input"]', 'test query');
      await page.press('[data-testid="search-input"]', 'Enter');

      // URL should contain all filters
      await page.waitForTimeout(500);
      expect(page.url()).toContain('type=document');
      expect(page.url()).toContain('tags=neuroscience');
      expect(page.url()).toContain('hasPathways=true');
      expect(page.url()).toContain('q=test+query');

      // Navigate away
      await page.goto('http://localhost:5173/knowledge-graph');

      // Navigate back using URL
      await page.goto(page.url().replace('/knowledge-graph', '/search'));

      // Filters should be restored
      await expect(page.locator('[data-testid="active-filter"]')).toHaveCount(3);
    });
  });

  test.describe('Performance and Responsiveness', () => {
    test('Smooth navigation between search and graph without flickering', async ({ page }) => {
      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Measure navigation time
      const startTime = Date.now();

      await page.click('[data-testid="view-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      const navigationTime = Date.now() - startTime;

      // Should navigate quickly (< 1 second)
      expect(navigationTime).toBeLessThan(1000);

      // No loading spinners should flicker
      const spinner = page.locator('[data-testid="loading-spinner"]');
      const spinnerVisible = await spinner.isVisible().catch(() => false);

      if (spinnerVisible) {
        // If spinner appeared, it should disappear quickly
        await expect(spinner).not.toBeVisible({ timeout: 500 });
      }
    });

    test('Search results load progressively when navigating from graph', async ({ page }) => {
      // Navigate to graph with large dataset
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Select node with many documents
      await page.click('[data-testid="graph-node"][data-document-count]');
      await page.click('[data-testid="node-search-button"]');

      // Should show progressive loading
      await page.waitForURL(/.*\/search/);

      // Initial results should appear quickly
      await expect(page.locator('[data-testid="search-result-item"]')).toHaveCount(20, { timeout: 1000 });

      // More results should load on scroll
      const resultsContainer = page.locator('[data-testid="search-results"]');
      await resultsContainer.evaluate(el => el.scrollTop = el.scrollHeight);

      await page.waitForTimeout(500);
      const resultCount = await page.locator('[data-testid="search-result-item"]').count();
      expect(resultCount).toBeGreaterThan(20);
    });

    test('Graph renders incrementally when loading from search results', async ({ page }) => {
      // Search with many concepts
      await page.goto('http://localhost:5173/search?q=neuroscience');
      await page.waitForSelector('[data-testid="search-results"]');

      // Navigate to graph
      await page.click('[data-testid="view-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Graph should show initial nodes quickly
      await expect(page.locator('[data-testid="graph-node"]')).toHaveCount(50, { timeout: 1000 });

      // More nodes should load as graph settles
      await page.waitForTimeout(2000);
      const finalNodeCount = await page.locator('[data-testid="graph-node"]').count();
      expect(finalNodeCount).toBeGreaterThanOrEqual(50);
    });
  });

  test.describe('Error Recovery', () => {
    test('Graceful degradation when graph service is unavailable', async ({ page }) => {
      // Mock graph service failure
      await page.route('**/api/knowledge-graph/**', route =>
        route.abort('failed')
      );

      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Try to view graph
      await page.click('[data-testid="view-graph-button"]');
      await page.waitForURL(/.*\/knowledge-graph/);

      // Should show error message
      await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
      expect(await page.locator('[data-testid="error-message"]').textContent())
        .toContain('Knowledge graph unavailable');

      // Should offer return to search
      await expect(page.locator('[data-testid="back-to-search-button"]')).toBeVisible();

      // Clicking back should work
      await page.click('[data-testid="back-to-search-button"]');
      await page.waitForURL(/.*\/search/);
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    });

    test('Retry mechanism when integration fails', async ({ page }) => {
      let requestCount = 0;

      // Mock intermittent failure
      await page.route('**/api/search/**', route => {
        requestCount++;
        if (requestCount === 1) {
          route.abort('failed');
        } else {
          route.continue();
        }
      });

      // Navigate to search from graph
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      await page.click('[data-testid="graph-search-button"]');
      await page.waitForURL(/.*\/search/);

      // Should show error
      await expect(page.locator('[data-testid="error-message"]')).toBeVisible();

      // Retry button should appear
      await expect(page.locator('[data-testid="retry-button"]')).toBeVisible();

      // Click retry
      await page.click('[data-testid="retry-button"]');

      // Should succeed
      await page.waitForSelector('[data-testid="search-results"]');
      await expect(page.locator('[data-testid="error-message"]')).not.toBeVisible();
    });
  });

  test.describe('Mobile Responsiveness', () => {
    test.use({ viewport: { width: 375, height: 667 } }); // iPhone SE

    test('Mobile: Search to graph navigation with touch gestures', async ({ page }) => {
      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Swipe left on result to reveal graph button
      const firstResult = page.locator('[data-testid="search-result-item"]').first();
      await firstResult.swipeLeft();

      // Graph button should appear
      await expect(page.locator('[data-testid="view-in-graph-button"]')).toBeVisible();

      // Tap graph button
      await page.locator('[data-testid="view-in-graph-button"]').tap();

      // Should navigate to graph
      await page.waitForURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-view"]')).toBeVisible();
    });

    test('Mobile: Pinch to zoom in graph from search context', async ({ page }) => {
      // Navigate to graph from search
      await page.goto('http://localhost:5173/knowledge-graph?from=search');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Simulate pinch zoom
      const canvas = page.locator('[data-testid="graph-canvas"]');
      await canvas.evaluate(el => {
        const event = new WheelEvent('wheel', {
          deltaY: -100,
          ctrlKey: true
        });
        el.dispatchEvent(event);
      });

      // Zoom level should increase
      const zoomLevel = await page.locator('[data-testid="zoom-level"]').textContent();
      expect(parseFloat(zoomLevel)).toBeGreaterThan(1);
    });

    test('Mobile: Bottom sheet navigation between search and graph', async ({ page }) => {
      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Open bottom sheet
      await page.tap('[data-testid="options-button"]');
      await expect(page.locator('[data-testid="bottom-sheet"]')).toBeVisible();

      // Select "View in Graph"
      await page.tap('[data-testid="bottom-sheet-graph-option"]');

      // Should navigate to graph
      await page.waitForURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-view"]')).toBeVisible();
    });
  });

  test.describe('Keyboard Navigation', () => {
    test('Keyboard shortcuts work across search and graph', async ({ page }) => {
      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Press 'G' to view graph
      await page.keyboard.press('g');

      // Should navigate to graph
      await page.waitForURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-view"]')).toBeVisible();

      // Press 'S' to return to search
      await page.keyboard.press('s');

      // Should navigate to search
      await page.waitForURL(/.*\/search/);
      await expect(page.locator('[data-testid="search-view"]')).toBeVisible();
    });

    test('Tab navigation between search and graph controls', async ({ page }) => {
      // Navigate to search
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Tab through controls
      await page.keyboard.press('Tab'); // Search input
      await page.keyboard.press('Tab'); // Filter button
      await page.keyboard.press('Tab'); // Sort dropdown
      await page.keyboard.press('Tab'); // View graph button

      // Should focus graph button
      const graphButton = page.locator('[data-testid="view-graph-button"]');
      await expect(graphButton).toBeFocused();

      // Press Enter to navigate
      await page.keyboard.press('Enter');

      // Should navigate to graph
      await page.waitForURL(/.*\/knowledge-graph/);
    });
  });
});
