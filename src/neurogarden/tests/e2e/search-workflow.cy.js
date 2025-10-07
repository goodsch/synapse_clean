/**
 * Search Workflow E2E Tests - TM-2
 *
 * End-to-end tests for SearchBar component with real backend
 * Tests complete user workflows including:
 * - Basic search
 * - Autocomplete
 * - Performance
 * - Accessibility
 * - Edge cases
 *
 * Total: 15 tests across 5 scenarios
 */

describe('Search Workflow E2E', () => {
  beforeEach(() => {
    // Visit library page
    cy.visit('/library')

    // Intercept search API
    cy.intercept('POST', '/api/v1/search/text').as('searchRequest')
    cy.intercept('GET', '/api/v1/analytics/popular-terms*').as('popularTerms')
    cy.intercept('GET', '/api/v1/search/suggestions*').as('suggestions')
  })

  // ==================== Scenario 1: Basic Search (3 tests) ====================

  describe('Basic Search', () => {
    it('should complete search and display results', () => {
      cy.get('[data-testid="search-input"]').type('neural processing')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      cy.get('[data-testid="search-results"]').should('be.visible')
      cy.get('[data-testid="search-result-item"]').should('have.length.at.least', 1)
    })

    it('should display result metadata correctly', () => {
      cy.get('[data-testid="search-input"]').type('neural')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Check first result has title and content
      cy.get('[data-testid="search-result-item"]').first().within(() => {
        cy.get('h3').should('exist').and('not.be.empty')
        cy.get('p').should('exist') // Excerpt
      })
    })

    it('should navigate to document on result click', () => {
      cy.get('[data-testid="search-input"]').type('test')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Click first result
      cy.get('[data-testid="search-result-item"]').first().click()

      // Should navigate to reader
      cy.url().should('include', '/reader/')
    })
  })

  // ==================== Scenario 2: Autocomplete (3 tests) ====================

  describe('Autocomplete', () => {
    it('should show suggestions after typing', () => {
      cy.get('[data-testid="search-input"]').type('neu')

      // Suggestions should appear
      cy.get('.autocomplete-dropdown', { timeout: 1000 }).should('be.visible')
      cy.get('.suggestion-item').should('have.length.at.least', 1)
    })

    it('should navigate suggestions with arrow keys', () => {
      cy.get('[data-testid="search-input"]').type('neural')

      // Wait for suggestions
      cy.get('.autocomplete-dropdown').should('be.visible')

      // Press down arrow
      cy.get('[data-testid="search-input"]').type('{downarrow}')

      // First suggestion should be highlighted
      cy.get('.suggestion-item').first().should('have.class', 'bg-gray-100')

      // Press down arrow again
      cy.get('[data-testid="search-input"]').type('{downarrow}')

      // Second suggestion should be highlighted
      cy.get('.suggestion-item').eq(1).should('have.class', 'bg-gray-100')
    })

    it('should select suggestion on Enter', () => {
      cy.get('[data-testid="search-input"]').type('neural')

      // Wait for suggestions
      cy.get('.autocomplete-dropdown').should('be.visible')

      // Navigate to first suggestion
      cy.get('[data-testid="search-input"]').type('{downarrow}')

      // Get the text of the highlighted suggestion
      cy.get('.suggestion-item.bg-gray-100').first().invoke('text').then((suggestionText) => {
        // Press Enter
        cy.get('[data-testid="search-input"]').type('{enter}')

        cy.wait('@searchRequest')

        // Input should have the suggestion text
        cy.get('[data-testid="search-input"]').should('have.value', suggestionText.trim())
      })
    })
  })

  // ==================== Scenario 3: Performance (3 tests) ====================

  describe('Performance', () => {
    it('should complete search in <500ms', () => {
      const startTime = Date.now()

      cy.get('[data-testid="search-input"]').type('performance test')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest').then((interception) => {
        const duration = Date.now() - startTime

        // Should be fast
        expect(duration).to.be.lessThan(500)

        // Verify response
        expect(interception.response.statusCode).to.eq(200)
      })
    })

    it('should display performance metrics', () => {
      cy.get('[data-testid="search-input"]').type('test')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Should show "Last search: Xms"
      cy.contains(/Last search:\s*\d+ms/).should('be.visible')
    })

    it('should show checkmark for fast searches', () => {
      cy.get('[data-testid="search-input"]').type('quick')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Should have checkmark (indicating <500ms)
      cy.contains('Last search:').parent().should('contain', '✓')
    })
  })

  // ==================== Scenario 4: Accessibility (3 tests) ====================

  describe('Accessibility', () => {
    it('should support keyboard navigation', () => {
      // Focus search input with keyboard
      cy.get('body').tab()
      cy.focused().should('have.attr', 'data-testid', 'search-input')

      // Type query
      cy.focused().type('test query')

      // Tab to search button
      cy.focused().tab()

      // Should be on search button
      cy.focused().should('have.attr', 'data-testid', 'search-button')

      // Press Enter to search
      cy.focused().type('{enter}')

      cy.wait('@searchRequest')
    })

    it('should have proper ARIA attributes', () => {
      cy.get('[data-testid="search-input"]')
        .should('have.attr', 'aria-label')
        .and('not.be.empty')

      cy.get('[data-testid="search-input"]')
        .should('have.attr', 'role', 'combobox')

      cy.get('[data-testid="search-input"]')
        .should('have.attr', 'aria-autocomplete', 'list')
    })

    it('should announce results to screen readers', () => {
      cy.get('[data-testid="search-input"]').type('accessibility')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Results container should have aria-live
      cy.get('[data-testid="search-results"]')
        .should('have.attr', 'aria-label')
        .and('include', 'Search results')
    })
  })

  // ==================== Scenario 5: Edge Cases (3 tests) ====================

  describe('Edge Cases', () => {
    it('should handle no results gracefully', () => {
      // Search for something unlikely to exist
      cy.get('[data-testid="search-input"]').type('xyznonexistentquery12345')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@searchRequest')

      // Should show empty state
      cy.contains('No results found').should('be.visible')
    })

    it('should handle API errors', () => {
      // Intercept with error response
      cy.intercept('POST', '/api/v1/search/text', {
        statusCode: 500,
        body: { error: 'Internal server error' }
      }).as('errorRequest')

      cy.get('[data-testid="search-input"]').type('error test')
      cy.get('[data-testid="search-button"]').click()

      cy.wait('@errorRequest')

      // Should show error message
      cy.get('[role="alert"]').should('be.visible')
      cy.get('[role="alert"]').should('contain', 'Search failed')
    })

    it('should handle network offline', () => {
      // Intercept with network error
      cy.intercept('POST', '/api/v1/search/text', {
        forceNetworkError: true
      }).as('offlineRequest')

      cy.get('[data-testid="search-input"]').type('offline test')
      cy.get('[data-testid="search-button"]').click()

      // Should show error after timeout
      cy.get('[role="alert"]', { timeout: 5000 }).should('be.visible')
    })
  })
})

// Cypress custom commands (add to support/commands.js if needed)
Cypress.Commands.add('tab', { prevSubject: 'optional' }, (subject) => {
  if (subject) {
    cy.wrap(subject).trigger('keydown', { key: 'Tab', code: 'Tab', keyCode: 9 })
  } else {
    cy.focused().trigger('keydown', { key: 'Tab', code: 'Tab', keyCode: 9 })
  }
})
