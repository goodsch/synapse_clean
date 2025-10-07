/**
 * Manual Keyboard Navigation Test Script
 *
 * This script helps validate keyboard accessibility by simulating
 * keyboard events and checking focus management.
 *
 * Run in browser console on the document reader page.
 */

class KeyboardAccessibilityTester {
  constructor() {
    this.results = {
      passed: [],
      failed: [],
      warnings: []
    };
  }

  /**
   * Test 1: Check if all interactive elements are keyboard accessible
   */
  testInteractiveElements() {
    console.log('🧪 Testing: Interactive Elements Keyboard Access');

    const interactiveSelectors = [
      'button',
      'a[href]',
      '[tabindex="0"]',
      'input',
      'select',
      'textarea'
    ];

    const elements = document.querySelectorAll(interactiveSelectors.join(','));
    let passed = 0;
    let failed = 0;

    elements.forEach((el, index) => {
      const hasTabindex = el.hasAttribute('tabindex');
      const tabindexValue = el.getAttribute('tabindex');
      const isNaturallyFocusable = ['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA'].includes(el.tagName);

      if (isNaturallyFocusable || (hasTabindex && tabindexValue !== '-1')) {
        passed++;
        this.results.passed.push(`Element ${index + 1}: ${el.tagName} is keyboard accessible`);
      } else {
        failed++;
        this.results.failed.push(`Element ${index + 1}: ${el.tagName} is NOT keyboard accessible`);
      }
    });

    console.log(`✅ Passed: ${passed} elements`);
    console.log(`❌ Failed: ${failed} elements`);
  }

  /**
   * Test 2: Check ARIA labels and roles
   */
  testAriaLabels() {
    console.log('\n🧪 Testing: ARIA Labels and Roles');

    const interactiveElements = document.querySelectorAll('button, [role="button"]');
    let passed = 0;
    let failed = 0;

    interactiveElements.forEach((el, index) => {
      const hasAriaLabel = el.hasAttribute('aria-label');
      const hasAriaLabelledby = el.hasAttribute('aria-labelledby');
      const hasTitle = el.hasAttribute('title');
      const hasTextContent = el.textContent.trim().length > 0;

      if (hasAriaLabel || hasAriaLabelledby || hasTitle || hasTextContent) {
        passed++;
        const label = el.getAttribute('aria-label') ||
                     el.getAttribute('title') ||
                     el.textContent.trim().substring(0, 30);
        this.results.passed.push(`Button ${index + 1} has label: "${label}"`);
      } else {
        failed++;
        this.results.failed.push(`Button ${index + 1} has NO accessible label`);
        console.warn('❌ Unlabeled button:', el);
      }
    });

    console.log(`✅ Passed: ${passed} buttons with labels`);
    console.log(`❌ Failed: ${failed} buttons without labels`);
  }

  /**
   * Test 3: Check focus indicators
   */
  testFocusIndicators() {
    console.log('\n🧪 Testing: Focus Indicators');

    const focusableElements = document.querySelectorAll('button, a, [tabindex="0"]');
    let passed = 0;
    let failed = 0;

    focusableElements.forEach((el, index) => {
      el.focus();
      const styles = window.getComputedStyle(el);

      // Check if there's an outline or custom focus styling
      const hasOutline = styles.outline !== 'none' &&
                        styles.outline !== 'rgb(0, 0, 0) none 0px' &&
                        styles.outline !== '';

      const hasBoxShadow = styles.boxShadow !== 'none';
      const hasBorder = styles.borderWidth !== '0px';

      if (hasOutline || hasBoxShadow || hasBorder) {
        passed++;
        this.results.passed.push(`Element ${index + 1} has visible focus indicator`);
      } else {
        failed++;
        this.results.failed.push(`Element ${index + 1} lacks focus indicator`);
        console.warn('❌ No focus indicator:', el);
      }
    });

    // Blur to clean up
    document.activeElement?.blur();

    console.log(`✅ Passed: ${passed} elements with focus indicators`);
    console.log(`❌ Failed: ${failed} elements without focus indicators`);
  }

  /**
   * Test 4: Check semantic HTML structure
   */
  testSemanticStructure() {
    console.log('\n🧪 Testing: Semantic HTML Structure');

    const checks = [
      { selector: 'header[role="banner"]', name: 'Banner header' },
      { selector: 'nav[aria-label]', name: 'Navigation with label' },
      { selector: 'main[role="main"]', name: 'Main content area' },
      { selector: 'aside[role="complementary"]', name: 'Complementary sidebar' },
      { selector: '[role="progressbar"]', name: 'Progress indicator' },
      { selector: '[role="status"]', name: 'Status announcements' },
      { selector: 'article', name: 'Article element' }
    ];

    checks.forEach(check => {
      const element = document.querySelector(check.selector);
      if (element) {
        this.results.passed.push(`Found: ${check.name}`);
        console.log(`✅ Found: ${check.name}`);
      } else {
        this.results.failed.push(`Missing: ${check.name}`);
        console.log(`❌ Missing: ${check.name}`);
      }
    });
  }

  /**
   * Test 5: Check heading hierarchy
   */
  testHeadingHierarchy() {
    console.log('\n🧪 Testing: Heading Hierarchy');

    const headings = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
    const hierarchy = [];

    headings.forEach(h => {
      const level = parseInt(h.tagName[1]);
      const text = h.textContent.trim().substring(0, 50);
      hierarchy.push({ level, text });
    });

    // Check for skipped levels
    let previousLevel = 0;
    let hasIssues = false;

    hierarchy.forEach((h, index) => {
      if (index === 0 && h.level !== 1) {
        this.results.warnings.push(`First heading is H${h.level}, should be H1`);
        hasIssues = true;
      }

      if (h.level > previousLevel + 1) {
        this.results.warnings.push(`Heading level skipped: H${previousLevel} → H${h.level}: "${h.text}"`);
        hasIssues = true;
      }

      previousLevel = h.level;
      console.log(`${'  '.repeat(h.level - 1)}H${h.level}: ${h.text}`);
    });

    if (!hasIssues) {
      this.results.passed.push('Heading hierarchy is correct');
      console.log('✅ Heading hierarchy is valid');
    } else {
      console.log('⚠️ Heading hierarchy has issues');
    }
  }

  /**
   * Test 6: Simulate keyboard navigation
   */
  async testKeyboardNavigation() {
    console.log('\n🧪 Testing: Keyboard Navigation Flow');

    // Get all focusable elements in DOM order
    const focusableElements = Array.from(document.querySelectorAll(
      'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
    ));

    console.log(`Found ${focusableElements.length} focusable elements`);

    // Test Tab navigation order
    let previousElement = null;
    for (let i = 0; i < Math.min(focusableElements.length, 10); i++) {
      const element = focusableElements[i];
      element.focus();

      await new Promise(resolve => setTimeout(resolve, 100)); // Wait for focus

      if (document.activeElement === element) {
        const label = element.getAttribute('aria-label') ||
                     element.textContent.trim().substring(0, 30) ||
                     element.tagName;
        console.log(`Tab ${i + 1}: ✅ ${label}`);
        this.results.passed.push(`Tab order ${i + 1}: ${label}`);
      } else {
        console.log(`Tab ${i + 1}: ❌ Failed to focus element`);
        this.results.failed.push(`Tab order ${i + 1}: Failed to focus`);
      }

      previousElement = element;
    }

    // Blur to clean up
    document.activeElement?.blur();
  }

  /**
   * Test 7: Check color contrast (requires manual verification)
   */
  testColorContrast() {
    console.log('\n🧪 Testing: Color Contrast (Manual Check Required)');
    console.log('ℹ️ Use Chrome DevTools Lighthouse for automated contrast checking');
    console.log('ℹ️ Or use WebAIM Contrast Checker: https://webaim.org/resources/contrastchecker/');

    // List elements to manually check
    const elementsToCheck = [
      { selector: '.text-gray-600', name: 'Secondary text' },
      { selector: '.text-primary-600', name: 'Primary buttons' },
      { selector: '.text-green-600', name: 'Success status' },
      { selector: '.text-amber-600', name: 'Warning status' },
      { selector: '.text-red-600', name: 'Error status' }
    ];

    console.log('\nElements to manually verify:');
    elementsToCheck.forEach(item => {
      const element = document.querySelector(item.selector);
      if (element) {
        const styles = window.getComputedStyle(element);
        console.log(`- ${item.name}: color=${styles.color}, background=${styles.backgroundColor}`);
      }
    });

    this.results.warnings.push('Color contrast requires manual verification');
  }

  /**
   * Test 8: Check live regions
   */
  testLiveRegions() {
    console.log('\n🧪 Testing: Live Regions for Screen Readers');

    const liveRegions = document.querySelectorAll('[aria-live]');

    if (liveRegions.length > 0) {
      console.log(`✅ Found ${liveRegions.length} live regions`);
      liveRegions.forEach((region, index) => {
        const liveValue = region.getAttribute('aria-live');
        const atomic = region.getAttribute('aria-atomic');
        const role = region.getAttribute('role');
        console.log(`  ${index + 1}. aria-live="${liveValue}", role="${role}", atomic="${atomic}"`);
        this.results.passed.push(`Live region ${index + 1}: ${liveValue}`);
      });
    } else {
      console.log('⚠️ No live regions found');
      this.results.warnings.push('No ARIA live regions found for dynamic announcements');
    }
  }

  /**
   * Run all tests
   */
  async runAllTests() {
    console.log('🚀 Starting Keyboard Accessibility Tests\n');
    console.log('=' .repeat(60));

    this.testInteractiveElements();
    this.testAriaLabels();
    this.testFocusIndicators();
    this.testSemanticStructure();
    this.testHeadingHierarchy();
    await this.testKeyboardNavigation();
    this.testColorContrast();
    this.testLiveRegions();

    this.printSummary();
  }

  /**
   * Print test summary
   */
  printSummary() {
    console.log('\n' + '='.repeat(60));
    console.log('📊 TEST SUMMARY');
    console.log('='.repeat(60));

    console.log(`\n✅ PASSED: ${this.results.passed.length} checks`);
    console.log(`❌ FAILED: ${this.results.failed.length} checks`);
    console.log(`⚠️  WARNINGS: ${this.results.warnings.length} items`);

    if (this.results.failed.length > 0) {
      console.log('\n❌ Failed Checks:');
      this.results.failed.forEach((msg, i) => {
        console.log(`  ${i + 1}. ${msg}`);
      });
    }

    if (this.results.warnings.length > 0) {
      console.log('\n⚠️  Warnings:');
      this.results.warnings.forEach((msg, i) => {
        console.log(`  ${i + 1}. ${msg}`);
      });
    }

    const totalTests = this.results.passed.length + this.results.failed.length;
    const passRate = totalTests > 0 ? ((this.results.passed.length / totalTests) * 100).toFixed(1) : 0;

    console.log(`\n📈 Pass Rate: ${passRate}%`);

    if (passRate >= 95) {
      console.log('🎉 Excellent! Accessibility is well implemented.');
    } else if (passRate >= 80) {
      console.log('👍 Good! Minor improvements needed.');
    } else if (passRate >= 60) {
      console.log('⚠️  Fair. Several issues need attention.');
    } else {
      console.log('❌ Poor. Major accessibility improvements required.');
    }

    console.log('\n💡 Next Steps:');
    console.log('  1. Fix all failed checks');
    console.log('  2. Address warnings');
    console.log('  3. Test with real screen readers (NVDA, VoiceOver, JAWS)');
    console.log('  4. Run Lighthouse accessibility audit');
    console.log('  5. Test with keyboard only (no mouse)');
    console.log('\n' + '='.repeat(60));
  }

  /**
   * Export results as JSON
   */
  exportResults() {
    return JSON.stringify(this.results, null, 2);
  }
}

// Auto-run when loaded in console
console.log('🧪 Keyboard Accessibility Tester loaded!');
console.log('Run: await new KeyboardAccessibilityTester().runAllTests()');
console.log('Or create instance: const tester = new KeyboardAccessibilityTester()');

// Example usage:
// const tester = new KeyboardAccessibilityTester();
// await tester.runAllTests();
// console.log(tester.exportResults());
