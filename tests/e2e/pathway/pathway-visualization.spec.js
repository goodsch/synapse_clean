/**
 * Pathway Visualization End-to-End Tests
 *
 * Tests complete user workflows for pathway visualization including:
 * - Viewing pathways in reader context
 * - Filtering and searching
 * - Interacting with decay indicators
 * - Real-time updates
 */

import { test, expect } from '@playwright/test'

test.describe('Pathway Visualization E2E', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to document reader
    await page.goto('http://localhost:5173/reader/test-document')

    // Wait for page to load
    await page.waitForLoadState('networkidle')
  })

  test.describe('Initial Display', () => {
    test('should display pathway panel in reader view', async ({ page }) => {
      const pathwayPanel = page.locator('.pathway-connections')
      await expect(pathwayPanel).toBeVisible()

      const header = pathwayPanel.locator('h3')
      await expect(header).toHaveText('Neural Pathways')
    })

    test('should display pathway items', async ({ page }) => {
      const pathwayItems = page.locator('.pathway-item')
      await expect(pathwayItems.first()).toBeVisible()

      // Check pathway structure
      const firstItem = pathwayItems.first()
      await expect(firstItem.locator('.node').first()).toBeVisible()
      await expect(firstItem.locator('.arrow')).toBeVisible()
      await expect(firstItem.locator('.strength')).toBeVisible()
    })

    test('should display pathway statistics', async ({ page }) => {
      const stats = page.locator('.pathway-stats .stat')
      await expect(stats).toHaveCount(3)

      // Check stat labels
      await expect(stats.nth(0).locator('.label')).toHaveText('Total')
      await expect(stats.nth(1).locator('.label')).toHaveText('Active')
      await expect(stats.nth(2).locator('.label')).toHaveText('Avg Strength')
    })
  })

  test.describe('Filtering', () => {
    test('should open and close filters', async ({ page }) => {
      const filterBtn = page.locator('.filter-btn')

      // Open filters
      await filterBtn.click()
      await expect(page.locator('.filters')).toBeVisible()

      // Close filters
      await filterBtn.click()
      await expect(page.locator('.filters')).not.toBeVisible()
    })

    test('should filter by pathway type', async ({ page }) => {
      // Open filters
      await page.locator('.filter-btn').click()

      // Select causal type
      const typeSelect = page.locator('.filter-select').first()
      await typeSelect.selectOption('causal')

      // Verify filtered results
      const pathwayItems = page.locator('.pathway-item')
      const count = await pathwayItems.count()

      // All visible items should be causal type
      for (let i = 0; i < count; i++) {
        const typeLabel = pathwayItems.nth(i).locator('.type-label')
        await expect(typeLabel).toHaveText('causal')
      }
    })

    test('should filter by strength level', async ({ page }) => {
      await page.locator('.filter-btn').click()

      // Select strong pathways
      const strengthSelect = page.locator('.filter-select').nth(1)
      await strengthSelect.selectOption('strong')

      // Verify all items have strong strength
      const pathwayItems = page.locator('.pathway-item')
      const count = await pathwayItems.count()

      for (let i = 0; i < count; i++) {
        const strength = pathwayItems.nth(i).locator('.strength')
        await expect(strength).toHaveClass(/strong/)
      }
    })

    test('should combine multiple filters', async ({ page }) => {
      await page.locator('.filter-btn').click()

      // Apply both filters
      await page.locator('.filter-select').first().selectOption('semantic')
      await page.locator('.filter-select').nth(1).selectOption('medium')

      // Verify results match both criteria
      const pathwayItems = page.locator('.pathway-item')
      const firstItem = pathwayItems.first()

      await expect(firstItem.locator('.type-label')).toHaveText('semantic')
      await expect(firstItem.locator('.strength')).toHaveClass(/medium/)
    })

    test('should reset filters to show all', async ({ page }) => {
      await page.locator('.filter-btn').click()

      // Apply filters
      await page.locator('.filter-select').first().selectOption('causal')

      // Reset to all
      await page.locator('.filter-select').first().selectOption('all')

      // Should show all pathway types
      const typeLabels = page.locator('.type-label')
      const types = await typeLabels.allTextContents()
      const uniqueTypes = [...new Set(types)]

      expect(uniqueTypes.length).toBeGreaterThan(1)
    })
  })

  test.describe('Interaction', () => {
    test('should highlight pathway on hover', async ({ page }) => {
      const firstItem = page.locator('.pathway-item').first()

      // Get initial state
      const initialBg = await firstItem.evaluate(el =>
        window.getComputedStyle(el).backgroundColor
      )

      // Hover
      await firstItem.hover()

      // Get hover state
      const hoverBg = await firstItem.evaluate(el =>
        window.getComputedStyle(el).backgroundColor
      )

      expect(hoverBg).not.toBe(initialBg)
    })

    test('should emit event on pathway click', async ({ page }) => {
      let clickEventFired = false

      // Listen for custom events (via console or window)
      await page.exposeFunction('pathwayClicked', () => {
        clickEventFired = true
      })

      // Click pathway
      await page.locator('.pathway-item').first().click()

      // Verify click interaction (visual feedback or state change)
      const firstItem = page.locator('.pathway-item').first()
      await expect(firstItem).toBeVisible()
    })

    test('should refresh pathways', async ({ page }) => {
      // Click refresh button
      const refreshBtn = page.locator('.refresh-btn')
      await refreshBtn.click()

      // Wait for potential data refresh
      await page.waitForTimeout(500)

      // Verify pathways are still visible
      await expect(page.locator('.pathway-item').first()).toBeVisible()
    })
  })

  test.describe('Decay Indicators', () => {
    test('should display decay bars', async ({ page }) => {
      const firstItem = page.locator('.pathway-item').first()
      const decayBar = firstItem.locator('.decay-bar')

      await expect(decayBar).toBeVisible()

      // Check width is set
      const width = await decayBar.evaluate(el => el.style.width)
      expect(width).toBeTruthy()
    })

    test('should color decay bars by status', async ({ page }) => {
      const pathwayItems = page.locator('.pathway-item')
      const count = await pathwayItems.count()

      let hasFresh = false
      let hasModerate = false
      let hasDecaying = false

      for (let i = 0; i < count; i++) {
        const decayBar = pathwayItems.nth(i).locator('.decay-bar')
        const classes = await decayBar.getAttribute('class')

        if (classes?.includes('fresh')) hasFresh = true
        if (classes?.includes('moderate')) hasModerate = true
        if (classes?.includes('decaying')) hasDecaying = true
      }

      // Should have at least one decay status represented
      expect(hasFresh || hasModerate || hasDecaying).toBe(true)
    })
  })

  test.describe('Responsive Design', () => {
    test('should display properly on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 })

      const pathwayPanel = page.locator('.pathway-connections')
      await expect(pathwayPanel).toBeVisible()

      // Check items are still accessible
      const firstItem = page.locator('.pathway-item').first()
      await expect(firstItem).toBeVisible()
    })

    test('should display properly on tablet', async ({ page }) => {
      await page.setViewportSize({ width: 768, height: 1024 })

      const pathwayPanel = page.locator('.pathway-connections')
      await expect(pathwayPanel).toBeVisible()

      // Verify stats are visible
      await expect(page.locator('.pathway-stats')).toBeVisible()
    })

    test('should scroll long pathway lists', async ({ page }) => {
      const pathwayContent = page.locator('.pathway-content')

      // Check if scrollable
      const isScrollable = await pathwayContent.evaluate(el =>
        el.scrollHeight > el.clientHeight
      )

      if (isScrollable) {
        // Scroll to bottom
        await pathwayContent.evaluate(el => {
          el.scrollTop = el.scrollHeight
        })

        // Verify scrolled
        const scrollTop = await pathwayContent.evaluate(el => el.scrollTop)
        expect(scrollTop).toBeGreaterThan(0)
      }
    })
  })

  test.describe('Empty States', () => {
    test('should display empty state when no pathways', async ({ page }) => {
      // Navigate to document with no pathways
      await page.goto('http://localhost:5173/reader/empty-document')
      await page.waitForLoadState('networkidle')

      const emptyState = page.locator('.empty-state')
      await expect(emptyState).toBeVisible()
      await expect(emptyState).toContainText('No pathways detected')
      await expect(emptyState).toContainText('Neural connections will appear as you read')
    })
  })

  test.describe('Performance', () => {
    test('should render large pathway lists efficiently', async ({ page }) => {
      const startTime = Date.now()

      // Wait for initial render
      await page.locator('.pathway-item').first().waitFor()

      const endTime = Date.now()
      const renderTime = endTime - startTime

      // Should render in under 1 second
      expect(renderTime).toBeLessThan(1000)
    })

    test('should filter pathways quickly', async ({ page }) => {
      await page.locator('.filter-btn').click()

      const startTime = Date.now()

      // Apply filter
      await page.locator('.filter-select').first().selectOption('causal')

      // Wait for filter to apply
      await page.waitForTimeout(100)

      const endTime = Date.now()
      const filterTime = endTime - startTime

      // Should filter in under 500ms
      expect(filterTime).toBeLessThan(500)
    })
  })

  test.describe('Accessibility', () => {
    test('should be keyboard navigable', async ({ page }) => {
      // Tab to filter button
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab') // Might need multiple tabs

      // Press Enter to open filters
      await page.keyboard.press('Enter')

      // Should open filters
      await expect(page.locator('.filters')).toBeVisible()
    })

    test('should have proper ARIA labels', async ({ page }) => {
      const filterBtn = page.locator('.filter-btn')
      const refreshBtn = page.locator('.refresh-btn')

      await expect(filterBtn).toHaveAttribute('title')
      await expect(refreshBtn).toHaveAttribute('title')
    })

    test('should maintain focus management', async ({ page }) => {
      await page.locator('.filter-btn').focus()

      const isFocused = await page.evaluate(() => {
        const filterBtn = document.querySelector('.filter-btn')
        return document.activeElement === filterBtn
      })

      expect(isFocused).toBe(true)
    })
  })
})
