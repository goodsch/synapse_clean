# Neural UI Tests - Quick Reference Card

## 🚀 Quick Start

```bash
# Run all neural UI tests
npm run test:neural-ui

# Validate with automated script
./scripts/validate-neural-ui-tests.sh
```

## 📊 Test Suites

| Suite | Command | Tests | Time |
|-------|---------|-------|------|
| **Integration** | `npm run test:integration:neural` | 22 | ~5s |
| **E2E** | `npm run test:e2e:neural` | 9 | ~45s |
| **Accessibility** | `npm run test:accessibility:neural` | 31 | ~10s |
| **Performance** | `npm run test:performance:neural` | 25 | ~8s |

## 📁 Test Files

```
tests/
├── integration/
│   └── neural-ui-integration.test.js       # 22 integration tests
├── e2e/
│   └── neural-workflows.spec.js            # 9 E2E workflows
├── accessibility/
│   └── neural-ui-accessibility.test.js     # 31 a11y tests
└── performance/
    └── neural-ui-performance.test.js       # 25 benchmarks
```

## 🎯 Coverage Targets

- **Integration code:** 90%+
- **Views:** 92%+
- **Stores:** 95%+
- **Components:** 85%+

## 📖 Documentation

- **Complete Guide:** `tests/NEURAL_UI_TESTING.md`
- **Summary:** `docs/testing/NEURAL_UI_TEST_SUMMARY.md`
- **Completion:** `NEURAL_UI_TESTS_COMPLETE.md`

## 🔧 Common Commands

```bash
# Watch mode
npm run test:integration:watch

# Coverage
npm run test:integration:coverage
open coverage/index.html

# E2E (start dev server first)
npm run dev:ui  # Terminal 1
npm run test:e2e:neural  # Terminal 2

# All accessibility tests
npm run test:accessibility:all

# All performance tests
npm run test:performance:all

# All UI tests (neural + search-graph)
npm run test:all-ui
```

## 🐛 Debugging

```bash
# Run single test file
npm test tests/integration/neural-ui-integration.test.js

# Run single test
npm test -- -t "should complete full navigation cycle"

# E2E debug mode
npx playwright test --debug

# E2E with UI
npx playwright test --ui
```

## ✅ Validation Checklist

- [ ] Integration tests passing (22/22)
- [ ] E2E workflows passing (9/9)
- [ ] Accessibility tests passing (31/31, 0 violations)
- [ ] Performance benchmarks met (25/25)
- [ ] Coverage ≥90%

## 🎨 Data Test IDs

### Views
- `[data-testid="home-view"]`
- `[data-testid="library-view"]`
- `[data-testid="search-view"]`
- `[data-testid="knowledge-graph-view"]`

### Components
- `[data-testid="search-input"]`
- `[data-testid="library-item"]`
- `[data-testid="graph-node"]`
- `[data-testid="pathway-count"]`

### Actions
- `[data-testid="view-in-graph"]`
- `[data-testid="filter-button"]`
- `[data-testid="apply-filters"]`

## 📐 Test Patterns

### Integration
```javascript
it('should complete workflow', async () => {
  await router.push('/library');
  const wrapper = mount(LibraryView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  expect(wrapper.find('[data-testid="library-item"]').exists()).toBe(true);
});
```

### E2E
```javascript
test('User workflow', async ({ page }) => {
  await page.goto('http://localhost:5173/library');
  await page.click('[data-testid="library-item"]');
  await expect(page).toHaveURL(/.*\/reader\/\d+/);
});
```

### Accessibility
```javascript
it('should have no violations', async () => {
  const wrapper = mount(SearchView, { global: { plugins: [pinia, router] } });
  const results = await axe(wrapper.element);
  expect(results).toHaveNoViolations();
});
```

### Performance
```javascript
it('should load in <100ms', async () => {
  const start = performance.now();
  const wrapper = mount(HomeView, { global: { plugins: [pinia, router] } });
  await flushPromises();
  expect(performance.now() - start).toBeLessThan(100);
});
```

## 🚨 Troubleshooting

| Issue | Solution |
|-------|----------|
| Tests timeout | Increase timeout or use `flushPromises()` |
| E2E fails | Check dev server running on :5173 |
| Coverage low | Add tests for uncovered files |
| Flaky tests | Use `waitFor()` instead of delays |
| Memory leak | Ensure `wrapper.unmount()` in afterEach |

## 📞 Help

- **Full docs:** `tests/NEURAL_UI_TESTING.md`
- **Validation:** `./scripts/validate-neural-ui-tests.sh`
- **Issues:** Create ticket with test output

---

**87 tests | 4 suites | 90%+ coverage | WCAG 2.1 AA ✅**
