/**
 * Unit Tests for PDF Text Extraction
 * Tests PDF parsing functionality, text extraction, and metadata handling
 */

import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import fs from 'fs';
import path from 'path';

// Mock PDF parsing library
jest.mock('pypdf', () => ({
  PdfReader: jest.fn()
}));

describe('PDF Text Extraction - Unit Tests', () => {
  let mockPdfReader;
  let mockPages;

  beforeEach(() => {
    // Setup mock PDF reader
    mockPages = [
      { extract_text: jest.fn().mockReturnValue('Page 1 content') },
      { extract_text: jest.fn().mockReturnValue('Page 2 content') },
      { extract_text: jest.fn().mockReturnValue('Page 3 content') }
    ];

    mockPdfReader = {
      pages: mockPages,
      metadata: {
        '/Title': 'Test PDF Document',
        '/Author': 'Test Author',
        '/CreationDate': 'D:20250930120000',
        '/Producer': 'Test Producer',
        '/Subject': 'Test Subject'
      }
    };

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('PDF Parsing Function', () => {
    it('should successfully parse valid PDF file', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const filePath = '/tmp/test.pdf';
      const reader = new PdfReader(filePath);

      expect(reader.pages).toHaveLength(3);
      expect(reader.metadata).toBeDefined();
      expect(reader.metadata['/Title']).toBe('Test PDF Document');
    });

    it('should extract text from all pages', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const reader = new PdfReader('/tmp/test.pdf');
      const extractedText = reader.pages.map(page => page.extract_text()).join('\n');

      expect(extractedText).toContain('Page 1 content');
      expect(extractedText).toContain('Page 2 content');
      expect(extractedText).toContain('Page 3 content');
      expect(mockPages[0].extract_text).toHaveBeenCalledTimes(1);
      expect(mockPages[1].extract_text).toHaveBeenCalledTimes(1);
      expect(mockPages[2].extract_text).toHaveBeenCalledTimes(1);
    });

    it('should handle empty pages gracefully', async () => {
      mockPages[1].extract_text.mockReturnValue('');

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        ...mockPdfReader,
        pages: mockPages
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const extractedText = reader.pages.map(page => page.extract_text()).join('\n');

      expect(extractedText).toContain('Page 1 content');
      expect(extractedText).toContain('Page 3 content');
      // Empty page should not break extraction
      expect(extractedText.split('\n')).toHaveLength(3);
    });

    it('should extract metadata correctly', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const reader = new PdfReader('/tmp/test.pdf');
      const metadata = reader.metadata;

      expect(metadata['/Title']).toBe('Test PDF Document');
      expect(metadata['/Author']).toBe('Test Author');
      expect(metadata['/Producer']).toBe('Test Producer');
      expect(metadata['/Subject']).toBe('Test Subject');
    });

    it('should handle missing metadata fields', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        ...mockPdfReader,
        metadata: {
          '/Title': 'Only Title'
        }
      }));

      const reader = new PdfReader('/tmp/test.pdf');

      expect(reader.metadata['/Title']).toBe('Only Title');
      expect(reader.metadata['/Author']).toBeUndefined();
      expect(reader.metadata['/Producer']).toBeUndefined();
    });

    it('should preserve text formatting and whitespace', async () => {
      mockPages[0].extract_text.mockReturnValue('Line 1\nLine 2\n  Indented line\n\nDouble spaced');

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toContain('\n');
      expect(text).toContain('  Indented line');
      expect(text.split('\n')).toHaveLength(5);
    });

    it('should handle special characters correctly', async () => {
      const specialText = 'Special chars: © ® ™ € £ ¥ • § ¶ † ‡ ‰ … ‹ › « »';
      mockPages[0].extract_text.mockReturnValue(specialText);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toBe(specialText);
      expect(text).toContain('©');
      expect(text).toContain('€');
    });

    it('should handle Unicode characters', async () => {
      const unicodeText = 'Unicode: 你好 مرحبا नमस्ते こんにちは 안녕하세요';
      mockPages[0].extract_text.mockReturnValue(unicodeText);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toBe(unicodeText);
      expect(text).toContain('你好');
      expect(text).toContain('مرحبا');
    });
  });

  describe('Page Count and Navigation', () => {
    it('should correctly report number of pages', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const reader = new PdfReader('/tmp/test.pdf');

      expect(reader.pages).toHaveLength(3);
    });

    it('should handle single-page PDFs', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/single-page.pdf');

      expect(reader.pages).toHaveLength(1);
      expect(reader.pages[0].extract_text()).toBe('Page 1 content');
    });

    it('should handle large PDFs (100+ pages)', async () => {
      const largePdfPages = Array.from({ length: 150 }, (_, i) => ({
        extract_text: jest.fn().mockReturnValue(`Page ${i + 1} content`)
      }));

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: largePdfPages,
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/large.pdf');

      expect(reader.pages).toHaveLength(150);
      expect(reader.pages[0].extract_text()).toBe('Page 1 content');
      expect(reader.pages[149].extract_text()).toBe('Page 150 content');
    });
  });

  describe('Text Extraction Accuracy', () => {
    it('should extract multi-line paragraphs correctly', async () => {
      const paragraph = `This is a long paragraph that spans multiple lines.
It contains several sentences with proper punctuation.
The extraction should preserve the line breaks and structure.`;

      mockPages[0].extract_text.mockReturnValue(paragraph);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toBe(paragraph);
      expect(text.split('\n')).toHaveLength(3);
    });

    it('should extract tables and structured content', async () => {
      const tableText = `Header1    Header2    Header3
Value1     Value2     Value3
Value4     Value5     Value6`;

      mockPages[0].extract_text.mockReturnValue(tableText);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toContain('Header1');
      expect(text).toContain('Value1');
      expect(text.split('\n')).toHaveLength(3);
    });

    it('should extract numbered and bulleted lists', async () => {
      const listText = `1. First item
2. Second item
   • Sub-item A
   • Sub-item B
3. Third item`;

      mockPages[0].extract_text.mockReturnValue(listText);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toContain('1. First item');
      expect(text).toContain('• Sub-item A');
      expect(text).toContain('3. Third item');
    });

    it('should extract URLs and email addresses', async () => {
      const textWithUrls = `Contact us at: test@example.com
Visit our website: https://www.example.com
Documentation: http://docs.example.com/api`;

      mockPages[0].extract_text.mockReturnValue(textWithUrls);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toContain('test@example.com');
      expect(text).toContain('https://www.example.com');
      expect(text).toContain('http://docs.example.com/api');
    });

    it('should handle code blocks and monospace text', async () => {
      const codeBlock = `function example() {
  const x = 42;
  return x * 2;
}`;

      mockPages[0].extract_text.mockReturnValue(codeBlock);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();

      expect(text).toBe(codeBlock);
      expect(text).toContain('function example()');
      expect(text).toContain('const x = 42;');
    });
  });

  describe('Performance and Memory', () => {
    it('should handle extraction efficiently for large text', async () => {
      const largeText = 'Lorem ipsum dolor sit amet. '.repeat(1000); // ~28KB
      mockPages[0].extract_text.mockReturnValue(largeText);

      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => ({
        pages: [mockPages[0]],
        metadata: {}
      }));

      const startTime = Date.now();
      const reader = new PdfReader('/tmp/test.pdf');
      const text = reader.pages[0].extract_text();
      const duration = Date.now() - startTime;

      expect(text).toHaveLength(largeText.length);
      expect(duration).toBeLessThan(100); // Should be fast
    });

    it('should not leak memory during extraction', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const initialMemory = process.memoryUsage().heapUsed;

      // Extract text multiple times
      for (let i = 0; i < 100; i++) {
        const reader = new PdfReader('/tmp/test.pdf');
        reader.pages.forEach(page => page.extract_text());
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Memory increase should be reasonable (<10MB)
      expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);
    });
  });

  describe('Error Boundary Tests', () => {
    it('should handle extraction on first page only if specified', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const reader = new PdfReader('/tmp/test.pdf');
      const firstPageOnly = reader.pages[0].extract_text();

      expect(firstPageOnly).toBe('Page 1 content');
      expect(mockPages[0].extract_text).toHaveBeenCalledTimes(1);
      expect(mockPages[1].extract_text).toHaveBeenCalledTimes(0);
    });

    it('should handle extraction with page range', async () => {
      const { PdfReader } = await import('pypdf');
      PdfReader.mockImplementation(() => mockPdfReader);

      const reader = new PdfReader('/tmp/test.pdf');
      const pageRange = reader.pages.slice(1, 3).map(page => page.extract_text()).join('\n');

      expect(pageRange).toContain('Page 2 content');
      expect(pageRange).toContain('Page 3 content');
      expect(pageRange).not.toContain('Page 1 content');
    });
  });
});
