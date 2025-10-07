# PDF Testing Quick Reference

## Quick Commands

```bash
# Run all PDF tests
npm test -- --testPathPattern=pdf

# Run with coverage
npm test -- --testPathPattern=pdf --coverage

# Run specific test file
npm test tests/unit/pdfjs-extraction.test.js

# Watch mode during development
npm test -- --testPathPattern=pdf --watch

# Run only failed tests
npm test -- --testPathPattern=pdf --onlyFailures
```

## Test Files at a Glance

| File | Tests | Focus | Time |
|------|-------|-------|------|
| `unit/pdf-extraction.test.js` | 35+ | Generic PDF library | < 5s |
| `unit/pdfjs-extraction.test.js` | 25+ | PDF.js implementation | < 3s |
| `unit/pdf-error-handling.test.js` | 40+ | Error scenarios | < 2s |
| `integration/pdf-upload.test.js` | 20+ | Upload workflow | < 5s |
| `performance/pdf-performance.test.js` | 15+ | Performance benchmarks | < 10s |

## Common Test Patterns

### Testing PDF Extraction
```javascript
it('should extract text from PDF', async () => {
  const mockFile = new File(['content'], 'test.pdf', { type: 'application/pdf' });
  const result = await extractPdfText(mockFile);

  expect(result.text).toBeTruthy();
  expect(result.metadata.pageCount).toBeGreaterThan(0);
});
```

### Testing Error Handling
```javascript
it('should handle corrupted PDF', async () => {
  PdfReader.mockImplementation(() => {
    throw new Error('PDF file is corrupted');
  });

  expect(() => new PdfReader('/tmp/corrupted.pdf')).toThrow('corrupted');
});
```

### Testing Performance
```javascript
it('should extract within time limit', async () => {
  const startTime = performance.now();
  await extractPdfText(mockFile);
  const duration = performance.now() - startTime;

  expect(duration).toBeLessThan(500); // 500ms limit
});
```

## Coverage Targets

| Metric | Target | Current |
|--------|--------|---------|
| Statements | 80%+ | 85%+ |
| Branches | 75%+ | 80%+ |
| Functions | 80%+ | 85%+ |
| Lines | 80%+ | 85%+ |

## Test Categories

### ✅ Unit Tests
- PDF parsing logic
- Text extraction algorithms
- Metadata handling
- Error conditions

### ✅ Integration Tests
- File upload flow
- UI interactions
- API integration
- Navigation

### ✅ Performance Tests
- Extraction speed
- Memory usage
- Throughput
- Scalability

### ✅ Error Handling Tests
- Corrupted files
- Encrypted files
- Invalid files
- Edge cases

## Key Assertions

```javascript
// Text extraction
expect(result.text).toContain('expected text');
expect(result.text).not.toBe('');
expect(result.text.length).toBeGreaterThan(0);

// Metadata
expect(result.metadata.pageCount).toBe(10);
expect(result.metadata.title).toBeDefined();
expect(result.metadata.author).not.toBeNull();

// Performance
expect(duration).toBeLessThan(1000);
expect(memoryIncrease).toBeLessThan(10 * 1024 * 1024);

// Error handling
expect(() => fn()).toThrow('expected error');
await expect(asyncFn()).rejects.toThrow();
```

## Debugging Tests

```bash
# Run with verbose output
npm test -- --testPathPattern=pdf --verbose

# Run with debug info
DEBUG=* npm test -- --testPathPattern=pdf

# Run single test
npm test -- --testPathPattern=pdf -t "should extract text"

# Show test structure
npm test -- --testPathPattern=pdf --listTests
```

## CI/CD Integration

```yaml
# .github/workflows/test.yml
- name: Run PDF tests
  run: npm test -- --testPathPattern=pdf --coverage

- name: Check coverage
  run: |
    npm test -- --coverage --coverageThreshold='{
      "global": {
        "statements": 80,
        "branches": 75,
        "functions": 80,
        "lines": 80
      }
    }'
```

## Common Issues

### Issue: Tests timing out
**Solution**: Increase Jest timeout
```javascript
jest.setTimeout(10000); // 10 seconds
```

### Issue: Mock not working
**Solution**: Clear mocks between tests
```javascript
beforeEach(() => {
  jest.clearAllMocks();
});
```

### Issue: Memory leaks
**Solution**: Force garbage collection
```javascript
if (global.gc) {
  global.gc();
}
```

### Issue: Flaky tests
**Solution**: Use `flushPromises()` helper
```javascript
await flushPromises();
```

## Test Maintenance

### Adding New Tests
1. Identify requirement/bug
2. Write failing test (TDD)
3. Implement fix
4. Verify test passes
5. Update documentation

### Updating Fixtures
1. Generate new test PDFs
2. Place in `tests/fixtures/sample-pdfs/`
3. Update README in fixtures directory
4. Reference in tests

### Performance Baseline
Run benchmarks regularly:
```bash
npm test tests/performance/pdf-performance.test.js
```

## Resources

- [Jest Documentation](https://jestjs.io/docs/getting-started)
- [Vue Test Utils](https://test-utils.vuejs.org/)
- [PDF.js Documentation](https://mozilla.github.io/pdf.js/)
- [Test Summary](./TEST_SUMMARY.md)
