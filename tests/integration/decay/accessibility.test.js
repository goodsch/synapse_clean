/**
 * Neural Decay Visualization - Accessibility Tests
 *
 * Tests WCAG 2.1 AA compliance, keyboard navigation, screen reader support.
 * Target: 20 tests
 */

import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Decay Visualization Accessibility (WCAG 2.1 AA)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/decay');
  });

  test.describe('Automated Accessibility Scanning', () => {
    test('should pass axe accessibility audit', async ({ page }) => {
      const results = await new AxeBuilder({ page }).analyze();

      expect(results.violations).toEqual([]);
    });

    test('should pass axe audit with filters visible', async ({ page }) => {
      await page.locator('[data-testid="show-filters"]').click();

      const results = await new AxeBuilder({ page }).analyze();

      expect(results.violations).toEqual([]);
    });

    test('should pass axe audit in mobile view', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      const results = await new AxeBuilder({ page }).analyze();

      expect(results.violations).toEqual([]);
    });
  });

  test.describe('Keyboard Navigation', () => {
    test('should navigate timeline scrubber with arrow keys', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      await scrubber.focus();
      expect(await scrubber.evaluate(el => document.activeElement === el)).toBe(true);

      const initialValue = await scrubber.getAttribute('aria-valuenow');

      await page.keyboard.press('ArrowRight');
      const newValue = await scrubber.getAttribute('aria-valuenow');

      expect(parseInt(newValue)).toBeGreaterThan(parseInt(initialValue));
    });

    test('should navigate to start with Home key', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      await scrubber.focus();
      await page.keyboard.press('End');
      await page.keyboard.press('Home');

      const value = await scrubber.getAttribute('aria-valuenow');
      expect(value).toBe('0');
    });

    test('should navigate to end with End key', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      await scrubber.focus();
      await page.keyboard.press('End');

      const value = await scrubber.getAttribute('aria-valuenow');
      const max = await scrubber.getAttribute('aria-valuemax');
      expect(value).toBe(max);
    });

    test('should toggle decay types with Space key', async ({ page }) => {
      const temporalToggle = page.locator('[data-testid="toggle-temporal"]');

      await temporalToggle.focus();
      await page.keyboard.press('Space');

      expect(await temporalToggle.isChecked()).toBe(false);

      await page.keyboard.press('Space');
      expect(await temporalToggle.isChecked()).toBe(true);
    });

    test('should activate play button with Enter', async ({ page }) => {
      const playButton = page.locator('[data-testid="play-button"]');

      await playButton.focus();
      await page.keyboard.press('Enter');

      expect(await playButton.getAttribute('aria-label')).toBe('Pause');
    });

    test('should tab through all interactive controls', async ({ page }) => {
      const interactiveElements = [
        '.timeline-scrubber',
        '[data-testid="play-button"]',
        '[data-testid="reset-button"]',
        '[data-testid="toggle-temporal"]',
        '[data-testid="toggle-usage"]',
        '[data-testid="toggle-semantic"]',
        '[data-testid="toggle-confidence"]',
        '[data-testid="time-range-select"]',
        '[data-testid="export-csv"]'
      ];

      for (const selector of interactiveElements) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => document.activeElement.matches(selector));
        expect(focused).toBe(true);
      }
    });
  });

  test.describe('Screen Reader Announcements', () => {
    test('should have aria-label on timeline scrubber', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      const label = await scrubber.getAttribute('aria-label');
      expect(label).toContain('Timeline position');
    });

    test('should announce current strength value', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      const valueText = await scrubber.getAttribute('aria-valuetext');
      expect(valueText).toMatch(/Strength: \d+\.\d+%/);
    });

    test('should have live region for strength updates', async ({ page }) => {
      const liveRegion = page.locator('[aria-live="polite"]');

      await expect(liveRegion).toBeVisible();

      const scrubber = page.locator('.timeline-scrubber');
      await scrubber.click();
      await page.keyboard.press('ArrowRight');

      // Verify live region updated
      await expect(liveRegion).toContainText(/Strength/);
    });

    test('should announce play/pause state changes', async ({ page }) => {
      const playButton = page.locator('[data-testid="play-button"]');
      const announcement = page.locator('[role="status"]');

      await playButton.click();

      await expect(announcement).toContainText('Playback started');

      await playButton.click();
      await expect(announcement).toContainText('Playback paused');
    });

    test('should have descriptive button labels', async ({ page }) => {
      const buttons = {
        '[data-testid="play-button"]': 'Play',
        '[data-testid="reset-button"]': 'Reset to start',
        '[data-testid="export-csv"]': 'Export to CSV',
        '[data-testid="export-json"]': 'Export to JSON'
      };

      for (const [selector, expectedLabel] of Object.entries(buttons)) {
        const button = page.locator(selector);
        const label = await button.getAttribute('aria-label');
        expect(label).toBe(expectedLabel);
      }
    });
  });

  test.describe('ARIA Roles and Labels', () => {
    test('should have proper role for chart container', async ({ page }) => {
      const chart = page.locator('.decay-chart');

      const role = await chart.getAttribute('role');
      expect(role).toBe('img');

      const label = await chart.getAttribute('aria-label');
      expect(label).toContain('Decay visualization chart');
    });

    test('should have checkbox role for decay toggles', async ({ page }) => {
      const toggles = page.locator('[data-testid^="toggle-"]');

      const count = await toggles.count();
      expect(count).toBe(4); // 4 decay types

      for (let i = 0; i < count; i++) {
        const role = await toggles.nth(i).getAttribute('role');
        expect(role).toBe('checkbox');
      }
    });

    test('should have slider role for timeline', async ({ page }) => {
      const scrubber = page.locator('.timeline-scrubber');

      const role = await scrubber.getAttribute('role');
      expect(role).toBe('slider');

      const min = await scrubber.getAttribute('aria-valuemin');
      const max = await scrubber.getAttribute('aria-valuemax');

      expect(parseInt(min)).toBe(0);
      expect(parseInt(max)).toBeGreaterThan(0);
    });
  });

  test.describe('Color Contrast', () => {
    test('should have sufficient contrast for text elements', async ({ page }) => {
      const results = await new AxeBuilder({ page })
        .include('.decay-visualization')
        .withTags(['wcag2aa', 'wcag21aa'])
        .analyze();

      const contrastViolations = results.violations.filter(v => v.id.includes('color-contrast'));
      expect(contrastViolations).toEqual([]);
    });

    test('should have sufficient contrast for decay curves', async ({ page }) => {
      const curves = [
        '.decay-curve-temporal',
        '.decay-curve-usage',
        '.decay-curve-semantic',
        '.decay-curve-confidence'
      ];

      for (const selector of curves) {
        const curve = page.locator(selector);
        const color = await curve.evaluate(el =>
          window.getComputedStyle(el).stroke
        );

        // Verify color is not low-contrast gray
        expect(color).not.toMatch(/rgb\(128,\s*128,\s*128\)/);
      }
    });

    test('should use patterns in addition to colors for distinction', async ({ page }) => {
      const curves = page.locator('.decay-curve');

      const count = await curves.count();
      expect(count).toBe(4);

      // Each curve should have unique stroke-dasharray
      const dashArrays = [];
      for (let i = 0; i < count; i++) {
        const dashArray = await curves.nth(i).getAttribute('stroke-dasharray');
        dashArrays.push(dashArray);
      }

      const uniqueDashArrays = new Set(dashArrays);
      expect(uniqueDashArrays.size).toBe(4); // All unique
    });
  });

  test.describe('Focus Indicators', () => {
    test('should show visible focus on all controls', async ({ page }) => {
      const controls = [
        '.timeline-scrubber',
        '[data-testid="play-button"]',
        '[data-testid="reset-button"]',
        '[data-testid="toggle-temporal"]'
      ];

      for (const selector of controls) {
        const control = page.locator(selector);
        await control.focus();

        const outline = await control.evaluate(el =>
          window.getComputedStyle(el).outline
        );

        expect(outline).not.toBe('none');
        expect(outline).not.toBe('');
      }
    });

    test('should have enhanced focus for keyboard users', async ({ page }) => {
      const playButton = page.locator('[data-testid="play-button"]');

      // Simulate keyboard focus
      await playButton.focus();

      const focusRingWidth = await playButton.evaluate(el =>
        window.getComputedStyle(el).outlineWidth
      );

      expect(parseInt(focusRingWidth)).toBeGreaterThanOrEqual(2);
    });
  });

  test.describe('Error Messaging', () => {
    test('should associate error messages with controls', async ({ page }) => {
      const customRangeButton = page.locator('[data-testid="custom-range-button"]');
      const startDateInput = page.locator('[data-testid="start-date"]');
      const endDateInput = page.locator('[data-testid="end-date"]');
      const applyButton = page.locator('[data-testid="apply-range"]');

      await customRangeButton.click();

      // Trigger validation error
      await startDateInput.fill('2024-02-01');
      await endDateInput.fill('2024-01-01');
      await applyButton.click();

      const errorId = await endDateInput.getAttribute('aria-describedby');
      const errorMessage = page.locator(`#${errorId}`);

      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toHaveAttribute('role', 'alert');
    });

    test('should mark invalid fields with aria-invalid', async ({ page }) => {
      const customRangeButton = page.locator('[data-testid="custom-range-button"]');
      const endDateInput = page.locator('[data-testid="end-date"]');

      await customRangeButton.click();

      await endDateInput.fill('invalid-date');
      await endDateInput.blur();

      const ariaInvalid = await endDateInput.getAttribute('aria-invalid');
      expect(ariaInvalid).toBe('true');
    });
  });

  test.describe('Alternative Text', () => {
    test('should have alt text for chart elements', async ({ page }) => {
      const chart = page.locator('.decay-chart');

      const ariaLabel = await chart.getAttribute('aria-label');
      expect(ariaLabel).toBeTruthy();
      expect(ariaLabel).toContain('decay');
    });

    test('should provide text alternatives for icons', async ({ page }) => {
      const playIcon = page.locator('[data-testid="play-button"] svg');

      const title = await playIcon.locator('title').textContent();
      expect(title).toBeTruthy();
    });
  });
});
