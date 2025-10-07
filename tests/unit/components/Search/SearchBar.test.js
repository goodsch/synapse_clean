import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import SearchBar from '@/components/Search/SearchBar.vue'

describe('SearchBar.vue', () => {
  let wrapper

  beforeEach(() => {
    // Mock localStorage
    global.localStorage = {
      getItem: vi.fn(),
      setItem: vi.fn(),
      removeItem: vi.fn()
    }
  })

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount()
    }
  })

  it('renders search input', () => {
    wrapper = mount(SearchBar)
    expect(wrapper.find('input[type="text"]').exists()).toBe(true)
  })

  it('accepts query prop', async () => {
    wrapper = mount(SearchBar, {
      props: { query: 'test query' }
    })
    await nextTick()
    expect(wrapper.find('input').element.value).toBe('test query')
  })

  it('emits search event on Enter key', async () => {
    wrapper = mount(SearchBar)
    const input = wrapper.find('input')
    await input.setValue('test search')
    await input.trigger('keydown', { key: 'Enter' })
    await flushPromises()

    expect(wrapper.emitted('search')).toBeTruthy()
    expect(wrapper.emitted('search')[0]).toEqual(['test search'])
  })

  it('emits search event on button click', async () => {
    wrapper = mount(SearchBar)
    await wrapper.find('input').setValue('test search')
    await wrapper.find('button[aria-label="Search"]').trigger('click')
    await flushPromises()

    expect(wrapper.emitted('search')).toBeTruthy()
  })

  it('clears search on clear button click', async () => {
    wrapper = mount(SearchBar, {
      props: { query: 'test' }
    })
    await nextTick()

    const clearButton = wrapper.find('button[aria-label="Clear search"]')
    expect(clearButton.exists()).toBe(true)
    await clearButton.trigger('click')

    expect(wrapper.emitted('clear')).toBeTruthy()
    expect(wrapper.emitted('update:query')).toBeTruthy()
  })

  it('shows loading indicator when loading', async () => {
    wrapper = mount(SearchBar, {
      props: { loading: true }
    })
    expect(wrapper.find('[role="status"][aria-label="Searching..."]').exists()).toBe(true)
  })

  it('debounces input for autocomplete', async () => {
    vi.useFakeTimers()
    wrapper = mount(SearchBar)

    await wrapper.find('input').setValue('te')
    expect(wrapper.vm.suggestions).toEqual([])

    vi.advanceTimersByTime(350)
    await nextTick()

    // Should have fetched suggestions
    expect(wrapper.vm.suggestions.length).toBeGreaterThan(0)

    vi.useRealTimers()
  })

  it('shows autocomplete dropdown with suggestions', async () => {
    wrapper = mount(SearchBar)
    wrapper.vm.suggestions = ['test 1', 'test 2']
    wrapper.vm.showAutocomplete = true
    await nextTick()

    expect(wrapper.find('[role="listbox"]').exists()).toBe(true)
    expect(wrapper.findAll('.suggestion-item').length).toBe(2)
  })

  it('navigates suggestions with arrow keys', async () => {
    wrapper = mount(SearchBar)
    wrapper.vm.suggestions = ['test 1', 'test 2', 'test 3']
    wrapper.vm.showAutocomplete = true
    await nextTick()

    const input = wrapper.find('input')
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.vm.selectedIndex).toBe(0)

    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.vm.selectedIndex).toBe(1)

    await input.trigger('keydown', { key: 'ArrowUp' })
    expect(wrapper.vm.selectedIndex).toBe(0)
  })

  it('loads and saves search history', async () => {
    const mockHistory = ['search 1', 'search 2']
    global.localStorage.getItem.mockReturnValue(JSON.stringify(mockHistory))

    wrapper = mount(SearchBar)
    await nextTick()

    expect(wrapper.vm.searchHistory).toEqual(mockHistory)
  })

  it('adds searches to history', async () => {
    wrapper = mount(SearchBar)
    await wrapper.find('input').setValue('new search')
    await wrapper.find('button[aria-label="Search"]').trigger('click')

    expect(global.localStorage.setItem).toHaveBeenCalledWith(
      'search_history',
      expect.stringContaining('new search')
    )
  })

  it('closes autocomplete on Escape', async () => {
    wrapper = mount(SearchBar)
    wrapper.vm.showAutocomplete = true
    await nextTick()

    await wrapper.find('input').trigger('keydown', { key: 'Escape' })
    expect(wrapper.vm.showAutocomplete).toBe(false)
  })

  it('focuses input on Cmd/Ctrl+K', async () => {
    wrapper = mount(SearchBar)
    const input = wrapper.find('input')
    const focusSpy = vi.spyOn(input.element, 'focus')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true }))
    await nextTick()

    expect(focusSpy).toHaveBeenCalled()
  })

  it('meets accessibility requirements', () => {
    wrapper = mount(SearchBar)
    const input = wrapper.find('input')

    expect(input.attributes('role')).toBe('combobox')
    expect(input.attributes('aria-autocomplete')).toBe('list')
    expect(input.attributes('aria-expanded')).toBeDefined()
  })
})
