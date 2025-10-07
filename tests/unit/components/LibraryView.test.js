/**
 * Unit tests for LibraryView component
 * Tests document display, filtering, sorting, and click handling
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';
import { mountComponent, createMockDocuments, flushPromises } from '../../utils/testHelpers.js';
import LibraryView from '../../../src/neurogarden/src/views/LibraryView.vue';
import { useContentStore } from '../../../src/neurogarden/src/stores/content.js';

describe('LibraryView', () => {
  let wrapper;
  let store;
  let mockRouter;

  beforeEach(() => {
    mockRouter = {
      push: jest.fn()
    };

    wrapper = mountComponent(LibraryView, {
      mocks: {
        $router: mockRouter
      }
    });

    store = useContentStore();
  });

  describe('Component Rendering', () => {
    it('should render the library view', () => {
      expect(wrapper.exists()).toBe(true);
      expect(wrapper.find('.library-view').exists()).toBe(true);
    });

    it('should display empty state when no documents', () => {
      store.documents = [];
      expect(wrapper.find('.empty-state').exists()).toBe(true);
    });

    it('should display documents list when documents exist', async () => {
      const mockDocs = createMockDocuments(3);
      store.documents = mockDocs;
      await flushPromises();

      const documentCards = wrapper.findAll('.document-card');
      expect(documentCards).toHaveLength(3);
    });

    it('should display document metadata correctly', async () => {
      const mockDoc = {
        id: 1,
        title: 'Test Document',
        format: 'txt',
        size: 1024,
        uploaded_at: '2025-09-30T12:00:00Z'
      };
      store.documents = [mockDoc];
      await flushPromises();

      const card = wrapper.find('.document-card');
      expect(card.text()).toContain('Test Document');
      expect(card.text()).toContain('txt');
    });
  });

  describe('Document Click Handling', () => {
    it('should navigate to reader view when document is clicked', async () => {
      const mockDoc = { id: 1, title: 'Test Doc', format: 'txt' };
      store.documents = [mockDoc];
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      await documentCard.trigger('click');

      expect(mockRouter.push).toHaveBeenCalledWith({
        name: 'reader',
        params: { id: 1 }
      });
    });

    it('should set current document in store on click', async () => {
      const mockDoc = { id: 1, title: 'Test Doc', format: 'txt' };
      store.documents = [mockDoc];
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      await documentCard.trigger('click');

      expect(store.currentDocument).toEqual(mockDoc);
    });

    it('should handle click on document with metadata', async () => {
      const mockDoc = {
        id: 1,
        title: 'Test Doc',
        format: 'epub',
        metadata: { author: 'Test Author' }
      };
      store.documents = [mockDoc];
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      await documentCard.trigger('click');

      expect(store.currentDocument.metadata).toEqual({ author: 'Test Author' });
    });

    it('should not navigate if document has no id', async () => {
      const mockDoc = { title: 'Test Doc', format: 'txt' };
      store.documents = [mockDoc];
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      await documentCard.trigger('click');

      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });

  describe('Filtering and Sorting', () => {
    it('should filter documents by format', async () => {
      const mockDocs = [
        { id: 1, title: 'Doc 1', format: 'txt' },
        { id: 2, title: 'Doc 2', format: 'epub' },
        { id: 3, title: 'Doc 3', format: 'txt' }
      ];
      store.documents = mockDocs;
      await flushPromises();

      const filterSelect = wrapper.find('select[data-test="format-filter"]');
      await filterSelect.setValue('txt');
      await flushPromises();

      const visibleCards = wrapper.findAll('.document-card:not(.hidden)');
      expect(visibleCards).toHaveLength(2);
    });

    it('should sort documents by date', async () => {
      const mockDocs = [
        { id: 1, title: 'Doc 1', uploaded_at: '2025-09-30T10:00:00Z' },
        { id: 2, title: 'Doc 2', uploaded_at: '2025-09-30T12:00:00Z' },
        { id: 3, title: 'Doc 3', uploaded_at: '2025-09-30T11:00:00Z' }
      ];
      store.documents = mockDocs;
      await flushPromises();

      const sortSelect = wrapper.find('select[data-test="sort-order"]');
      await sortSelect.setValue('date-desc');
      await flushPromises();

      const cards = wrapper.findAll('.document-card');
      const firstCard = cards[0];
      expect(firstCard.text()).toContain('Doc 2');
    });

    it('should sort documents by title', async () => {
      const mockDocs = [
        { id: 1, title: 'Zebra' },
        { id: 2, title: 'Alpha' },
        { id: 3, title: 'Bravo' }
      ];
      store.documents = mockDocs;
      await flushPromises();

      const sortSelect = wrapper.find('select[data-test="sort-order"]');
      await sortSelect.setValue('title-asc');
      await flushPromises();

      const cards = wrapper.findAll('.document-card');
      const firstCard = cards[0];
      expect(firstCard.text()).toContain('Alpha');
    });

    it('should search documents by title', async () => {
      const mockDocs = [
        { id: 1, title: 'Important Document' },
        { id: 2, title: 'Another File' },
        { id: 3, title: 'Important Report' }
      ];
      store.documents = mockDocs;
      await flushPromises();

      const searchInput = wrapper.find('input[data-test="search"]');
      await searchInput.setValue('Important');
      await flushPromises();

      const visibleCards = wrapper.findAll('.document-card:not(.hidden)');
      expect(visibleCards).toHaveLength(2);
    });
  });

  describe('Loading State', () => {
    it('should show loading spinner when loading', async () => {
      store.loading = true;
      await flushPromises();

      expect(wrapper.find('.loading-spinner').exists()).toBe(true);
    });

    it('should hide documents when loading', async () => {
      store.loading = true;
      store.documents = createMockDocuments(3);
      await flushPromises();

      expect(wrapper.find('.document-list').exists()).toBe(false);
    });

    it('should show documents after loading completes', async () => {
      store.loading = true;
      await flushPromises();

      store.loading = false;
      store.documents = createMockDocuments(3);
      await flushPromises();

      expect(wrapper.find('.document-list').exists()).toBe(true);
      expect(wrapper.findAll('.document-card')).toHaveLength(3);
    });
  });

  describe('Error Handling', () => {
    it('should display error message when error occurs', async () => {
      store.error = 'Failed to load documents';
      await flushPromises();

      expect(wrapper.find('.error-message').exists()).toBe(true);
      expect(wrapper.find('.error-message').text()).toContain('Failed to load documents');
    });

    it('should allow retry when error occurs', async () => {
      const fetchDocumentsSpy = jest.spyOn(store, 'fetchDocuments');
      store.error = 'Failed to load documents';
      await flushPromises();

      const retryButton = wrapper.find('button[data-test="retry"]');
      await retryButton.trigger('click');

      expect(fetchDocumentsSpy).toHaveBeenCalled();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA labels', () => {
      expect(wrapper.find('[role="main"]').exists()).toBe(true);
    });

    it('should have keyboard navigation support', async () => {
      const mockDocs = createMockDocuments(1);
      store.documents = mockDocs;
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      expect(documentCard.attributes('tabindex')).toBe('0');
    });

    it('should handle Enter key for document selection', async () => {
      const mockDoc = { id: 1, title: 'Test Doc', format: 'txt' };
      store.documents = [mockDoc];
      await flushPromises();

      const documentCard = wrapper.find('.document-card');
      await documentCard.trigger('keydown.enter');

      expect(mockRouter.push).toHaveBeenCalled();
    });
  });
});
