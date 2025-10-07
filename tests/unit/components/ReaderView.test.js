/**
 * Unit tests for ReaderView component
 * Tests content loading, rendering, navigation, and format-specific display
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { mountComponent, createMockDocument, flushPromises } from '../../utils/testHelpers.js';
import ReaderView from '../../../src/neurogarden/src/views/ReaderView.vue';
import { useContentStore } from '../../../src/neurogarden/src/stores/content.js';

describe('ReaderView', () => {
  let wrapper;
  let store;
  let mockRouter;

  beforeEach(() => {
    mockRouter = {
      push: jest.fn(),
      back: jest.fn()
    };

    wrapper = mountComponent(ReaderView, {
      mocks: {
        $router: mockRouter
      },
      route: {
        params: { id: '1' }
      }
    });

    store = useContentStore();
  });

  describe('Component Mounting', () => {
    it('should render the reader view', () => {
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.reader-view').exists()).toBe(true);
    });

    it('should load document on mount', async () => {
      const loadDocumentSpy = jest.spyOn(store, 'loadDocument');

      wrapper = mountComponent(ReaderView, {
        route: { params: { id: '1' } }
      });
      await flushPromises();

      expect(loadDocumentSpy).toHaveBeenCalledWith(1);
    });

    it('should handle missing document id', async () => {
      wrapper = mountComponent(ReaderView, {
        route: { params: {} }
      });
      await flushPromises();

      expect(wrapper.find('.error-message').exists()).toBe(true);
    });
  });

  describe('Content Display', () => {
    it('should display document title', async () => {
      const mockDoc = createMockDocument({ title: 'Test Document Title' });
      store.currentDocument = mockDoc;
      await flushPromises();

      expect(wrapper.find('.document-title').text()).toBe('Test Document Title');
    });

    it('should display document content', async () => {
      const mockDoc = createMockDocument({
        content: 'This is the document content'
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      expect(wrapper.find('.document-content').text()).toContain('This is the document content');
    });

    it('should display metadata when available', async () => {
      const mockDoc = createMockDocument({
        metadata: {
          author: 'Test Author',
          created: '2025-09-30'
        }
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      const metadata = wrapper.find('.document-metadata');
      expect(metadata.text()).toContain('Test Author');
    });

    it('should handle empty content gracefully', async () => {
      const mockDoc = createMockDocument({ content: '' });
      store.currentDocument = mockDoc;
      await flushPromises();

      expect(wrapper.find('.empty-content').exists()).toBe(true);
    });
  });

  describe('Format-Specific Rendering', () => {
    it('should render TXT content as plain text', async () => {
      const mockDoc = createMockDocument({
        format: 'txt',
        content: 'Plain text content'
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      expect(contentDiv.classes()).toContain('format-txt');
    });

    it('should render EPUB content as HTML', async () => {
      const mockDoc = createMockDocument({
        format: 'epub',
        content: '<h1>EPUB Title</h1><p>EPUB content</p>'
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      expect(contentDiv.classes()).toContain('format-epub');
      expect(contentDiv.html()).toContain('<h1>EPUB Title</h1>');
    });

    it('should render PDF content with proper styling', async () => {
      const mockDoc = createMockDocument({
        format: 'pdf',
        content: 'PDF extracted text'
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      expect(contentDiv.classes()).toContain('format-pdf');
    });

    it('should sanitize HTML content for security', async () => {
      const mockDoc = createMockDocument({
        format: 'epub',
        content: '<script>alert("xss")</script><p>Safe content</p>'
      });
      store.currentDocument = mockDoc;
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      expect(contentDiv.html()).not.toContain('<script>');
      expect(contentDiv.html()).toContain('Safe content');
    });
  });

  describe('Navigation Controls', () => {
    it('should have a back button', () => {
      expect(wrapper.find('button[data-test="back-button"]').exists()).toBe(true);
    });

    it('should navigate back to library on back button click', async () => {
      const backButton = wrapper.find('button[data-test="back-button"]');
      await backButton.trigger('click');

      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('should clear current document when navigating back', async () => {
      store.currentDocument = createMockDocument();

      const backButton = wrapper.find('button[data-test="back-button"]');
      await backButton.trigger('click');
      await flushPromises();

      expect(store.currentDocument).toBeNull();
    });

    it('should support keyboard navigation', async () => {
      await wrapper.trigger('keydown.esc');
      expect(mockRouter.back).toHaveBeenCalled();
    });
  });

  describe('Loading State', () => {
    it('should show loading spinner while loading', async () => {
      store.loading = true;
      await flushPromises();

      expect(wrapper.find('.loading-spinner').exists()).toBe(true);
    });

    it('should hide content while loading', async () => {
      store.loading = true;
      await flushPromises();

      expect(wrapper.find('.document-content').exists()).toBe(false);
    });

    it('should show content after loading completes', async () => {
      store.loading = true;
      await flushPromises();

      store.loading = false;
      store.currentDocument = createMockDocument();
      await flushPromises();

      expect(wrapper.find('.document-content').exists()).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should display error message when document fails to load', async () => {
      store.error = 'Document not found';
      await flushPromises();

      expect(wrapper.find('.error-message').exists()).toBe(true);
      expect(wrapper.find('.error-message').text()).toContain('Document not found');
    });

    it('should show retry button on error', async () => {
      store.error = 'Failed to load document';
      await flushPromises();

      expect(wrapper.find('button[data-test="retry"]').exists()).toBe(true);
    });

    it('should retry loading on retry button click', async () => {
      const loadDocumentSpy = jest.spyOn(store, 'loadDocument');
      store.error = 'Failed to load document';
      await flushPromises();

      const retryButton = wrapper.find('button[data-test="retry"]');
      await retryButton.trigger('click');

      expect(loadDocumentSpy).toHaveBeenCalled();
    });

    it('should handle malformed document data', async () => {
      store.currentDocument = { /* missing required fields */ };
      await flushPromises();

      expect(wrapper.find('.error-message').exists()).toBe(true);
    });
  });

  describe('Reading Progress', () => {
    it('should track scroll position', async () => {
      const mockDoc = createMockDocument();
      store.currentDocument = mockDoc;
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      await contentDiv.trigger('scroll');

      // Verify scroll position is tracked (implementation specific)
      expect(store.readingProgress).toBeDefined();
    });

    it('should restore scroll position on reload', async () => {
      const mockDoc = createMockDocument({ id: 1 });
      store.currentDocument = mockDoc;
      store.readingProgress = { 1: { position: 500 } };
      await flushPromises();

      const contentDiv = wrapper.find('.document-content');
      expect(contentDiv.element.scrollTop).toBeGreaterThan(0);
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      store.currentDocument = createMockDocument();
      await flushPromises();

      expect(wrapper.find('[role="article"]').exists()).toBe(true);
    });

    it('should have skip to content link', async () => {
      store.currentDocument = createMockDocument();
      await flushPromises();

      expect(wrapper.find('a[href="#content"]').exists()).toBe(true);
    });

    it('should support keyboard shortcuts', async () => {
      store.currentDocument = createMockDocument();
      await flushPromises();

      // Test keyboard shortcuts
      await wrapper.trigger('keydown', { key: 'b' });
      expect(mockRouter.back).toHaveBeenCalled();
    });

    it('should have readable font size controls', async () => {
      store.currentDocument = createMockDocument();
      await flushPromises();

      expect(wrapper.find('button[data-test="increase-font"]').exists()).toBe(true);
      expect(wrapper.find('button[data-test="decrease-font"]').exists()).toBe(true);
    });
  });
});
