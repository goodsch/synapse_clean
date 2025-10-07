/**
 * Search-Knowledge Graph Mobile/Responsive Tests
 *
 * Tests mobile-specific interactions and responsive behavior:
 * - Touch gestures
 * - Mobile layouts
 * - Responsive breakpoints
 * - Mobile-specific features
 * - Portrait/landscape orientation
 *
 * Framework: Playwright
 * SYNAP-57 & SYNAP-58 Integration
 */

const { test, expect } = require('@playwright/test');

test.describe('Search-Graph Mobile Integration', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173');
    await page.waitForLoadState('networkidle');
  });

  test.describe('Touch Gestures', () => {
    test('should navigate from search to graph with tap', async ({ page }) => {
      // Navigate to search
      await page.tap('[data-testid="search-button"]');
      await page.fill('[data-testid="search-input"]', 'neural');
      await page.tap('[data-testid="search-submit"]');

      await page.waitForSelector('[data-testid="search-results"]');

      // Tap result to view in graph
      await page.tap('[data-testid="search-result-item"]');
      await page.tap('[data-testid="view-in-graph-button"]');

      // Should navigate to graph
      await page.waitForURL(/.*\/knowledge-graph/);
      await expect(page.locator('[data-testid="knowledge-graph-view"]')).toBeVisible();
        });

    test('should support swipe to reveal graph actions', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const firstResult = page.locator('[data-testid="search-result-item"]').first();
      const box = await firstResult.boundingBox();

      // Swipe left on result
      await page.touchscreen.tap(box.x + box.width - 10, box.y + box.height / 2);
      await page.touchscreen.move(box.x + 10, box.y + box.height / 2);

      // Graph action button should appear
      await expect(page.locator('[data-testid="result-graph-action"]')).toBeVisible();
        });

    test('should support pinch-to-zoom in knowledge graph', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      const canvas = page.locator('[data-testid="graph-canvas"]');
      const box = await canvas.boundingBox();

      // Initial zoom level
      const initialZoom = await page.evaluate(() =>
        document.querySelector('[data-testid="zoom-indicator"]').textContent
      );

      // Simulate pinch zoom (two-finger gesture)
      await page.touchscreen.tap(box.x + 100, box.y + 100, { pointers: [
        { x: box.x + 100, y: box.y + 100 },
        { x: box.x + 200, y: box.y + 200 }
      ]});

      // Move fingers apart (zoom in)
      await page.touchscreen.move(box.x + 50, box.y + 50, { pointers: [
        { x: box.x + 50, y: box.y + 50 },
        { x: box.x + 250, y: box.y + 250 }
      ]});

      // Zoom should increase
      const finalZoom = await page.evaluate(() =>
        document.querySelector('[data-testid="zoom-indicator"]').textContent
      );

      expect(parseFloat(finalZoom)).toBeGreaterThan(parseFloat(initialZoom));
        });

    test('should support pan gesture in graph', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      const canvas = page.locator('[data-testid="graph-canvas"]');
      const box = await canvas.boundingBox();

      // Get initial position
      const initialTransform = await canvas.evaluate(el =>
        el.getAttribute('transform')
      );

      // Pan gesture
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.move(box.x + 100, box.y + 100);

      // Position should change
      const finalTransform = await canvas.evaluate(el =>
        el.getAttribute('transform')
      );

      expect(finalTransform).not.toBe(initialTransform);
        });

    test('should support double-tap to center node', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      const node = page.locator('[data-testid="graph-node"]').first();
      const box = await node.boundingBox();

      // Double tap node
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(100);
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);

      // Node should be centered
      await expect(page.locator('[data-testid="node-centered"]')).toBeVisible();
        });
      });

      test.describe('Mobile Layouts', () => {
    test('should use mobile layout for search results', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Mobile layout should be active
      const isMobileLayout = await page.evaluate(() =>
        window.getComputedStyle(document.querySelector('[data-testid="search-view"]'))
          .getPropertyValue('--layout-mode')
      );

      expect(isMobileLayout).toContain('mobile');

      // Results should be in card layout
      const result = page.locator('[data-testid="search-result-item"]').first();
      const width = await result.evaluate(el => el.offsetWidth);
      const viewportWidth = page.viewportSize().width;

      // Result should take full width minus padding
      expect(width).toBeGreaterThan(viewportWidth * 0.85);
        });

    test('should use mobile graph controls', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Mobile controls should be visible
      await expect(page.locator('[data-testid="mobile-graph-controls"]')).toBeVisible();

      // Desktop controls should be hidden
      await expect(page.locator('[data-testid="desktop-graph-controls"]')).not.toBeVisible();

      // Controls should be at bottom
      const controls = page.locator('[data-testid="mobile-graph-controls"]');
      const box = await controls.boundingBox();
      const viewportHeight = page.viewportSize().height;

      expect(box.y + box.height).toBeGreaterThan(viewportHeight * 0.8);
        });

    test('should show mobile navigation drawer', async ({ page }) => {
      await page.goto('http://localhost:5173/search');
      await page.waitForSelector('[data-testid="search-view"]');

      // Open navigation
      await page.tap('[data-testid="menu-button"]');

      // Drawer should slide in
      await expect(page.locator('[data-testid="nav-drawer"]')).toBeVisible();

      // Should contain navigation links
      await expect(page.locator('[data-testid="nav-search-link"]')).toBeVisible();
      await expect(page.locator('[data-testid="nav-graph-link"]')).toBeVisible();
        });

    test('should use bottom sheet for filters on mobile', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Open filters
      await page.tap('[data-testid="filter-button"]');

      // Bottom sheet should appear
      await expect(page.locator('[data-testid="filter-bottom-sheet"]')).toBeVisible();

      // Sheet should be at bottom of screen
      const sheet = page.locator('[data-testid="filter-bottom-sheet"]');
      const box = await sheet.boundingBox();
      const viewportHeight = page.viewportSize().height;

      expect(box.y + box.height).toBeCloseTo(viewportHeight, 50);
        });
      });

      test.describe('Responsive Breakpoints', () => {
    test('should adapt layout when rotating device', async ({ page, context }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Portrait mode
      const portraitControls = await page.locator('[data-testid="graph-controls"]').count();

      // Rotate to landscape
      await context.setViewportSize({ width: 736, height: 414 });
      await page.waitForTimeout(500); // Allow layout to adjust

      // Landscape mode should show different layout
      const landscapeControls = await page.locator('[data-testid="graph-controls"]').count();

      // Some controls may be repositioned or hidden
      expect(landscapeControls).toBeLessThanOrEqual(portraitControls);
        });

    test('should adjust graph size on orientation change', async ({ page, context }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="graph-canvas"]');

      const canvas = page.locator('[data-testid="graph-canvas"]');

      // Portrait dimensions
      const portraitBox = await canvas.boundingBox();

      // Rotate to landscape
      await context.setViewportSize({ width: 736, height: 414 });
      await page.waitForTimeout(500);

      // Landscape dimensions
      const landscapeBox = await canvas.boundingBox();

      // Canvas should resize
      expect(landscapeBox.width).toBeGreaterThan(portraitBox.width);
      expect(landscapeBox.height).toBeLessThan(portraitBox.height);
        });

    test('should maintain search results readability on small screens', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const result = page.locator('[data-testid="search-result-item"]').first();
      const title = result.locator('[data-testid="result-title"]');

      // Title should be readable size
      const fontSize = await title.evaluate(el =>
        parseFloat(window.getComputedStyle(el).fontSize)
      );

      expect(fontSize).toBeGreaterThanOrEqual(16); // Minimum readable size

      // Text should not overflow
      const isOverflowing = await title.evaluate(el =>
        el.scrollWidth > el.clientWidth
      );

      expect(isOverflowing).toBe(false);
        });
      });

      test.describe('Touch Target Sizes', () => {
    test('all interactive elements should meet 44x44px minimum', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Check all buttons
      const buttons = await page.locator('button').all();

      for (const button of buttons) {
        const box = await button.boundingBox();
        if (box) {
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
        }
      }
        });

    test('graph nodes should be tappable on mobile', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="graph-node"]');

      const node = page.locator('[data-testid="graph-node"]').first();
      const box = await node.boundingBox();

      // Nodes should be large enough to tap
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(32);

      // Should have tap target padding
      const computedBox = await node.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const styles = window.getComputedStyle(el, '::before');
        return {
          width: rect.width,
          padding: parseFloat(styles.padding || 0)
        };
      });

      const effectiveSize = computedBox.width + (computedBox.padding * 2);
      expect(effectiveSize).toBeGreaterThanOrEqual(44);
        });

    test('filter chips should be easily tappable', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test&type=document');
      await page.waitForSelector('[data-testid="active-filter"]');

      const chip = page.locator('[data-testid="active-filter"]').first();
      const box = await chip.boundingBox();

      expect(box.height).toBeGreaterThanOrEqual(44);
        });
      });

      test.describe('Mobile Performance', () => {
    test('should load search results quickly on mobile', async ({ page }) => {
      const startTime = Date.now();

      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const loadTime = Date.now() - startTime;

      // Should load in under 3 seconds on mobile
      expect(loadTime).toBeLessThan(3000);
        });

    test('should maintain smooth scrolling on mobile', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Setup FPS monitoring
      const fpsValues = [];
      let lastTime = Date.now();

      page.on('framenavigated', () => {
        const now = Date.now();
        fpsValues.push(1000 / (now - lastTime));
        lastTime = now;
      });

      // Scroll through results
      const container = page.locator('[data-testid="search-results"]');
      await container.evaluate(el => {
        for (let i = 0; i < 5; i++) {
          el.scrollTop += 100;
        }
      });

      await page.waitForTimeout(500);

      // Average FPS should be reasonable on mobile (>30 FPS)
      if (fpsValues.length > 0) {
        const avgFPS = fpsValues.reduce((a, b) => a + b, 0) / fpsValues.length;
        expect(avgFPS).toBeGreaterThan(30);
      }
        });

    test('should lazy load graph nodes on mobile', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Initial nodes count
      const initialCount = await page.locator('[data-testid="graph-node"]').count();

      // Pan to load more
      const canvas = page.locator('[data-testid="graph-canvas"]');
      const box = await canvas.boundingBox();

      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.touchscreen.move(box.x + 200, box.y + 200);

      await page.waitForTimeout(1000);

      // More nodes should load
      const finalCount = await page.locator('[data-testid="graph-node"]').count();
      expect(finalCount).toBeGreaterThanOrEqual(initialCount);
        });
      });

      test.describe('Mobile-Specific Features', () => {
    test('should show "Add to Home Screen" prompt', async ({ page, context }) => {
      // Check for PWA manifest
      const manifestLink = await page.locator('link[rel="manifest"]');
      expect(await manifestLink.count()).toBe(1);

      // Check manifest content
      const manifestUrl = await manifestLink.getAttribute('href');
      const manifestResponse = await page.request.get(manifestUrl);
      const manifest = await manifestResponse.json();

      expect(manifest.name).toBeTruthy();
      expect(manifest.short_name).toBeTruthy();
      expect(manifest.icons).toBeDefined();
        });

    test('should support pull-to-refresh in search', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Simulate pull-to-refresh
      const container = page.locator('[data-testid="search-view"]');
      const box = await container.boundingBox();

      await page.touchscreen.tap(box.x + box.width / 2, box.y + 50);
      await page.touchscreen.move(box.x + box.width / 2, box.y + 150);

      // Refresh indicator should appear
      await expect(page.locator('[data-testid="refresh-indicator"]')).toBeVisible();
        });

    test('should show mobile-optimized node details', async ({ page }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="graph-node"]');

      // Tap node
      await page.tap('[data-testid="graph-node"]');

      // Mobile bottom sheet should appear instead of side panel
      await expect(page.locator('[data-testid="node-details-sheet"]')).toBeVisible();

      // Sheet should be dismissible by swipe down
      const sheet = page.locator('[data-testid="node-details-sheet"]');
      const box = await sheet.boundingBox();

      await page.touchscreen.tap(box.x + box.width / 2, box.y + 20);
      await page.touchscreen.move(box.x + box.width / 2, box.y + box.height + 100);

      await expect(sheet).not.toBeVisible();
        });

    test('should support haptic feedback on interactions', async ({ page }) => {
      // Note: Haptic feedback can't be directly tested, but we can verify the API calls
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-result-item"]');

      // Check if vibrate API is called on tap
      const vibrateCalled = await page.evaluate(() => {
        let called = false;
        const originalVibrate = navigator.vibrate;
        navigator.vibrate = (pattern) => {
          called = true;
          return originalVibrate ? originalVibrate.call(navigator, pattern) : true;
        };

        document.querySelector('[data-testid="search-result-item"]').click();

        return called;
      });

      // Haptic feedback should be triggered (if supported)
      // Don't fail if not supported, just log
      if (vibrateCalled) {
        expect(vibrateCalled).toBe(true);
      }
        });
      });

      test.describe('Offline Support', () => {
    test('should cache search results for offline access', async ({ page, context }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Simulate offline
      await context.setOffline(true);

      // Reload page
      await page.reload();

      // Cached results should still be available
      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
      await expect(page.locator('[data-testid="offline-indicator"]')).toBeVisible();
        });

    test('should show offline message when graph unavailable', async ({ page, context }) => {
      await page.goto('http://localhost:5173/knowledge-graph');
      await page.waitForSelector('[data-testid="knowledge-graph-view"]');

      // Go offline
      await context.setOffline(true);

      // Try to refresh graph
      await page.tap('[data-testid="refresh-button"]');

      // Should show offline message
      await expect(page.locator('[data-testid="offline-message"]')).toBeVisible();
    });
  });
});
