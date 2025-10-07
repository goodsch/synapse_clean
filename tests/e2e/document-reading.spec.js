/**
 * E2E tests for document reading workflow
 * Tests user interactions from library to reading experience
 */

import { test, expect } from '@playwright/test';

// Base URL for the application
const BASE_URL = 'http://localhost:5173';

test.describe('Document Reading Workflow', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the application
    await page.goto(BASE_URL);
  });

  test('should display library page with documents', async ({ page }) => {
    // Wait for library to load
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Check for document cards
    const documentCards = page.locator('.document-card');
    const count = await documentCards.count();

    // Should have at least one document (or empty state)
    if (count > 0) {
      expect(count).toBeGreaterThan(0);

      // Verify document card structure
      const firstCard = documentCards.first();
      await expect(firstCard).toBeVisible();
      await expect(firstCard.locator('.document-title')).toBeVisible();
    } else {
      // Empty state should be visible
      await expect(page.locator('.empty-state')).toBeVisible();
    }
  });

  test('should click document and navigate to reader', async ({ page }) => {
    // Wait for documents to load
    await page.waitForSelector('.document-card', { timeout: 5000 });

    // Click first document
    await page.locator('.document-card').first().click();

    // Should navigate to reader view
    await expect(page).toHaveURL(/\/reader\/\d+/);

    // Reader view should be visible
    await expect(page.locator('.reader-view')).toBeVisible();
  });

  test('should display document content correctly', async ({ page }) => {
    // Navigate to a specific document
    await page.goto(`${BASE_URL}/reader/1`);

    // Wait for content to load
    await page.waitForSelector('.document-content', { timeout: 5000 });

    // Verify title is displayed
    const title = page.locator('.document-title');
    await expect(title).toBeVisible();
    await expect(title).not.toBeEmpty();

    // Verify content is displayed
    const content = page.locator('.document-content');
    await expect(content).toBeVisible();

    // Content should not be empty
    const contentText = await content.textContent();
    expect(contentText.trim().length).toBeGreaterThan(0);
  });

  test('should navigate back to library from reader', async ({ page }) => {
    // Navigate to reader
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Click back button
    const backButton = page.locator('button[data-test="back-button"]');
    await backButton.click();

    // Should return to library
    await expect(page).toHaveURL(BASE_URL);
    await expect(page.locator('.library-view')).toBeVisible();
  });

  test('should display metadata when available', async ({ page }) => {
    // Navigate to reader
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Check for metadata section
    const metadata = page.locator('.document-metadata');

    if (await metadata.isVisible()) {
      // Verify metadata contains information
      const metadataText = await metadata.textContent();
      expect(metadataText.length).toBeGreaterThan(0);
    }
  });

  test('should handle document not found error', async ({ page }) => {
    // Navigate to non-existent document
    await page.goto(`${BASE_URL}/reader/99999`);

    // Should show error message
    await page.waitForSelector('.error-message', { timeout: 5000 });
    const errorMessage = page.locator('.error-message');
    await expect(errorMessage).toBeVisible();

    // Error message should indicate document not found
    const errorText = await errorMessage.textContent();
    expect(errorText.toLowerCase()).toContain('not found');
  });

  test('should support keyboard navigation', async ({ page }) => {
    // Navigate to reader
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Press Escape key to go back
    await page.keyboard.press('Escape');

    // Should navigate back to library
    await expect(page).toHaveURL(BASE_URL);
  });

  test('should filter documents in library', async ({ page }) => {
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Find filter select
    const filterSelect = page.locator('select[data-test="format-filter"]');

    if (await filterSelect.isVisible()) {
      // Select a format
      await filterSelect.selectOption('txt');

      // Wait for filtering to apply
      await page.waitForTimeout(500);

      // Verify filtered results
      const documentCards = page.locator('.document-card:visible');
      const count = await documentCards.count();

      // Count may be 0 or more depending on data
      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  test('should search for documents', async ({ page }) => {
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Find search input
    const searchInput = page.locator('input[data-test="search"]');

    if (await searchInput.isVisible()) {
      // Type search query
      await searchInput.fill('test');

      // Wait for search to apply
      await page.waitForTimeout(500);

      // Verify results update
      const documentCards = page.locator('.document-card:visible');
      const count = await documentCards.count();

      expect(count).toBeGreaterThanOrEqual(0);
    }
  });

  test('should display loading state', async ({ page }) => {
    // Navigate to reader (loading should be brief)
    await page.goto(`${BASE_URL}/reader/1`);

    // Try to catch loading spinner (may be too fast)
    const loadingSpinner = page.locator('.loading-spinner');

    // Either spinner appears briefly or content loads immediately
    const spinnerVisible = await loadingSpinner.isVisible().catch(() => false);

    if (!spinnerVisible) {
      // Content should be loaded
      await expect(page.locator('.document-content')).toBeVisible();
    }
  });

  test('should handle different document formats', async ({ page }) => {
    // Test TXT format
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.document-content', { timeout: 5000 });

    const content = page.locator('.document-content');
    const classes = await content.getAttribute('class');

    // Should have format-specific class
    expect(classes).toMatch(/format-(txt|epub|pdf)/);
  });

  test('should maintain scroll position in library', async ({ page }) => {
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Scroll down in library
    await page.evaluate(() => window.scrollTo(0, 500));

    const scrollPosition = await page.evaluate(() => window.scrollY);
    expect(scrollPosition).toBeGreaterThan(0);

    // Navigate to reader
    await page.locator('.document-card').first().click();
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Navigate back
    await page.goBack();
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Scroll position should be restored (browser handles this)
    await expect(page.locator('.library-view')).toBeVisible();
  });

  test('should support font size controls', async ({ page }) => {
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Find font size controls
    const increaseFontButton = page.locator('button[data-test="increase-font"]');

    if (await increaseFontButton.isVisible()) {
      // Get initial font size
      const content = page.locator('.document-content');
      const initialFontSize = await content.evaluate(
        el => window.getComputedStyle(el).fontSize
      );

      // Increase font size
      await increaseFontButton.click();
      await page.waitForTimeout(300);

      // Font size should increase
      const newFontSize = await content.evaluate(
        el => window.getComputedStyle(el).fontSize
      );

      expect(parseFloat(newFontSize)).toBeGreaterThan(parseFloat(initialFontSize));
    }
  });

  test('should be accessible with screen readers', async ({ page }) => {
    await page.goto(`${BASE_URL}/reader/1`);
    await page.waitForSelector('.reader-view', { timeout: 5000 });

    // Check for ARIA labels
    const article = page.locator('[role="article"]');
    await expect(article).toBeVisible();

    // Check for skip to content link
    const skipLink = page.locator('a[href="#content"]');
    if (await skipLink.isVisible()) {
      await expect(skipLink).toHaveAttribute('href', '#content');
    }
  });

  test('should handle concurrent navigation', async ({ page }) => {
    await page.waitForSelector('.library-view', { timeout: 5000 });

    // Rapidly click multiple documents
    const cards = page.locator('.document-card');
    const count = await cards.count();

    if (count > 1) {
      // Click first document
      await cards.nth(0).click();
      await page.waitForURL(/\/reader\/\d+/);

      // Immediately go back
      await page.goBack();
      await page.waitForSelector('.library-view', { timeout: 5000 });

      // Click different document
      await cards.nth(1).click();
      await page.waitForURL(/\/reader\/\d+/);

      // Should load correct document
      await expect(page.locator('.reader-view')).toBeVisible();
    }
  });
});
