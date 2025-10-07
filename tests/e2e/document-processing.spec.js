/**
 * E2E Tests - Document Processing Workflow
 * Tests the complete user flow from document upload to viewing results
 */

const { test, expect } = require('@playwright/test');

test.describe('Document Processing Workflow', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Synapse/);
  });

  test('complete document upload and processing flow', async ({ page }) => {
    // Navigate to upload page
    await page.click('text=Upload Document');
    await expect(page).toHaveURL(/\/upload/);

    // Upload a test document
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('This is a test document for neural processing.')
    });

    // Submit for processing
    await page.click('button:has-text("Process Document")');

    // Wait for processing to start
    await expect(page.locator('text=Processing')).toBeVisible({ timeout: 5000 });

    // Wait for processing to complete (with extended timeout)
    await expect(page.locator('text=Completed')).toBeVisible({ timeout: 60000 });

    // Verify results are displayed
    await expect(page.locator('[data-testid="processing-results"]')).toBeVisible();
    await expect(page.locator('text=Pathways')).toBeVisible();
    await expect(page.locator('text=Entities')).toBeVisible();
  });

  test('shows real-time processing progress', async ({ page }) => {
    await page.goto('/upload');

    // Upload document
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Test content for progress monitoring.')
    });

    await page.click('button:has-text("Process Document")');

    // Monitor progress updates
    const progressBar = page.locator('[data-testid="progress-bar"]');
    await expect(progressBar).toBeVisible();

    // Verify progress increases
    const initialProgress = await progressBar.getAttribute('aria-valuenow');
    await page.waitForTimeout(2000);
    const laterProgress = await progressBar.getAttribute('aria-valuenow');

    expect(parseInt(laterProgress)).toBeGreaterThan(parseInt(initialProgress));
  });

  test('displays processing stages', async ({ page }) => {
    await page.goto('/upload');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Test document for stage monitoring.')
    });

    await page.click('button:has-text("Process Document")');

    // Verify stages are displayed
    await expect(page.locator('text=Input Processing')).toBeVisible();
    await expect(page.locator('text=Entity Recognition')).toBeVisible();
    await expect(page.locator('text=Pathway Generation')).toBeVisible();
  });

  test('handles upload errors gracefully', async ({ page }) => {
    await page.goto('/upload');

    // Try to upload invalid file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'invalid.exe',
      mimeType: 'application/x-msdownload',
      buffer: Buffer.from('Invalid content')
    });

    await page.click('button:has-text("Process Document")');

    // Verify error message
    await expect(page.locator('text=/Invalid file type|File type not supported/i')).toBeVisible();
  });

  test('allows canceling processing', async ({ page }) => {
    await page.goto('/upload');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Test document for cancellation.')
    });

    await page.click('button:has-text("Process Document")');
    await expect(page.locator('text=Processing')).toBeVisible();

    // Click cancel button
    await page.click('button:has-text("Cancel")');

    // Verify processing is cancelled
    await expect(page.locator('text=Cancelled')).toBeVisible();
  });

  test('shows document metadata', async ({ page }) => {
    await page.goto('/upload');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Test document metadata.')
    });

    await page.click('button:has-text("Process Document")');
    await expect(page.locator('text=Completed')).toBeVisible({ timeout: 60000 });

    // Navigate to document details
    await page.click('[data-testid="view-details"]');

    // Verify metadata is displayed
    await expect(page.locator('text=File Name')).toBeVisible();
    await expect(page.locator('text=test.txt')).toBeVisible();
    await expect(page.locator('text=File Size')).toBeVisible();
  });

  test('enables downloading processed results', async ({ page }) => {
    await page.goto('/upload');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: 'test.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Test document for export.')
    });

    await page.click('button:has-text("Process Document")');
    await expect(page.locator('text=Completed')).toBeVisible({ timeout: 60000 });

    // Download results
    const downloadPromise = page.waitForEvent('download');
    await page.click('button:has-text("Download Results")');
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/results.*\.json/);
  });
});