# Neural UI Testing Documentation

Comprehensive testing suite for neural UI component interactions in Synapse NeuroGarden.

## Overview

This testing suite provides complete coverage for neural UI workflows with:
- **Integration tests** - Component interactions and data flow
- **E2E tests** - Complete user workflows with browser automation
- **Accessibility tests** - WCAG 2.1 AA compliance
- **Performance tests** - Load times, rendering speed, memory usage

## Test Files

### Integration Tests
**File:** `tests/integration/neural-ui-integration.test.js`

Tests component interactions and data flow across:
- Navigation flows (Home → Library → Reader → Search → KG → Pathways)
- Context preservation (state persists across navigation)
- Cross-component communication
- Neural data display

**Coverage:**
- Complete navigation cycle tests
- Breadcrumb trail validation
- Search context preservation
- Graph context preservation
- Document context preservation
- Browser history integration
- Search-to-graph data synchronization
- Document processing events
- Filter propagation
- Neural stats display and updates
- Error handling and edge cases
- Performance optimization

**Run:**
```bash
npm run test:integration:neural
```

### E2E Workflow Tests
**File:** `tests/e2e/neural-workflows.spec.js`

Tests complete user workflows with browser automation:
1. **Complete Reading Workflow**
   - Upload document
   - Wait for neural processing
   - View in library with stats
   - Open in reader
   - Explore pathways
   - Navigate to knowledge graph
   - Create and view annotations

2. **Search and Discovery Workflow**
   - Search with filters
   - View neural stats in results
   - Apply advanced filters (pathway count, concepts)
   - Explore related documents
   - View search history
   - Use search suggestions

3. **Knowledge Exploration Workflow**
   - Navigate knowledge graph
   - Select and investigate nodes
   - Expand neighbors
   - Filter by node type
   - Follow pathways
   - View documents for concepts
   - Search within graph
   - Compare multiple pathways

**Run:**
```bash
npm run test:e2e:neural
```

### Accessibility Tests
**File:** `tests/accessibility/neural-ui-accessibility.test.js`

Tests WCAG 2.1 AA compliance:

**Coverage:**
- Automated accessibility scanning (jest-axe)
- Keyboard navigation (Tab, Arrow keys, shortcuts)
- Screen reader compatibility (ARIA labels, roles, landmarks)
- Color contrast requirements
- Focus management and visual indicators
- Touch target sizes (44x44px minimum)
- Text and language accessibility
- Form accessibility (labels, error messages, required fields)
- High contrast mode support
- Reduced motion preference
- No reliance on color alone
- Proper heading hierarchy

**Run:**
```bash
npm run test:accessibility:neural
npm run test:accessibility:all  # All accessibility tests
```

### Performance Tests
**File:** `tests/performance/neural-ui-performance.test.js`

Tests performance benchmarks:

**Metrics:**
- Component load times (<100-200ms)
- Navigation transitions (<200ms)
- Neural data rendering (100 items <300ms)
- Knowledge graph rendering (100 nodes <500ms)
- Memory usage (no leaks)
- 60fps rendering during interactions
- API request optimization (caching, batching, throttling)

**Run:**
```bash
npm run test:performance:neural
npm run test:performance:all  # All performance tests
```

## Running Tests

### Quick Start
```bash
# Run all neural UI tests
npm run test:neural-ui

# Run specific test suites
npm run test:integration:neural
npm run test:e2e:neural
npm run test:accessibility:neural
npm run test:performance:neural

# Run all UI tests (neural + search-graph)
npm run test:all-ui
```

### Coverage Reports
```bash
# Integration tests with coverage
npm run test:integration:coverage

# Generate complete coverage report
npm run test:coverage
```

### Watch Mode
```bash
# Watch integration tests
npm run test:integration:watch

# Watch all tests
npm run test:watch
```

### Continuous Integration
```bash
# Run all tests (used in CI)
npm test
```

## Test Configuration

### Jest Configuration
- **Main config:** `jest.config.js`
- **Integration config:** `jest.integration.config.js`
- **Setup file:** `tests/integration/setup-integration.js`

### Playwright Configuration
- **Config:** `playwright.config.js`
- **Browsers:** Chromium, Firefox, WebKit
- **Mobile:** Pixel 5, iPhone 12

## Coverage Targets

### Overall Target: 90%+

**Per Directory:**
- Integration code: 90%+
- Views: 92%+
- Stores: 95%+
- Components: 85%+

**Metrics:**
- Statements: >90%
- Branches: >85%
- Functions: >90%
- Lines: >90%

## Test Patterns

### Integration Test Pattern
```javascript
describe('Feature Integration', () => {
  let pinia, router, stores;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    router = createRouter({ /* routes */ });
    // Initialize stores
  });

  it('should complete workflow', async () => {
    // Arrange - setup state
    // Act - perform actions
    // Assert - verify results
    await flushPromises();
  });
});
```

### E2E Test Pattern
```javascript
test('User workflow', async ({ page }) => {
  // Navigate to page
  await page.goto('http://localhost:5173');

  // Interact with UI
  await page.click('[data-testid="button"]');

  // Wait for results
  await expect(page.locator('[data-testid="result"]')).toBeVisible();

  // Verify outcome
  expect(await page.textContent('[data-testid="result"]')).toContain('expected');
});
```

### Accessibility Test Pattern
```javascript
it('should have no accessibility violations', async () => {
  const wrapper = mount(Component, { /* config */ });

  const results = await axe(wrapper.element, {
    rules: { 'color-contrast': { enabled: true } }
  });

  expect(results).toHaveNoViolations();
});
```

### Performance Test Pattern
```javascript
it('should complete in under 100ms', async () => {
  const start = performance.now();

  // Perform operation
  await performOperation();

  const duration = performance.now() - start;
  expect(duration).toBeLessThan(100);
});
```

## Data Test IDs

All testable elements use `data-testid` attributes:

### Views
- `[data-testid="home-view"]`
- `[data-testid="library-view"]`
- `[data-testid="reader-view"]`
- `[data-testid="search-view"]`
- `[data-testid="knowledge-graph-view"]`
- `[data-testid="explorer-view"]`

### Components
- `[data-testid="search-input"]`
- `[data-testid="search-results"]`
- `[data-testid="library-item"]`
- `[data-testid="graph-node"]`
- `[data-testid="pathway-visualization"]`

### Badges and Stats
- `[data-testid="pathway-count"]`
- `[data-testid="concept-count"]`
- `[data-testid="neural-status-badge"]`

### Navigation
- `[data-testid="nav-home"]`
- `[data-testid="nav-library"]`
- `[data-testid="nav-search"]`
- `[data-testid="nav-knowledge-graph"]`

### Actions
- `[data-testid="view-in-graph"]`
- `[data-testid="view-in-library"]`
- `[data-testid="filter-button"]`
- `[data-testid="apply-filters"]`

## Mock Data

### API Mocks
Located in test files using `vi.mock('@/services/api')`:

```javascript
vi.mock('@/services/api', () => ({
  default: {
    getLibrary: vi.fn(() => Promise.resolve({ documents: [...] })),
    searchContent: vi.fn(() => Promise.resolve({ results: [...] })),
    getKnowledgeGraph: vi.fn(() => Promise.resolve({ nodes: [...], edges: [...] }))
  }
}));
```

### Test Data Generators
```javascript
// Generate library items
const generateLibraryItems = (count) =>
  Array.from({ length: count }, (_, i) => ({
    id: `doc-${i}`,
    title: `Document ${i}`,
    pathways: Math.floor(Math.random() * 20),
    concepts: Math.floor(Math.random() * 50)
  }));
```

## Debugging Tests

### Enable Verbose Output
```bash
npm test -- --verbose
```

### Run Single Test File
```bash
npm test tests/integration/neural-ui-integration.test.js
```

### Run Single Test
```bash
npm test -- -t "should complete full navigation cycle"
```

### Debug E2E Tests
```bash
# Run with UI
npx playwright test --ui

# Debug mode
npx playwright test --debug

# Show browser
npx playwright test --headed
```

### View Coverage Report
```bash
npm run test:coverage
open coverage/index.html
```

## CI/CD Integration

### GitHub Actions Example
```yaml
- name: Run Neural UI Tests
  run: |
    npm run test:integration:neural
    npm run test:accessibility:neural
    npm run test:performance:neural

- name: Run E2E Tests
  run: npm run test:e2e:neural

- name: Upload Coverage
  uses: codecov/codecov-action@v3
  with:
    files: ./coverage/coverage-final.json
```

## Best Practices

1. **Use data-testid for all interactive elements**
   - Makes tests resilient to styling changes
   - Clear semantic meaning

2. **Test user workflows, not implementation**
   - Focus on what users do
   - Avoid testing internal component state

3. **Use accessibility tools**
   - jest-axe for automated scanning
   - Manual keyboard testing
   - Screen reader verification

4. **Mock external dependencies**
   - API calls
   - Browser APIs
   - Third-party libraries

5. **Keep tests fast**
   - Use fake timers for debounce/throttle
   - Mock expensive operations
   - Parallelize test execution

6. **Maintain test data**
   - Realistic but minimal
   - Reusable factories
   - Clear edge cases

## Troubleshooting

### Common Issues

**Tests timing out:**
```javascript
// Increase timeout for specific test
it('slow test', async () => {
  // ...
}, 30000); // 30 second timeout
```

**Flaky tests:**
```javascript
// Use waitFor instead of fixed delays
await waitFor(() => {
  expect(element).toBeVisible();
});
```

**Memory leaks:**
```javascript
// Always unmount components
afterEach(() => {
  wrapper.unmount();
});
```

**Accessibility violations:**
```javascript
// Check specific rules
const results = await axe(element, {
  rules: {
    'color-contrast': { enabled: true }
  }
});
```

## Resources

- [Jest Documentation](https://jestjs.io/)
- [Playwright Documentation](https://playwright.dev/)
- [Vue Test Utils](https://test-utils.vuejs.org/)
- [jest-axe](https://github.com/nickcolley/jest-axe)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Web Performance APIs](https://developer.mozilla.org/en-US/docs/Web/API/Performance)

## Maintenance

### Adding New Tests
1. Create test file in appropriate directory
2. Follow existing patterns
3. Add data-testid to components
4. Update this documentation
5. Add npm script if needed
6. Verify coverage targets met

### Updating Tests
1. Keep mocks in sync with API changes
2. Update data-testid when refactoring
3. Re-run coverage reports
4. Update documentation

### Removing Tests
1. Verify feature is actually removed
2. Remove associated mocks
3. Update npm scripts
4. Update documentation
5. Re-verify coverage

## Contact

For questions or issues with the test suite, contact the QA team or create an issue in the project repository.
