# Document Viewer Test Suite Documentation

## Overview

Comprehensive test suite for the NeuroGarden document viewer functionality, covering unit tests, integration tests, and end-to-end tests with 80%+ code coverage target.

## Test Structure

```
tests/
├── unit/
│   ├── components/
│   │   ├── LibraryView.test.js
│   │   └── ReaderView.test.js
│   └── stores/
│       └── content.test.js
├── integration/
│   └── document-viewer.test.js
├── e2e/
│   └── document-reading.spec.js
├── fixtures/
│   └── test-documents.json
└── utils/
    └── testHelpers.js
```

## Running Tests

### All Unit Tests
```bash
npm test
```

### Unit Tests with Coverage
```bash
npm run test:coverage
```

### Watch Mode
```bash
npm run test:watch
```

### Integration Tests
```bash
npm run test:integration
```

### E2E Tests (Playwright)
```bash
npm run test:e2e
```

### Specific Test File
```bash
npx jest tests/unit/components/LibraryView.test.js
```

## Test Coverage

### Unit Tests

#### LibraryView Component Tests
**File**: `tests/unit/components/LibraryView.test.js`

**Coverage Areas**:
- Component rendering and initialization
- Document list display
- Empty state handling
- Click handling and navigation
- Filtering by format
- Sorting by date and title
- Search functionality
- Loading state display
- Error handling and retry
- Accessibility features
- Keyboard navigation

**Key Test Cases**:
```javascript
// Basic rendering
it('should render the library view')
it('should display empty state when no documents')
it('should display documents list when documents exist')

// Click handling
it('should navigate to reader view when document is clicked')
it('should set current document in store on click')

// Filtering and sorting
it('should filter documents by format')
it('should sort documents by date')
it('should search documents by title')

// Error handling
it('should display error message when error occurs')
it('should allow retry when error occurs')
```

#### ReaderView Component Tests
**File**: `tests/unit/components/ReaderView.test.js`

**Coverage Areas**:
- Component mounting and initialization
- Document loading by ID
- Content display
- Metadata rendering
- Format-specific rendering (TXT, EPUB, PDF)
- HTML sanitization for security
- Navigation controls
- Back button functionality
- Loading state
- Error handling and retry
- Reading progress tracking
- Accessibility features
- Keyboard shortcuts

**Key Test Cases**:
```javascript
// Content display
it('should display document title')
it('should display document content')
it('should display metadata when available')

// Format-specific rendering
it('should render TXT content as plain text')
it('should render EPUB content as HTML')
it('should sanitize HTML content for security')

// Navigation
it('should navigate back to library on back button click')
it('should support keyboard navigation')

// Error handling
it('should display error message when document fails to load')
it('should allow retry after error')
```

#### Content Store Tests
**File**: `tests/unit/stores/content.test.js`

**Coverage Areas**:
- Initial state
- State management
- Getters (contentById, isProcessing, processedContents, recentContents)
- Actions (fetchContents, fetchContent, uploadContent, searchContent)
- API integration
- Error handling
- Loading states
- Pagination
- Processing status polling

**Key Test Cases**:
```javascript
// State
it('should have empty contents array initially')
it('should have null currentContent initially')

// Getters
it('should find content by id')
it('should return true when content is processing')
it('should filter only processed contents')

// Actions
it('should fetch contents from API')
it('should set loading state during fetch')
it('should handle API errors')
it('should upload file and add to contents')
```

### Integration Tests

**File**: `tests/integration/document-viewer.test.js`

**Coverage Areas**:
- Complete click-to-read flow
- Library to reader navigation
- Document loading and display
- State persistence during navigation
- API integration
- Error handling (404, timeout)
- Retry mechanisms
- Multi-document navigation
- Scroll position preservation
- Metadata display

**Key Test Cases**:
```javascript
// Click-to-read flow
it('should navigate from library to reader on document click')
it('should load and display document content in reader')
it('should maintain document state during navigation')

// API integration
it('should handle successful document fetch')
it('should handle 404 document not found')
it('should handle API timeout')
it('should retry failed API requests')

// Navigation
it('should switch between multiple documents')
it('should preserve library scroll position')
```

### E2E Tests

**File**: `tests/e2e/document-reading.spec.js`

**Coverage Areas**:
- User journey from library to reading
- Real browser interactions
- Navigation flows
- Content rendering
- Error handling
- Keyboard navigation
- Filtering and searching
- Accessibility
- Concurrent navigation

**Key Test Cases**:
```javascript
// User workflow
test('should display library page with documents')
test('should click document and navigate to reader')
test('should display document content correctly')
test('should navigate back to library from reader')

// Interactions
test('should filter documents in library')
test('should search for documents')
test('should support keyboard navigation')

// Accessibility
test('should be accessible with screen readers')
test('should support font size controls')
```

## Test Utilities

### Test Helpers (`tests/utils/testHelpers.js`)

**Utilities**:
- `createTestPinia()` - Create fresh Pinia instance
- `mountComponent(component, options)` - Mount Vue component with test config
- `createMockApi()` - Create mock API client
- `flushPromises()` - Wait for Vue reactivity
- `createMockDocument(overrides)` - Create mock document data
- `createMockDocuments(count)` - Create multiple mock documents
- `mockLocalStorage()` - Mock localStorage
- `waitFor(condition, timeout)` - Wait for condition
- `createMockCortexApi()` - Mock Cortex API responses

**Usage Example**:
```javascript
import { mountComponent, createMockDocument } from '../../utils/testHelpers.js';

const wrapper = mountComponent(LibraryView, {
  mocks: {
    $router: mockRouter
  }
});

const mockDoc = createMockDocument({ title: 'Test Doc' });
```

### Test Fixtures (`tests/fixtures/test-documents.json`)

**Contents**:
- Sample documents (TXT, EPUB, PDF)
- Empty library state
- Mock API responses (success, 404, 500)

## Configuration

### Jest Configuration

**File**: `jest.config.js`

**Key Settings**:
```javascript
{
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transform: {
    '^.+\\.vue$': '@vue/vue3-jest',
    '^.+\\.js$': 'babel-jest'
  },
  moduleNameMapper: {
    '\\.(css|less|scss)$': 'identity-obj-proxy',
    '^@neurogarden/(.*)$': '<rootDir>/src/neurogarden/src/$1'
  }
}
```

### Playwright Configuration

**File**: `playwright.config.js`

**Key Settings**:
```javascript
{
  testDir: './tests/e2e',
  use: {
    baseURL: 'http://localhost:5173',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure'
  },
  projects: [
    { name: 'chromium' },
    { name: 'firefox' },
    { name: 'webkit' }
  ]
}
```

## Coverage Targets

### Global Thresholds
- Statements: 80%
- Branches: 75%
- Functions: 80%
- Lines: 80%

### Component-Specific
- UI Components: 85% coverage
- Stores: 85% coverage
- API Integration: 90% coverage

## Best Practices

### Test Organization
1. Group related tests with `describe` blocks
2. Use clear, descriptive test names
3. Follow Arrange-Act-Assert pattern
4. Keep tests isolated and independent
5. Mock external dependencies

### Mocking Strategy
```javascript
// Mock API client
jest.mock('../../src/services/api.js');

// Setup mock responses
apiClient.getContent.mockResolvedValue({ data: mockDoc });

// Verify mock calls
expect(apiClient.getContent).toHaveBeenCalledWith(1);
```

### Async Testing
```javascript
// Use async/await
await store.fetchContents();
await flushPromises();

// Wait for DOM updates
await wrapper.vm.$nextTick();

// Wait for conditions
await waitFor(() => wrapper.find('.content').exists());
```

### Component Testing
```javascript
// Mount with full setup
const wrapper = mountComponent(Component, {
  props: { /* ... */ },
  mocks: { /* ... */ },
  stubs: { /* ... */ }
});

// Trigger events
await wrapper.find('button').trigger('click');

// Assert DOM changes
expect(wrapper.find('.content').text()).toBe('Expected text');
```

## Debugging Tests

### Enable Debug Output
```bash
DEBUG=* npm test
```

### Run Single Test
```bash
npx jest -t "test name pattern"
```

### Update Snapshots
```bash
npm test -- -u
```

### View Coverage Report
```bash
npm run test:coverage
open coverage/lcov-report/index.html
```

## Continuous Integration

### GitHub Actions Workflow
```yaml
- name: Run Unit Tests
  run: npm test -- --coverage

- name: Run Integration Tests
  run: npm run test:integration

- name: Run E2E Tests
  run: npx playwright test

- name: Upload Coverage
  uses: codecov/codecov-action@v3
```

## Common Issues

### Issue: Tests Timeout
**Solution**: Increase timeout in jest.config.js
```javascript
testTimeout: 10000
```

### Issue: Vue Component Not Rendering
**Solution**: Ensure proper setup
```javascript
import { createTestPinia } from './testHelpers.js';
const wrapper = mount(Component, {
  global: { plugins: [createTestPinia()] }
});
```

### Issue: API Mocks Not Working
**Solution**: Clear mocks between tests
```javascript
beforeEach(() => {
  jest.clearAllMocks();
});
```

## Maintenance

### Adding New Tests
1. Create test file in appropriate directory
2. Import necessary utilities
3. Mock external dependencies
4. Write descriptive test cases
5. Run tests to verify
6. Check coverage report

### Updating Tests
1. Run existing tests to identify failures
2. Update test expectations
3. Update mocks if API changes
4. Re-run tests to verify
5. Update documentation

## Resources

- [Jest Documentation](https://jestjs.io/)
- [Vue Test Utils](https://test-utils.vuejs.org/)
- [Playwright Documentation](https://playwright.dev/)
- [Testing Best Practices](https://kentcdodds.com/blog/common-mistakes-with-react-testing-library)
