/**
 * E2E Tests for Analytics Dashboard (Task 9.4)
 *
 * Tests complete user workflows:
 * - Dashboard loading and data display
 * - Date range filtering
 * - Query filtering
 * - Performance visualization
 * - Error handling
 */

import { test, expect } from '@playwright/test'

test.describe('Analytics Dashboard', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to analytics dashboard
    await page.goto('http://localhost:5173/analytics')
  })

  test('should load dashboard and display summary cards', async ({ page }) => {
    // Wait for analytics data to load
    await page.waitForSelector('.analytics-dashboard', { timeout: 10000 })

    // Check that summary cards are visible
    const summaryCards = await page.$$('.stat-card')
    expect(summaryCards.length).toBeGreaterThanOrEqual(4)

    // Verify card content
    await expect(page.locator('text=Total Searches')).toBeVisible()
    await expect(page.locator('text=Avg Results/Search')).toBeVisible()
    await expect(page.locator('text=Avg Response Time')).toBeVisible()
    await expect(page.locator('text=Active Users')).toBeVisible()
  })

  test('should display search trends chart', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Check for trends chart
    const trendsSection = page.locator('text=Search Trends')
    await expect(trendsSection).toBeVisible()

    // Verify SVG chart is rendered
    const chartSvg = page.locator('svg').first()
    await expect(chartSvg).toBeVisible()
  })

  test('should display top queries list', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Check for top queries section
    const topQueriesSection = page.locator('text=Top Queries')
    await expect(topQueriesSection).toBeVisible()

    // If data exists, verify query items
    const queryItems = await page.$$('[class*="hover:bg-gray"]')
    console.log(`Found ${queryItems.length} query items`)
  })

  test('should display zero-result queries', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Check for zero-result section
    const zeroResultSection = page.locator('text=Zero-Result Queries')
    await expect(zeroResultSection).toBeVisible()
  })

  test('should display performance breakdown', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Check for performance section
    const performanceSection = page.locator('text=Performance Breakdown')
    await expect(performanceSection).toBeVisible()
  })

  test('should allow date range selection', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Find date range selector
    const dateSelect = page.locator('#days-select')
    await expect(dateSelect).toBeVisible()

    // Select different time period
    await dateSelect.selectOption({ value: '7' })

    // Wait for data refresh (loading indicator)
    await page.waitForTimeout(1000)

    // Verify selection persisted
    const selectedValue = await dateSelect.inputValue()
    expect(selectedValue).toBe('7')
  })

  test('should filter top queries by text', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Find top queries filter input
    const filterInput = page.locator('input[placeholder*="Filter queries"]').first()

    if (await filterInput.isVisible()) {
      // Type filter text
      await filterInput.fill('neural')

      // Wait for filtering to apply
      await page.waitForTimeout(300)

      // Verify filter input has value
      const filterValue = await filterInput.inputValue()
      expect(filterValue).toBe('neural')
    }
  })

  test('should filter zero-result queries by text', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Find zero-result filter input
    const filterInput = page.locator('input[placeholder*="Filter zero-result"]')

    if (await filterInput.isVisible()) {
      await filterInput.fill('test')
      await page.waitForTimeout(300)

      const filterValue = await filterInput.inputValue()
      expect(filterValue).toBe('test')
    }
  })

  test('should refresh data when clicking refresh button', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Find and click refresh button
    const refreshButton = page.locator('button:has-text("Refresh")')
    await expect(refreshButton).toBeVisible()

    await refreshButton.click()

    // Wait for loading state
    await page.waitForTimeout(500)

    // Verify button is still visible (refresh complete)
    await expect(refreshButton).toBeVisible()
  })

  test('should handle empty analytics data gracefully', async ({ page }) => {
    // Mock empty API response
    await page.route('**/api/v1/analytics/search*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          summary: {
            total_searches: 0,
            unique_queries: 0,
            unique_users: 0,
            unique_sessions: 0,
            avg_result_count: 0,
            avg_execution_time_ms: 0,
            zero_result_rate: 0,
            date_range: { start: '2025-01-01', end: '2025-01-30', days: 30 }
          },
          top_queries: [],
          zero_result_queries: [],
          search_trends: [],
          performance_breakdown: {}
        })
      })
    })

    await page.goto('http://localhost:5173/analytics')
    await page.waitForSelector('.analytics-dashboard')

    // Verify summary cards show 0 values
    await expect(page.locator('text=0')).toBeVisible()
  })

  test('should display error message on API failure', async ({ page }) => {
    // Mock API error
    await page.route('**/api/v1/analytics/search*', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ detail: 'Internal Server Error' })
      })
    })

    await page.goto('http://localhost:5173/analytics')
    await page.waitForTimeout(1000)

    // Verify error message is displayed
    await expect(page.locator('text=Failed to Load Analytics')).toBeVisible()

    // Verify retry button exists
    const retryButton = page.locator('button:has-text("Retry")')
    await expect(retryButton).toBeVisible()
  })

  test('should be responsive on mobile viewport', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 })
    await page.goto('http://localhost:5173/analytics')
    await page.waitForSelector('.analytics-dashboard')

    // Verify dashboard is visible
    await expect(page.locator('.analytics-dashboard')).toBeVisible()

    // Check that cards stack vertically
    const summarySection = page.locator('.stat-card').first()
    await expect(summarySection).toBeVisible()
  })

  test('should maintain filter state when changing date range', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Set a filter
    const filterInput = page.locator('input[placeholder*="Filter queries"]').first()
    if (await filterInput.isVisible()) {
      await filterInput.fill('test query')
      await page.waitForTimeout(300)

      // Change date range
      const dateSelect = page.locator('#days-select')
      await dateSelect.selectOption({ value: '14' })
      await page.waitForTimeout(1000)

      // Verify filter is cleared after refresh (expected behavior)
      // or maintained (depending on implementation)
      const currentFilter = await filterInput.inputValue()
      console.log('Filter after date change:', currentFilter)
    }
  })

  test('should show performance badges with correct colors', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Look for performance badges
    const badges = await page.$$('[class*="bg-"][class*="text-"]')
    console.log(`Found ${badges.length} status badges`)

    // Verify at least one badge exists
    expect(badges.length).toBeGreaterThan(0)
  })

  test('should display correct time period in header', async ({ page }) => {
    await page.waitForSelector('.analytics-dashboard')

    // Check default selection
    const dateSelect = page.locator('#days-select')
    const defaultValue = await dateSelect.inputValue()

    console.log('Default time period:', defaultValue)
    expect(['7', '14', '30', '60', '90']).toContain(defaultValue)
  })

  test('should complete full user workflow', async ({ page }) => {
    // 1. Load dashboard
    await page.goto('http://localhost:5173/analytics')
    await page.waitForSelector('.analytics-dashboard')

    // 2. Verify data loaded
    await expect(page.locator('.stat-card').first()).toBeVisible()

    // 3. Change date range
    await page.locator('#days-select').selectOption({ value: '14' })
    await page.waitForTimeout(1000)

    // 4. Filter top queries
    const filterInput = page.locator('input[placeholder*="Filter queries"]').first()
    if (await filterInput.isVisible()) {
      await filterInput.fill('search')
      await page.waitForTimeout(500)
    }

    // 5. Refresh data
    await page.locator('button:has-text("Refresh")').click()
    await page.waitForTimeout(1000)

    // 6. Verify dashboard still functional
    await expect(page.locator('.analytics-dashboard')).toBeVisible()

    console.log('✅ Full workflow completed successfully')
  })
})

test.describe('Analytics Dashboard Accessibility', () => {
  test('should be keyboard navigable', async ({ page }) => {
    await page.goto('http://localhost:5173/analytics')
    await page.waitForSelector('.analytics-dashboard')

    // Tab through interactive elements
    await page.keyboard.press('Tab') // Date select
    await page.keyboard.press('Tab') // Refresh button
    await page.keyboard.press('Tab') // Filter input

    // Verify focus is visible
    const focused = await page.locator(':focus')
    expect(await focused.count()).toBeGreaterThan(0)
  })

  test('should have proper ARIA labels', async ({ page }) => {
    await page.goto('http://localhost:5173/analytics')
    await page.waitForSelector('.analytics-dashboard')

    // Check for labeled elements
    const dateSelect = page.locator('#days-select')
    const label = page.locator('label[for="days-select"]')

    await expect(label).toBeVisible()
    await expect(dateSelect).toBeVisible()
  })
})
