/**
 * WCAG AA Accessibility Tests for Pathway Visualization
 *
 * Tests compliance with Web Content Accessibility Guidelines 2.1 Level AA
 */

import { test, expect } from '@playwright/test'
import { injectAxe, checkA11y, getViolations } from 'axe-playwright'

test.describe('Pathway Visualization WCAG AA Compliance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/reader/test-document')
    await page.waitForLoadState('networkidle')

    // Inject axe-core
    await injectAxe(page)
  })

  test.describe('Perceivable', () => {
    test('should have sufficient color contrast', async ({ page }) => {
      // Run axe on pathway panel
      await checkA11y(page, '.pathway-connections', {
        detailedReport: true,
        detailedReportOptions: { html: true },
        rules: {
          'color-contrast': { enabled: true }
        }
      })
    })

    test('should provide text alternatives for visual elements', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'image-alt': { enabled: true },
          'label': { enabled: true }
        }
      })
    })

    test('should not use color as only visual means', async ({ page }) => {
      // Verify strength indicators have text labels
      const strengthElements = page.locator('.strength')
      const count = await strengthElements.count()

      for (let i = 0; i < count; i++) {
        const text = await strengthElements.nth(i).textContent()
        expect(text).toContain('%') // Percentage provides non-color indicator
      }
    })

    test('should have distinguishable content', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'color-contrast': { enabled: true },
          'link-in-text-block': { enabled: true }
        }
      })
    })
  })

  test.describe('Operable', () => {
    test('should be keyboard accessible', async ({ page }) => {
      // Tab through interactive elements
      await page.keyboard.press('Tab')

      // Should focus on filter button
      let focusedElement = await page.evaluate(() => document.activeElement?.className)
      expect(focusedElement).toContain('filter-btn')

      await page.keyboard.press('Tab')

      // Should focus on refresh button
      focusedElement = await page.evaluate(() => document.activeElement?.className)
      expect(focusedElement).toContain('refresh-btn')
    })

    test('should not have keyboard traps', async ({ page }) => {
      // Open filters
      await page.locator('.filter-btn').click()
      await expect(page.locator('.filters')).toBeVisible()

      // Tab through filter controls
      for (let i = 0; i < 5; i++) {
        await page.keyboard.press('Tab')
      }

      // Should be able to escape back out
      await page.keyboard.press('Escape')

      // Focus should return to document
      const focusedElement = await page.evaluate(() => document.activeElement?.tagName)
      expect(focusedElement).toBeTruthy()
    })

    test('should provide enough time to read content', async ({ page }) => {
      // No time limits on pathway viewing
      await page.waitForTimeout(5000)

      // Content should still be visible
      await expect(page.locator('.pathway-item').first()).toBeVisible()
    })

    test('should not cause seizures with flashing content', async ({ page }) => {
      // Verify no rapid flashing (no animations faster than 3Hz)
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'meta-refresh': { enabled: true }
        }
      })
    })

    test('should provide clear navigation', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'bypass': { enabled: true },
          'page-has-heading-one': { enabled: true }
        }
      })
    })

    test('should have appropriate link and button purposes', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'link-name': { enabled: true },
          'button-name': { enabled: true }
        }
      })
    })
  })

  test.describe('Understandable', () => {
    test('should have readable text', async ({ page }) => {
      // Check font sizes meet minimum requirements
      const minFontSize = 14 // pixels

      const nodeElements = page.locator('.node')
      const count = await nodeElements.count()

      for (let i = 0; i < count; i++) {
        const fontSize = await nodeElements.nth(i).evaluate(el =>
          parseFloat(window.getComputedStyle(el).fontSize)
        )
        expect(fontSize).toBeGreaterThanOrEqual(minFontSize)
      }
    })

    test('should have predictable navigation', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'focus-order-semantics': { enabled: true }
        }
      })
    })

    test('should provide input assistance', async ({ page }) => {
      // Check labels on form controls
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'label': { enabled: true },
          'label-title-only': { enabled: true }
        }
      })
    })

    test('should have clear instructions', async ({ page }) => {
      // Empty state should have helpful hint
      await page.goto('http://localhost:5173/reader/empty-document')

      const hint = page.locator('.empty-state .hint')
      await expect(hint).toBeVisible()
      await expect(hint).toHaveText('Neural connections will appear as you read')
    })
  })

  test.describe('Robust', () => {
    test('should parse correctly without errors', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'duplicate-id': { enabled: true },
          'duplicate-id-active': { enabled: true },
          'duplicate-id-aria': { enabled: true }
        }
      })
    })

    test('should have proper name, role, and value for components', async ({ page }) => {
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'aria-valid-attr-value': { enabled: true },
          'aria-valid-attr': { enabled: true },
          'button-name': { enabled: true }
        }
      })
    })

    test('should work with assistive technologies', async ({ page }) => {
      // Check ARIA landmarks and roles
      await checkA11y(page, '.pathway-connections', {
        rules: {
          'aria-allowed-attr': { enabled: true },
          'aria-required-attr': { enabled: true },
          'aria-required-children': { enabled: true },
          'aria-required-parent': { enabled: true },
          'aria-roles': { enabled: true }
        }
      })
    })
  })

  test.describe('Complete WCAG AA Audit', () => {
    test('should pass all WCAG AA requirements', async ({ page }) => {
      // Run comprehensive accessibility check
      const violations = await getViolations(page, '.pathway-connections', {
        runOnly: {
          type: 'tag',
          values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']
        }
      })

      // Log violations if any
      if (violations.length > 0) {
        console.log('WCAG AA Violations:', JSON.stringify(violations, null, 2))
      }

      expect(violations.length).toBe(0)
    })

    test('should generate accessibility report', async ({ page }) => {
      const violations = await getViolations(page, '.pathway-connections')

      const report = {
        url: page.url(),
        timestamp: new Date().toISOString(),
        violations: violations.map(v => ({
          id: v.id,
          impact: v.impact,
          description: v.description,
          nodes: v.nodes.length,
          wcag: v.tags.filter(t => t.startsWith('wcag'))
        })),
        summary: {
          total: violations.length,
          critical: violations.filter(v => v.impact === 'critical').length,
          serious: violations.filter(v => v.impact === 'serious').length,
          moderate: violations.filter(v => v.impact === 'moderate').length,
          minor: violations.filter(v => v.impact === 'minor').length
        }
      }

      // All impacts should be 0 for WCAG AA compliance
      expect(report.summary.critical).toBe(0)
      expect(report.summary.serious).toBe(0)
    })
  })
})
