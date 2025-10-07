/**
 * Neural Decay Visualization - E2E User Workflow Tests
 *
 * Tests complete user workflows with Playwright.
 * Target: 25 tests
 */

import { test, expect } from '@playwright/test';

test.describe('Decay Visualization E2E Workflows', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/decay');
  });

  test.describe('Timeline Interaction', () => {
    test('should load decay view for pathway', async ({ page }) => {
      await expect(page.locator('.decay-visualization')).toBeVisible();
      await expect(page.locator('.timeline-scrubber')).toBeVisible();
      await expect(page.locator('.decay-chart')).toBeVisible();
    });

    test('should scrub timeline and update chart', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');
      const chart = page.locator('.decay-chart');

      const initialValue = await scrubber.getAttribute('aria-valuenow');

      await scrubber.click();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');

      const newValue = await scrubber.getAttribute('aria-valuenow');
      expect(newValue).not.toBe(initialValue);

      // Verify chart updates
      await page.waitForTimeout(100); // Wait for chart animation
      await expect(chart).toBeVisible();
    });

    test('should display correct time range labels', async ({ page }) => {
      await expect(page.locator('.timeline-start-label')).toContainText('30 days ago');
      await expect(page.locator('.timeline-end-label')).toContainText('Today');
    });

    test('should highlight current time position', async ({ page }) => {
      const currentMarker = page.locator('.timeline-current-marker');
      await expect(currentMarker).toBeVisible();
      await expect(currentMarker).toHaveCSS('background-color', /rgba?\(255, 0, 0/);
    });

    test('should show strength value on scrub', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');
      const tooltip = page.locator('.timeline-tooltip');

      await scrubber.hover();
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText(/\d+\.\d+%/);
    });
  });

  test.describe('Decay Type Filtering', () => {
    test('should toggle temporal decay', async ({ page }) => {
      const temporalToggle = page.locator('[data-testid="toggle-temporal"]');
      const temporalCurve = page.locator('.decay-curve-temporal');

      await temporalToggle.click();
      await expect(temporalCurve).toBeHidden();

      await temporalToggle.click();
      await expect(temporalCurve).toBeVisible();
    });

    test('should toggle usage-based decay', async ({ page }) => {
      const usageToggle = page.locator('[data-testid="toggle-usage"]');
      const usageCurve = page.locator('.decay-curve-usage');

      await usageToggle.click();
      await expect(usageCurve).toBeHidden();

      await usageToggle.click();
      await expect(usageCurve).toBeVisible();
    });

    test('should toggle semantic decay', async ({ page }) => {
      const semanticToggle = page.locator('[data-testid="toggle-semantic"]');
      const semanticCurve = page.locator('.decay-curve-semantic');

      await semanticToggle.click();
      await expect(semanticCurve).toBeHidden();

      await semanticToggle.click();
      await expect(semanticCurve).toBeVisible();
    });

    test('should toggle confidence-based decay', async ({ page }) => {
      const confidenceToggle = page.locator('[data-testid="toggle-confidence"]');
      const confidenceCurve = page.locator('.decay-curve-confidence');

      await confidenceToggle.click();
      await expect(confidenceCurve).toBeHidden();

      await confidenceToggle.click();
      await expect(confidenceCurve).toBeVisible();
    });

    test('should show all decay types by default', async ({ page }) => {
      await expect(page.locator('.decay-curve-temporal')).toBeVisible();
      await expect(page.locator('.decay-curve-usage')).toBeVisible();
      await expect(page.locator('.decay-curve-semantic')).toBeVisible();
      await expect(page.locator('.decay-curve-confidence')).toBeVisible();
    });

    test('should update legend on toggle', async ({ page }) => {
      const temporalToggle = page.locator('[data-testid="toggle-temporal"]');
      const legendItem = page.locator('.legend-item-temporal');

      await temporalToggle.click();
      await expect(legendItem).toHaveClass(/disabled/);

      await temporalToggle.click();
      await expect(legendItem).not.toHaveClass(/disabled/);
    });
  });

  test.describe('Playback Controls', () => {
    test('should play and pause decay animation', async ({ page }) => {
      const playButton = page.locator('[data-testid="play-button"]');
      const currentMarker = page.locator('.timeline-current-marker');

      const initialPosition = await currentMarker.getAttribute('data-position');

      await playButton.click();
      await expect(playButton).toHaveAttribute('aria-label', 'Pause');

      await page.waitForTimeout(500);

      await playButton.click();
      await expect(playButton).toHaveAttribute('aria-label', 'Play');

      const newPosition = await currentMarker.getAttribute('data-position');
      expect(newPosition).not.toBe(initialPosition);
    });

    test('should reset to start', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');
      const resetButton = page.locator('[data-testid="reset-button"]');

      // Move scrubber forward
      await scrubber.click();
      await page.keyboard.press('End');

      // Reset
      await resetButton.click();

      const value = await scrubber.getAttribute('aria-valuenow');
      expect(value).toBe('0');
    });

    test('should change playback speed', async ({ page }) => {
      const speedSelect = page.locator('[data-testid="speed-select"]');

      await speedSelect.selectOption('2x');
      await expect(speedSelect).toHaveValue('2');

      await speedSelect.selectOption('0.5x');
      await expect(speedSelect).toHaveValue('0.5');
    });

    test('should loop playback when enabled', async ({ page }) => {
      const loopToggle = page.locator('[data-testid="loop-toggle"]');
      const playButton = page.locator('[data-testid="play-button"]');
      const scrubber = page.locator('.timeline-scrubber');

      await loopToggle.click();
      await expect(loopToggle).toBeChecked();

      await playButton.click();

      // Wait for complete playback and loop
      await page.waitForTimeout(3000);

      const value = parseInt(await scrubber.getAttribute('aria-valuenow'));
      expect(value).toBeGreaterThan(0); // Should have looped back
    });
  });

  test.describe('Time Range Selection', () => {
    test('should change to 7 days view', async ({ page }) => {
      const rangeSelect = page.locator('[data-testid="time-range-select"]');

      await rangeSelect.selectOption('7d');
      await expect(page.locator('.timeline-start-label')).toContainText('7 days ago');

      // Verify chart updates
      await expect(page.locator('.decay-chart')).toBeVisible();
    });

    test('should change to 90 days view', async ({ page }) => {
      const rangeSelect = page.locator('[data-testid="time-range-select"]');

      await rangeSelect.selectOption('90d');
      await expect(page.locator('.timeline-start-label')).toContainText('90 days ago');
    });

    test('should use custom date range', async ({ page }) => {
      const customRangeButton = page.locator('[data-testid="custom-range-button"]');
      const startDateInput = page.locator('[data-testid="start-date"]');
      const endDateInput = page.locator('[data-testid="end-date"]');
      const applyButton = page.locator('[data-testid="apply-range"]');

      await customRangeButton.click();

      await startDateInput.fill('2024-01-01');
      await endDateInput.fill('2024-01-31');
      await applyButton.click();

      await expect(page.locator('.timeline-start-label')).toContainText('Jan 1');
      await expect(page.locator('.timeline-end-label')).toContainText('Jan 31');
    });

    test('should validate date range', async ({ page }) => {
      const customRangeButton = page.locator('[data-testid="custom-range-button"]');
      const startDateInput = page.locator('[data-testid="start-date"]');
      const endDateInput = page.locator('[data-testid="end-date"]');
      const applyButton = page.locator('[data-testid="apply-range"]');

      await customRangeButton.click();

      // Invalid: end before start
      await startDateInput.fill('2024-02-01');
      await endDateInput.fill('2024-01-01');
      await applyButton.click();

      await expect(page.locator('.error-message')).toContainText('End date must be after start date');
    });
  });

  test.describe('Data Export', () => {
    test('should export decay data to CSV', async ({ page }) => {
      const exportButton = page.locator('[data-testid="export-csv"]');

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        exportButton.click()
      ]);

      expect(download.suggestedFilename()).toMatch(/decay-data.*\.csv$/);
    });

    test('should export decay data to JSON', async ({ page }) => {
      const exportButton = page.locator('[data-testid="export-json"]');

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        exportButton.click()
      ]);

      expect(download.suggestedFilename()).toMatch(/decay-data.*\.json$/);
    });

    test('should export current view as image', async ({ page }) => {
      const exportButton = page.locator('[data-testid="export-image"]');

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        exportButton.click()
      ]);

      expect(download.suggestedFilename()).toMatch(/decay-visualization.*\.png$/);
    });
  });

  test.describe('Mobile Responsive Behavior', () => {
    test('should adapt layout for mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      await expect(page.locator('.decay-visualization')).toBeVisible();
      await expect(page.locator('.timeline-scrubber')).toBeVisible();

      // Verify stacked layout
      const container = page.locator('.decay-container');
      const flexDirection = await container.evaluate(el =>
        window.getComputedStyle(el).flexDirection
      );
      expect(flexDirection).toBe('column');
    });

    test('should use touch gestures on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      const scrubber = page.locator('.timeline-scrubber');
      const boundingBox = await scrubber.boundingBox();

      // Simulate touch drag
      await page.touchscreen.tap(boundingBox.x + 50, boundingBox.y + 10);
      await page.touchscreen.tap(boundingBox.x + 150, boundingBox.y + 10);

      // Verify scrubber moved
      await page.waitForTimeout(100);
      const value = await scrubber.getAttribute('aria-valuenow');
      expect(parseInt(value)).toBeGreaterThan(0);
    });

    test('should hide detailed tooltips on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      const scrubber = page.locator('.timeline-scrubber');
      await scrubber.hover();

      const tooltip = page.locator('.detailed-tooltip');
      await expect(tooltip).toBeHidden();

      // Simple value should still show
      const simpleValue = page.locator('.simple-value');
      await expect(simpleValue).toBeVisible();
    });
  });

  test.describe('Error Handling', () => {
    test('should display error on API failure', async ({ page }) => {
      // Mock API failure
      await page.route('**/api/decay/**', route => route.abort());

      await page.reload();

      await expect(page.locator('.error-message')).toContainText('Failed to load decay data');
      await expect(page.locator('[data-testid="retry-button"]')).toBeVisible();
    });

    test('should retry on error', async ({ page }) => {
      let requestCount = 0;

      await page.route('**/api/decay/**', route => {
        requestCount++;
        if (requestCount === 1) {
          route.abort();
        } else {
          route.continue();
        }
      });

      await page.reload();

      const retryButton = page.locator('[data-testid="retry-button"]');
      await retryButton.click();

      await expect(page.locator('.error-message')).toBeHidden();
      await expect(page.locator('.decay-chart')).toBeVisible();
    });

    test('should handle no data gracefully', async ({ page }) => {
      await page.route('**/api/decay/**', route =>
        route.fulfill({
          status: 200,
          body: JSON.stringify({ data: [], summary: {} })
        })
      );

      await page.reload();

      await expect(page.locator('.empty-state')).toContainText('No decay data available');
    });
  });
});
