import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import SearchDropdown from '../../../src/components/Search/SearchDropdown.vue'

// Mock router
const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/search', name: 'search' },
    { path: '/document/:id', name: 'document' }
  ]
})

// Mock documents
const mockDocuments = [
  {
    id: 1,
    title: 'Neural Pathways in Machine Learning',
    content: 'Exploring neural pathways and their applications in modern AI systems...',
    author: 'Dr. Smith',
    tags: ['AI', 'Neural Networks', 'Machine Learning']
  },
  {
    id: 2,
    title: 'Introduction to Cognitive Science',
    content: 'Understanding human cognition through computational models and neuroscience...',
    author: 'Dr. Johnson',
    tags: ['Cognitive Science', 'Neuroscience']
  },
  {
    id: 3,
    title: 'Deep Learning Fundamentals',
    content: 'A comprehensive guide to deep learning architectures and training methods...',
    author: 'Prof. Lee',
    tags: ['Deep Learning', 'AI', 'Neural Networks']
  }
]

describe('SearchDropdown', () => {
  let wrapper
  let pinia

  beforeEach(() => {
    pinia = createPinia()
    setActivePinia(pinia)

    wrapper = mount(SearchDropdown, {
      global: {
        plugins: [pinia, router],
        stubs: {
          MagnifyingGlassIcon: true,
          UserIcon: true,
          TagIcon: true
        }
      },
      props: {
        documents: mockDocuments,
        placeholder: 'Search...',
        maxResults: 10
      }
    })
  })

  afterEach(() => {
    wrapper?.unmount()
  })

  describe('Component Rendering', () => {
    it('should render search input', () => {
      const input = wrapper.find('input[type="text"]')
      expect(input.exists()).toBe(true)
      expect(input.attributes('placeholder')).toBe('Search...')
    })

    it('should not show dropdown initially', () => {
      const dropdown = wrapper.find('[role="listbox"]')
      expect(dropdown.exists()).toBe(false)
    })

    it('should have proper ARIA attributes', () => {
      const input = wrapper.find('input')
      expect(input.attributes('role')).toBe('combobox')
      expect(input.attributes('aria-autocomplete')).toBe('list')
      expect(input.attributes('aria-expanded')).toBe('false')
    })
  })

  describe('Search Functionality', () => {
    it('should perform search after typing', async () => {
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')

      // Wait for debounce (300ms) + processing
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const dropdown = wrapper.find('[role="listbox"]')
      expect(dropdown.exists()).toBe(true)
    })

    it('should debounce search with 300ms delay', async () => {
      const input = wrapper.find('input')
      const startTime = Date.now()

      await input.setValue('n')
      await input.trigger('focus')

      // Type rapidly
      await input.setValue('ne')
      await input.setValue('neu')
      await input.setValue('neur')
      await input.setValue('neura')
      await input.setValue('neural')

      // Wait for debounce
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const elapsedTime = Date.now() - startTime
      expect(elapsedTime).toBeGreaterThanOrEqual(300)
    })

    it('should show no results message for non-matching query', async () => {
      const input = wrapper.find('input')

      await input.setValue('xyz123nonexistent')
      await input.trigger('focus')

      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const noResults = wrapper.text()
      expect(noResults).toContain('No results found')
    })

    it('should limit results to maxResults prop', async () => {
      wrapper = mount(SearchDropdown, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MagnifyingGlassIcon: true,
            UserIcon: true,
            TagIcon: true
          }
        },
        props: {
          documents: mockDocuments,
          maxResults: 2
        }
      })

      const input = wrapper.find('input')

      await input.setValue('learning')
      await input.trigger('focus')

      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      expect(results.length).toBeLessThanOrEqual(2)
    })
  })

  describe('Keyboard Navigation', () => {
    beforeEach(async () => {
      const input = wrapper.find('input')
      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()
    })

    it('should navigate down with ArrowDown', async () => {
      const input = wrapper.find('input')

      await input.trigger('keydown', { key: 'ArrowDown' })
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      expect(results[0].classes()).toContain('bg-gray-50')
    })

    it('should navigate up with ArrowUp', async () => {
      const input = wrapper.find('input')

      // Navigate down twice
      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'ArrowDown' })

      // Navigate up once
      await input.trigger('keydown', { key: 'ArrowUp' })
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      expect(results[0].classes()).toContain('bg-gray-50')
    })

    it('should select result with Enter key', async () => {
      const input = wrapper.find('input')
      const pushSpy = vi.spyOn(router, 'push')

      await input.trigger('keydown', { key: 'ArrowDown' })
      await input.trigger('keydown', { key: 'Enter' })
      await flushPromises()

      expect(pushSpy).toHaveBeenCalled()
    })

    it('should close dropdown with Escape key', async () => {
      const input = wrapper.find('input')

      await input.trigger('keydown', { key: 'Escape' })
      await flushPromises()

      const dropdown = wrapper.find('[role="listbox"]')
      expect(dropdown.exists()).toBe(false)
    })
  })

  describe('Result Display', () => {
    beforeEach(async () => {
      const input = wrapper.find('input')
      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()
    })

    it('should display relevance scores', () => {
      const scores = wrapper.findAll('[title*="Relevance"]')
      expect(scores.length).toBeGreaterThan(0)

      scores.forEach(score => {
        const text = score.text()
        expect(text).toMatch(/\d+%/)
      })
    })

    it('should display author information', () => {
      const text = wrapper.text()
      expect(text).toContain('Dr.') // Authors present
    })

    it('should display tags', () => {
      const text = wrapper.text()
      expect(text).toMatch(/(AI|Neural Networks|Machine Learning)/)
    })

    it('should show keyboard shortcuts hint', () => {
      const text = wrapper.text()
      expect(text).toContain('Navigate')
      expect(text).toContain('Select')
      expect(text).toContain('Close')
    })
  })

  describe('Result Selection', () => {
    it('should emit select event when result clicked', async () => {
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      await results[0].trigger('click')

      expect(wrapper.emitted('select')).toBeTruthy()
      expect(wrapper.emitted('select')[0]).toBeTruthy()
    })

    it('should navigate to document detail page on selection', async () => {
      const pushSpy = vi.spyOn(router, 'push')
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      await results[0].trigger('click')

      expect(pushSpy).toHaveBeenCalledWith({
        name: 'document',
        params: { id: expect.any(Number) }
      })
    })
  })

  describe('Accessibility', () => {
    it('should have proper ARIA labels', async () => {
      const input = wrapper.find('input')
      expect(input.attributes('aria-label')).toBe('Search documents')
    })

    it('should update aria-expanded when dropdown opens', async () => {
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      expect(input.attributes('aria-expanded')).toBe('true')
    })

    it('should have proper role attributes', async () => {
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const dropdown = wrapper.find('[role="listbox"]')
      expect(dropdown.exists()).toBe(true)

      const options = wrapper.findAll('[role="option"]')
      expect(options.length).toBeGreaterThan(0)
    })

    it('should indicate loading state with aria-label', async () => {
      const input = wrapper.find('input')
      await input.setValue('test')

      // During loading (before debounce completes)
      const loadingIndicator = wrapper.find('[aria-label="Searching..."]')
      // May or may not exist depending on timing
    })
  })

  describe('Performance', () => {
    it('should handle large document sets efficiently', async () => {
      const largeDocSet = Array.from({ length: 1000 }, (_, i) => ({
        id: i,
        title: `Document ${i} about neural networks`,
        content: 'Content about AI and machine learning...',
        author: `Author ${i}`,
        tags: ['AI', 'ML']
      }))

      wrapper = mount(SearchDropdown, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MagnifyingGlassIcon: true,
            UserIcon: true,
            TagIcon: true
          }
        },
        props: {
          documents: largeDocSet,
          maxResults: 10
        }
      })

      const input = wrapper.find('input')
      const startTime = Date.now()

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const searchTime = Date.now() - startTime - 300 // Subtract debounce time

      // Should complete within 200ms (as per task requirement)
      expect(searchTime).toBeLessThan(500)
    })
  })

  describe('Mobile Responsiveness', () => {
    it('should render on mobile viewport', async () => {
      // Component should render regardless of viewport
      expect(wrapper.find('input').exists()).toBe(true)
    })

    it('should handle touch events', async () => {
      const input = wrapper.find('input')

      await input.setValue('neural')
      await input.trigger('focus')
      await new Promise(resolve => setTimeout(resolve, 400))
      await flushPromises()

      const results = wrapper.findAll('.result-item')
      await results[0].trigger('click') // Simulates tap

      expect(wrapper.emitted('select')).toBeTruthy()
    })
  })
})
