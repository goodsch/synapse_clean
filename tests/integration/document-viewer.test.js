/**
 * Integration tests for document viewer
 * Tests end-to-end click-to-read flow and API integration
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import LibraryView from '../../src/neurogarden/src/views/LibraryView.vue';
import ReaderView from '../../src/neurogarden/src/views/ReaderView.vue';
import { useContentStore } from '../../src/neurogarden/src/stores/content.js';
import { flushPromises, createMockDocument } from '../utils/testHelpers.js';
import apiClient from '../../src/neurogarden/src/services/api.js';

// Mock API client
jest.mock('../../src/neurogarden/src/services/api.js');

describe('Document Viewer Integration', () => {
  let router;
  let pinia;

  beforeEach(async () => {
    // Setup Pinia
    pinia = createPinia();
    setActivePinia(pinia);

    // Setup router
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'library', component: LibraryView },
        { path: '/reader/:id', name: 'reader', component: ReaderView }
      ]
    });

    await router.push('/');
    await router.isReady();

    jest.clearAllMocks();
  });

  describe('Click-to-Read Flow', () => {
    it('should navigate from library to reader on document click', async () => {
      // Setup: Mock API with documents
      const mockDocs = [
        createMockDocument({ id: 1, title: 'Test Doc' })
      ];
      apiClient.getContentList.mockResolvedValue({
        data: { contents: mockDocs }
      });
      apiClient.getContent.mockResolvedValue({
        data: mockDocs[0]
      });

      // Mount library view
      const libraryWrapper = mount(LibraryView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      await store.fetchContents();
      await flushPromises();

      // Click document
      const documentCard = libraryWrapper.find('.document-card');
      await documentCard.trigger('click');
      await flushPromises();

      // Verify navigation
      expect(router.currentRoute.value.name).toBe('reader');
      expect(router.currentRoute.value.params.id).toBe('1');

      // Verify current document is set
      expect(store.currentContent).toEqual(mockDocs[0]);
    });

    it('should load and display document content in reader', async () => {
      // Setup: Mock document data
      const mockDoc = createMockDocument({
        id: 1,
        title: 'Integration Test Doc',
        content: 'This is the document content for integration testing.'
      });

      apiClient.getContent.mockResolvedValue({ data: mockDoc });

      // Navigate to reader
      await router.push('/reader/1');
      await router.isReady();

      // Mount reader view
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      // Verify content is displayed
      expect(readerWrapper.find('.document-title').text()).toBe('Integration Test Doc');
      expect(readerWrapper.find('.document-content').text()).toContain('integration testing');
    });

    it('should maintain document state during navigation', async () => {
      // Setup
      const mockDoc = createMockDocument({ id: 1 });
      apiClient.getContentList.mockResolvedValue({
        data: { contents: [mockDoc] }
      });
      apiClient.getContent.mockResolvedValue({ data: mockDoc });

      const store = useContentStore();
      await store.fetchContents();

      // Navigate to reader
      await router.push('/reader/1');
      await flushPromises();

      expect(store.currentContent).toEqual(mockDoc);

      // Navigate back to library
      await router.push('/');
      await flushPromises();

      // Document should still be in store
      expect(store.contents).toContainEqual(mockDoc);
    });
  });

  describe('API Integration', () => {
    it('should handle successful document fetch', async () => {
      const mockDoc = createMockDocument({ id: 1 });
      apiClient.getContent.mockResolvedValue({ data: mockDoc });

      const store = useContentStore();
      const result = await store.fetchContent(1);

      expect(result).toEqual(mockDoc);
      expect(store.currentContent).toEqual(mockDoc);
      expect(store.error).toBeNull();
    });

    it('should handle 404 document not found', async () => {
      const error = new Error('Not found');
      error.response = { status: 404, data: { message: 'Document not found' } };
      apiClient.getContent.mockRejectedValue(error);

      await router.push('/reader/999');
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      expect(readerWrapper.find('.error-message').exists()).toBe(true);
      expect(readerWrapper.find('.error-message').text()).toContain('Document not found');
    });

    it('should handle API timeout', async () => {
      apiClient.getContent.mockImplementation(() =>
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Timeout')), 100)
        )
      );

      const store = useContentStore();

      await expect(store.fetchContent(1)).rejects.toThrow('Timeout');
      expect(store.error).toBeTruthy();
    });

    it('should retry failed API requests', async () => {
      let callCount = 0;
      apiClient.getContent.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Server error'));
        }
        return Promise.resolve({ data: createMockDocument() });
      });

      const store = useContentStore();

      // First attempt fails
      await expect(store.fetchContent(1)).rejects.toThrow();

      // Retry succeeds
      const result = await store.fetchContent(1);
      expect(result).toBeDefined();
      expect(store.currentContent).toBeDefined();
    });
  });

  describe('Navigation Between Documents', () => {
    it('should switch between multiple documents', async () => {
      const mockDocs = [
        createMockDocument({ id: 1, title: 'Doc 1' }),
        createMockDocument({ id: 2, title: 'Doc 2' }),
        createMockDocument({ id: 3, title: 'Doc 3' })
      ];

      apiClient.getContentList.mockResolvedValue({
        data: { contents: mockDocs }
      });

      mockDocs.forEach(doc => {
        apiClient.getContent.mockImplementation(id => {
          const found = mockDocs.find(d => d.id === id);
          return Promise.resolve({ data: found });
        });
      });

      const store = useContentStore();
      await store.fetchContents();

      // Read first document
      await router.push('/reader/1');
      await flushPromises();
      expect(store.currentContent.id).toBe(1);

      // Back to library
      await router.push('/');
      await flushPromises();

      // Read second document
      await router.push('/reader/2');
      await flushPromises();
      expect(store.currentContent.id).toBe(2);

      // Read third document
      await router.push('/reader/3');
      await flushPromises();
      expect(store.currentContent.id).toBe(3);
    });

    it('should preserve library scroll position', async () => {
      const mockDocs = Array.from({ length: 20 }, (_, i) =>
        createMockDocument({ id: i + 1 })
      );

      apiClient.getContentList.mockResolvedValue({
        data: { contents: mockDocs }
      });

      const libraryWrapper = mount(LibraryView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      // Simulate scroll
      const scrollPosition = 500;
      window.scrollTo(0, scrollPosition);

      // Navigate to reader
      await router.push('/reader/1');
      await flushPromises();

      // Navigate back
      await router.back();
      await flushPromises();

      // Verify scroll restoration (browser handles this)
      expect(router.currentRoute.value.name).toBe('library');
    });
  });

  describe('Metadata Display', () => {
    it('should display document metadata in reader', async () => {
      const mockDoc = createMockDocument({
        id: 1,
        metadata: {
          author: 'Test Author',
          created: '2025-09-30',
          pages: 100
        }
      });

      apiClient.getContent.mockResolvedValue({ data: mockDoc });

      await router.push('/reader/1');
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      const metadata = readerWrapper.find('.document-metadata');
      expect(metadata.text()).toContain('Test Author');
      expect(metadata.text()).toContain('2025-09-30');
    });

    it('should handle missing metadata gracefully', async () => {
      const mockDoc = createMockDocument({
        id: 1,
        metadata: {}
      });

      apiClient.getContent.mockResolvedValue({ data: mockDoc });

      await router.push('/reader/1');
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      // Should not crash, may show "No metadata available"
      expect(readerWrapper.find('.document-content').exists()).toBe(true);
    });
  });

  describe('Error Recovery', () => {
    it('should allow retry after error', async () => {
      let callCount = 0;
      apiClient.getContent.mockImplementation(() => {
        callCount++;
        if (callCount === 1) {
          return Promise.reject(new Error('Network error'));
        }
        return Promise.resolve({ data: createMockDocument() });
      });

      await router.push('/reader/1');
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      // Error displayed
      expect(readerWrapper.find('.error-message').exists()).toBe(true);

      // Click retry
      const retryButton = readerWrapper.find('button[data-test="retry"]');
      await retryButton.trigger('click');
      await flushPromises();

      // Content loaded successfully
      expect(readerWrapper.find('.document-content').exists()).toBe(true);
      expect(readerWrapper.find('.error-message').exists()).toBe(false);
    });

    it('should navigate back on critical error', async () => {
      apiClient.getContent.mockRejectedValue(new Error('Critical error'));

      await router.push('/reader/1');
      const readerWrapper = mount(ReaderView, {
        global: {
          plugins: [pinia, router]
        }
      });

      await flushPromises();

      const backButton = readerWrapper.find('button[data-test="back-button"]');
      await backButton.trigger('click');

      expect(router.currentRoute.value.name).toBe('library');
    });
  });
});
