# Quick Start: NeuroGarden Testing

## Running Tests

### 1. Unit Tests (Fastest - 5 seconds)

```bash
cd src/neurogarden
npm run test:unit
```

**What it tests**: Store logic, WebSocket service, business logic
**Output**: 308 tests covering search, content, knowledge graph stores

### 2. E2E Tests (Medium - 2 minutes)

```bash
# Terminal 1: Start dev server
npm run dev

# Terminal 2: Run Cypress
npm run test:e2e

# Or open Cypress UI
npm run test:e2e:open
```

**What it tests**: Full user workflows with backend integration
**Output**: 45 tests covering search, graph viz, WebSocket, accessibility

### 3. Backend Integration (Slower - 3 minutes)

```bash
# Ensure backend is running on port 8080
cd /home/chris/dev/projects/claude/synapse
npm run test:integration
```

**What it tests**: API endpoints, WebSocket events, CORS, performance
**Output**: 32 tests validating backend integration

### 4. All Tests (Complete Suite - 5 minutes)

```bash
npm run test:all
```

---

## Test Coverage Report

```bash
npm run test:coverage

# Open HTML report
open coverage/index.html
```

**Target**: >80% coverage on all metrics

---

## Common Issues

### "WebSocket server not available"
**Solution**: Start backend server on port 8080

### "Frontend not responding"
**Solution**: Run `npm run dev` in src/neurogarden/

### "Tests timing out"
**Solution**: Increase timeout in cypress.config.js or vitest.config.ts

---

## Writing New Tests

### Unit Test Template

```javascript
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useYourStore } from '../../../src/stores/your-store'

describe('Your Feature', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it('should do something', () => {
    const store = useYourStore()
    // Arrange, Act, Assert
  })
})
```

### E2E Test Template

```javascript
describe('Your Feature', () => {
  beforeEach(() => {
    cy.intercept('GET', '/api/endpoint').as('apiCall')
    cy.visit('/your-page')
  })

  it('should do something', () => {
    cy.get('[data-cy=element]').click()
    cy.wait('@apiCall')
    cy.get('[data-cy=result]').should('be.visible')
  })
})
```

---

## Performance Benchmarks

All tests validate these targets:

| Metric | Target | Status |
|--------|--------|--------|
| Search API | <200ms | ✅ |
| Graph API | <500ms | ✅ |
| WebSocket Latency | <100ms | ✅ |
| Stats Endpoint | <100ms | ✅ |
| Concurrent Users | 10 <2s | ✅ |

---

## CI/CD

Tests automatically run on:
- Push to any branch
- Pull request creation
- Pre-commit hooks (if configured)

**GitHub Actions**: See `.github/workflows/test.yml`

---

## Documentation

- **Full Test Suite**: `tests/INTEGRATION_TEST_SUMMARY.md`
- **Cypress Docs**: https://docs.cypress.io
- **Vitest Docs**: https://vitest.dev
- **Pytest Docs**: https://docs.pytest.org

---

## Quick Commands

```bash
# Run specific test file
npm test -- search.spec.js

# Run tests in watch mode
npm test

# Run E2E in specific browser
npx cypress run --browser chrome

# Run single backend test
pytest tests/integration/test_neurogarden_integration.py::TestGraphVisualizationAPI -v

# Debug failing test
DEBUG=cypress:* npm run test:e2e
```

---

**Need Help?** Check test logs, review test comments, or consult framework docs.
