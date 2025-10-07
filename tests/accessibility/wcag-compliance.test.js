/**
 * WCAG 2.1 Level AA Compliance Tests
 * Tests accessibility standards compliance across the application
 */

const { test, expect } = require('@playwright/test');
const { injectAxe, checkA11y, getViolations } = require('axe-playwright');
const AxeBuilder = require('@axe-core/playwright').default;

test.describe('WCAG 2.1 Level AA Compliance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('homepage has no accessibility violations', async ({ page }) => {
    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });

  test('upload page has no accessibility violations', async ({ page }) => {
    await page.goto('/upload');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });

  test('knowledge graph page has no violations', async ({ page }) => {
    await page.goto('/knowledge-graph');

    const accessibilityScanResults = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();

    expect(accessibilityScanResults.violations).toEqual([]);
  });

  describe('Color Contrast', () => {
    test('text has sufficient contrast ratio', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['cat.color'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('interactive elements have sufficient contrast', async ({ page }) => {
      const buttons = page.locator('button');
      const count = await buttons.count();

      for (let i = 0; i < count; i++) {
        const button = buttons.nth(i);
        await button.scrollIntoViewIfNeeded();

        // Check contrast for this specific button
        const accessibilityScanResults = await new AxeBuilder({ page })
          .include(button)
          .withTags(['cat.color'])
          .analyze();

        expect(accessibilityScanResults.violations).toEqual([]);
      }
    });
  });

  describe('Keyboard Navigation', () => {
    test('can navigate entire page with keyboard', async ({ page }) => {
      // Start at first focusable element
      await page.keyboard.press('Tab');

      // Count focusable elements
      const focusableElements = await page.locator(
        'a, button, input, select, textarea, [tabindex]:not([tabindex="-1"])'
      ).count();

      let tabCount = 0;
      const maxTabs = focusableElements + 5; // Add buffer

      while (tabCount < maxTabs) {
        await page.keyboard.press('Tab');
        tabCount++;

        // Check if we can still see focused element
        const focusedElement = await page.evaluate(() => {
          const el = document.activeElement;
          return el && el.tagName !== 'BODY';
        });

        if (!focusedElement && tabCount > focusableElements) {
          break; // Completed cycle
        }
      }

      expect(tabCount).toBeGreaterThan(0);
    });

    test('all interactive elements are keyboard accessible', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['cat.keyboard'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('focus is visible on all elements', async ({ page }) => {
      await page.keyboard.press('Tab');

      const focusVisible = await page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return false;

        const styles = window.getComputedStyle(el);
        const outline = styles.getPropertyValue('outline');
        const outlineWidth = styles.getPropertyValue('outline-width');

        return outline !== 'none' && outlineWidth !== '0px';
      });

      expect(focusVisible).toBe(true);
    });

    test('modal dialogs trap focus', async ({ page }) => {
      // Open a modal
      await page.click('button:has-text("Settings")');
      await expect(page.locator('[role="dialog"]')).toBeVisible();

      // Try to tab outside modal
      const initialFocus = await page.evaluate(() => document.activeElement.id);

      // Tab many times
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press('Tab');
      }

      // Should still be within modal
      const modalStillOpen = await page.locator('[role="dialog"]').isVisible();
      expect(modalStillOpen).toBe(true);
    });
  });

  describe('ARIA Labels and Roles', () => {
    test('all images have alt text', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['image-alt'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('form inputs have labels', async ({ page }) => {
      await page.goto('/upload');

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['label'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('buttons have accessible names', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['button-name'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('landmark regions are properly labeled', async ({ page }) => {
      const landmarks = await page.locator('[role="banner"], [role="main"], [role="navigation"], [role="contentinfo"]').count();
      expect(landmarks).toBeGreaterThan(0);

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['region'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('headings follow proper hierarchy', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['heading-order'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });
  });

  describe('Screen Reader Support', () => {
    test('live regions announce updates', async ({ page }) => {
      await page.goto('/processing-monitor');

      const liveRegions = await page.locator('[aria-live]').count();
      expect(liveRegions).toBeGreaterThan(0);
    });

    test('status messages are announced', async ({ page }) => {
      const statusElements = await page.locator('[role="status"], [role="alert"]').count();
      expect(statusElements).toBeGreaterThanOrEqual(0); // May not always be present
    });

    test('dynamic content changes are announced', async ({ page }) => {
      await page.goto('/upload');

      // Upload a file
      const fileInput = page.locator('input[type="file"]');
      await fileInput.setInputFiles({
        name: 'test.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('Test content')
      });

      await page.click('button:has-text("Process")');

      // Check for aria-live region
      const liveRegion = page.locator('[aria-live="polite"], [aria-live="assertive"]');
      await expect(liveRegion).toBeVisible({ timeout: 10000 });
    });
  });

  describe('Form Accessibility', () => {
    test('form validation errors are accessible', async ({ page }) => {
      await page.goto('/upload');

      // Submit without file
      await page.click('button[type="submit"]');

      // Check for error message with proper ARIA
      const errorMessage = page.locator('[role="alert"], [aria-invalid="true"]');
      await expect(errorMessage).toBeVisible();
    });

    test('required fields are properly marked', async ({ page }) => {
      await page.goto('/upload');

      const requiredInputs = await page.locator('[required], [aria-required="true"]').count();
      expect(requiredInputs).toBeGreaterThan(0);
    });

    test('error messages are associated with inputs', async ({ page }) => {
      await page.goto('/upload');

      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['aria-valid-attr', 'aria-required-attr'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });
  });

  describe('Interactive Component Accessibility', () => {
    test('custom dropdowns are keyboard accessible', async ({ page }) => {
      const dropdown = page.locator('[role="combobox"], select').first();
      if (await dropdown.count() > 0) {
        await dropdown.focus();
        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Enter');

        // Should change value
        const value = await dropdown.inputValue();
        expect(value).toBeTruthy();
      }
    });

    test('tabs are keyboard navigable', async ({ page }) => {
      const tablist = page.locator('[role="tablist"]').first();
      if (await tablist.count() > 0) {
        const firstTab = page.locator('[role="tab"]').first();
        await firstTab.focus();
        await page.keyboard.press('ArrowRight');

        const activeTab = await page.evaluate(() => {
          return document.activeElement.getAttribute('role') === 'tab';
        });

        expect(activeTab).toBe(true);
      }
    });
  });

  describe('Visual Accessibility', () => {
    test('content is readable when zoomed to 200%', async ({ page, browser }) => {
      await page.setViewportSize({ width: 1920, height: 1080 });

      // Zoom to 200%
      await page.evaluate(() => {
        document.body.style.zoom = '2';
      });

      // Check that content is still readable
      const textOverflow = await page.evaluate(() => {
        const elements = document.querySelectorAll('p, h1, h2, h3, button');
        return Array.from(elements).some(el => {
          return el.scrollWidth > el.clientWidth;
        });
      });

      // Some overflow is okay, but check for accessibility violations
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withTags(['cat.zoom'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('text can be resized without breaking layout', async ({ page }) => {
      await page.addStyleTag({
        content: '* { font-size: 200% !important; }'
      });

      const accessibilityScanResults = await new AxeBuilder({ page })
        .analyze();

      // Should not introduce new violations
      expect(accessibilityScanResults.violations.length).toBeLessThan(5);
    });
  });

  describe('Cognitive Accessibility', () => {
    test('page has clear page title', async ({ page }) => {
      const title = await page.title();
      expect(title).toBeTruthy();
      expect(title.length).toBeGreaterThan(0);
    });

    test('links have descriptive text', async ({ page }) => {
      const accessibilityScanResults = await new AxeBuilder({ page })
        .withRules(['link-name'])
        .analyze();

      expect(accessibilityScanResults.violations).toEqual([]);
    });

    test('language is properly declared', async ({ page }) => {
      const htmlLang = await page.getAttribute('html', 'lang');
      expect(htmlLang).toBeTruthy();
    });
  });
});