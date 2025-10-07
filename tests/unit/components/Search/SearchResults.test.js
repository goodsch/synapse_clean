import { describe, it, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import SearchResults from '@/components/Search/SearchResults.vue'

describe('SearchResults.vue', () => {
  const mockRouter = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/reader/:id', name: 'reader', component: { template: '<div></div>' } }]
  })

  const mockResults = [
    {
      id: '1',
      filename: 'Test Document 1',
      type: 'txt',
      size: 1024,
      created_at: '2025-01-01',
      excerpt: 'This is a test excerpt',
      relevance: 0.95,
      neural_result: { pathways: 5 }
    },
    {
      id: '2',
      filename: 'Test Document 2',
      type: 'epub',
      size: 2048,
      created_at: '2025-01-02',
      excerpt: 'Another test excerpt',
      relevance: 0.82,
      neural_result: { pathways: 3 }
    }
  ]

  it('renders results list', () => {
    const wrapper = mount(SearchResults, {
      props: { results: mockResults, query: 'test' },
      global: { plugins: [mockRouter] }
    })

    expect(wrapper.findAll('.result-item').length).toBe(2)
  })

  it('displays result metadata correctly', () => {
    const wrapper = mount(SearchResults, {
      props: { results: [mockResults[0]], query: 'test' },
      global: { plugins: [mockRouter] }
    })

    const result = wrapper.find('.result-item')
    expect(result.text()).toContain('Test Document 1')
    expect(result.text()).toContain('TXT')
    expect(result.text()).toContain('1.0 KB')
    expect(result.text()).toContain('5 pathways')
  })

  it('highlights search terms in results', () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [{
          ...mockResults[0],
          filename: 'Test document with query',
          excerpt: 'This excerpt contains test query'
        }],
        query: 'test'
      },
      global: { plugins: [mockRouter] }
    })

    const html = wrapper.html()
    expect(html).toContain('<mark')
  })

  it('shows empty state when no results', () => {
    const wrapper = mount(SearchResults, {
      props: { results: [], query: 'test', loading: false },
      global: { plugins: [mockRouter] }
    })

    expect(wrapper.find('.empty-state').exists()).toBe(true)
    expect(wrapper.text()).toContain('No results found')
  })

  it('shows loading state', () => {
    const wrapper = mount(SearchResults, {
      props: { results: [], loading: true },
      global: { plugins: [mockRouter] }
    })

    expect(wrapper.find('.loading-state').exists()).toBe(true)
    expect(wrapper.text()).toContain('Searching...')
  })

  it('navigates to reader on result click', async () => {
    const wrapper = mount(SearchResults, {
      props: { results: [mockResults[0]], query: 'test' },
      global: { plugins: [mockRouter] }
    })

    await wrapper.find('.result-item').trigger('click')
    expect(wrapper.emitted('result-click')).toBeTruthy()
  })

  it('toggles between list and grid view', async () => {
    const wrapper = mount(SearchResults, {
      props: { results: mockResults, query: 'test' },
      global: { plugins: [mockRouter] }
    })

    expect(wrapper.find('.results-list').exists()).toBe(true)

    await wrapper.findAll('.view-btn')[1].trigger('click')
    await wrapper.vm.$nextTick()

    expect(wrapper.find('.results-grid').exists()).toBe(true)
  })

  it('renders pagination controls', () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: mockResults,
        query: 'test',
        totalResults: 100,
        currentPage: 2,
        perPage: 20
      },
      global: { plugins: [mockRouter] }
    })

    expect(wrapper.find('.pagination').exists()).toBe(true)
    expect(wrapper.findAll('.page-btn').length).toBeGreaterThan(0)
  })

  it('emits page-change event', async () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: mockResults,
        query: 'test',
        totalResults: 100,
        currentPage: 1,
        perPage: 20
      },
      global: { plugins: [mockRouter] }
    })

    const nextButton = wrapper.find('button[aria-label="Next page"]')
    await nextButton.trigger('click')

    expect(wrapper.emitted('page-change')).toBeTruthy()
    expect(wrapper.emitted('page-change')[0]).toEqual([2])
  })

  it('applies correct type badge colors', () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [
          { ...mockResults[0], type: 'txt' },
          { ...mockResults[1], type: 'pdf' }
        ],
        query: 'test'
      },
      global: { plugins: [mockRouter] }
    })

    const badges = wrapper.findAll('.type-badge')
    expect(badges[0].classes()).toContain('bg-blue-100')
    expect(badges[1].classes()).toContain('bg-red-100')
  })

  it('formats file sizes correctly', () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [
          { ...mockResults[0], size: 512 },
          { ...mockResults[0], size: 1536 },
          { ...mockResults[0], size: 1048576 }
        ],
        query: 'test'
      },
      global: { plugins: [mockRouter] }
    })

    const text = wrapper.text()
    expect(text).toContain('512 B')
    expect(text).toContain('1.5 KB')
    expect(text).toContain('1.0 MB')
  })

  it('meets accessibility requirements', () => {
    const wrapper = mount(SearchResults, {
      props: { results: mockResults, query: 'test' },
      global: { plugins: [mockRouter] }
    })

    const list = wrapper.find('[role="list"]')
    expect(list.exists()).toBe(true)

    const items = wrapper.findAll('[role="listitem"]')
    items.forEach(item => {
      expect(item.attributes('tabindex')).toBe('0')
    })
  })
})
