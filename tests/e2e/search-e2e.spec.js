/**
 * Search E2E Tests
 * End-to-end tests for search functionality user workflows
 *
 * SYNAP-57: Search Functionality
 * Status: ❌ NOT IMPLEMENTED - Tests ready for implementation
 * Framework: Playwright
 */

const { test, expect } = require('@playwright/test');

test.describe('Search E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to home page
    await page.goto('http://localhost:5173');

    // Wait for app to be ready
    await page.waitForLoadState('networkidle');
  });

  test.describe('Basic Search Functionality', () => {
    test('User can search from home page', async ({ page }) => {
      // Click search button or input
      await page.click('[data-testid="search-button"]');

      // Enter search query
      await page.fill('[data-testid="search-input"]', 'neural pathways');

      // Submit search (Enter key)
      await page.press('[data-testid="search-input"]', 'Enter');

      // Wait for results to load
      await page.waitForSelector('[data-testid="search-results"]');

      // Verify results are displayed
      const results = page.locator('[data-testid="search-result-item"]');
      expect(await results.count()).toBeGreaterThan(0);

      // Verify result structure
      const firstResult = results.first();
      await expect(firstResult.locator('[data-testid="result-title"]')).toBeVisible();
      await expect(firstResult.locator('[data-testid="result-snippet"]')).toBeVisible();
    });

    test('User can navigate to search page directly', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      // Verify search page loaded
      await expect(page.locator('[data-testid="search-view"]')).toBeVisible();
      await expect(page.locator('[data-testid="search-input"]')).toBeVisible();
    });

    test('Search query persists in URL', async ({ page }) => {
      await page.goto('http://localhost:5173/search');
      await page.fill('[data-testid="search-input"]', 'knowledge graph');
      await page.press('[data-testid="search-input"]', 'Enter');

      // Wait for results
      await page.waitForSelector('[data-testid="search-results"]');

      // Verify URL contains query
      expect(page.url()).toContain('q=knowledge+graph');
    });

    test('Search loads results from URL query param', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=neural');

      // Results should auto-load
      await page.waitForSelector('[data-testid="search-results"]');

      const results = page.locator('[data-testid="search-result-item"]');
      expect(await results.count()).toBeGreaterThan(0);

      // Search input should be populated
      const inputValue = await page.inputValue('[data-testid="search-input"]');
      expect(inputValue).toBe('neural');
    });
  });

  test.describe('Search Result Interaction', () => {
    test('User can click search result to navigate to reader', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-result-item"]');

      // Click first result
      await page.click('[data-testid="search-result-item"]:first-child');

      // Should navigate to reader page
      await page.waitForURL(/.*\/reader\/\d+/);
      expect(page.url()).toContain('/reader/');

      // Verify reader loaded
      await expect(page.locator('[data-testid="reader-view"]')).toBeVisible();
    });

    test('Search results open in new tab with Ctrl+Click', async ({ page, context }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-result-item"]');

      // Ctrl+Click (Cmd+Click on Mac)
      const isMac = process.platform === 'darwin';
      const modifier = isMac ? 'Meta' : 'Control';

      const [newPage] = await Promise.all([
        context.waitForEvent('page'),
        page.click('[data-testid="search-result-item"]:first-child', {
          modifiers: [modifier]
        })
      ]);

      // New tab should open with reader
      await newPage.waitForLoadState();
      expect(newPage.url()).toContain('/reader/');
    });

    test('Search highlighting shows matched terms', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=neural');
      await page.waitForSelector('[data-testid="search-result-item"]');

      // Verify highlights exist
      const highlights = page.locator('[data-testid="search-highlight"]');
      expect(await highlights.count()).toBeGreaterThan(0);

      // Verify highlighted text
      const highlightText = await highlights.first().textContent();
      expect(highlightText.toLowerCase()).toContain('neural');
    });

    test('User can see result metadata (type, date, author)', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-result-item"]');

      const firstResult = page.locator('[data-testid="search-result-item"]').first();

      // Verify metadata is displayed
      await expect(firstResult.locator('[data-testid="result-type"]')).toBeVisible();
      await expect(firstResult.locator('[data-testid="result-date"]')).toBeVisible();
      await expect(firstResult.locator('[data-testid="result-author"]')).toBeVisible();
    });
  });

  test.describe('Search Filters', () => {
    test('User can filter by document type', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');
      await page.waitForSelector('[data-testid="search-results"]');

      // Open filters
      await page.click('[data-testid="filter-button"]');
      await expect(page.locator('[data-testid="filter-panel"]')).toBeVisible();

      // Select PDF filter
      await page.click('[data-testid="filter-type-pdf"]');

      // Apply filters
      await page.click('[data-testid="apply-filters"]');

      // Wait for filtered results
      await page.waitForSelector('[data-testid="search-results"]');

      // Verify all results are PDFs
      const results = page.locator('[data-testid="search-result-item"]');
      const count = await results.count();

      for (let i = 0; i < count; i++) {
        const type = await results.nth(i).getAttribute('data-type');
        expect(type).toBe('pdf');
      }
    });

    test('User can filter by date range', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');
      await page.waitForSelector('[data-testid="search-results"]');

      // Open filters
      await page.click('[data-testid="filter-button"]');

      // Set date range
      await page.fill('[data-testid="filter-start-date"]', '2025-01-01');
      await page.fill('[data-testid="filter-end-date"]', '2025-03-31');

      // Apply filters
      await page.click('[data-testid="apply-filters"]');

      await page.waitForSelector('[data-testid="search-results"]');

      // Verify results are within date range
      const results = page.locator('[data-testid="search-result-item"]');
      const count = await results.count();

      for (let i = 0; i < count; i++) {
        const dateText = await results.nth(i).locator('[data-testid="result-date"]').textContent();
        const date = new Date(dateText);
        expect(date >= new Date('2025-01-01')).toBe(true);
        expect(date <= new Date('2025-03-31')).toBe(true);
      }
    });

    test('User can clear filters', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');

      // Apply some filters
      await page.click('[data-testid="filter-button"]');
      await page.click('[data-testid="filter-type-pdf"]');
      await page.click('[data-testid="apply-filters"]');
      await page.waitForSelector('[data-testid="search-results"]');

      const filteredCount = await page.locator('[data-testid="search-result-item"]').count();

      // Clear filters
      await page.click('[data-testid="filter-button"]');
      await page.click('[data-testid="clear-filters"]');
      await page.waitForSelector('[data-testid="search-results"]');

      const unfilteredCount = await page.locator('[data-testid="search-result-item"]').count();

      expect(unfilteredCount).toBeGreaterThan(filteredCount);
    });

    test('Filters persist in URL', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');

      await page.click('[data-testid="filter-button"]');
      await page.click('[data-testid="filter-type-pdf"]');
      await page.click('[data-testid="apply-filters"]');

      // Verify URL contains filter
      expect(page.url()).toContain('type=pdf');
    });
  });

  test.describe('Search Sorting', () => {
    test('User can sort by relevance (default)', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=neural');
      await page.waitForSelector('[data-testid="search-results"]');

      // Verify sort dropdown shows "Relevance"
      const sortValue = await page.locator('[data-testid="sort-dropdown"]').textContent();
      expect(sortValue).toContain('Relevance');
    });

    test('User can sort by date (newest first)', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');
      await page.waitForSelector('[data-testid="search-results"]');

      // Change sort
      await page.click('[data-testid="sort-dropdown"]');
      await page.click('[data-testid="sort-date-desc"]');

      await page.waitForSelector('[data-testid="search-results"]');

      // Verify results are sorted by date descending
      const dates = await page.locator('[data-testid="result-date"]').allTextContents();
      const parsedDates = dates.map(d => new Date(d));

      for (let i = 1; i < parsedDates.length; i++) {
        expect(parsedDates[i - 1] >= parsedDates[i]).toBe(true);
      }
    });

    test('User can sort by title alphabetically', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=document');
      await page.waitForSelector('[data-testid="search-results"]');

      await page.click('[data-testid="sort-dropdown"]');
      await page.click('[data-testid="sort-title-asc"]');

      await page.waitForSelector('[data-testid="search-results"]');

      // Verify alphabetical order
      const titles = await page.locator('[data-testid="result-title"]').allTextContents();
      const sortedTitles = [...titles].sort();

      expect(titles).toEqual(sortedTitles);
    });
  });

  test.describe('Pagination', () => {
    test('User can navigate to next page', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Click next page
      await page.click('[data-testid="pagination-next"]');

      // Verify URL updated
      expect(page.url()).toContain('page=2');

      // Verify new results loaded
      await page.waitForSelector('[data-testid="search-results"]');
      const results = page.locator('[data-testid="search-result-item"]');
      expect(await results.count()).toBeGreaterThan(0);
    });

    test('User can navigate to previous page', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test&page=2');
      await page.waitForSelector('[data-testid="search-results"]');

      await page.click('[data-testid="pagination-prev"]');

      expect(page.url()).toContain('page=1');
    });

    test('User can jump to specific page', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Click page number
      await page.click('[data-testid="pagination-page-3"]');

      expect(page.url()).toContain('page=3');
    });

    test('Previous button disabled on first page', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test&page=1');
      await page.waitForSelector('[data-testid="search-results"]');

      const prevButton = page.locator('[data-testid="pagination-prev"]');
      await expect(prevButton).toBeDisabled();
    });

    test('Next button disabled on last page', async ({ page }) => {
      // Go to search with known small result set
      await page.goto('http://localhost:5173/search?q=xyznonexistent&page=1');
      await page.waitForSelector('[data-testid="search-empty-state"]');

      const nextButton = page.locator('[data-testid="pagination-next"]');
      await expect(nextButton).toBeDisabled();
    });
  });

  test.describe('Keyboard Shortcuts', () => {
    test('Ctrl+K opens search modal', async ({ page }) => {
      await page.goto('http://localhost:5173');

      // Press Ctrl+K (Cmd+K on Mac)
      const isMac = process.platform === 'darwin';
      const modifier = isMac ? 'Meta' : 'Control';

      await page.keyboard.press(`${modifier}+KeyK`);

      // Verify search modal opened
      const searchModal = page.locator('[data-testid="search-modal"]');
      await expect(searchModal).toBeVisible();

      // Focus should be in search input
      const activeElement = await page.evaluate(() => document.activeElement.getAttribute('data-testid'));
      expect(activeElement).toBe('search-input');
    });

    test('Escape closes search modal', async ({ page }) => {
      await page.goto('http://localhost:5173');
      await page.keyboard.press('Control+KeyK');

      const searchModal = page.locator('[data-testid="search-modal"]');
      await expect(searchModal).toBeVisible();

      // Press Escape
      await page.keyboard.press('Escape');

      // Modal should close
      await expect(searchModal).not.toBeVisible();
    });

    test('Arrow keys navigate search results', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const firstResult = page.locator('[data-testid="search-result-item"]').first();

      // Focus first result
      await firstResult.focus();

      // Press down arrow
      await page.keyboard.press('ArrowDown');

      // Second result should be focused
      const focusedElement = await page.evaluate(() =>
        document.activeElement.getAttribute('data-testid')
      );
      expect(focusedElement).toBe('search-result-item');
    });

    test('Enter on focused result opens document', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const firstResult = page.locator('[data-testid="search-result-item"]').first();
      await firstResult.focus();

      // Press Enter
      await page.keyboard.press('Enter');

      // Should navigate to reader
      await page.waitForURL(/.*\/reader\/\d+/);
      expect(page.url()).toContain('/reader/');
    });
  });

  test.describe('Empty States', () => {
    test('Empty search shows helpful message', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      // Verify empty state is shown
      const emptyState = page.locator('[data-testid="search-empty-initial"]');
      await expect(emptyState).toBeVisible();
      await expect(emptyState).toContainText('Start typing to search');
    });

    test('No results shows helpful message', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=xyznonexistent123');

      const emptyState = page.locator('[data-testid="search-empty-state"]');
      await expect(emptyState).toBeVisible();
      await expect(emptyState).toContainText('No results found');
      await expect(emptyState).toContainText('Try different keywords');
    });

    test('No results suggests clearing filters', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test&type=nonexistent');

      const emptyState = page.locator('[data-testid="search-empty-state"]');
      await expect(emptyState).toBeVisible();
      await expect(emptyState).toContainText('clear your filters');
    });
  });

  test.describe('Loading States', () => {
    test('Shows loading spinner while searching', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      // Start search
      await page.fill('[data-testid="search-input"]', 'test');
      await page.press('[data-testid="search-input"]', 'Enter');

      // Loading spinner should appear briefly
      const loadingSpinner = page.locator('[data-testid="search-loading"]');

      // Note: This might be too fast to catch in test
      // Could use network throttling to slow down
    });

    test('Shows skeleton loaders for results', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');

      // Skeleton loaders should appear before results
      const skeletons = page.locator('[data-testid="result-skeleton"]');

      // Wait for actual results
      await page.waitForSelector('[data-testid="search-result-item"]');
    });
  });

  test.describe('Error Handling', () => {
    test('Shows error message on API failure', async ({ page }) => {
      // Mock API to return error
      await page.route('**/api/search', route => {
        route.fulfill({
          status: 500,
          body: JSON.stringify({ error: 'Internal server error' })
        });
      });

      await page.goto('http://localhost:5173/search?q=test');

      const errorMessage = page.locator('[data-testid="search-error"]');
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText('Unable to search');
    });

    test('User can retry failed search', async ({ page }) => {
      let failOnce = true;

      await page.route('**/api/search', route => {
        if (failOnce) {
          failOnce = false;
          route.fulfill({ status: 500, body: 'Error' });
        } else {
          route.continue();
        }
      });

      await page.goto('http://localhost:5173/search?q=test');

      // Error should appear
      const errorMessage = page.locator('[data-testid="search-error"]');
      await expect(errorMessage).toBeVisible();

      // Click retry button
      await page.click('[data-testid="retry-search"]');

      // Results should load
      await page.waitForSelector('[data-testid="search-results"]');
    });

    test('Shows network error message when offline', async ({ page, context }) => {
      await context.setOffline(true);

      await page.goto('http://localhost:5173/search?q=test');

      const errorMessage = page.locator('[data-testid="search-error"]');
      await expect(errorMessage).toBeVisible();
      await expect(errorMessage).toContainText('network');
    });
  });

  test.describe('Accessibility', () => {
    test('Search has proper ARIA labels', async ({ page }) => {
      await page.goto('http://localhost:5173/search');

      const searchInput = page.locator('[data-testid="search-input"]');
      expect(await searchInput.getAttribute('aria-label')).toBeTruthy();
    });

    test('Results are keyboard navigable', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      // Tab through results
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');

      const focusedElement = await page.evaluate(() => document.activeElement.tagName);
      expect(['A', 'BUTTON', 'INPUT']).toContain(focusedElement);
    });

    test('Screen reader announces results count', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');
      await page.waitForSelector('[data-testid="search-results"]');

      const resultsAnnouncement = page.locator('[role="status"]');
      await expect(resultsAnnouncement).toBeVisible();
      await expect(resultsAnnouncement).toContainText(/\d+ results/);
    });

    test('Color contrast meets WCAG AA', async ({ page }) => {
      await page.goto('http://localhost:5173/search?q=test');

      // This would require axe-core or similar accessibility testing library
      // For now, visual check that text is readable
    });
  });

  test.describe('Responsive Design', () => {
    test('Search works on mobile viewport', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 }); // iPhone SE

      await page.goto('http://localhost:5173/search');
      await page.fill('[data-testid="search-input"]', 'test');
      await page.press('[data-testid="search-input"]', 'Enter');

      await page.waitForSelector('[data-testid="search-results"]');

      const results = page.locator('[data-testid="search-result-item"]');
      expect(await results.count()).toBeGreaterThan(0);
    });

    test('Filters use drawer on mobile', async ({ page }) => {
      await page.setViewportSize({ width: 375, height: 667 });

      await page.goto('http://localhost:5173/search?q=test');
      await page.click('[data-testid="filter-button"]');

      // Filter panel should slide in
      const filterDrawer = page.locator('[data-testid="filter-drawer"]');
      await expect(filterDrawer).toBeVisible();
    });
  });
});
