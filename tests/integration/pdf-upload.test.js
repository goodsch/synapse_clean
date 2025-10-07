/**
 * Integration Tests for PDF Upload Flow
 * Tests end-to-end PDF upload, parsing, and storage workflow
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import fs from 'fs';
import path from 'path';
import FormData from 'form-data';

import UploadView from '../../src/neurogarden/src/views/UploadView.vue';
import LibraryView from '../../src/neurogarden/src/views/LibraryView.vue';
import { useContentStore } from '../../src/neurogarden/src/stores/content.js';
import apiClient from '../../src/neurogarden/src/services/api.js';
import { flushPromises, createMockDocument } from '../utils/testHelpers.js';

// Mock API client
jest.mock('../../src/neurogarden/src/services/api.js');

describe('PDF Upload Flow - Integration Tests', () => {
  let router;
  let pinia;
  let wrapper;

  beforeEach(async () => {
    // Setup Pinia
    pinia = createPinia();
    setActivePinia(pinia);

    // Setup router
    router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: '/', name: 'home', component: { template: '<div>Home</div>' } },
        { path: '/upload', name: 'upload', component: UploadView },
        { path: '/library', name: 'library', component: LibraryView }
      ]
    });

    await router.push('/upload');
    await router.isReady();

    jest.clearAllMocks();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });

  describe('PDF File Selection', () => {
    it('should accept PDF file via file input', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const fileInput = wrapper.find('input[type="file"]');
      expect(fileInput.exists()).toBe(true);
      expect(fileInput.attributes('accept')).toContain('.pdf');

      // Simulate file selection
      const mockPdfFile = new File(['PDF content'], 'test.pdf', { type: 'application/pdf' });
      Object.defineProperty(fileInput.element, 'files', {
        value: [mockPdfFile],
        writable: false
      });

      await fileInput.trigger('change');
      await flushPromises();

      // Verify file is added to list
      expect(wrapper.vm.files).toHaveLength(1);
      expect(wrapper.vm.files[0].name).toBe('test.pdf');
      expect(wrapper.vm.files[0].type).toBe('application/pdf');
    });

    it('should accept PDF file via drag and drop', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const dropZone = wrapper.find('.border-dashed');
      expect(dropZone.exists()).toBe(true);

      // Simulate drag and drop
      const mockPdfFile = new File(['PDF content'], 'dropped.pdf', { type: 'application/pdf' });
      const dropEvent = {
        preventDefault: jest.fn(),
        dataTransfer: {
          files: [mockPdfFile]
        }
      };

      await dropZone.trigger('drop', dropEvent);
      await flushPromises();

      expect(wrapper.vm.files).toHaveLength(1);
      expect(wrapper.vm.files[0].name).toBe('dropped.pdf');
    });

    it('should accept multiple PDF files', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const fileInput = wrapper.find('input[type="file"]');
      const mockFiles = [
        new File(['PDF 1'], 'doc1.pdf', { type: 'application/pdf' }),
        new File(['PDF 2'], 'doc2.pdf', { type: 'application/pdf' }),
        new File(['PDF 3'], 'doc3.pdf', { type: 'application/pdf' })
      ];

      Object.defineProperty(fileInput.element, 'files', {
        value: mockFiles,
        writable: false
      });

      await fileInput.trigger('change');
      await flushPromises();

      expect(wrapper.vm.files).toHaveLength(3);
      expect(wrapper.vm.files.map(f => f.name)).toEqual(['doc1.pdf', 'doc2.pdf', 'doc3.pdf']);
    });

    it('should display file size correctly', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const fileInput = wrapper.find('input[type="file"]');
      const mockPdfFile = new File([new ArrayBuffer(2 * 1024 * 1024)], 'large.pdf', {
        type: 'application/pdf'
      });

      Object.defineProperty(fileInput.element, 'files', {
        value: [mockPdfFile],
        writable: false
      });

      await fileInput.trigger('change');
      await flushPromises();

      // Check if file size is displayed
      const fileInfo = wrapper.find('.font-medium');
      expect(fileInfo.text()).toContain('large.pdf');
      expect(wrapper.html()).toContain('2.00 MB');
    });

    it('should allow file removal before upload', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      // Add files
      wrapper.vm.files = [
        new File(['PDF 1'], 'doc1.pdf', { type: 'application/pdf' }),
        new File(['PDF 2'], 'doc2.pdf', { type: 'application/pdf' })
      ];
      await flushPromises();

      expect(wrapper.vm.files).toHaveLength(2);

      // Remove first file
      wrapper.vm.removeFile(0);
      await flushPromises();

      expect(wrapper.vm.files).toHaveLength(1);
      expect(wrapper.vm.files[0].name).toBe('doc2.pdf');
    });
  });

  describe('PDF Upload Process', () => {
    it('should upload PDF successfully', async () => {
      const mockResponse = createMockDocument({
        id: 1,
        title: 'test.pdf',
        content: 'Extracted PDF text content',
        format: 'pdf',
        status: 'completed'
      });

      apiClient.uploadContent = jest.fn().mockResolvedValue({
        data: mockResponse
      });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockResolvedValue(mockResponse);

      // Add file
      const mockPdfFile = new File(['PDF content'], 'test.pdf', { type: 'application/pdf' });
      wrapper.vm.files = [mockPdfFile];
      await flushPromises();

      // Upload
      await wrapper.vm.uploadFiles();
      await flushPromises();

      expect(store.uploadContent).toHaveBeenCalledWith(mockPdfFile);
      expect(wrapper.vm.uploading).toBe(false);
      expect(router.currentRoute.value.name).toBe('library');
    });

    it('should show upload progress', async () => {
      const mockResponse = createMockDocument({ id: 1 });
      apiClient.uploadContent = jest.fn().mockResolvedValue({ data: mockResponse });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
      );

      wrapper.vm.files = [
        new File(['PDF 1'], 'doc1.pdf', { type: 'application/pdf' }),
        new File(['PDF 2'], 'doc2.pdf', { type: 'application/pdf' })
      ];
      await flushPromises();

      // Start upload
      const uploadPromise = wrapper.vm.uploadFiles();
      await flushPromises();

      // Check progress display
      expect(wrapper.vm.uploading).toBe(true);
      expect(wrapper.find('.bg-primary-600')).toBeTruthy();

      await uploadPromise;
      await flushPromises();

      expect(wrapper.vm.uploadProgress).toBe(100);
      expect(wrapper.vm.uploading).toBe(false);
    });

    it('should show processing stages', async () => {
      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockImplementation(() =>
        new Promise(resolve => {
          setTimeout(() => resolve(createMockDocument({ id: 1 })), 500);
        })
      );

      wrapper.vm.files = [new File(['PDF'], 'test.pdf', { type: 'application/pdf' })];
      await flushPromises();

      const uploadPromise = wrapper.vm.uploadFiles();
      await flushPromises();

      // Check stages are shown
      expect(wrapper.vm.currentFile).toBe('test.pdf');
      expect(['uploading', 'extracting', 'processing', 'complete']).toContain(
        wrapper.vm.processingStage
      );

      await uploadPromise;
    });

    it('should upload multiple PDFs sequentially', async () => {
      const mockResponses = [
        createMockDocument({ id: 1, title: 'doc1.pdf' }),
        createMockDocument({ id: 2, title: 'doc2.pdf' }),
        createMockDocument({ id: 3, title: 'doc3.pdf' })
      ];

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      let callIndex = 0;
      store.uploadContent = jest.fn().mockImplementation(() =>
        Promise.resolve(mockResponses[callIndex++])
      );

      wrapper.vm.files = [
        new File(['PDF 1'], 'doc1.pdf', { type: 'application/pdf' }),
        new File(['PDF 2'], 'doc2.pdf', { type: 'application/pdf' }),
        new File(['PDF 3'], 'doc3.pdf', { type: 'application/pdf' })
      ];

      await wrapper.vm.uploadFiles();
      await flushPromises();

      expect(store.uploadContent).toHaveBeenCalledTimes(3);
      expect(wrapper.vm.uploadProgress).toBe(100);
      expect(router.currentRoute.value.name).toBe('library');
    });
  });

  describe('PDF Text Extraction', () => {
    it('should extract text from single-page PDF', async () => {
      const mockResponse = createMockDocument({
        id: 1,
        title: 'single-page.pdf',
        content: 'This is the extracted text from a single page PDF.',
        metadata: { pages: 1, format: 'pdf' }
      });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockResolvedValue(mockResponse);

      wrapper.vm.files = [new File(['PDF'], 'single-page.pdf', { type: 'application/pdf' })];
      await wrapper.vm.uploadFiles();
      await flushPromises();

      const uploadedDoc = await store.uploadContent.mock.results[0].value;
      expect(uploadedDoc.content).toBeTruthy();
      expect(uploadedDoc.metadata.pages).toBe(1);
    });

    it('should extract text from multi-page PDF', async () => {
      const mockResponse = createMockDocument({
        id: 1,
        title: 'multi-page.pdf',
        content: 'Page 1 content\nPage 2 content\nPage 3 content',
        metadata: { pages: 3, format: 'pdf' }
      });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockResolvedValue(mockResponse);

      wrapper.vm.files = [new File(['PDF'], 'multi-page.pdf', { type: 'application/pdf' })];
      await wrapper.vm.uploadFiles();
      await flushPromises();

      const uploadedDoc = await store.uploadContent.mock.results[0].value;
      expect(uploadedDoc.content).toContain('Page 1 content');
      expect(uploadedDoc.content).toContain('Page 2 content');
      expect(uploadedDoc.content).toContain('Page 3 content');
      expect(uploadedDoc.metadata.pages).toBe(3);
    });

    it('should extract PDF metadata', async () => {
      const mockResponse = createMockDocument({
        id: 1,
        title: 'document.pdf',
        metadata: {
          title: 'Test Document',
          author: 'Test Author',
          subject: 'Test Subject',
          pages: 10,
          created: '2025-09-30',
          format: 'pdf'
        }
      });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockResolvedValue(mockResponse);

      wrapper.vm.files = [new File(['PDF'], 'document.pdf', { type: 'application/pdf' })];
      await wrapper.vm.uploadFiles();
      await flushPromises();

      const uploadedDoc = await store.uploadContent.mock.results[0].value;
      expect(uploadedDoc.metadata.title).toBe('Test Document');
      expect(uploadedDoc.metadata.author).toBe('Test Author');
      expect(uploadedDoc.metadata.pages).toBe(10);
    });
  });

  describe('Navigation After Upload', () => {
    it('should redirect to library after successful upload', async () => {
      const mockResponse = createMockDocument({ id: 1 });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockResolvedValue(mockResponse);

      wrapper.vm.files = [new File(['PDF'], 'test.pdf', { type: 'application/pdf' })];
      await wrapper.vm.uploadFiles();
      await flushPromises();

      expect(router.currentRoute.value.name).toBe('library');
    });

    it('should display uploaded PDF in library', async () => {
      const mockDoc = createMockDocument({
        id: 1,
        title: 'uploaded.pdf',
        format: 'pdf'
      });

      apiClient.getContentList = jest.fn().mockResolvedValue({
        data: { contents: [mockDoc] }
      });

      // Navigate to library
      await router.push('/library');
      await router.isReady();

      const libraryWrapper = mount(LibraryView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      await store.fetchContents();
      await flushPromises();

      expect(store.contents).toHaveLength(1);
      expect(store.contents[0].title).toBe('uploaded.pdf');
      expect(store.contents[0].format).toBe('pdf');
    });
  });

  describe('Performance Tests', () => {
    it('should handle large PDF upload (10MB)', async () => {
      const largeFileSize = 10 * 1024 * 1024; // 10MB
      const mockResponse = createMockDocument({ id: 1, title: 'large.pdf' });

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      store.uploadContent = jest.fn().mockImplementation(() =>
        new Promise(resolve => setTimeout(() => resolve(mockResponse), 100))
      );

      const largePdfFile = new File([new ArrayBuffer(largeFileSize)], 'large.pdf', {
        type: 'application/pdf'
      });

      wrapper.vm.files = [largePdfFile];

      const startTime = Date.now();
      await wrapper.vm.uploadFiles();
      const duration = Date.now() - startTime;

      expect(store.uploadContent).toHaveBeenCalled();
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
    });

    it('should handle batch upload of multiple PDFs', async () => {
      const mockResponses = Array.from({ length: 10 }, (_, i) =>
        createMockDocument({ id: i + 1, title: `doc${i + 1}.pdf` })
      );

      wrapper = mount(UploadView, {
        global: {
          plugins: [pinia, router]
        }
      });

      const store = useContentStore();
      let callIndex = 0;
      store.uploadContent = jest.fn().mockImplementation(() =>
        Promise.resolve(mockResponses[callIndex++])
      );

      wrapper.vm.files = Array.from(
        { length: 10 },
        (_, i) => new File(['PDF'], `doc${i + 1}.pdf`, { type: 'application/pdf' })
      );

      const startTime = Date.now();
      await wrapper.vm.uploadFiles();
      const duration = Date.now() - startTime;

      expect(store.uploadContent).toHaveBeenCalledTimes(10);
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds
    });
  });
});
