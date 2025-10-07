import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import SearchFilters from '@/components/Search/SearchFilters.vue'

describe('SearchFilters.vue', () => {
  const mockDocumentTypes = [
    { value: 'txt', label: 'Text', count: 10 },
    { value: 'epub', label: 'EPUB', count: 5 }
  ]

  const mockTags = [
    { value: 'research', label: 'Research', count: 15 },
    { value: 'notes', label: 'Notes', count: 8 }
  ]

  beforeEach(() => {
    global.localStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn()
    }
  })

  it('renders all filter groups', () => {
    const wrapper = mount(SearchFilters, {
      props: {
        documentTypes: mockDocumentTypes,
        availableTags: mockTags
      }
    })

    expect(wrapper.text()).toContain('Document Type')
    expect(wrapper.text()).toContain('Date Range')
    expect(wrapper.text()).toContain('Tags')
    expect(wrapper.text()).toContain('Sort By')
    expect(wrapper.text()).toContain('Neural Pathways')
    expect(wrapper.text()).toContain('Processing Status')
  })

  it('renders document type checkboxes', () => {
    const wrapper = mount(SearchFilters, {
      props: { documentTypes: mockDocumentTypes }
    })

    const checkboxes = wrapper.findAll('input[type="checkbox"]')
    expect(checkboxes.length).toBeGreaterThan(0)

    expect(wrapper.text()).toContain('Text')
    expect(wrapper.text()).toContain('EPUB')
  })

  it('emits filter updates on checkbox change', async () => {
    const wrapper = mount(SearchFilters, {
      props: { documentTypes: mockDocumentTypes }
    })

    const checkbox = wrapper.find('input[value="txt"]')
    await checkbox.setValue(true)
    await flushPromises()

    expect(wrapper.emitted('update:filters')).toBeTruthy()
    const emittedFilters = wrapper.emitted('update:filters')[0][0]
    expect(emittedFilters.types).toContain('txt')
  })

  it('handles date range inputs', async () => {
    const wrapper = mount(SearchFilters)

    const fromInput = wrapper.find('#date-from')
    const toInput = wrapper.find('#date-to')

    await fromInput.setValue('2025-01-01')
    await toInput.setValue('2025-01-31')

    expect(wrapper.vm.localFilters.dateRange.from).toBe('2025-01-01')
    expect(wrapper.vm.localFilters.dateRange.to).toBe('2025-01-31')
  })

  it('clears date range', async () => {
    const wrapper = mount(SearchFilters, {
      props: {
        filters: {
          dateRange: { from: '2025-01-01', to: '2025-01-31' }
        }
      }
    })

    await wrapper.vm.$nextTick()
    const clearButton = wrapper.find('button[aria-label="Clear date range"]')
    expect(clearButton.exists()).toBe(true)

    await clearButton.trigger('click')
    expect(wrapper.vm.localFilters.dateRange).toEqual({ from: '', to: '' })
  })

  it('handles sort by selection', async () => {
    const wrapper = mount(SearchFilters)

    const select = wrapper.find('.sort-select')
    await select.setValue('date_desc')

    expect(wrapper.vm.localFilters.sortBy).toBe('date_desc')
  })

  it('shows active filter chips', async () => {
    const wrapper = mount(SearchFilters, {
      props: {
        documentTypes: mockDocumentTypes,
        availableTags: mockTags
      }
    })

    await wrapper.find('input[value="txt"]').setValue(true)
    await wrapper.find('input[value="research"]').setValue(true)
    await wrapper.vm.$nextTick()

    expect(wrapper.vm.activeFilterChips.length).toBe(2)
    expect(wrapper.findAll('.filter-chip').length).toBe(2)
  })

  it('removes individual filters via chips', async () => {
    const wrapper = mount(SearchFilters, {
      props: { documentTypes: mockDocumentTypes }
    })

    wrapper.vm.localFilters.types = ['txt', 'epub']
    await wrapper.vm.$nextTick()

    const chips = wrapper.findAll('.filter-chip')
    expect(chips.length).toBe(2)

    await chips[0].trigger('click')
    expect(wrapper.vm.localFilters.types).toHaveLength(1)
  })

  it('clears all filters', async () => {
    const wrapper = mount(SearchFilters, {
      props: {
        documentTypes: mockDocumentTypes,
        availableTags: mockTags
      }
    })

    wrapper.vm.localFilters = {
      types: ['txt'],
      tags: ['research'],
      dateRange: { from: '2025-01-01', to: '2025-01-31' },
      sortBy: 'date_desc',
      hasPathways: true,
      minPathways: 5,
      statuses: ['complete']
    }
    await wrapper.vm.$nextTick()

    const clearButton = wrapper.find('button[aria-label="Clear all filters"]')
    await clearButton.trigger('click')

    expect(wrapper.vm.localFilters.types).toEqual([])
    expect(wrapper.vm.localFilters.tags).toEqual([])
    expect(wrapper.vm.localFilters.hasPathways).toBe(false)
  })

  it('saves filters to localStorage', async () => {
    const wrapper = mount(SearchFilters)

    await wrapper.find('input[value="txt"]').setValue(true)
    await flushPromises()

    expect(global.localStorage.setItem).toHaveBeenCalledWith(
      'search_filters',
      expect.any(String)
    )
  })

  it('loads filters from localStorage', () => {
    const savedFilters = {
      types: ['txt'],
      tags: ['research']
    }
    global.localStorage.getItem.mockReturnValue(JSON.stringify(savedFilters))

    const wrapper = mount(SearchFilters)

    expect(wrapper.vm.localFilters.types).toContain('txt')
    expect(wrapper.vm.localFilters.tags).toContain('research')
  })

  it('handles neural pathways filter', async () => {
    const wrapper = mount(SearchFilters)

    const pathwaysCheckbox = wrapper.find('input[aria-label="Show only documents with neural pathways"]')
    await pathwaysCheckbox.setValue(true)

    expect(wrapper.vm.localFilters.hasPathways).toBe(true)

    // Min pathways input should now be visible
    await wrapper.vm.$nextTick()
    const minPathwaysInput = wrapper.find('#min-pathways')
    expect(minPathwaysInput.exists()).toBe(true)

    await minPathwaysInput.setValue(10)
    expect(wrapper.vm.localFilters.minPathways).toBe(10)
  })

  it('handles processing status filters', async () => {
    const wrapper = mount(SearchFilters)

    await wrapper.find('input[value="complete"]').setValue(true)
    await wrapper.find('input[value="processing"]').setValue(true)

    expect(wrapper.vm.localFilters.statuses).toContain('complete')
    expect(wrapper.vm.localFilters.statuses).toContain('processing')
  })

  it('meets accessibility requirements', () => {
    const wrapper = mount(SearchFilters, {
      props: {
        documentTypes: mockDocumentTypes,
        availableTags: mockTags
      }
    })

    const aside = wrapper.find('aside')
    expect(aside.attributes('role')).toBe('complementary')
    expect(aside.attributes('aria-label')).toBe('Search filters')

    const groups = wrapper.findAll('[role="group"]')
    groups.forEach(group => {
      expect(group.attributes('aria-label')).toBeTruthy()
    })
  })

  it('applies filters on mobile when button clicked', async () => {
    global.innerWidth = 600
    const wrapper = mount(SearchFilters)

    await wrapper.find('input[value="txt"]').setValue(true)
    const applyButton = wrapper.find('button:contains("Apply Filters")')

    if (applyButton.exists()) {
      await applyButton.trigger('click')
      expect(wrapper.emitted('update:filters')).toBeTruthy()
    }
  })
})
