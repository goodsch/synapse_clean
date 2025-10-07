/**
 * Document Viewer Integration Tests
 * Tests the complete flow: upload → library → click → view → content display
 */

const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');
const path = require('path');

const API_BASE = process.env.API_BASE_URL || 'http://localhost:8080';

describe('Document Viewer Integration', () => {
  let uploadedContentId = null;

  beforeAll(async () => {
    // Wait for API to be ready
    await waitForApi();
  });

  describe('Upload and Storage', () => {
    it('should upload a text document and store content', async () => {
      const testContent = 'This is a test document.\n\nIt has multiple paragraphs.\n\nAnd should be readable.';
      const formData = new FormData();

      // Create a temporary test file
      const tmpFile = path.join(__dirname, 'test-document.txt');
      fs.writeFileSync(tmpFile, testContent);

      formData.append('file', fs.createReadStream(tmpFile));
      formData.append('metadata', JSON.stringify({ test: true }));

      const response = await axios.post(`${API_BASE}/content/upload`, formData, {
        headers: formData.getHeaders(),
        timeout: 30000
      });

      expect(response.status).toBe(200);
      expect(response.data.id).toBeDefined();
      expect(response.data.filename).toBe('test-document.txt');

      uploadedContentId = response.data.id;

      // Cleanup
      fs.unlinkSync(tmpFile);
    });

    it('should upload an EPUB document and extract text', async () => {
      // This would require a real EPUB file for testing
      // Skipping for now - add when test fixtures are available
    });

    it('should upload a markdown document', async () => {
      const mdContent = '# Test Document\n\nThis is **markdown** content.\n\n- Item 1\n- Item 2';
      const formData = new FormData();

      const tmpFile = path.join(__dirname, 'test.md');
      fs.writeFileSync(tmpFile, mdContent);

      formData.append('file', fs.createReadStream(tmpFile));

      const response = await axios.post(`${API_BASE}/content/upload`, formData, {
        headers: formData.getHeaders(),
        timeout: 30000
      });

      expect(response.status).toBe(200);
      expect(response.data.type).toBe('md');

      fs.unlinkSync(tmpFile);
    });
  });

  describe('Content List Retrieval', () => {
    it('should retrieve content list for library view', async () => {
      const response = await axios.get(`${API_BASE}/content`, {
        params: { page: 1, limit: 20 }
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(response.data.contents).toBeInstanceOf(Array);
      expect(response.data.total).toBeGreaterThan(0);

      // Verify content structure
      if (response.data.contents.length > 0) {
        const content = response.data.contents[0];
        expect(content.id).toBeDefined();
        expect(content.filename).toBeDefined();
        expect(content.size).toBeDefined();
        expect(content.type).toBeDefined();
        expect(content.status).toBeDefined();
        expect(content.processing_complete).toBeDefined();
      }
    });
  });

  describe('Individual Content Retrieval', () => {
    it('should retrieve full content for reader view', async () => {
      if (!uploadedContentId) {
        throw new Error('No uploaded content ID available');
      }

      const response = await axios.get(`${API_BASE}/content/${uploadedContentId}`);

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(response.data.id).toBe(uploadedContentId);

      // Verify reader-required fields
      expect(response.data.title).toBeDefined();
      expect(response.data.author).toBeDefined();
      expect(response.data.word_count).toBeGreaterThan(0);
      expect(response.data.content).toBeDefined();
      expect(response.data.processed_content).toBeDefined();

      // Verify actual text content
      expect(response.data.content.length).toBeGreaterThan(0);
      expect(response.data.content).toContain('test document');
    });

    it('should return 404 for non-existent content', async () => {
      try {
        await axios.get(`${API_BASE}/content/invalid_id`);
        fail('Should have thrown 404 error');
      } catch (error) {
        expect(error.response.status).toBe(404);
        expect(error.response.data.error).toContain('not found');
      }
    });
  });

  describe('Content Display Formatting', () => {
    it('should properly format text content for display', async () => {
      if (!uploadedContentId) {
        throw new Error('No uploaded content ID available');
      }

      const response = await axios.get(`${API_BASE}/content/${uploadedContentId}`);

      const { content, processed_content } = response.data;

      // Verify content is properly formatted
      expect(content).toBe(processed_content); // Should match
      expect(content).not.toContain('<script>'); // No XSS
      expect(content.trim().length).toBeGreaterThan(0);
    });
  });

  describe('Error Handling', () => {
    it('should handle missing file in upload', async () => {
      const formData = new FormData();
      formData.append('metadata', JSON.stringify({ test: true }));

      try {
        await axios.post(`${API_BASE}/content/upload`, formData, {
          headers: formData.getHeaders()
        });
        fail('Should have thrown error');
      } catch (error) {
        expect(error.response.status).toBe(400);
        expect(error.response.data.error).toContain('No file');
      }
    });

    it('should handle invalid file types gracefully', async () => {
      const formData = new FormData();
      const tmpFile = path.join(__dirname, 'test.exe');
      fs.writeFileSync(tmpFile, 'fake executable');

      formData.append('file', fs.createReadStream(tmpFile));

      try {
        await axios.post(`${API_BASE}/content/upload`, formData, {
          headers: formData.getHeaders()
        });
        fail('Should have thrown error');
      } catch (error) {
        expect(error.response.status).toBe(400);
      } finally {
        fs.unlinkSync(tmpFile);
      }
    });
  });

  describe('Complete User Flow', () => {
    it('should complete full workflow: upload → list → retrieve → display', async () => {
      // 1. Upload document
      const testContent = 'Integration test document content.';
      const formData = new FormData();
      const tmpFile = path.join(__dirname, 'flow-test.txt');
      fs.writeFileSync(tmpFile, testContent);
      formData.append('file', fs.createReadStream(tmpFile));

      const uploadResponse = await axios.post(`${API_BASE}/content/upload`, formData, {
        headers: formData.getHeaders()
      });

      expect(uploadResponse.status).toBe(200);
      const contentId = uploadResponse.data.id;

      // 2. Verify appears in list
      const listResponse = await axios.get(`${API_BASE}/content`);
      expect(listResponse.data.contents.some(c => c.id === contentId)).toBe(true);

      // 3. Retrieve full content
      const contentResponse = await axios.get(`${API_BASE}/content/${contentId}`);
      expect(contentResponse.data.content).toBe(testContent);

      // 4. Verify reader-ready format
      expect(contentResponse.data.title).toBe('flow-test');
      expect(contentResponse.data.word_count).toBe(4);
      expect(contentResponse.data.processed_content).toBe(testContent);

      // Cleanup
      fs.unlinkSync(tmpFile);
    });
  });

  describe('Performance and Loading States', () => {
    it('should respond to list requests within acceptable time', async () => {
      const startTime = Date.now();

      await axios.get(`${API_BASE}/content`);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(1000); // Less than 1 second
    });

    it('should respond to individual content requests within acceptable time', async () => {
      if (!uploadedContentId) return;

      const startTime = Date.now();

      await axios.get(`${API_BASE}/content/${uploadedContentId}`);

      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(500); // Less than 500ms
    });
  });
});

/**
 * Wait for API to be available
 */
async function waitForApi(maxAttempts = 30, interval = 1000) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      await axios.get(`${API_BASE}/health`, { timeout: 5000 });
      return;
    } catch (error) {
      if (i === maxAttempts - 1) {
        throw new Error('API failed to become available');
      }
      await new Promise(resolve => setTimeout(resolve, interval));
    }
  }
}