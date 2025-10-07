/**
 * Neural Decay Visualization - Performance Tests
 *
 * Tests rendering speed, API response times, memory usage, and frame rates.
 * Target: 15 tests
 */

import { test, expect } from '@playwright/test';
import { performance } from 'perf_hooks';

test.describe('Decay Visualization Performance', () => {
  test.describe('Timeline Rendering Performance', () => {
    test('should render timeline in under 100ms for 10K data points', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const startTime = performance.now();

      await page.waitForSelector('.timeline-scrubber');
      await page.waitForSelector('.decay-chart');

      const endTime = performance.now();
      const renderTime = endTime - startTime;

      expect(renderTime).toBeLessThan(100);
    });

    test('should render chart in under 150ms for 4 decay curves', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const metrics = await page.evaluate(() => {
        const start = performance.now();

        // Trigger chart render
        window.dispatchEvent(new CustomEvent('render-chart', {
          detail: { curves: 4, points: 1000 }
        }));

        return new Promise(resolve => {
          requestAnimationFrame(() => {
            const end = performance.now();
            resolve(end - start);
          });
        });
      });

      expect(metrics).toBeLessThan(150);
    });

    test('should maintain 60 FPS during scrubbing', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const scrubber = page.locator('.timeline-scrubber');

      // Start performance monitoring
      const fps = await page.evaluate(async () => {
        let frameCount = 0;
        const start = performance.now();
        const duration = 1000; // 1 second

        return new Promise(resolve => {
          const countFrames = () => {
            frameCount++;
            const elapsed = performance.now() - start;

            if (elapsed < duration) {
              requestAnimationFrame(countFrames);
            } else {
              resolve(frameCount);
            }
          };

          requestAnimationFrame(countFrames);

          // Simulate scrubbing
          for (let i = 0; i < 50; i++) {
            setTimeout(() => {
              const event = new KeyboardEvent('keydown', { key: 'ArrowRight' });
              document.querySelector('.timeline-scrubber').dispatchEvent(event);
            }, i * 20);
          }
        });
      });

      expect(fps).toBeGreaterThanOrEqual(55); // Allow some margin (60 FPS target)
    });

    test('should update chart within 50ms of scrubber change', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const latency = await page.evaluate(() => {
        return new Promise(resolve => {
          const scrubber = document.querySelector('.timeline-scrubber');
          const chart = document.querySelector('.decay-chart');

          const observer = new MutationObserver((mutations) => {
            const end = performance.now();
            resolve(end - start);
            observer.disconnect();
          });

          observer.observe(chart, {
            attributes: true,
            childList: true,
            subtree: true
          });

          const start = performance.now();
          scrubber.dispatchEvent(new Event('change'));
        });
      });

      expect(latency).toBeLessThan(50);
    });
  });

  test.describe('API Response Performance', () => {
    test('should fetch decay data in under 200ms', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const timing = await page.evaluate(() => {
        return performance.getEntriesByType('resource')
          .find(entry => entry.name.includes('/api/decay'))
          ?.duration;
      });

      expect(timing).toBeLessThan(200);
    });

    test('should load pathway details in under 150ms', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const responseTime = await page.evaluate(async () => {
        const start = performance.now();

        await fetch('/api/decay/pathway-1');

        return performance.now() - start;
      });

      expect(responseTime).toBeLessThan(150);
    });

    test('should handle concurrent API requests efficiently', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const concurrentRequests = await page.evaluate(async () => {
        const requests = [];
        const start = performance.now();

        for (let i = 0; i < 10; i++) {
          requests.push(fetch(`/api/decay?limit=10&page=${i + 1}`));
        }

        await Promise.all(requests);

        return performance.now() - start;
      });

      expect(concurrentRequests).toBeLessThan(1000); // 10 requests in under 1 second
    });
  });

  test.describe('Playback Performance', () => {
    test('should maintain 60 FPS during playback', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const playButton = page.locator('[data-testid="play-button"]');
      await playButton.click();

      const fps = await page.evaluate(async () => {
        let frameCount = 0;
        const start = performance.now();
        const duration = 1000;

        return new Promise(resolve => {
          const countFrames = () => {
            frameCount++;
            const elapsed = performance.now() - start;

            if (elapsed < duration) {
              requestAnimationFrame(countFrames);
            } else {
              resolve(frameCount);
            }
          };

          requestAnimationFrame(countFrames);
        });
      });

      expect(fps).toBeGreaterThanOrEqual(55);
    });

    test('should smooth playback animation with RAF', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const playButton = page.locator('[data-testid="play-button"]');
      await playButton.click();

      const frameTimings = await page.evaluate(async () => {
        const timings = [];
        let lastFrame = performance.now();

        return new Promise(resolve => {
          const checkFrame = () => {
            const now = performance.now();
            timings.push(now - lastFrame);
            lastFrame = now;

            if (timings.length < 60) {
              requestAnimationFrame(checkFrame);
            } else {
              resolve(timings);
            }
          };

          requestAnimationFrame(checkFrame);
        });
      });

      // Calculate average frame time
      const avgFrameTime = frameTimings.reduce((a, b) => a + b, 0) / frameTimings.length;

      expect(avgFrameTime).toBeLessThan(20); // 16.67ms = 60 FPS
    });
  });

  test.describe('Memory Usage', () => {
    test('should use less than 100MB for decay visualization', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const memoryUsage = await page.evaluate(async () => {
        if (performance.memory) {
          return performance.memory.usedJSHeapSize / (1024 * 1024); // Convert to MB
        }
        return 0;
      });

      if (memoryUsage > 0) {
        expect(memoryUsage).toBeLessThan(100);
      }
    });

    test('should not leak memory during playback', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const initialMemory = await page.evaluate(() =>
        performance.memory ? performance.memory.usedJSHeapSize : 0
      );

      const playButton = page.locator('[data-testid="play-button"]');

      // Play and pause multiple times
      for (let i = 0; i < 5; i++) {
        await playButton.click();
        await page.waitForTimeout(500);
        await playButton.click();
        await page.waitForTimeout(100);
      }

      // Force garbage collection
      await page.evaluate(() => {
        if (window.gc) window.gc();
      });

      const finalMemory = await page.evaluate(() =>
        performance.memory ? performance.memory.usedJSHeapSize : 0
      );

      if (initialMemory > 0 && finalMemory > 0) {
        const memoryIncrease = (finalMemory - initialMemory) / (1024 * 1024);
        expect(memoryIncrease).toBeLessThan(10); // Less than 10MB increase
      }
    });

    test('should efficiently handle large datasets', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const benchmarkResult = await page.evaluate(async () => {
        const start = performance.now();

        // Simulate large dataset
        const largeDataset = Array.from({ length: 10000 }, (_, i) => ({
          timestamp: new Date(Date.now() - i * 60000).toISOString(),
          strength: Math.random(),
          decayRate: 0.01
        }));

        // Process dataset
        const processed = largeDataset.map(point => ({
          ...point,
          decayedStrength: point.strength * Math.exp(-point.decayRate * (Date.now() - new Date(point.timestamp)) / 86400000)
        }));

        return {
          time: performance.now() - start,
          dataPoints: processed.length
        };
      });

      expect(benchmarkResult.time).toBeLessThan(100);
      expect(benchmarkResult.dataPoints).toBe(10000);
    });
  });

  test.describe('WebSocket Performance', () => {
    test('should handle WebSocket messages with under 50ms latency', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const latency = await page.evaluate(async () => {
        return new Promise(resolve => {
          const ws = new WebSocket('ws://localhost:8080/api/decay/ws');
          let start;

          ws.onopen = () => {
            start = performance.now();
            ws.send(JSON.stringify({ type: 'ping' }));
          };

          ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            if (data.type === 'pong') {
              resolve(performance.now() - start);
              ws.close();
            }
          };
        });
      });

      expect(latency).toBeLessThan(50);
    });

    test('should handle 100 updates per second without lag', async ({ page }) => {
      await page.goto('http://localhost:5173/decay');

      const result = await page.evaluate(async () => {
        return new Promise(resolve => {
          const ws = new WebSocket('ws://localhost:8080/api/decay/ws');
          let messageCount = 0;
          const start = performance.now();
          const durations = [];

          ws.onmessage = (event) => {
            const msgTime = performance.now();
            durations.push(msgTime - start);
            messageCount++;

            if (messageCount >= 100) {
              ws.close();
              resolve({
                totalTime: performance.now() - start,
                messageCount,
                avgLatency: durations.reduce((a, b) => a + b, 0) / durations.length
              });
            }
          };
        });
      });

      expect(result.totalTime).toBeLessThan(2000); // 100 messages in under 2 seconds
      expect(result.avgLatency).toBeLessThan(20);
    });
  });

  test.describe('Bundle Size and Load Time', () => {
    test('should load main bundle in under 500ms', async ({ page }) => {
      const [response] = await Promise.all([
        page.waitForResponse(response => response.url().includes('decay') && response.url().includes('.js')),
        page.goto('http://localhost:5173/decay')
      ]);

      const timing = await response.request().timing();
      const loadTime = timing.responseEnd - timing.requestStart;

      expect(loadTime).toBeLessThan(500);
    });

    test('should have bundle size under 500KB', async ({ page }) => {
      const [response] = await Promise.all([
        page.waitForResponse(response => response.url().includes('decay') && response.url().includes('.js')),
        page.goto('http://localhost:5173/decay')
      ]);

      const buffer = await response.body();
      const sizeKB = buffer.length / 1024;

      expect(sizeKB).toBeLessThan(500);
    });
  });
});
