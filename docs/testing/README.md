# Synapse Testing Guide

## Overview

Synapse employs a comprehensive testing strategy ensuring 80%+ code coverage across all components. This guide covers our testing infrastructure, best practices, and how to run tests.

## Test Suite Structure

```
tests/
├── unit/                    # Unit tests for components and utilities
│   ├── components/          # React component tests
│   └── utils/               # Utility function tests
├── integration/             # API and service integration tests
│   ├── api/                 # API endpoint tests
│   └── database/            # Database integration tests
├── e2e/                     # End-to-end tests with Playwright
├── performance/             # Performance benchmarks
├── accessibility/           # WCAG compliance tests
├── websocket/               # Real-time WebSocket tests
├── fixtures/                # Test data and fixtures
│   └── testData.js
├── mocks/                   # Mock implementations
│   ├── api.js
│   └── websocket.js
└── utils/                   # Test utilities and helpers
    └── testHelpers.js
```

## Running Tests

### All Tests
```bash
npm test
```

### Unit Tests Only
```bash
npm test -- tests/unit
```

### Integration Tests
```bash
npm test -- tests/integration
```

### E2E Tests
```bash
npx playwright test
```

### Performance Tests
```bash
npm test -- tests/performance
```

### Accessibility Tests
```bash
npm test -- tests/accessibility
```

### With Coverage
```bash
npm run test:coverage
```

### Watch Mode
```bash
npm run test:watch
```

## Test Categories

### 1. Unit Tests (Jest + React Testing Library)

**Location**: `tests/unit/`

**Purpose**: Test individual components and functions in isolation.

**Example**:
```javascript
import { render, screen, fireEvent } from '@testing-library/react';
import { KnowledgeGraphLive } from '../../../src/ui/components/KnowledgeGraphLive';

test('renders graph container', () => {
  render(<KnowledgeGraphLive />);
  expect(screen.getByTestId('knowledge-graph-container')).toBeInTheDocument();
});
```

**Best Practices**:
- Mock all external dependencies
- Test one behavior per test
- Use descriptive test names
- Follow Arrange-Act-Assert pattern
- Aim for 85%+ coverage

### 2. Integration Tests (Supertest)

**Location**: `tests/integration/`

**Purpose**: Test API endpoints and service integration with real databases.

**Example**:
```javascript
const request = require('supertest');

test('processes document successfully', async () => {
  const response = await request(BASE_URL)
    .post('/process')
    .send({ text: 'Test document' })
    .expect(202);

  expect(response.body).toHaveProperty('id');
});
```

**Best Practices**:
- Use test databases
- Clean up after each test
- Test error conditions
- Verify response structure
- Aim for 90%+ route coverage

### 3. E2E Tests (Playwright)

**Location**: `tests/e2e/`

**Purpose**: Test complete user workflows from end to end.

**Example**:
```javascript
const { test, expect } = require('@playwright/test');

test('complete document processing flow', async ({ page }) => {
  await page.goto('/upload');
  await page.setInputFiles('input[type="file"]', 'test.txt');
  await page.click('button:has-text("Process")');
  await expect(page.locator('text=Completed')).toBeVisible({ timeout: 60000 });
});
```

**Best Practices**:
- Test critical user journeys
- Use data-testid attributes
- Handle async operations properly
- Test across browsers
- Minimum 10 critical flows

### 4. WebSocket Tests

**Location**: `tests/websocket/`

**Purpose**: Test real-time event emission and reception.

**Example**:
```javascript
const io = require('socket.io-client');

test('receives processing events', async () => {
  const socket = io(SOCKET_URL);

  const event = await waitForEvent(socket, 'processing:start');
  expect(event).toHaveProperty('documentId');

  socket.disconnect();
});
```

**Best Practices**:
- Test connection lifecycle
- Verify event order
- Test reconnection
- Handle timeouts
- Cover all event types

### 5. Performance Tests

**Location**: `tests/performance/`

**Purpose**: Verify system meets performance benchmarks.

**Benchmarks**:
- Neural processing: <30s for complex documents
- API response: <500ms
- Memory increase: <50MB per session
- Concurrent users: 50+ simultaneous

**Example**:
```javascript
test('processes document under time limit', async () => {
  const { duration } = await measureTime(async () => {
    await processDocument(testData);
  });

  expect(duration).toBeLessThan(30000);
});
```

### 6. Accessibility Tests

**Location**: `tests/accessibility/`

**Purpose**: Ensure WCAG 2.1 Level AA compliance.

**Example**:
```javascript
const AxeBuilder = require('@axe-core/playwright').default;

test('page has no accessibility violations', async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze();

  expect(results.violations).toEqual([]);
});
```

**Compliance Requirements**:
- ✅ Color contrast ratios
- ✅ Keyboard navigation
- ✅ Screen reader support
- ✅ ARIA labels
- ✅ Form accessibility
- ✅ Focus management

## Test Infrastructure

### Fixtures (`tests/fixtures/testData.js`)

Provides consistent test data across all test suites:
- Sample documents (simple, complex, large)
- Processing results
- Knowledge graph data
- WebSocket events
- API responses
- Performance benchmarks

### Mocks (`tests/mocks/`)

Mock implementations for testing:
- **api.js**: Mock API responses
- **websocket.js**: Mock Socket.io client/server

### Utilities (`tests/utils/testHelpers.js`)

Common testing utilities:
- `waitFor()` - Wait for conditions
- `measureTime()` - Performance measurement
- `monitorMemory()` - Memory profiling
- `retry()` - Retry with backoff
- `createMockFile()` - File mocking
- `timeout()` - Promise timeout

## CI/CD Integration

Tests run automatically on:
- All commits to `main` and `develop`
- All pull requests
- Manual workflow dispatch

### GitHub Actions Workflow

**Jobs**:
1. **Unit Tests** - Runs on Node 16, 18, 20
2. **Integration Tests** - With PostgreSQL, Neo4j, Redis
3. **E2E Tests** - With Playwright on multiple browsers
4. **Performance Tests** - Benchmarks against targets
5. **Accessibility Tests** - WCAG compliance validation
6. **Coverage Report** - Enforces 80%+ threshold

**Status Checks**:
- All tests must pass
- Coverage must meet 80% threshold
- No critical accessibility violations

## Coverage Requirements

### Overall Target: 80%+

**Component Coverage**: 85%+
- React components
- UI utilities
- Hooks

**API Coverage**: 90%+
- Express routes
- Controllers
- Middleware

**Integration Coverage**: 75%+
- Database operations
- External services
- WebSocket events

**E2E Coverage**: Critical flows
- Document processing
- Knowledge graph exploration
- Real-time monitoring
- User authentication

## Writing Good Tests

### Test Structure

```javascript
describe('Component/Feature', () => {
  // Setup
  beforeEach(() => {
    // Common setup
  });

  // Cleanup
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('Specific Behavior', () => {
    test('does something specific', () => {
      // Arrange
      const input = createTestData();

      // Act
      const result = functionUnderTest(input);

      // Assert
      expect(result).toEqual(expectedOutput);
    });
  });
});
```

### Test Naming

✅ **Good**:
- `'processes document successfully'`
- `'returns 404 for non-existent document'`
- `'handles concurrent requests efficiently'`

❌ **Bad**:
- `'test 1'`
- `'it works'`
- `'check function'`

### Best Practices

1. **Test Behavior, Not Implementation**
   - Focus on what the code does, not how
   - Don't test private methods directly

2. **Keep Tests Independent**
   - Each test should run in isolation
   - No shared state between tests

3. **Use Descriptive Names**
   - Test names should explain what's being tested
   - Use "should" or "does" format

4. **Mock External Dependencies**
   - Don't make real API calls in unit tests
   - Use fixtures for consistent data

5. **Test Edge Cases**
   - Empty inputs
   - Null/undefined
   - Boundary values
   - Error conditions

6. **Keep Tests Fast**
   - Unit tests: <100ms each
   - Integration tests: <5s each
   - E2E tests: <60s each

## Debugging Tests

### Run Single Test File
```bash
npm test -- tests/unit/components/KnowledgeGraphLive.test.jsx
```

### Run Single Test
```bash
npm test -- -t "renders graph container"
```

### Debug Mode
```bash
node --inspect-brk node_modules/.bin/jest --runInBand
```

### Playwright Debug Mode
```bash
npx playwright test --debug
```

### View Coverage Report
```bash
npm run test:coverage
open coverage/lcov-report/index.html
```

## Troubleshooting

### Common Issues

**Issue**: Tests timing out
**Solution**: Increase timeout in test or check for hanging promises

**Issue**: Flaky tests
**Solution**: Add proper waits, avoid hardcoded delays

**Issue**: Low coverage
**Solution**: Add tests for uncovered branches and edge cases

**Issue**: E2E tests failing in CI
**Solution**: Check for environment-specific issues, add proper waits

## Resources

- [Jest Documentation](https://jestjs.io/)
- [React Testing Library](https://testing-library.com/react)
- [Playwright Documentation](https://playwright.dev/)
- [Supertest Documentation](https://github.com/visionmedia/supertest)
- [Axe Accessibility Testing](https://github.com/dequelabs/axe-core)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)

## Contributing

When adding new features:
1. Write tests first (TDD)
2. Ensure all tests pass
3. Maintain 80%+ coverage
4. Add E2E tests for user-facing features
5. Run full test suite before committing

## Getting Help

- Check existing tests for examples
- Review test fixtures and mocks
- Ask in #synapse-testing Slack channel
- Read component-specific test documentation