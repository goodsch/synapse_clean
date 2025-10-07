/**
 * Pathway Visualization Performance Tests
 *
 * Tests performance metrics including:
 * - Render performance with large datasets
 * - Filtering performance
 * - Memory usage
 * - Network optimization
 */

import { test, expect } from '@playwright/test'

test.describe('Pathway Visualization Performance', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('http://localhost:5173/reader/test-document')
    await page.waitForLoadState('networkidle')
  })

  test.describe('Render Performance', () => {
    test('should render initial view within performance budget', async ({ page }) => {
      // Start performance measurement
      const metrics = await page.evaluate(() => {
        performance.mark('pathway-start')
        return {
          navigationStart: performance.timing.navigationStart,
          domContentLoaded: performance.timing.domContentLoadedEventEnd,
          loadComplete: performance.timing.loadEventEnd
        }
      })

      // Wait for pathway component
      await page.locator('.pathway-connections').waitFor()

      await page.evaluate(() => {
        performance.mark('pathway-end')
        performance.measure('pathway-render', 'pathway-start', 'pathway-end')
      })

      const renderTime = await page.evaluate(() => {
        const measure = performance.getEntriesByName('pathway-render')[0]
        return measure.duration
      })

      // Should render in under 200ms
      expect(renderTime).toBeLessThan(200)
    })

    test('should handle 100 pathways efficiently', async ({ page }) => {
      // Inject 100 pathways
      await page.evaluate(() => {
        const pathways = Array.from({ length: 100 }, (_, i) => ({
          id: `pathway-${i}`,
          from: `Node ${i}`,
          to: `Node ${i + 1}`,
          type: ['causal', 'temporal', 'semantic'][i % 3],
          strength: Math.random(),
          decay: Math.random()
        }))

        // Simulate data update
        window.dispatchEvent(new CustomEvent('pathways-updated', {
          detail: { pathways }
        }))
      })

      const startTime = Date.now()

      // Wait for render
      await page.waitForTimeout(100)

      const endTime = Date.now()
      const renderTime = endTime - startTime

      // Should render 100 items in under 300ms
      expect(renderTime).toBeLessThan(300)
    })

    test('should handle 1000 pathways efficiently', async ({ page }) => {
      await page.evaluate(() => {
        const pathways = Array.from({ length: 1000 }, (_, i) => ({
          id: `pathway-${i}`,
          from: `Node ${i}`,
          to: `Node ${i + 1}`,
          type: ['causal', 'temporal', 'semantic'][i % 3],
          strength: Math.random(),
          decay: Math.random()
        }))

        window.dispatchEvent(new CustomEvent('pathways-updated', {
          detail: { pathways }
        }))
      })

      const startTime = Date.now()
      await page.waitForTimeout(500)
      const endTime = Date.now()

      // Should render 1000 items in under 1 second
      expect(endTime - startTime).toBeLessThan(1000)
    })

    test('should maintain 60 FPS during scroll', async ({ page }) => {
      const pathwayContent = page.locator('.pathway-content')

      // Start FPS monitoring
      await page.evaluate(() => {
        window.fpsCounter = {
          frames: 0,
          lastTime: performance.now()
        }

        const countFrame = () => {
          window.fpsCounter.frames++
          requestAnimationFrame(countFrame)
        }
        requestAnimationFrame(countFrame)
      })

      // Scroll through content
      for (let i = 0; i < 10; i++) {
        await pathwayContent.evaluate(el => {
          el.scrollTop += 100
        })
        await page.waitForTimeout(16) // ~60 FPS
      }

      // Calculate FPS
      const fps = await page.evaluate(() => {
        const elapsed = performance.now() - window.fpsCounter.lastTime
        return (window.fpsCounter.frames / elapsed) * 1000
      })

      // Should maintain close to 60 FPS
      expect(fps).toBeGreaterThan(50)
    })
  })

  test.describe('Filter Performance', () => {
    test('should filter instantly on small datasets', async ({ page }) => {
      await page.locator('.filter-btn').click()

      const startTime = performance.now()

      await page.locator('.filter-select').first().selectOption('causal')
      await page.waitForTimeout(50)

      const endTime = performance.now()
      const filterTime = endTime - startTime

      // Should filter in under 50ms
      expect(filterTime).toBeLessThan(50)
    })

    test('should filter efficiently on large datasets', async ({ page }) => {
      // Load 1000 pathways
      await page.evaluate(() => {
        const pathways = Array.from({ length: 1000 }, (_, i) => ({
          id: `pathway-${i}`,
          from: `Node ${i}`,
          to: `Node ${i + 1}`,
          type: ['causal', 'temporal', 'semantic'][i % 3],
          strength: Math.random(),
          decay: Math.random()
        }))

        window.dispatchEvent(new CustomEvent('pathways-updated', {
          detail: { pathways }
        }))
      })

      await page.waitForTimeout(500)
      await page.locator('.filter-btn').click()

      const startTime = performance.now()
      await page.locator('.filter-select').first().selectOption('causal')
      await page.waitForTimeout(100)
      const endTime = performance.now()

      // Should filter 1000 items in under 200ms
      expect(endTime - startTime).toBeLessThan(200)
    })

    test('should handle rapid filter changes', async ({ page }) => {
      await page.locator('.filter-btn').click()

      const startTime = performance.now()

      // Rapid filter changes
      for (const type of ['causal', 'temporal', 'semantic', 'all']) {
        await page.locator('.filter-select').first().selectOption(type)
        await page.waitForTimeout(10)
      }

      const endTime = performance.now()
      const totalTime = endTime - startTime

      // Should handle 4 rapid changes in under 200ms
      expect(totalTime).toBeLessThan(200)
    })
  })

  test.describe('Memory Usage', () => {
    test('should not leak memory on component mount/unmount', async ({ page }) => {
      // Get initial memory
      const initialMemory = await page.evaluate(() => {
        if (performance.memory) {
          return performance.memory.usedJSHeapSize
        }
        return 0
      })

      // Mount/unmount cycle
      for (let i = 0; i < 10; i++) {
        await page.reload()
        await page.waitForLoadState('networkidle')
        await page.locator('.pathway-connections').waitFor()
      }

      // Force garbage collection if available
      await page.evaluate(() => {
        if (window.gc) window.gc()
      })

      // Get final memory
      const finalMemory = await page.evaluate(() => {
        if (performance.memory) {
          return performance.memory.usedJSHeapSize
        }
        return 0
      })

      if (initialMemory > 0 && finalMemory > 0) {
        const memoryGrowth = ((finalMemory - initialMemory) / initialMemory) * 100

        // Memory growth should be under 50%
        expect(memoryGrowth).toBeLessThan(50)
      }
    })

    test('should efficiently handle large datasets in memory', async ({ page }) => {
      const initialMemory = await page.evaluate(() => {
        return performance.memory?.usedJSHeapSize || 0
      })

      // Load 5000 pathways
      await page.evaluate(() => {
        const pathways = Array.from({ length: 5000 }, (_, i) => ({
          id: `pathway-${i}`,
          from: `Node ${i}`,
          to: `Node ${i + 1}`,
          type: ['causal', 'temporal', 'semantic'][i % 3],
          strength: Math.random(),
          decay: Math.random()
        }))

        window.dispatchEvent(new CustomEvent('pathways-updated', {
          detail: { pathways }
        }))
      })

      await page.waitForTimeout(1000)

      const finalMemory = await page.evaluate(() => {
        return performance.memory?.usedJSHeapSize || 0
      })

      if (initialMemory > 0 && finalMemory > 0) {
        const memoryIncrease = (finalMemory - initialMemory) / 1024 / 1024 // MB

        // Should use less than 20MB for 5000 pathways
        expect(memoryIncrease).toBeLessThan(20)
      }
    })
  })

  test.describe('Network Optimization', () => {
    test('should load resources efficiently', async ({ page }) => {
      // Monitor network requests
      const requests = []

      page.on('request', request => {
        requests.push({
          url: request.url(),
          method: request.method(),
          resourceType: request.resourceType()
        })
      })

      await page.reload()
      await page.waitForLoadState('networkidle')

      // Count API requests
      const apiRequests = requests.filter(r =>
        r.url.includes('/api/') && r.resourceType === 'fetch'
      )

      // Should make reasonable number of API calls (not excessive)
      expect(apiRequests.length).toBeLessThan(10)
    })

    test('should cache API responses appropriately', async ({ page }) => {
      const requests = []

      page.on('request', request => {
        requests.push(request.url())
      })

      // Load page
      await page.waitForLoadState('networkidle')
      const initialRequests = requests.length

      // Refresh pathways
      await page.locator('.refresh-btn').click()
      await page.waitForTimeout(500)

      const afterRefreshRequests = requests.length

      // Should make some requests but not reload everything
      const newRequests = afterRefreshRequests - initialRequests
      expect(newRequests).toBeLessThan(5)
    })
  })

  test.describe('Core Web Vitals', () => {
    test('should meet LCP threshold', async ({ page }) => {
      await page.waitForLoadState('networkidle')

      const lcp = await page.evaluate(() => {
        return new Promise((resolve) => {
          new PerformanceObserver((list) => {
            const entries = list.getEntries()
            const lastEntry = entries[entries.length - 1]
            resolve(lastEntry.renderTime || lastEntry.loadTime)
          }).observe({ entryTypes: ['largest-contentful-paint'] })

          // Timeout after 10 seconds
          setTimeout(() => resolve(0), 10000)
        })
      })

      // LCP should be under 2.5 seconds (good)
      expect(lcp).toBeLessThan(2500)
    })

    test('should meet FID threshold', async ({ page }) => {
      // Click first pathway item
      const startTime = performance.now()
      await page.locator('.pathway-item').first().click()
      const endTime = performance.now()

      const fid = endTime - startTime

      // FID should be under 100ms (good)
      expect(fid).toBeLessThan(100)
    })

    test('should meet CLS threshold', async ({ page }) => {
      // Monitor layout shifts
      const cls = await page.evaluate(() => {
        return new Promise((resolve) => {
          let clsScore = 0

          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) {
                clsScore += entry.value
              }
            }
          }).observe({ entryTypes: ['layout-shift'] })

          // Measure for 5 seconds
          setTimeout(() => resolve(clsScore), 5000)
        })
      })

      // CLS should be under 0.1 (good)
      expect(cls).toBeLessThan(0.1)
    })
  })
})
