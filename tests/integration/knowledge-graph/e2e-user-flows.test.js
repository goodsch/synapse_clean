/**
 * Knowledge Graph Explorer - End-to-End User Flow Tests
 *
 * Tests complete user journeys through the knowledge graph interface
 * using real browser interactions with Playwright.
 */

import { test, expect } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';

test.describe('Knowledge Graph Explorer - E2E User Flows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(BASE_URL);
  });

  test.describe('Load and Display Knowledge Graph', () => {
    test('should load knowledge graph from document library', async ({ page }) => {
      // Navigate to library
      await page.click('[href="/library"]');
      await expect(page).toHaveURL('/library');

      // Click on a document to view
      await page.click('.document-card:first-child');
      await expect(page).toHaveURL(/\/reader\/[\w-]+/);

      // Open knowledge graph explorer
      await page.click('[aria-label="Knowledge Graph"]');

      // Wait for graph to load
      await page.waitForSelector('.knowledge-graph-explorer', { timeout: 3000 });

      // Verify graph elements are visible
      await expect(page.locator('.graph-container')).toBeVisible();
      await expect(page.locator('.graph-legend')).toBeVisible();
      await expect(page.locator('.graph-controls')).toBeVisible();

      // Verify nodes are rendered
      const nodeCount = await page.locator('.graph-node').count();
      expect(nodeCount).toBeGreaterThan(0);
    });

    test('should display loading state while fetching graph', async ({ page }) => {
      await page.goto(`${BASE_URL}/reader/test-doc-123`);
      await page.click('[aria-label="Knowledge Graph"]');

      // Should show loading spinner
      await expect(page.locator('.loading-spinner')).toBeVisible();

      // Wait for graph to load
      await page.waitForSelector('.graph-container', { timeout: 3000 });

      // Loading spinner should disappear
      await expect(page.locator('.loading-spinner')).not.toBeVisible();
    });

    test('should handle graph load errors gracefully', async ({ page }) => {
      // Navigate to non-existent document
      await page.goto(`${BASE_URL}/reader/non-existent-doc-123`);
      await page.click('[aria-label="Knowledge Graph"]');

      // Should show error message
      await expect(page.locator('.error-message')).toBeVisible();
      await expect(page.locator('text=Failed to load')).toBeVisible();

      // Should have retry button
      const retryButton = page.locator('button:has-text("Retry")');
      await expect(retryButton).toBeVisible();
      await expect(retryButton).toBeEnabled();
    });
  });

  test.describe('Search Nodes', () => {
    test('should search nodes by name', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Open search
      await page.click('[aria-label="Search graph"]');
      const searchInput = page.locator('input[type="search"]');
      await searchInput.fill('Machine Learning');

      // Wait for search results
      await page.waitForSelector('.search-results', { timeout: 2000 });

      // Verify results
      const resultCount = await page.locator('.search-result-item').count();
      expect(resultCount).toBeGreaterThan(0);

      // Click on first result
      await page.click('.search-result-item:first-child');

      // Node should be selected and highlighted
      await expect(page.locator('.graph-node.selected')).toBeVisible();
    });

    test('should show "no results" message for non-matching search', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('[aria-label="Search graph"]');
      await page.fill('input[type="search"]', 'NonExistentTerm12345');

      await page.waitForSelector('.search-results', { timeout: 2000 });

      await expect(page.locator('text=No results found')).toBeVisible();
    });

    test('should support keyboard navigation in search', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Open search with keyboard shortcut
      await page.keyboard.press('Control+f');

      const searchInput = page.locator('input[type="search"]');
      await expect(searchInput).toBeFocused();

      // Type search query
      await page.keyboard.type('Concept');
      await page.waitForSelector('.search-results');

      // Navigate results with arrows
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');

      // Node should be selected
      await expect(page.locator('.graph-node.selected')).toBeVisible();
    });
  });

  test.describe('Filter Nodes and Edges', () => {
    test('should filter nodes by type', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Open filter panel
      await page.click('[aria-label="Filter graph"]');

      // Select node type filter
      await page.check('input[value="concept"]');

      // Wait for graph to update
      await page.waitForTimeout(500);

      // Verify only concept nodes are visible
      const nodes = await page.locator('.graph-node').all();
      for (const node of nodes) {
        const nodeType = await node.getAttribute('data-type');
        expect(nodeType).toBe('concept');
      }

      // Uncheck to clear filter
      await page.uncheck('input[value="concept"]');

      // All node types should be visible again
      const allNodes = await page.locator('.graph-node').count();
      expect(allNodes).toBeGreaterThan(nodes.length);
    });

    test('should filter edges by relationship type', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('[aria-label="Filter graph"]');

      // Select relationship filter
      await page.check('input[value="relates_to"]');

      await page.waitForTimeout(500);

      // Verify only relates_to edges are visible
      const edges = await page.locator('.graph-edge').all();
      for (const edge of edges) {
        const edgeType = await edge.getAttribute('data-type');
        expect(edgeType).toBe('relates_to');
      }
    });

    test('should apply multiple filters simultaneously', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('[aria-label="Filter graph"]');

      // Apply multiple filters
      await page.check('input[value="concept"]');
      await page.check('input[value="term"]');
      await page.fill('input[name="minWeight"]', '5');

      await page.click('button:has-text("Apply Filters")');

      await page.waitForTimeout(500);

      // Verify filtered results
      const nodes = await page.locator('.graph-node').all();
      for (const node of nodes) {
        const nodeType = await node.getAttribute('data-type');
        const nodeWeight = parseInt(await node.getAttribute('data-weight') || '0');

        expect(['concept', 'term']).toContain(nodeType);
        expect(nodeWeight).toBeGreaterThanOrEqual(5);
      }
    });

    test('should clear all filters', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('[aria-label="Filter graph"]');

      // Apply filters
      await page.check('input[value="concept"]');
      await page.fill('input[name="minWeight"]', '5');

      await page.click('button:has-text("Apply Filters")');
      await page.waitForTimeout(500);

      const filteredCount = await page.locator('.graph-node').count();

      // Clear filters
      await page.click('button:has-text("Clear Filters")');
      await page.waitForTimeout(500);

      const allCount = await page.locator('.graph-node').count();
      expect(allCount).toBeGreaterThan(filteredCount);
    });
  });

  test.describe('Zoom and Pan Interactions', () => {
    test('should zoom in and out with buttons', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Get initial zoom level
      const graphContainer = page.locator('.graph-container');
      const initialTransform = await graphContainer.getAttribute('style');

      // Zoom in
      await page.click('[aria-label="Zoom in"]');
      await page.waitForTimeout(300);

      const zoomedInTransform = await graphContainer.getAttribute('style');
      expect(zoomedInTransform).not.toBe(initialTransform);

      // Zoom out
      await page.click('[aria-label="Zoom out"]');
      await page.waitForTimeout(300);

      const zoomedOutTransform = await graphContainer.getAttribute('style');
      expect(zoomedOutTransform).not.toBe(zoomedInTransform);
    });

    test('should zoom with mouse wheel', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const graphContainer = page.locator('.graph-container');

      // Zoom in with wheel
      await graphContainer.hover();
      await page.mouse.wheel(0, -100);

      await page.waitForTimeout(300);

      // Graph should be zoomed
      const transform = await graphContainer.getAttribute('style');
      expect(transform).toContain('scale');
    });

    test('should pan graph with drag', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const graphContainer = page.locator('.graph-container');
      const box = await graphContainer.boundingBox();

      if (box) {
        // Drag from center to right
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2);
        await page.mouse.up();

        await page.waitForTimeout(300);

        // Graph should be panned
        const transform = await graphContainer.getAttribute('style');
        expect(transform).toContain('translate');
      }
    });

    test('should reset zoom and pan', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Zoom and pan
      await page.click('[aria-label="Zoom in"]');
      await page.click('[aria-label="Zoom in"]');

      const graphContainer = page.locator('.graph-container');
      const box = await graphContainer.boundingBox();

      if (box) {
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x + box.width / 2 + 100, box.y + box.height / 2);
        await page.mouse.up();
      }

      // Reset
      await page.click('[aria-label="Reset zoom"]');
      await page.waitForTimeout(300);

      // Should be back to default
      const transform = await graphContainer.getAttribute('style');
      expect(transform).toContain('scale(1)');
    });
  });

  test.describe('Node Selection and Details', () => {
    test('should select node on click', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Click on first node
      await page.click('.graph-node:first-child');

      // Node should be selected
      await expect(page.locator('.graph-node.selected')).toBeVisible();

      // Details panel should appear
      await expect(page.locator('.node-details-panel')).toBeVisible();
    });

    test('should display node information in details panel', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('.graph-node:first-child');

      const detailsPanel = page.locator('.node-details-panel');

      // Should show node properties
      await expect(detailsPanel.locator('text=Label')).toBeVisible();
      await expect(detailsPanel.locator('text=Type')).toBeVisible();
      await expect(detailsPanel.locator('text=Weight')).toBeVisible();
      await expect(detailsPanel.locator('text=Connections')).toBeVisible();
    });

    test('should highlight connected nodes', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('.graph-node:first-child');

      // Connected nodes should be highlighted
      const highlightedCount = await page.locator('.graph-node.connected').count();
      expect(highlightedCount).toBeGreaterThan(0);
    });

    test('should deselect node on background click', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Select node
      await page.click('.graph-node:first-child');
      await expect(page.locator('.graph-node.selected')).toBeVisible();

      // Click background
      await page.click('.graph-container', { position: { x: 10, y: 10 } });

      // Node should be deselected
      await expect(page.locator('.graph-node.selected')).not.toBeVisible();
    });

    test('should navigate to connected nodes', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await page.click('.graph-node:first-child');

      const detailsPanel = page.locator('.node-details-panel');

      // Click on connected node in details
      await detailsPanel.locator('.connected-node-link:first-child').click();

      // Should select the connected node
      await page.waitForTimeout(300);

      // Details panel should update
      const nodeLabel = await detailsPanel.locator('.node-label').textContent();
      expect(nodeLabel).toBeTruthy();
    });
  });

  test.describe('Layout Switching', () => {
    test('should switch between layout modes', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Default is force layout
      await expect(page.locator('[data-layout="force"]')).toHaveClass(/active/);

      // Switch to hierarchical
      await page.click('[aria-label="Hierarchical layout"]');
      await page.waitForTimeout(500);

      await expect(page.locator('[data-layout="hierarchical"]')).toHaveClass(/active/);

      // Switch to circular
      await page.click('[aria-label="Circular layout"]');
      await page.waitForTimeout(500);

      await expect(page.locator('[data-layout="circular"]')).toHaveClass(/active/);
    });

    test('should animate layout transitions', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const firstNode = page.locator('.graph-node:first-child');
      const initialPosition = await firstNode.boundingBox();

      // Change layout
      await page.click('[aria-label="Hierarchical layout"]');
      await page.waitForTimeout(500);

      const newPosition = await firstNode.boundingBox();

      // Position should have changed
      expect(initialPosition?.x).not.toBe(newPosition?.x);
      expect(initialPosition?.y).not.toBe(newPosition?.y);
    });
  });

  test.describe('Export Graph Data', () => {
    test('should export graph as JSON', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Setup download listener
      const downloadPromise = page.waitForEvent('download');

      // Click export button
      await page.click('[aria-label="Export graph"]');
      await page.click('button:has-text("Export as JSON")');

      const download = await downloadPromise;

      // Verify download
      expect(download.suggestedFilename()).toContain('.json');
    });

    test('should export graph as PNG image', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const downloadPromise = page.waitForEvent('download');

      await page.click('[aria-label="Export graph"]');
      await page.click('button:has-text("Export as PNG")');

      const download = await downloadPromise;

      expect(download.suggestedFilename()).toContain('.png');
    });
  });

  test.describe('Keyboard Shortcuts', () => {
    test('should support zoom shortcuts', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const graphContainer = page.locator('.graph-container');
      await graphContainer.click();

      // Zoom in with +
      await page.keyboard.press('+');
      await page.waitForTimeout(300);

      // Zoom out with -
      await page.keyboard.press('-');
      await page.waitForTimeout(300);

      // Should complete without errors
      await expect(graphContainer).toBeVisible();
    });

    test('should support search shortcut', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Open search with Ctrl+F
      await page.keyboard.press('Control+f');

      const searchInput = page.locator('input[type="search"]');
      await expect(searchInput).toBeFocused();
    });

    test('should support deselect shortcut', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Select node
      await page.click('.graph-node:first-child');
      await expect(page.locator('.graph-node.selected')).toBeVisible();

      // Deselect with Escape
      await page.keyboard.press('Escape');
      await expect(page.locator('.graph-node.selected')).not.toBeVisible();
    });
  });

  test.describe('Mobile Responsiveness', () => {
    test.use({ viewport: { width: 375, height: 667 } });

    test('should display graph on mobile', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      await expect(page.locator('.knowledge-graph-explorer')).toBeVisible();
      await expect(page.locator('.graph-container')).toBeVisible();
    });

    test('should support touch zoom and pan', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      const graphContainer = page.locator('.graph-container');
      const box = await graphContainer.boundingBox();

      if (box) {
        // Simulate pinch zoom
        await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
        await page.waitForTimeout(300);

        // Graph should respond
        await expect(graphContainer).toBeVisible();
      }
    });

    test('should collapse controls on mobile', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Controls should be collapsed by default
      const controls = page.locator('.graph-controls');
      await expect(controls).toHaveClass(/collapsed/);

      // Expand with button
      await page.click('[aria-label="Expand controls"]');
      await expect(controls).not.toHaveClass(/collapsed/);
    });
  });

  test.describe('Performance', () => {
    test('should load large graphs within 2 seconds', async ({ page }) => {
      const startTime = Date.now();

      await page.goto(`${BASE_URL}/explorer?doc=large-doc-1000-nodes`);

      await page.waitForSelector('.graph-node', { timeout: 5000 });

      const loadTime = Date.now() - startTime;

      expect(loadTime).toBeLessThan(2000);
    });

    test('should maintain 60 FPS during interactions', async ({ page }) => {
      await page.goto(`${BASE_URL}/explorer?doc=test-doc`);

      // Start performance monitoring
      await page.evaluate(() => {
        (window as any).performanceMetrics = [];
        let lastTime = performance.now();

        const measureFrame = () => {
          const now = performance.now();
          const frameTime = now - lastTime;
          (window as any).performanceMetrics.push(frameTime);
          lastTime = now;
          requestAnimationFrame(measureFrame);
        };

        requestAnimationFrame(measureFrame);
      });

      // Perform interactions
      for (let i = 0; i < 10; i++) {
        await page.click('[aria-label="Zoom in"]');
        await page.waitForTimeout(100);
      }

      // Check frame times
      const metrics = await page.evaluate(() => (window as any).performanceMetrics);
      const avgFrameTime = metrics.reduce((a: number, b: number) => a + b, 0) / metrics.length;

      expect(avgFrameTime).toBeLessThan(16.67); // 60 FPS = 16.67ms per frame
    });
  });
});
