// Cypress E2E Support File
import '@testing-library/cypress/add-commands'

// Custom commands for NeuroGarden testing

// Login command (if authentication is needed)
Cypress.Commands.add('login', (username = 'testuser', password = 'testpass') => {
  cy.visit('/login')
  cy.get('[data-cy=username]').type(username)
  cy.get('[data-cy=password]').type(password)
  cy.get('[data-cy=login-button]').click()
  cy.url().should('not.include', '/login')
})

// Wait for API call
Cypress.Commands.add('waitForApi', (alias, timeout = 5000) => {
  cy.wait(alias, { timeout })
})

// Check accessibility
Cypress.Commands.add('checkA11y', (context = null, options = {}) => {
  const defaultOptions = {
    runOnly: {
      type: 'tag',
      values: ['wcag2a', 'wcag2aa']
    }
  }
  const mergedOptions = { ...defaultOptions, ...options }

  if (context) {
    cy.get(context).should('be.visible')
  }

  // Check for basic accessibility issues
  if (context) {
    cy.get(context).within(() => {
      // Check for alt text on images
      cy.get('img').each(($img) => {
        cy.wrap($img).should('have.attr', 'alt')
      })

      // Check for aria-labels on interactive elements
      cy.get('button, a, input, select').each(($el) => {
        const hasAriaLabel = $el.attr('aria-label')
        const hasText = $el.text().trim().length > 0
        const hasTitle = $el.attr('title')

        expect(hasAriaLabel || hasText || hasTitle).to.be.true
      })
    })
  }
})

// Upload document
Cypress.Commands.add('uploadDocument', (filename, content = 'Test content') => {
  cy.intercept('POST', '/api/v1/ingest/file').as('uploadDocument')

  cy.get('[data-cy=upload-button]').click()
  cy.get('[data-cy=file-input]').attachFile({
    fileContent: content,
    fileName: filename,
    mimeType: 'text/plain'
  })
  cy.get('[data-cy=submit-upload]').click()

  cy.wait('@uploadDocument')
})

// Perform search
Cypress.Commands.add('performSearch', (query, options = {}) => {
  const { timeout = Cypress.env('searchTimeout') } = options

  cy.intercept('POST', '/api/v1/search/text').as('search')

  cy.get('[data-cy=search-input]').clear().type(query)
  cy.get('[data-cy=search-button]').click()

  cy.wait('@search', { timeout })
})

// Check WebSocket connection
Cypress.Commands.add('checkWebSocketConnection', () => {
  cy.window().its('wsConnected').should('eq', true)
})

// Measure performance
Cypress.Commands.add('measurePerformance', (alias, maxDuration) => {
  let startTime

  cy.intercept('**', (req) => {
    if (req.alias === alias) {
      startTime = Date.now()
      req.continue()
    }
  })

  return {
    check: () => {
      const duration = Date.now() - startTime
      expect(duration).to.be.lessThan(maxDuration)
      return duration
    }
  }
})

// Suppress console errors during tests (optional)
Cypress.on('uncaught:exception', (err, runnable) => {
  // Return false to prevent Cypress from failing the test
  // for certain expected errors
  if (err.message.includes('ResizeObserver')) {
    return false
  }
  return true
})
