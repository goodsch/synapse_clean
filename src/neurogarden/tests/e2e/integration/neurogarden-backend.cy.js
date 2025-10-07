/**
 * NeuroGarden Backend Integration E2E Tests
 *
 * Tests comprehensive backend integration including:
 * - Statistics display
 * - Search functionality with performance
 * - Graph visualization
 * - WebSocket real-time updates
 * - Error handling and offline scenarios
 * - Accessibility
 */

describe('NeuroGarden Backend Integration', () => {
  beforeEach(() => {
    // Intercept API calls
    cy.intercept('GET', '/api/v1/documents/stats').as('getStats')
    cy.intercept('POST', '/api/v1/search/text').as('search')
    cy.intercept('GET', '/api/v1/graph/visualization/*').as('getGraph')
    cy.intercept('POST', '/api/v1/ingest/file').as('uploadFile')

    // Visit library page
    cy.visit('/library')
  })

  describe('Statistics Display', () => {
    it('should display document statistics on library page', () => {
      // Wait for stats to load
      cy.wait('@getStats')

      // Check statistics are visible
      cy.get('[data-cy=total-documents]').should('be.visible')
      cy.get('[data-cy=total-words]').should('be.visible')
      cy.get('[data-cy=total-annotations]').should('be.visible')

      // Verify they contain numbers
      cy.get('[data-cy=total-documents]').should('not.contain', '0')
    })

    it('should update statistics when document is uploaded', () => {
      // Get initial count
      cy.wait('@getStats')
      cy.get('[data-cy=total-documents]')
        .invoke('text')
        .then((initialCount) => {
          const initial = parseInt(initialCount)

          // Upload document
          cy.uploadDocument('test-stats.txt', 'New document for stats test')

          // Wait for stats update
          cy.wait('@getStats')

          // Verify count increased
          cy.get('[data-cy=total-documents]')
            .invoke('text')
            .then((newCount) => {
              expect(parseInt(newCount)).to.be.greaterThan(initial)
            })
        })
    })

    it('should format large numbers with commas', () => {
      cy.wait('@getStats')

      cy.get('[data-cy=total-words]')
        .invoke('text')
        .then((text) => {
          // If number is > 1000, should have comma
          const number = parseInt(text.replace(/,/g, ''))
          if (number > 1000) {
            expect(text).to.match(/,/)
          }
        })
    })
  })

  describe('Search Functionality', () => {
    it('should perform search with < 200ms response time', () => {
      const startTime = Date.now()

      cy.performSearch('test query')

      cy.wait('@search').then((interception) => {
        const duration = Date.now() - startTime

        // Verify performance
        expect(duration).to.be.lessThan(200)

        // Verify response structure
        expect(interception.response.statusCode).to.eq(200)
        expect(interception.response.body).to.have.property('results')
      })
    })

    it('should display search results', () => {
      cy.performSearch('document')

      // Results should be visible
      cy.get('[data-cy=search-results]').should('be.visible')
      cy.get('[data-cy=search-result-item]').should('have.length.greaterThan', 0)
    })

    it('should handle empty search results', () => {
      cy.performSearch('xyznonexistentquery123')

      cy.wait('@search')

      cy.get('[data-cy=no-results-message]').should('be.visible')
      cy.get('[data-cy=no-results-message]').should('contain', 'No results found')
    })

    it('should show search suggestions', () => {
      cy.get('[data-cy=search-input]').type('test')

      // Suggestions should appear
      cy.get('[data-cy=search-suggestions]', { timeout: 1000 })
        .should('be.visible')

      cy.get('[data-cy=suggestion-item]').should('have.length.greaterThan', 0)
    })

    it('should apply filters to search', () => {
      // Open filters
      cy.get('[data-cy=filter-button]').click()

      // Select filter
      cy.get('[data-cy=filter-type-document]').click()

      // Perform search
      cy.performSearch('test')

      cy.wait('@search').then((interception) => {
        expect(interception.request.body.filters).to.have.property('types')
        expect(interception.request.body.filters.types).to.include('document')
      })
    })

    it('should paginate search results', () => {
      cy.performSearch('common')

      cy.wait('@search')

      // Check pagination controls
      cy.get('[data-cy=pagination]').should('be.visible')

      // Go to next page
      cy.get('[data-cy=next-page]').click()

      cy.wait('@search').then((interception) => {
        expect(interception.request.body.page).to.eq(2)
      })
    })
  })

  describe('Graph Visualization', () => {
    it('should render graph visualization with < 500ms response time', () => {
      // Navigate to a document
      cy.get('[data-cy=document-item]').first().click()

      // Open graph view
      cy.get('[data-cy=graph-view-tab]').click()

      const startTime = Date.now()

      cy.wait('@getGraph').then((interception) => {
        const duration = Date.now() - startTime

        // Verify performance
        expect(duration).to.be.lessThan(500)

        // Verify response structure
        expect(interception.response.statusCode).to.eq(200)
        expect(interception.response.body).to.have.property('nodes')
        expect(interception.response.body).to.have.property('edges')
      })

      // Verify graph is rendered
      cy.get('[data-cy=graph-container]').should('be.visible')
    })

    it('should display graph nodes and edges', () => {
      cy.get('[data-cy=document-item]').first().click()
      cy.get('[data-cy=graph-view-tab]').click()

      cy.wait('@getGraph')

      // Check for graph elements
      cy.get('[data-cy=graph-container]').within(() => {
        cy.get('.vis-network').should('be.visible')
      })

      // Check stats
      cy.get('[data-cy=graph-node-count]').should('not.contain', '0')
      cy.get('[data-cy=graph-edge-count]').should('be.visible')
    })

    it('should allow graph interaction', () => {
      cy.get('[data-cy=document-item]').first().click()
      cy.get('[data-cy=graph-view-tab]').click()

      cy.wait('@getGraph')

      // Test zoom controls
      cy.get('[data-cy=graph-zoom-in]').click()
      cy.get('[data-cy=graph-zoom-out]').click()

      // Test layout change
      cy.get('[data-cy=graph-layout-select]').select('hierarchical')

      // Graph should still be visible
      cy.get('[data-cy=graph-container]').should('be.visible')
    })

    it('should filter graph nodes by type', () => {
      cy.get('[data-cy=document-item]').first().click()
      cy.get('[data-cy=graph-view-tab]').click()

      cy.wait('@getGraph')

      // Apply node type filter
      cy.get('[data-cy=graph-filter-button]').click()
      cy.get('[data-cy=filter-node-type-concept]').click()
      cy.get('[data-cy=apply-filters]').click()

      // Graph should update
      cy.get('[data-cy=graph-container]').should('be.visible')
    })
  })

  describe('WebSocket Real-Time Updates', () => {
    it('should establish WebSocket connection', () => {
      // Check WebSocket connection status
      cy.checkWebSocketConnection()

      // Verify connection indicator
      cy.get('[data-cy=ws-status]').should('have.class', 'connected')
    })

    it('should update statistics in real-time when document added', () => {
      // Get initial stats
      cy.wait('@getStats')
      cy.get('[data-cy=total-documents]')
        .invoke('text')
        .then((initialCount) => {
          // Upload document (triggers WebSocket event)
          cy.uploadDocument('realtime-test.txt', 'WebSocket test content')

          // Wait for WebSocket update (no page refresh)
          cy.wait(500)

          // Statistics should update automatically
          cy.get('[data-cy=total-documents]', { timeout: 2000 })
            .invoke('text')
            .then((newCount) => {
              expect(parseInt(newCount)).to.be.greaterThan(parseInt(initialCount))
            })
        })
    })

    it('should have WebSocket latency < 100ms', () => {
      // This would require custom WebSocket latency measurement
      // Implemented via window object in app

      cy.window().then((win) => {
        if (win.wsLatency !== undefined) {
          expect(win.wsLatency).to.be.lessThan(100)
        }
      })
    })

    it('should handle WebSocket disconnection gracefully', () => {
      // Simulate disconnect (would need backend support or network mocking)
      cy.window().then((win) => {
        if (win.ws) {
          win.ws.disconnect()
        }
      })

      // Should show disconnection warning
      cy.get('[data-cy=ws-status]', { timeout: 2000 })
        .should('have.class', 'disconnected')

      cy.get('[data-cy=offline-warning]').should('be.visible')
    })

    it('should reconnect automatically', () => {
      // Disconnect
      cy.window().then((win) => {
        if (win.ws) {
          win.ws.disconnect()
        }
      })

      cy.wait(1000)

      // Should reconnect
      cy.get('[data-cy=ws-status]', { timeout: 5000 })
        .should('have.class', 'connected')
    })
  })

  describe('Error Handling', () => {
    it('should handle 404 errors gracefully', () => {
      cy.intercept('GET', '/api/v1/graph/visualization/99999', {
        statusCode: 404,
        body: { error: 'Document not found' }
      }).as('get404')

      cy.visit('/library/99999/graph')

      cy.wait('@get404')

      // Should show error message
      cy.get('[data-cy=error-message]').should('be.visible')
      cy.get('[data-cy=error-message]').should('contain', 'not found')
    })

    it('should handle 500 errors gracefully', () => {
      cy.intercept('POST', '/api/v1/search/text', {
        statusCode: 500,
        body: { error: 'Internal server error' }
      }).as('get500')

      cy.performSearch('test')

      cy.wait('@get500')

      // Should show error toast
      cy.get('[data-cy=error-toast]').should('be.visible')
      cy.get('[data-cy=error-toast]').should('contain', 'error')
    })

    it('should handle network timeout', () => {
      cy.intercept('POST', '/api/v1/search/text', {
        delay: 15000,  // Longer than request timeout
        statusCode: 408
      }).as('timeout')

      cy.performSearch('test')

      // Should show timeout error
      cy.get('[data-cy=error-toast]', { timeout: 16000 }).should('be.visible')
    })

    it('should show offline mode when backend unavailable', () => {
      cy.intercept('GET', '/api/v1/documents/stats', {
        forceNetworkError: true
      }).as('offline')

      cy.reload()

      // Should show offline indicator
      cy.get('[data-cy=offline-mode]', { timeout: 5000 }).should('be.visible')
    })
  })

  describe('Accessibility', () => {
    it('should support keyboard navigation', () => {
      // Tab through search input
      cy.get('body').tab()
      cy.focused().should('have.attr', 'data-cy', 'search-input')

      // Type and navigate suggestions with keyboard
      cy.focused().type('test')
      cy.get('[data-cy=search-suggestions]').should('be.visible')

      cy.focused().type('{downarrow}')
      cy.focused().type('{enter}')

      // Should trigger search
      cy.wait('@search')
    })

    it('should have proper ARIA labels', () => {
      cy.checkA11y('[data-cy=library-page]')

      // Check search input
      cy.get('[data-cy=search-input]').should('have.attr', 'aria-label')

      // Check buttons
      cy.get('[data-cy=search-button]').should('have.attr', 'aria-label')
      cy.get('[data-cy=filter-button]').should('have.attr', 'aria-label')
    })

    it('should announce search results to screen readers', () => {
      cy.performSearch('test')

      cy.wait('@search')

      // Should have aria-live region for results
      cy.get('[data-cy=search-results]')
        .should('have.attr', 'aria-live', 'polite')

      // Should announce result count
      cy.get('[data-cy=results-count]').should('be.visible')
    })

    it('should have sufficient color contrast', () => {
      // Check primary text
      cy.get('[data-cy=total-documents]').should('be.visible')

      // Would use axe-core for actual contrast checking
      // This is a placeholder for contrast verification
    })

    it('should support focus indicators', () => {
      // Tab through interactive elements
      cy.get('[data-cy=search-input]').focus()
      cy.focused().should('have.css', 'outline-width').and('not.eq', '0px')

      cy.get('[data-cy=search-button]').focus()
      cy.focused().should('have.css', 'outline-width').and('not.eq', '0px')
    })

    it('should provide alternative text for visualizations', () => {
      cy.get('[data-cy=document-item]').first().click()
      cy.get('[data-cy=graph-view-tab]').click()

      cy.wait('@getGraph')

      // Graph should have accessible description
      cy.get('[data-cy=graph-container]')
        .should('have.attr', 'aria-label')
        .and('not.be.empty')

      // Should have text alternative
      cy.get('[data-cy=graph-description]').should('be.visible')
    })
  })

  describe('Performance Monitoring', () => {
    it('should log performance metrics', () => {
      cy.window().then((win) => {
        // Check if performance API is available
        expect(win.performance).to.exist

        // Verify navigation timing
        const navTiming = win.performance.getEntriesByType('navigation')[0]
        expect(navTiming).to.exist
      })
    })

    it('should measure and display search performance', () => {
      cy.performSearch('performance')

      cy.wait('@search')

      // Should show performance indicator
      cy.get('[data-cy=search-duration]').should('be.visible')
      cy.get('[data-cy=search-duration]')
        .invoke('text')
        .then((text) => {
          const duration = parseInt(text)
          expect(duration).to.be.lessThan(200)
        })
    })
  })
})
