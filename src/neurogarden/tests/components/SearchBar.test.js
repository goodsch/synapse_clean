const { describe, it, expect, beforeEach, afterEach } = require('@jest/globals')
const vtu = require('@vue/test-utils')
const mount = vtu.mount
const flushPromises = vtu.flushPromises
const { createPinia, setActivePinia } = require('pinia')
const { nextTick } = require('vue')

// Mock apiClient to avoid import.meta issue
jest.mock('../../src/services/api.js', () => ({
  default: {
    get: jest.fn().mockResolvedValue({ data: [] }),
    post: jest.fn().mockResolvedValue({ data: {} })
  }
}))

// Mock SearchService
jest.mock('../../src/services/search-service.js', () => {
  return jest.fn().mockImplementation(() => ({
    search: jest.fn((docs, query) => {
      return docs
        .filter(doc =>
          doc.title?.toLowerCase().includes(query.toLowerCase()) ||
          doc.content?.toLowerCase().includes(query.toLowerCase())
        )
        .map(doc => ({
          ...doc,
          score: 0.8
        }))
    })
  }))
})

const SearchBar = require('../../src/components/Search/SearchBar.vue').default
const { useSearchStore } = require('../../src/stores/search')

describe('SearchBar - Task 5: Search Suggestions with Debounce', () => {
  let wrapper
  let searchStore

  const mockDocuments = [
    { id: 1, title: 'Neural Networks Introduction', content: 'Learn about neural networks', tags: ['AI', 'ML'] },
    { id: 2, title: 'Deep Learning Guide', content: 'Advanced deep learning concepts', tags: ['AI', 'DL'] },
    { id: 3, title: 'Machine Learning Basics', content: 'Introduction to ML', tags: ['ML', 'Basics'] }
  ]

  beforeEach(() => {
    setActivePinia(createPinia())
    searchStore = useSearchStore()
    localStorage.clear()
    jest.clearAllMocks()
    jest.clearAllTimers()
    jest.useFakeTimers()
  })

  afterEach(() => {
    if (wrapper) wrapper.unmount()
    jest.useRealTimers()
  })

  describe('Debounce Functionality (Subtask 5.1)', () => {
    it('should debounce search input with 300ms delay', async () => {
      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')

      // Type rapidly
      await input.setValue('n')
      await input.setValue('ne')
      await input.setValue('neu')
      await input.setValue('neur')
      await input.setValue('neura')
      await input.setValue('neural')

      // Should not emit immediately
      expect(wrapper.emitted('results')).toBeFalsy()

      // Fast-forward 299ms - still no emission
      jest.advanceTimersByTime(299)
      await flushPromises()
      expect(wrapper.emitted('results')).toBeFalsy()

      // Fast-forward to 300ms - should emit now
      jest.advanceTimersByTime(1)
      await flushPromises()
      expect(wrapper.emitted('results')).toBeTruthy()
    })

    it('should cancel previous debounce on new input', async () => {
      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')

      // First input
      await input.setValue('neural')
      jest.advanceTimersByTime(200)

      // Second input before debounce completes
      await input.setValue('deep')
      jest.advanceTimersByTime(200)

      // Should not have emitted yet (first was cancelled)
      expect(wrapper.emitted('results')).toBeFalsy()

      // Complete second debounce
      jest.advanceTimersByTime(100)
      await flushPromises()

      // Should emit only once with 'deep' query
      const results = wrapper.emitted('results')
      expect(results).toBeTruthy()
      expect(results.length).toBe(1)
    })

    it('should debounce suggestion fetching separately', async () => {
      const fetchSuggestionsSpy = jest.spyOn(searchStore, 'fetchSuggestions')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      // Should not call immediately
      expect(fetchSuggestionsSpy).not.toHaveBeenCalled()

      // Fast-forward debounce
      jest.advanceTimersByTime(300)
      await flushPromises()

      expect(fetchSuggestionsSpy).toHaveBeenCalledWith('neural')
    })

    it('should clear suggestions when input is less than 2 characters', async () => {
      const clearSuggestionsSpy = jest.spyOn(searchStore, 'clearSuggestions')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('n')

      jest.advanceTimersByTime(300)
      await flushPromises()

      expect(clearSuggestionsSpy).toHaveBeenCalled()
    })
  })

  describe('Multi-Source Suggestion Fetching (Subtask 5.2)', () => {
    it('should fetch suggestions from Pinia store API', async () => {
      const fetchSpy = jest.spyOn(searchStore, 'fetchSuggestions')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      jest.advanceTimersByTime(300)
      await flushPromises()

      expect(fetchSpy).toHaveBeenCalledWith('neural')
    })

    it('should fallback to local fuzzy search when API returns empty', async () => {
      // Mock store to return empty suggestions
      searchStore.updateSuggestions([])
      jest.spyOn(searchStore, 'fetchSuggestions').mockResolvedValue([])

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      jest.advanceTimersByTime(300)
      await flushPromises()
      await nextTick()

      // Should have generated local suggestions from documents
      expect(searchStore.suggestions.length).toBeGreaterThan(0)
    })

    it('should extract unique suggestions from titles and tags', async () => {
      jest.spyOn(searchStore, 'fetchSuggestions').mockResolvedValue([])

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('AI')

      jest.advanceTimersByTime(300)
      await flushPromises()
      await nextTick()

      // Should extract AI tag from multiple documents
      const suggestions = searchStore.suggestions
      expect(suggestions).toContain('AI')
      // Should limit to 5 suggestions
      expect(suggestions.length).toBeLessThanOrEqual(5)
    })

    it('should handle API errors gracefully', async () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation()
      jest.spyOn(searchStore, 'fetchSuggestions').mockRejectedValue(new Error('API Error'))

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      jest.advanceTimersByTime(300)
      await flushPromises()

      expect(consoleWarnSpy).toHaveBeenCalled()
      consoleWarnSpy.mockRestore()
    })
  })

  describe('Keyboard Navigation (Subtask 5.3)', () => {
    beforeEach(async () => {
      searchStore.updateSuggestions(['Neural Networks', 'Deep Learning', 'Machine Learning'])

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')
      await input.trigger('focus')
      await nextTick()
    })

    it('should navigate suggestions with arrow down key', async () => {
      const input = wrapper.find('input[type="text"]')

      // Initial state: no selection
      expect(wrapper.vm.selectedSuggestionIndex).toBe(-1)

      // Arrow down - select first
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(0)

      // Arrow down again - select second
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(1)
    })

    it('should navigate suggestions with arrow up key', async () => {
      const input = wrapper.find('input[type="text"]')

      // Set to second item
      wrapper.vm.selectedSuggestionIndex = 1
      await nextTick()

      // Arrow up - back to first
      await input.trigger('keydown', { key: 'ArrowUp' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(0)

      // Arrow up again - wrap to last
      await input.trigger('keydown', { key: 'ArrowUp' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(2)
    })

    it('should wrap navigation at list boundaries', async () => {
      const input = wrapper.find('input[type="text"]')

      // Arrow up from initial (-1) should go to last item
      await input.trigger('keydown', { key: 'ArrowUp' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(2)

      // Arrow down from last should wrap to first
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(0)
    })

    it('should select suggestion on Enter key', async () => {
      const input = wrapper.find('input[type="text"]')

      // Navigate to first suggestion
      await input.trigger('keydown', { key: 'ArrowDown' })
      expect(wrapper.vm.selectedSuggestionIndex).toBe(0)

      // Press Enter
      await input.trigger('keydown', { key: 'Enter' })
      await nextTick()

      // Should update query to selected suggestion
      expect(wrapper.vm.localQuery).toBe('Neural Networks')
      // Should hide suggestions
      expect(wrapper.vm.showSuggestions).toBe(false)
    })

    it('should select suggestion on click', async () => {
      const suggestionItems = wrapper.findAll('.suggestion-item')
      expect(suggestionItems.length).toBeGreaterThan(0)

      await suggestionItems[1].trigger('click')
      await nextTick()

      expect(wrapper.vm.localQuery).toBe('Deep Learning')
      expect(wrapper.vm.showSuggestions).toBe(false)
    })

    it('should hide suggestions on Escape key', async () => {
      const input = wrapper.find('input[type="text"]')
      expect(wrapper.vm.showSuggestions).toBe(true)

      await input.trigger('keydown', { key: 'Escape' })
      await nextTick()

      expect(wrapper.vm.showSuggestions).toBe(false)
    })
  })

  describe('Search History Integration', () => {
    it('should add searches to recent history via store', async () => {
      const addToRecentSpy = jest.spyOn(searchStore, 'addToRecentSearches')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural networks')

      jest.advanceTimersByTime(300)
      await flushPromises()

      // Trigger search (Enter key)
      await input.trigger('keydown', { key: 'Enter' })
      await nextTick()

      expect(addToRecentSpy).toHaveBeenCalledWith('neural networks')
    })

    it('should load history from store on mount', async () => {
      const loadHistorySpy = jest.spyOn(searchStore, 'loadRecentSearches')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      expect(loadHistorySpy).toHaveBeenCalled()
    })

    it('should clear history via store', async () => {
      const clearHistorySpy = jest.spyOn(searchStore, 'clearRecentSearches')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      // Trigger clear history action
      wrapper.vm.clearHistory()

      expect(clearHistorySpy).toHaveBeenCalled()
    })
  })

  describe('Performance and Edge Cases', () => {
    it('should cancel debounce on component unmount', async () => {
      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      // Unmount before debounce completes
      wrapper.unmount()
      jest.advanceTimersByTime(300)
      await flushPromises()

      // Should not emit after unmount
      expect(wrapper.emitted('results')).toBeFalsy()
    })

    it('should handle empty documents array', async () => {
      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: []
        }
      })

      const input = wrapper.find('input[type="text"]')
      await input.setValue('neural')

      jest.advanceTimersByTime(300)
      await flushPromises()

      // Should not crash
      expect(wrapper.exists()).toBe(true)
    })

    it('should handle rapid query changes efficiently', async () => {
      const fetchSpy = jest.spyOn(searchStore, 'fetchSuggestions')

      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        }
      })

      const input = wrapper.find('input[type="text"]')

      // Rapid typing simulation
      for (let i = 0; i < 10; i++) {
        await input.setValue('query' + i)
        jest.advanceTimersByTime(50)
      }

      // Complete final debounce
      jest.advanceTimersByTime(300)
      await flushPromises()

      // Should only call once for the final value
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      expect(fetchSpy).toHaveBeenCalledWith('query9')
    })
  })

  describe('Global Keyboard Shortcuts', () => {
    it('should focus search input on Cmd/Ctrl + K', async () => {
      wrapper = mount(SearchBar, {
        props: {
          query: '',
          documents: mockDocuments
        },
        attachTo: document.body
      })

      const input = wrapper.find('input[type="text"]')

      // Trigger global shortcut
      const event = new KeyboardEvent('keydown', {
        key: 'k',
        metaKey: true
      })
      document.dispatchEvent(event)
      await nextTick()

      expect(document.activeElement).toBe(input.element)

      wrapper.unmount()
    })
  })
})
