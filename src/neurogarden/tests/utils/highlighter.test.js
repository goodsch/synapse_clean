import { JSDOM } from 'jsdom'
import { highlightText, extractContextWithHighlights, highlightInElement, clearHighlights } from '../../src/utils/highlighter'

// Setup JSDOM for mark.js DOM manipulation tests
const dom = new JSDOM('<!DOCTYPE html><html><body></body></html>')
global.window = dom.window
global.document = dom.window.document

describe('Highlighter Utility - Task 4', () => {

  describe('highlightText', () => {
    it('should highlight single term matches', () => {
      const text = 'This is a test document about neural networks'
      const query = 'neural'
      const result = highlightText(text, query)

      expect(result).toContain('<mark')
      expect(result).toContain('neural')
      expect(result).toContain('bg-yellow-200')
    })

    it('should highlight multiple term matches', () => {
      const text = 'Neural pathways and neural networks are important'
      const query = 'neural networks'
      const result = highlightText(text, query)

      // Should highlight both "neural" and "networks"
      expect(result.match(/<mark/g)).toHaveLength(3) // 2 "neural" + 1 "networks"
      expect(result).toContain('pathways')
    })

    it('should be case insensitive', () => {
      const text = 'NEURAL networks and Neural Pathways'
      const query = 'neural'
      const result = highlightText(text, query)

      expect(result.match(/<mark/g)).toHaveLength(2)
    })

    it('should handle special regex characters', () => {
      const text = 'Query with $pecial char$ and (parentheses)'
      const query = '$pecial'
      const result = highlightText(text, query)

      expect(result).toContain('<mark')
      expect(result).toContain('$pecial')
    })

    it('should sanitize XSS attempts', () => {
      const text = 'Safe text <script>alert("xss")</script>'
      const query = 'Safe'
      const result = highlightText(text, query)

      expect(result).not.toContain('<script>')
      expect(result).toContain('<mark')
      expect(result).toContain('Safe')
    })

    it('should return original text when query is empty', () => {
      const text = 'Some text'
      expect(highlightText(text, '')).toBe(text)
      expect(highlightText(text, null)).toBe(text)
    })

    it('should return original text when text is empty', () => {
      expect(highlightText('', 'query')).toBe('')
      expect(highlightText(null, 'query')).toBe(null)
    })
  })

  describe('extractContextWithHighlights', () => {
    it('should extract context around single match', () => {
      const text = 'This is a very long document with neural networks mentioned somewhere in the middle of the content'
      const query = 'neural'
      const result = extractContextWithHighlights(text, query, 20)

      expect(result).toContain('neural')
      expect(result).toContain('<mark')
      expect(result).toContain('...')
      // Result includes mark tags and context, so check it's shorter than full text
      expect(result.replace(/<[^>]*>/g, '').length).toBeLessThan(text.length)
    })

    it('should extract context around multiple matches', () => {
      const text = 'Neural pathways in the brain. Other content here. Neural networks are powerful. More text. Neural processing.'
      const query = 'neural'
      const result = extractContextWithHighlights(text, query, 15)

      const markCount = (result.match(/<mark/g) || []).length
      expect(markCount).toBe(3) // 3 occurrences of "neural"
      expect(result).toContain('...')
    })

    it('should merge overlapping contexts', () => {
      const text = 'Neural networks and neural pathways work together'
      const query = 'neural networks pathways'
      const result = extractContextWithHighlights(text, query, 30)

      // Should be one continuous context, not separate chunks
      const separatorCount = (result.match(/\.\.\./g) || []).length
      expect(separatorCount).toBeLessThanOrEqual(2) // At most start and end ellipsis
    })

    it('should handle text shorter than context window', () => {
      const text = 'Short neural text'
      const query = 'neural'
      const result = extractContextWithHighlights(text, query, 50)

      expect(result).toContain('neural')
      expect(result).not.toContain('...')
    })

    it('should respect context character limit', () => {
      const text = 'A'.repeat(1000) + 'neural' + 'B'.repeat(1000)
      const query = 'neural'
      const result = extractContextWithHighlights(text, query, 20)

      // Should be roughly 40 chars context + "neural" + mark tags + ellipsis
      const plainText = result.replace(/<[^>]*>/g, '')
      expect(plainText.length).toBeLessThan(100)
      expect(result).toContain('neural')
    })

    it('should handle multi-word queries with context', () => {
      const text = 'Introduction to machine learning. Neural networks are a subset. Deep learning uses neural networks.'
      const query = 'neural networks'
      const result = extractContextWithHighlights(text, query, 25)

      expect(result).toContain('neural')
      expect(result).toContain('networks')
      expect((result.match(/<mark/g) || []).length).toBeGreaterThan(0)
    })

    it('should sanitize HTML in context', () => {
      const text = 'Text with <script>alert("xss")</script> and neural networks'
      const query = 'neural'
      const result = extractContextWithHighlights(text, query, 30)

      expect(result).not.toContain('<script>')
      expect(result).toContain('neural')
    })

    it('should handle no matches by returning truncated text', () => {
      const text = 'A'.repeat(200)
      const query = 'nonexistent'
      const result = extractContextWithHighlights(text, query, 50)

      expect(result).toBe('A'.repeat(100) + '...')
    })
  })

  describe('highlightInElement', () => {
    beforeEach(() => {
      document.body.innerHTML = ''
    })

    it('should highlight matches in DOM element', () => {
      const div = document.createElement('div')
      div.textContent = 'This contains neural networks'
      document.body.appendChild(div)

      highlightInElement(div, 'neural')

      const marks = div.querySelectorAll('mark')
      expect(marks.length).toBe(1)
      expect(marks[0].textContent).toBe('neural')
      expect(marks[0].className).toContain('bg-yellow-200')
    })

    it('should clear previous highlights before adding new ones', () => {
      const div = document.createElement('div')
      div.textContent = 'Neural networks and neural pathways'
      document.body.appendChild(div)

      highlightInElement(div, 'neural')
      const firstMarkCount = div.querySelectorAll('mark').length
      expect(firstMarkCount).toBe(2)

      highlightInElement(div, 'networks')
      const secondMarkCount = div.querySelectorAll('mark').length
      expect(secondMarkCount).toBe(1) // Should only have "networks" highlighted
    })

    it('should handle empty query gracefully', () => {
      const div = document.createElement('div')
      div.textContent = 'Some text'
      document.body.appendChild(div)

      highlightInElement(div, '')
      expect(div.querySelectorAll('mark').length).toBe(0)
    })

    it('should support custom mark options', () => {
      const div = document.createElement('div')
      div.textContent = 'Custom highlighting test'
      document.body.appendChild(div)

      highlightInElement(div, 'custom', { className: 'custom-highlight' })

      const mark = div.querySelector('mark')
      expect(mark).toBeTruthy()
      expect(mark.className).toContain('custom-highlight')
    })
  })

  describe('clearHighlights', () => {
    it('should remove all mark elements', () => {
      const div = document.createElement('div')
      div.textContent = 'Text with highlighted words and more marks'
      document.body.appendChild(div)

      // Add highlights first using highlightInElement
      highlightInElement(div, 'highlighted')

      // Verify marks were added
      expect(div.querySelectorAll('mark').length).toBeGreaterThan(0)

      clearHighlights(div)

      expect(div.querySelectorAll('mark').length).toBe(0)
      expect(div.textContent).toBe('Text with highlighted words and more marks')
    })

    it('should handle element with no highlights', () => {
      const div = document.createElement('div')
      div.textContent = 'Plain text'
      document.body.appendChild(div)

      clearHighlights(div)
      expect(div.textContent).toBe('Plain text')
    })

    it('should handle null element gracefully', () => {
      expect(() => clearHighlights(null)).not.toThrow()
    })
  })

  describe('Edge Cases', () => {
    it('should handle unicode characters', () => {
      const text = 'Text with émojis 🧠 and neural networks'
      const query = 'neural'
      const result = highlightText(text, query)

      expect(result).toContain('émojis')
      expect(result).toContain('🧠')
      expect(result).toContain('<mark')
    })

    it('should handle very long queries', () => {
      const text = 'Short text'
      const query = 'a'.repeat(1000)
      const result = highlightText(text, query)

      expect(result).toBe(text) // No matches
    })

    it('should handle newlines in text', () => {
      const text = 'Line one\nNeural networks\nLine three'
      const query = 'Neural'
      const result = highlightText(text, query)

      expect(result).toContain('Neural')
      expect(result).toContain('<mark')
    })

    it('should preserve whitespace', () => {
      const text = 'Text  with   multiple    spaces'
      const query = 'multiple'
      const result = highlightText(text, query)

      expect(result).toContain('  with   ')
      expect(result).toContain('<mark')
    })
  })

  describe('Performance', () => {
    it('should handle large text efficiently', () => {
      const largeText = 'word '.repeat(10000) + 'neural ' + 'word '.repeat(10000)
      const query = 'neural'

      const start = Date.now()
      const result = extractContextWithHighlights(largeText, query, 50)
      const duration = Date.now() - start

      expect(duration).toBeLessThan(100) // Should complete in < 100ms
      expect(result).toContain('neural')
    })

    it('should handle many matches efficiently', () => {
      const text = ('neural '.repeat(100)).trim()
      const query = 'neural'

      const start = Date.now()
      const result = highlightText(text, query)
      const duration = Date.now() - start

      expect(duration).toBeLessThan(50) // Should complete in < 50ms
      expect((result.match(/<mark/g) || []).length).toBe(100)
    })
  })
})
