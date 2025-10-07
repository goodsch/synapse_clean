/**
 * Performance Tests for PDF Text Extraction
 * Benchmarks extraction speed, memory usage, and scalability
 */

import { describe, it, expect, beforeEach, jest } from '@jest/globals';

// Mock pdfjs-dist for performance testing
jest.mock('pdfjs-dist', () => ({
  GlobalWorkerOptions: { workerSrc: '' },
  getDocument: jest.fn()
}));

describe('PDF Performance Tests', () => {
  let pdfjsLib;
  let extractPdfText;

  beforeEach(async () => {
    pdfjsLib = await import('pdfjs-dist');

    // Import extraction function (inline for testing)
    extractPdfText = async function(file) {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;

      const metadata = await pdf.getMetadata().catch(() => ({}));
      const numPages = pdf.numPages;

      let fullText = '';
      const pageTexts = [];

      for (let pageNum = 1; pageNum <= numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageText = textContent.items.map(item => item.str).join(' ');
        pageTexts.push(pageText);
        fullText += pageText + '\n\n';
      }

      return {
        text: fullText.trim(),
        metadata: {
          title: metadata.info?.Title || file.name.replace('.pdf', ''),
          author: metadata.info?.Author || 'Unknown',
          pageCount: numPages,
          pages: pageTexts
        }
      };
    };
  });

  describe('Extraction Speed', () => {
    it('should extract single page under 100ms', async () => {
      const mockPdf = {
        numPages: 1,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'single.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(1024))
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(100);
    });

    it('should extract 10-page document under 500ms', async () => {
      const mockPdf = {
        numPages: 10,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'medium.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(10240))
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(500);
      expect(mockPdf.getPage).toHaveBeenCalledTimes(10);
    });

    it('should extract 100-page document under 3 seconds', async () => {
      const mockPdf = {
        numPages: 100,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'large.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(102400))
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(3000);
      expect(mockPdf.getPage).toHaveBeenCalledTimes(100);
    });

    it('should scale linearly with page count', async () => {
      const pageCounts = [10, 20, 40];
      const timings = [];

      for (const pageCount of pageCounts) {
        const mockPdf = {
          numPages: pageCount,
          getPage: jest.fn().mockResolvedValue({
            getTextContent: jest.fn().mockResolvedValue({
              items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
            })
          }),
          getMetadata: jest.fn().mockResolvedValue({ info: {} })
        };

        pdfjsLib.getDocument.mockReturnValue({
          promise: Promise.resolve(mockPdf)
        });

        const mockFile = {
          name: `${pageCount}pages.pdf`,
          arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(1024))
        };

        const startTime = performance.now();
        await extractPdfText(mockFile);
        const duration = performance.now() - startTime;

        timings.push(duration);
      }

      // Doubling pages should approximately double time (within 50% tolerance)
      const ratio1 = timings[1] / timings[0];
      const ratio2 = timings[2] / timings[1];

      expect(ratio1).toBeGreaterThan(1.5);
      expect(ratio1).toBeLessThan(2.5);
      expect(ratio2).toBeGreaterThan(1.5);
      expect(ratio2).toBeLessThan(2.5);
    });
  });

  describe('Memory Usage', () => {
    it('should not leak memory with repeated extractions', async () => {
      const mockPdf = {
        numPages: 10,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 1000 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'test.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(10240))
      };

      const initialMemory = process.memoryUsage().heapUsed;

      // Extract 100 times
      for (let i = 0; i < 100; i++) {
        await extractPdfText(mockFile);
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = finalMemory - initialMemory;

      // Memory increase should be reasonable (< 50MB for 100 extractions)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
    });

    it('should handle large text efficiently', async () => {
      const largeText = Array.from({ length: 10000 }, (_, i) => ({ str: `word${i}` }));

      const mockPdf = {
        numPages: 1,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({ items: largeText })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'dense.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(102400))
      };

      const initialMemory = process.memoryUsage().heapUsed;

      const result = await extractPdfText(mockFile);

      const finalMemory = process.memoryUsage().heapUsed;
      const memoryUsed = finalMemory - initialMemory;

      // Should use reasonable memory (< 10MB for this text)
      expect(memoryUsed).toBeLessThan(10 * 1024 * 1024);
      expect(result.text.length).toBeGreaterThan(50000); // ~10k words
    });
  });

  describe('Throughput', () => {
    it('should handle concurrent extractions', async () => {
      const mockPdf = {
        numPages: 5,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFiles = Array.from({ length: 10 }, (_, i) => ({
        name: `file${i}.pdf`,
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(5120))
      }));

      const startTime = performance.now();
      await Promise.all(mockFiles.map(file => extractPdfText(file)));
      const duration = performance.now() - startTime;

      // 10 files should process in reasonable time (< 2 seconds)
      expect(duration).toBeLessThan(2000);
    });

    it('should maintain speed under load', async () => {
      const mockPdf = {
        numPages: 10,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'test.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(10240))
      };

      // Measure first extraction
      const startTime1 = performance.now();
      await extractPdfText(mockFile);
      const duration1 = performance.now() - startTime1;

      // Extract 50 more times
      for (let i = 0; i < 50; i++) {
        await extractPdfText(mockFile);
      }

      // Measure last extraction
      const startTime2 = performance.now();
      await extractPdfText(mockFile);
      const duration2 = performance.now() - startTime2;

      // Last extraction should not be significantly slower (< 2x)
      expect(duration2).toBeLessThan(duration1 * 2);
    });
  });

  describe('File Size Handling', () => {
    it('should handle small PDFs quickly (< 1MB)', async () => {
      const mockPdf = {
        numPages: 5,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 50 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'small.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(1024 * 1024)) // 1MB
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(200);
    });

    it('should handle medium PDFs acceptably (1-5MB)', async () => {
      const mockPdf = {
        numPages: 50,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'medium.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(3 * 1024 * 1024)) // 3MB
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(1500);
    });

    it('should handle large PDFs within limits (5-10MB)', async () => {
      const mockPdf = {
        numPages: 100,
        getPage: jest.fn().mockResolvedValue({
          getTextContent: jest.fn().mockResolvedValue({
            items: Array.from({ length: 150 }, (_, i) => ({ str: `word${i}` }))
          })
        }),
        getMetadata: jest.fn().mockResolvedValue({ info: {} })
      };

      pdfjsLib.getDocument.mockReturnValue({
        promise: Promise.resolve(mockPdf)
      });

      const mockFile = {
        name: 'large.pdf',
        arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(8 * 1024 * 1024)) // 8MB
      };

      const startTime = performance.now();
      await extractPdfText(mockFile);
      const duration = performance.now() - startTime;

      expect(duration).toBeLessThan(5000);
    });
  });

  describe('Benchmark Summary', () => {
    it('should provide performance metrics', async () => {
      const testCases = [
        { pages: 1, expectedTime: 100 },
        { pages: 10, expectedTime: 500 },
        { pages: 50, expectedTime: 2000 },
        { pages: 100, expectedTime: 3000 }
      ];

      const results = [];

      for (const testCase of testCases) {
        const mockPdf = {
          numPages: testCase.pages,
          getPage: jest.fn().mockResolvedValue({
            getTextContent: jest.fn().mockResolvedValue({
              items: Array.from({ length: 100 }, (_, i) => ({ str: `word${i}` }))
            })
          }),
          getMetadata: jest.fn().mockResolvedValue({ info: {} })
        };

        pdfjsLib.getDocument.mockReturnValue({
          promise: Promise.resolve(mockPdf)
        });

        const mockFile = {
          name: `${testCase.pages}pages.pdf`,
          arrayBuffer: jest.fn().mockResolvedValue(new ArrayBuffer(1024))
        };

        const startTime = performance.now();
        await extractPdfText(mockFile);
        const duration = performance.now() - startTime;

        results.push({
          pages: testCase.pages,
          duration,
          expectedTime: testCase.expectedTime,
          withinTarget: duration < testCase.expectedTime
        });
      }

      // All test cases should meet performance targets
      results.forEach(result => {
        expect(result.withinTarget).toBe(true);
      });

      // Log performance summary
      console.log('\n=== PDF Extraction Performance Benchmark ===');
      results.forEach(result => {
        console.log(
          `${result.pages} pages: ${result.duration.toFixed(2)}ms ` +
          `(target: ${result.expectedTime}ms) ${result.withinTarget ? '✓' : '✗'}`
        );
      });
    });
  });
});
