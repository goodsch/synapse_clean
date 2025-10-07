/**
 * Unit tests for content store
 * Tests state management, actions, getters, and API integration
 */

const { describe, it, expect, beforeEach } = require('@jest/globals');
const { setActivePinia, createPinia } = require('pinia');
const { useContentStore } = require('../../../src/neurogarden/src/stores/content.js');
const { createMockDocument, createMockDocuments } = require('../../utils/testHelpers.js');
const apiClient = require('../../../src/neurogarden/src/services/api.js');

// Mock the API client (use global jest, not the imported one)
jest.mock('../../../src/neurogarden/src/stores/content.js');

describe('Content Store', () => {
  let store;

  beforeEach(() => {
    setActivePinia(createPinia());
    store = useContentStore();
    jest.clearAllMocks();
  });

  describe('Initial State', () => {
    it('should have empty contents array', () => {
      expect(store.contents).toEqual([]);
    });

    it('should have null currentContent', () => {
      expect(store.currentContent).toBeNull();
    });

    it('should not be loading initially', () => {
      expect(store.loading).toBe(false);
    });

    it('should have no error initially', () => {
      expect(store.error).toBeNull();
    });

    it('should have empty search results', () => {
      expect(store.searchResults).toEqual([]);
    });

    it('should have empty processing status', () => {
      expect(store.processingStatus).toEqual({});
    });
  });

  describe('Getters', () => {
    beforeEach(() => {
      store.contents = createMockDocuments(5);
    });

    describe('contentById', () => {
      it('should find content by id', () => {
        const content = store.contentById(2);
        expect(content).toBeDefined();
        expect(content.id).toBe(2);
      });

      it('should return undefined for non-existent id', () => {
        const content = store.contentById(999);
        expect(content).toBeUndefined();
      });
    });

    describe('isProcessing', () => {
      it('should return true when content is processing', () => {
        store.processingStatus[1] = { status: 'processing' };
        expect(store.isProcessing(1)).toBe(true);
      });

      it('should return false when content is not processing', () => {
        store.processingStatus[1] = { status: 'completed' };
        expect(store.isProcessing(1)).toBe(false);
      });

      it('should return false when no status exists', () => {
        expect(store.isProcessing(999)).toBe(false);
      });
    });

    describe('processedContents', () => {
      it('should filter only processed contents', () => {
        store.contents = [
          createMockDocument({ id: 1, processing_complete: true }),
          createMockDocument({ id: 2, processing_complete: false }),
          createMockDocument({ id: 3, processing_complete: true })
        ];

        const processed = store.processedContents;
        expect(processed).toHaveLength(2);
        expect(processed.every(c => c.processing_complete)).toBe(true);
      });

      it('should return empty array when no contents processed', () => {
        store.contents = createMockDocuments(3).map(c => ({
          ...c,
          processing_complete: false
        }));

        expect(store.processedContents).toHaveLength(0);
      });
    });

    describe('recentContents', () => {
      it('should return most recent 10 contents', () => {
        store.contents = createMockDocuments(15);
        expect(store.recentContents).toHaveLength(10);
      });

      it('should sort by created_at descending', () => {
        store.contents = [
          createMockDocument({ id: 1, created_at: '2025-09-28T00:00:00Z' }),
          createMockDocument({ id: 2, created_at: '2025-09-30T00:00:00Z' }),
          createMockDocument({ id: 3, created_at: '2025-09-29T00:00:00Z' })
        ];

        const recent = store.recentContents;
        expect(recent[0].id).toBe(2);
        expect(recent[1].id).toBe(3);
        expect(recent[2].id).toBe(1);
      });
    });
  });

  describe('Actions', () => {
    describe('fetchContents', () => {
      it('should fetch contents from API', async () => {
        const mockContents = createMockDocuments(3);
        apiClient.getContentList.mockResolvedValue({
          data: { contents: mockContents, total: 3 }
        });

        await store.fetchContents();

        expect(apiClient.getContentList).toHaveBeenCalledWith(1, 20);
        expect(store.contents).toEqual(mockContents);
      });

      it('should set loading state during fetch', async () => {
        apiClient.getContentList.mockImplementation(() =>
          new Promise(resolve => setTimeout(resolve, 100))
        );

        const promise = store.fetchContents();
        expect(store.loading).toBe(true);

        await promise;
        expect(store.loading).toBe(false);
      });

      it('should handle API errors', async () => {
        const error = new Error('API Error');
        error.response = { data: { message: 'Failed to fetch' } };
        apiClient.getContentList.mockRejectedValue(error);

        await expect(store.fetchContents()).rejects.toThrow();
        expect(store.error).toBe('Failed to fetch');
      });

      it('should append contents on pagination', async () => {
        const page1 = createMockDocuments(2);
        const page2 = createMockDocuments(2).map((d, i) => ({
          ...d,
          id: i + 3
        }));

        apiClient.getContentList
          .mockResolvedValueOnce({ data: { contents: page1 } })
          .mockResolvedValueOnce({ data: { contents: page2 } });

        await store.fetchContents(1);
        await store.fetchContents(2);

        expect(store.contents).toHaveLength(4);
      });
    });

    describe('fetchContent', () => {
      it('should fetch single content by id', async () => {
        const mockContent = createMockDocument({ id: 1 });
        apiClient.getContent.mockResolvedValue({ data: mockContent });

        await store.fetchContent(1);

        expect(apiClient.getContent).toHaveBeenCalledWith(1);
        expect(store.currentContent).toEqual(mockContent);
      });

      it('should update content in array if exists', async () => {
        store.contents = createMockDocuments(3);
        const updated = createMockDocument({ id: 2, title: 'Updated' });
        apiClient.getContent.mockResolvedValue({ data: updated });

        await store.fetchContent(2);

        expect(store.contents[1].title).toBe('Updated');
      });

      it('should handle fetch errors', async () => {
        apiClient.getContent.mockRejectedValue(
          new Error('Content not found')
        );

        await expect(store.fetchContent(999)).rejects.toThrow();
        expect(store.error).toBeTruthy();
      });
    });

    describe('uploadContent', () => {
      it('should upload file and add to contents', async () => {
        const file = new File(['content'], 'test.txt');
        const mockResponse = createMockDocument({ id: 1 });
        apiClient.uploadContent.mockResolvedValue({ data: mockResponse });

        const result = await store.uploadContent(file);

        expect(apiClient.uploadContent).toHaveBeenCalledWith(file, {});
        expect(store.contents[0]).toEqual(mockResponse);
        expect(result).toEqual(mockResponse);
      });

      it('should include metadata in upload', async () => {
        const file = new File(['content'], 'test.txt');
        const metadata = { author: 'Test Author' };
        apiClient.uploadContent.mockResolvedValue({
          data: createMockDocument()
        });

        await store.uploadContent(file, metadata);

        expect(apiClient.uploadContent).toHaveBeenCalledWith(file, metadata);
      });

      it('should handle upload errors', async () => {
        const file = new File(['content'], 'test.txt');
        apiClient.uploadContent.mockRejectedValue(new Error('Upload failed'));

        await expect(store.uploadContent(file)).rejects.toThrow();
        expect(store.error).toBeTruthy();
      });
    });

    describe('searchContent', () => {
      it('should search contents with query', async () => {
        const mockResults = createMockDocuments(2);
        apiClient.searchContent.mockResolvedValue({
          data: { results: mockResults }
        });

        await store.searchContent('test query');

        expect(apiClient.searchContent).toHaveBeenCalledWith('test query', {});
        expect(store.searchResults).toEqual(mockResults);
        expect(store.searchQuery).toBe('test query');
      });

      it('should apply search filters', async () => {
        const filters = { format: 'epub', minSize: 1024 };
        apiClient.searchContent.mockResolvedValue({ data: { results: [] } });

        await store.searchContent('query', filters);

        expect(apiClient.searchContent).toHaveBeenCalledWith('query', filters);
        expect(store.filters).toEqual(filters);
      });

      it('should handle search errors', async () => {
        apiClient.searchContent.mockRejectedValue(new Error('Search failed'));

        await expect(store.searchContent('query')).rejects.toThrow();
        expect(store.error).toBe('Search failed');
      });
    });

    describe('triggerProcessing', () => {
      it('should trigger processing for content', async () => {
        const mockResponse = { status: 'processing' };
        apiClient.triggerProcessing.mockResolvedValue({
          data: mockResponse
        });

        const result = await store.triggerProcessing(1, ['layer1']);

        expect(apiClient.triggerProcessing).toHaveBeenCalledWith(1, ['layer1']);
        expect(result).toEqual(mockResponse);
      });

      it('should handle processing errors', async () => {
        apiClient.triggerProcessing.mockRejectedValue(
          new Error('Processing failed')
        );

        await expect(store.triggerProcessing(1)).rejects.toThrow();
        expect(store.error).toBe('Failed to trigger processing');
      });
    });
  });

  describe('Utility Actions', () => {
    describe('clearSearch', () => {
      it('should clear search results and query', () => {
        store.searchResults = createMockDocuments(3);
        store.searchQuery = 'test';
        store.filters = { format: 'epub' };

        store.clearSearch();

        expect(store.searchResults).toEqual([]);
        expect(store.searchQuery).toBe('');
        expect(store.filters).toEqual({});
      });
    });

    describe('setCurrentContent', () => {
      it('should set current content', () => {
        const content = createMockDocument();
        store.setCurrentContent(content);

        expect(store.currentContent).toEqual(content);
      });
    });

    describe('clearCurrentContent', () => {
      it('should clear current content', () => {
        store.currentContent = createMockDocument();
        store.clearCurrentContent();

        expect(store.currentContent).toBeNull();
      });
    });

    describe('clearError', () => {
      it('should clear error message', () => {
        store.error = 'Some error';
        store.clearError();

        expect(store.error).toBeNull();
      });
    });
  });
});
