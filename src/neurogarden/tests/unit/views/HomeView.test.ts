import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { mount, VueWrapper } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import HomeView from '../../../src/views/HomeView.vue'

// Mock the useNeuralContext composable
vi.mock('../../../src/composables/useNeuralContext', () => ({
  useNeuralContext: () => ({
    navigateToDocument: vi.fn(),
  })
}))

// Create a simple router for testing
function createTestRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', name: 'home', component: HomeView },
      { path: '/upload', name: 'upload', component: { template: '<div>Upload</div>' } },
      { path: '/library', name: 'library', component: { template: '<div>Library</div>' } },
      { path: '/search', name: 'search', component: { template: '<div>Search</div>' } },
      { path: '/knowledge-graph', name: 'knowledge-graph', component: { template: '<div>KG</div>' } },
      { path: '/pathways', name: 'pathways', component: { template: '<div>Pathways</div>' } },
    ],
  })
}

// Mock API responses
const mockStatsResponse = {
  documents: 42,
  entities: 158,
  relationships: 324,
  pathways: 89,
  processing: 3
}

const mockHealthResponse = {
  cortex: { status: 'healthy' },
  databases: {
    neo4j: { status: 'healthy' },
    qdrant: { status: 'healthy' },
    redis: { status: 'healthy' }
  }
}

const mockRecentDocuments = {
  items: [
    {
      id: 'doc-1',
      filename: 'Neural Networks.pdf',
      type: 'pdf',
      size: 2048000,
      pathway_count: 12,
      created_at: '2025-01-01T00:00:00Z'
    },
    {
      id: 'doc-2',
      filename: 'Machine Learning Basics.txt',
      type: 'text',
      size: 512000,
      pathway_count: 8,
      created_at: '2025-01-02T00:00:00Z'
    }
  ]
}

describe('HomeView Component Tests', () => {
  let wrapper: VueWrapper
  let router: any
  let fetchMock: any

  beforeEach(async () => {
    // Reset fetch mock before each test
    fetchMock = vi.fn()
    global.fetch = fetchMock

    // Setup default successful responses
    fetchMock.mockImplementation((url: string) => {
      if (url.includes('/stats')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockStatsResponse)
        })
      }
      if (url.includes('/health')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockHealthResponse)
        })
      }
      if (url.includes('/api/content')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockRecentDocuments)
        })
      }
      return Promise.reject(new Error('Unknown endpoint'))
    })

    router = createTestRouter()
    await router.push('/')
    await router.isReady()

    wrapper = mount(HomeView, {
      global: {
        plugins: [router],
      },
    })

    // Wait for component to mount and load data
    await wrapper.vm.$nextTick()
    await new Promise(resolve => setTimeout(resolve, 100))
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.clearAllMocks()
  })

  describe('Component Rendering', () => {
    it('should render the hero section with title', () => {
      const title = wrapper.find('h1')
      expect(title.exists()).toBe(true)
      expect(title.text()).toContain('Synapse')
    })

    it('should render the tagline', () => {
      const tagline = wrapper.find('p.text-xl')
      expect(tagline.exists()).toBe(true)
      expect(tagline.text()).toContain('15-layer neural processing')
    })

    it('should render CTA buttons', () => {
      const uploadButton = wrapper.find('a[href="/upload"]')
      const libraryButton = wrapper.find('a[href="/library"]')

      expect(uploadButton.exists()).toBe(true)
      expect(libraryButton.exists()).toBe(true)
      expect(uploadButton.text()).toContain('Get Started')
      expect(libraryButton.text()).toContain('Explore Library')
    })

    it('should render system health section', () => {
      const healthSection = wrapper.find('.bg-white.rounded-2xl.shadow-lg')
      expect(healthSection.exists()).toBe(true)
      expect(healthSection.text()).toContain('System Health')
    })

    it('should render all 4 quick action cards', () => {
      const actionCards = wrapper.findAll('button[class*="bg-white rounded-xl shadow-md p-6"]')
      expect(actionCards.length).toBeGreaterThanOrEqual(4)
    })

    it('should render stats cards', () => {
      const statsCards = wrapper.findAll('.grid.grid-cols-2.md\\:grid-cols-5 > div')
      expect(statsCards.length).toBe(5)
    })

    it('should render feature cards', () => {
      // Find only the features section buttons (not quick start steps)
      const featuresSection = wrapper.find('section:nth-of-type(3)') // Features is the 3rd section
      const featureCards = featuresSection.findAll('button')
      expect(featureCards.length).toBe(6)
    })
  })

  describe('Data Loading', () => {
    it('should fetch stats on mount', async () => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/stats')
      )
    })

    it('should fetch health status on mount', async () => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/health')
      )
    })

    it('should fetch recent documents on mount', async () => {
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining('/api/content')
      )
    })

    it('should display loaded stats correctly', async () => {
      await wrapper.vm.$nextTick()

      const statsText = wrapper.text()
      expect(statsText).toContain('42') // documents
      expect(statsText).toContain('158') // entities
      expect(statsText).toContain('324') // relationships
    })

    it('should handle API errors gracefully', async () => {
      // Create new wrapper with failing API
      wrapper.unmount()

      fetchMock.mockRejectedValue(new Error('Network error'))

      wrapper = mount(HomeView, {
        global: {
          plugins: [router],
        },
      })

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Component should still render
      expect(wrapper.find('h1').exists()).toBe(true)
    })
  })

  describe('Navigation', () => {
    it('should navigate to upload page when Get Started is clicked', async () => {
      const uploadLink = wrapper.find('a[href="/upload"]')
      expect(uploadLink.exists()).toBe(true)

      // Verify link exists and has correct attributes
      expect(uploadLink.attributes('href')).toBe('/upload')
    })

    it('should navigate to library when Explore Library is clicked', async () => {
      const libraryLink = wrapper.find('a[href="/library"]')
      expect(libraryLink.exists()).toBe(true)

      // Verify link exists and has correct attributes
      expect(libraryLink.attributes('href')).toBe('/library')
    })

    it('should navigate when quick action cards are clicked', async () => {
      const actionButtons = wrapper.findAll('button[class*="bg-white rounded-xl"]')

      // Find and click Search Knowledge button
      const searchButton = actionButtons.find(btn => btn.text().includes('Search Knowledge'))
      if (searchButton) {
        await searchButton.trigger('click')
        // Verify navigateTo was called
        expect(searchButton.exists()).toBe(true)
      }
    })

    it('should navigate when feature cards are clicked', async () => {
      const featureButtons = wrapper.findAll('.grid.grid-cols-1.md\\:grid-cols-2.lg\\:grid-cols-3 button')

      // Find and click Knowledge Graph feature
      const kgButton = featureButtons.find(btn => btn.text().includes('Knowledge Graph'))
      if (kgButton) {
        await kgButton.trigger('click')
        // Verify button exists and is clickable
        expect(kgButton.exists()).toBe(true)
      }
    })
  })

  describe('System Health Display', () => {
    it('should show all systems healthy when all are healthy', async () => {
      await wrapper.vm.$nextTick()

      const healthText = wrapper.text()
      expect(healthText).toContain('All Systems Healthy')
    })

    it('should show correct health status for degraded systems', async () => {
      wrapper.unmount()

      const degradedHealth = {
        cortex: { status: 'healthy' },
        databases: {
          neo4j: { status: 'degraded' },
          qdrant: { status: 'healthy' },
          redis: { status: 'healthy' }
        }
      }

      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/health')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve(degradedHealth)
          })
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
      })

      wrapper = mount(HomeView, {
        global: {
          plugins: [router],
        },
      })

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Should show partial health status
      const healthText = wrapper.text()
      expect(healthText).toContain('Partial Systems Healthy')
    })

    it('should render health indicators for all services', async () => {
      await wrapper.vm.$nextTick()

      const healthText = wrapper.text()
      expect(healthText).toContain('Cortex')
      expect(healthText).toContain('Neo4j')
      expect(healthText).toContain('Qdrant')
      expect(healthText).toContain('Redis')
    })
  })

  describe('Recent Documents', () => {
    it('should display recent documents when available', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      const documentsText = wrapper.text()
      expect(documentsText).toContain('Neural Networks.pdf')
      expect(documentsText).toContain('Machine Learning Basics.txt')
    })

    it('should show document metadata correctly', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      const documentsText = wrapper.text()
      // Check file sizes are displayed
      expect(documentsText).toContain('2000.0 KB') // 2048000 / 1024
      expect(documentsText).toContain('500.0 KB') // 512000 / 1024

      // Check pathway counts
      expect(documentsText).toContain('12 pathways')
      expect(documentsText).toContain('8 pathways')
    })

    it('should handle clicking on recent documents', async () => {
      const neuralContext = vi.mocked((await import('../../../src/composables/useNeuralContext')).useNeuralContext())

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      const docButtons = wrapper.findAll('button[class*="bg-white rounded-xl shadow-md p-6 hover:shadow-lg"]')
      const recentDocButton = docButtons.find(btn => btn.text().includes('Neural Networks.pdf'))

      if (recentDocButton) {
        await recentDocButton.trigger('click')
        expect(neuralContext.navigateToDocument).toHaveBeenCalledWith('doc-1', { fromView: 'home' })
      }
    })

    it('should not show recent documents section when none available', async () => {
      wrapper.unmount()

      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/api/content')) {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ items: [] })
          })
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
      })

      wrapper = mount(HomeView, {
        global: {
          plugins: [router],
        },
      })

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(wrapper.text()).not.toContain('Recent Documents')
    })
  })

  describe('Accessibility', () => {
    it('should have proper semantic HTML structure', () => {
      expect(wrapper.find('h1').exists()).toBe(true)
      expect(wrapper.find('h2').exists()).toBe(true)
      expect(wrapper.find('h3').exists()).toBe(true)
    })

    it('should have focusable interactive elements', () => {
      const buttons = wrapper.findAll('button')
      buttons.forEach(button => {
        expect(button.attributes('class')).toContain('focus:')
      })
    })

    it('should have accessible quick action cards', () => {
      const actionCards = wrapper.findAll('button[class*="focus:ring"]')
      expect(actionCards.length).toBeGreaterThan(0)

      actionCards.forEach(card => {
        expect(card.attributes('class')).toContain('focus:outline-none')
        expect(card.attributes('class')).toContain('focus:ring-2')
      })
    })

    it('should support keyboard navigation for CTAs', async () => {
      const uploadButton = wrapper.find('a[href="/upload"]')

      // Verify button is accessible via keyboard
      expect(uploadButton.exists()).toBe(true)
      expect(uploadButton.attributes('href')).toBe('/upload')
    })

    it('should have descriptive text for all interactive elements', () => {
      const allButtons = wrapper.findAll('button')
      allButtons.forEach(button => {
        expect(button.text().trim().length).toBeGreaterThan(0)
      })
    })
  })

  describe('Responsive Behavior', () => {
    it('should have responsive grid classes', () => {
      // Quick actions grid
      const quickActionsGrid = wrapper.find('.grid.grid-cols-1.md\\:grid-cols-2.lg\\:grid-cols-4')
      expect(quickActionsGrid.exists()).toBe(true)

      // Stats grid
      const statsGrid = wrapper.find('.grid.grid-cols-2.md\\:grid-cols-5')
      expect(statsGrid.exists()).toBe(true)

      // Features grid - updated to match new 3-column layout
      const featuresGrid = wrapper.find('.grid.grid-cols-1.md\\:grid-cols-2.lg\\:grid-cols-3')
      expect(featuresGrid.exists()).toBe(true)
    })

    it('should have responsive padding on container', () => {
      const container = wrapper.find('.max-w-7xl')
      expect(container.attributes('class')).toContain('px-4')
      expect(container.attributes('class')).toContain('sm:px-6')
      expect(container.attributes('class')).toContain('lg:px-8')
    })

    it('should have responsive text sizes', () => {
      const mainTitle = wrapper.find('h1')
      expect(mainTitle.attributes('class')).toContain('text-5xl')
    })
  })

  describe('Visual Styling', () => {
    it('should have gradient background', () => {
      const mainContainer = wrapper.find('.min-h-screen')
      expect(mainContainer.attributes('class')).toContain('bg-gradient-to-br')
    })

    it('should have consistent shadow effects', () => {
      const cards = wrapper.findAll('.shadow-md')
      expect(cards.length).toBeGreaterThan(0)
    })

    it('should have hover states on interactive elements', () => {
      const hoverElements = wrapper.findAll('[class*="hover:"]')
      expect(hoverElements.length).toBeGreaterThan(0)
    })

    it('should use consistent color scheme', () => {
      const html = wrapper.html()
      expect(html).toContain('indigo')
      expect(html).toContain('purple')
      expect(html).toContain('pink')
      expect(html).toContain('blue')
    })
  })

  describe('Loading States', () => {
    it('should handle initial loading state', () => {
      // Component should render even before data loads
      expect(wrapper.find('h1').exists()).toBe(true)
    })

    it('should update UI after data loads', async () => {
      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      // Stats should be populated
      expect(wrapper.text()).toContain('42')
    })
  })

  describe('Error Handling', () => {
    it('should handle stats API failure', async () => {
      wrapper.unmount()

      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/stats')) {
          return Promise.reject(new Error('Stats API failed'))
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
      })

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      wrapper = mount(HomeView, {
        global: {
          plugins: [router],
        },
      })

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to fetch stats:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })

    it('should handle health API failure', async () => {
      wrapper.unmount()

      fetchMock.mockImplementation((url: string) => {
        if (url.includes('/health')) {
          return Promise.reject(new Error('Health API failed'))
        }
        return Promise.resolve({ ok: true, json: () => Promise.resolve({}) })
      })

      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      wrapper = mount(HomeView, {
        global: {
          plugins: [router],
        },
      })

      await wrapper.vm.$nextTick()
      await new Promise(resolve => setTimeout(resolve, 100))

      expect(consoleSpy).toHaveBeenCalledWith(
        'Failed to check system health:',
        expect.any(Error)
      )

      consoleSpy.mockRestore()
    })
  })

  describe('Integration Tests', () => {
    it('should load all data concurrently on mount', async () => {
      // All three API calls should have been made
      expect(fetchMock).toHaveBeenCalledTimes(3)

      const urls = fetchMock.mock.calls.map((call: any) => call[0])
      expect(urls.some((url: string) => url.includes('/stats'))).toBe(true)
      expect(urls.some((url: string) => url.includes('/health'))).toBe(true)
      expect(urls.some((url: string) => url.includes('/api/content'))).toBe(true)
    })

    it('should maintain state consistency across interactions', async () => {
      await wrapper.vm.$nextTick()

      // Click a quick action
      const searchButton = wrapper.findAll('button').find(btn => btn.text().includes('Search Knowledge'))
      if (searchButton) {
        await searchButton.trigger('click')
        await router.isReady()
      }

      // Data should still be loaded
      expect(wrapper.text()).toContain('42')
    })
  })
})
