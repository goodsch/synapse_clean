/**
 * End-to-End Tests for PDF Processing Pipeline
 * Tests complete workflow from upload to display in library
 *
 * @requires @playwright/test
 */

import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const TEST_PDF_PATH = path.join(__dirname, '../../test-documents/sample.pdf');

test.describe('PDF Processing E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to application
    await page.goto(BASE_URL);

    // Wait for app to be ready
    await page.waitForLoadState('networkidle');
  });

  test('should complete full PDF upload and processing workflow', async ({ page }) => {
    // Navigate to upload page
    await page.click('text=Upload');
    await expect(page).toHaveURL(`${BASE_URL}/upload`);

    // Upload PDF file
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);

    // Verify file is listed
    await expect(page.locator('text=sample.pdf')).toBeVisible();

    // Click upload button
    await page.click('button:has-text("Upload")');

    // Wait for processing to complete
    await expect(page.locator('text=Processing')).toBeVisible();
    await expect(page.locator('text=Complete')).toBeVisible({ timeout: 30000 });

    // Should redirect to library
    await expect(page).toHaveURL(`${BASE_URL}/library`);

    // Verify PDF appears in library
    await expect(page.locator('text=sample.pdf')).toBeVisible();
  });

  test('should display PDF metadata after upload', async ({ page }) => {
    // Upload PDF
    await page.goto(`${BASE_URL}/upload`);
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Wait for completion
    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });

    // Click on uploaded PDF
    await page.click('text=sample.pdf');

    // Verify metadata is displayed
    await expect(page.locator('text=Title:')).toBeVisible();
    await expect(page.locator('text=Pages:')).toBeVisible();
    await expect(page.locator('text=Format: PDF')).toBeVisible();
  });

  test('should extract and display PDF text content', async ({ page }) => {
    // Upload PDF
    await page.goto(`${BASE_URL}/upload`);
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });

    // Open document viewer
    await page.click('text=sample.pdf');
    await page.click('button:has-text("View")');

    // Verify text content is displayed
    const content = await page.locator('.document-content').textContent();
    expect(content).toBeTruthy();
    expect(content.length).toBeGreaterThan(50);
  });

  test('should show processing stages during upload', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Should show uploading stage
    await expect(page.locator('text=Uploading')).toBeVisible();

    // Should show extracting stage
    await expect(page.locator('text=Extracting')).toBeVisible({ timeout: 10000 });

    // Should show processing stage
    await expect(page.locator('text=Processing')).toBeVisible({ timeout: 10000 });

    // Should complete
    await expect(page.locator('text=Complete')).toBeVisible({ timeout: 30000 });
  });

  test('should handle multiple PDF uploads', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    // Upload multiple files
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles([TEST_PDF_PATH, TEST_PDF_PATH]);

    // Should show 2 files
    await expect(page.locator('.file-item')).toHaveCount(2);

    // Upload all
    await page.click('button:has-text("Upload All")');

    // Wait for completion
    await page.waitForURL(`${BASE_URL}/library`, { timeout: 60000 });

    // Should see both documents
    const pdfItems = page.locator('text=sample.pdf');
    await expect(pdfItems.first()).toBeVisible();
  });

  test('should allow file removal before upload', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles([TEST_PDF_PATH, TEST_PDF_PATH]);

    // Should show 2 files
    await expect(page.locator('.file-item')).toHaveCount(2);

    // Remove first file
    await page.locator('.remove-file-button').first().click();

    // Should show 1 file
    await expect(page.locator('.file-item')).toHaveCount(1);
  });

  test('should display upload progress', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Progress bar should be visible
    await expect(page.locator('.progress-bar')).toBeVisible();

    // Progress should update
    const progress = page.locator('.progress-percentage');
    await expect(progress).toBeVisible();
  });

  test('should search for uploaded PDF in library', async ({ page }) => {
    // Upload PDF first
    await page.goto(`${BASE_URL}/upload`);
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');
    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });

    // Search for the PDF
    await page.fill('input[type="search"]', 'sample');
    await page.keyboard.press('Enter');

    // Should find the uploaded PDF
    await expect(page.locator('text=sample.pdf')).toBeVisible();
  });

  test('should filter library by PDF format', async ({ page }) => {
    await page.goto(`${BASE_URL}/library`);

    // Apply PDF format filter
    await page.click('button:has-text("Format")');
    await page.click('text=PDF');

    // Should show only PDFs
    const formatBadges = page.locator('.format-badge');
    const count = await formatBadges.count();

    for (let i = 0; i < count; i++) {
      await expect(formatBadges.nth(i)).toHaveText('PDF');
    }
  });

  test('should delete uploaded PDF', async ({ page }) => {
    // Upload PDF
    await page.goto(`${BASE_URL}/upload`);
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');
    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });

    // Delete the PDF
    await page.click('.pdf-menu-button');
    await page.click('text=Delete');

    // Confirm deletion
    await page.click('button:has-text("Confirm")');

    // PDF should no longer be visible
    await expect(page.locator('text=sample.pdf')).not.toBeVisible({ timeout: 5000 });
  });
});

test.describe('PDF Error Handling E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);
  });

  test('should show error for invalid file type', async ({ page }) => {
    const invalidFile = path.join(__dirname, '../../test-documents/test.txt');

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(invalidFile);

    // Should show error message
    await expect(page.locator('text=Invalid file type')).toBeVisible();
  });

  test('should show error for file size exceeding limit', async ({ page }) => {
    // Mock large file (in real scenario, create actual large file)
    await page.evaluate(() => {
      window.localStorage.setItem('simulateLargeFile', 'true');
    });

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);

    await page.click('button:has-text("Upload")');

    // Should show size error
    await expect(page.locator('text=File size exceeds limit')).toBeVisible();
  });

  test('should show error for corrupted PDF', async ({ page }) => {
    const corruptedPdf = path.join(__dirname, '../../test-documents/corrupted.pdf');

    // Create corrupted PDF if it doesn't exist
    if (!fs.existsSync(corruptedPdf)) {
      fs.writeFileSync(corruptedPdf, 'Not a valid PDF content');
    }

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(corruptedPdf);
    await page.click('button:has-text("Upload")');

    // Should show corruption error
    await expect(page.locator('text=Corrupted')).toBeVisible({ timeout: 10000 });
  });

  test('should handle network error during upload', async ({ page }) => {
    // Simulate network failure
    await page.route('**/api/upload', route => {
      route.abort('failed');
    });

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Should show network error
    await expect(page.locator('text=Network error')).toBeVisible();
  });

  test('should retry failed upload', async ({ page }) => {
    let attemptCount = 0;

    // Fail first attempt, succeed second
    await page.route('**/api/upload', route => {
      attemptCount++;
      if (attemptCount === 1) {
        route.abort('failed');
      } else {
        route.continue();
      }
    });

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Wait for error
    await expect(page.locator('text=Upload failed')).toBeVisible();

    // Click retry
    await page.click('button:has-text("Retry")');

    // Should succeed on retry
    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });
  });
});

test.describe('PDF Performance E2E', () => {
  test('should process small PDF quickly (<5s)', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const startTime = Date.now();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    await page.waitForURL(`${BASE_URL}/library`, { timeout: 30000 });

    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(5000);
  });

  test('should handle large PDF within 30s', async ({ page }) => {
    // This would use a 100-page test PDF
    const largePdf = path.join(__dirname, '../../test-documents/large-100-pages.pdf');

    if (!fs.existsSync(largePdf)) {
      test.skip();
      return;
    }

    await page.goto(`${BASE_URL}/upload`);

    const startTime = Date.now();

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(largePdf);
    await page.click('button:has-text("Upload")');

    await page.waitForURL(`${BASE_URL}/library`, { timeout: 60000 });

    const duration = Date.now() - startTime;
    expect(duration).toBeLessThan(30000);
  });

  test('should maintain UI responsiveness during processing', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // UI should remain responsive
    await expect(page.locator('.cancel-button')).toBeEnabled();

    // Navigation should work
    await page.click('a:has-text("Library")');
    await expect(page).toHaveURL(`${BASE_URL}/library`);
  });
});

test.describe('PDF Accessibility', () => {
  test('should be keyboard navigable', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    // Tab to file input
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');

    // Should focus file input
    const fileInput = page.locator('input[type="file"]');
    await expect(fileInput).toBeFocused();
  });

  test('should have proper ARIA labels', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    // Check for ARIA labels
    const fileInput = page.locator('input[type="file"]');
    await expect(fileInput).toHaveAttribute('aria-label');

    const uploadButton = page.locator('button:has-text("Upload")');
    await expect(uploadButton).toHaveAttribute('aria-label');
  });

  test('should announce upload progress to screen readers', async ({ page }) => {
    await page.goto(`${BASE_URL}/upload`);

    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles(TEST_PDF_PATH);
    await page.click('button:has-text("Upload")');

    // Check for live region updates
    const liveRegion = page.locator('[aria-live="polite"]');
    await expect(liveRegion).toBeVisible();
  });
});
