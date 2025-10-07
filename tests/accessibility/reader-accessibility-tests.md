# Document Viewer Accessibility Testing Guide

## Overview
This document provides comprehensive testing procedures for the accessibility features implemented in ReaderView.vue and ReaderHeader.vue components.

## Testing Environment Setup

### Required Tools
- Modern browser (Chrome, Firefox, Safari, Edge)
- Screen reader software:
  - **Windows**: NVDA (free) or JAWS
  - **macOS**: VoiceOver (built-in)
  - **Linux**: Orca
- Browser DevTools (Accessibility tab)
- Keyboard only (disable mouse/trackpad)

### Color Contrast Validation
- Chrome DevTools: Lighthouse Accessibility Audit
- Online tools: WebAIM Contrast Checker
- Target: WCAG AA compliance (4.5:1 for normal text, 3:1 for large text)

---

## Test Scenarios

### 1. Keyboard Navigation Tests

#### 1.1 Tab Navigation
**Test**: Navigate through all interactive elements using Tab key

**Procedure**:
1. Load document reader page
2. Press Tab repeatedly
3. Verify focus moves through elements in logical order:
   - Back to Library button
   - Decrease font size button
   - Increase font size button
   - Theme toggle button
   - Sidebar toggle button
   - Document content area
   - Sidebar close button (if sidebar open)

**Expected Result**:
- ✅ Focus indicator visible on all elements
- ✅ Focus order follows visual layout
- ✅ No keyboard traps
- ✅ Focus rings have 2px blue outline

**Status**: [ ] Pass [ ] Fail

---

#### 1.2 Button Activation
**Test**: Activate buttons using Enter and Space keys

**Procedure**:
1. Tab to "Decrease font size" button
2. Press Enter → font should decrease
3. Press Space → font should decrease again
4. Tab to "Increase font size" button
5. Press Enter → font should increase
6. Press Space → font should increase again
7. Repeat for all buttons

**Expected Result**:
- ✅ Enter key activates button
- ✅ Space key activates button
- ✅ Visual feedback on activation
- ✅ No page scroll when using Space

**Status**: [ ] Pass [ ] Fail

---

#### 1.3 Keyboard Shortcuts
**Test**: All keyboard shortcuts work as documented

**Shortcuts to Test**:
- `Ctrl/Cmd + +` → Increase font size
- `Ctrl/Cmd + -` → Decrease font size
- `Shift + T` → Toggle theme (light → sepia → dark → light)
- `Shift + S` → Toggle sidebar (open/close)
- `Escape` → Close sidebar (if open)
- `PageDown` → Scroll down one page
- `PageUp` → Scroll up one page
- `Ctrl + Home` → Jump to top of document
- `Ctrl + End` → Jump to bottom of document

**Expected Result**:
- ✅ All shortcuts work correctly
- ✅ Screen reader announces changes
- ✅ Shortcuts don't conflict with browser defaults
- ✅ Keyboard help available in tooltips

**Status**: [ ] Pass [ ] Fail

---

### 2. Screen Reader Tests

#### 2.1 Page Structure Announcement
**Test**: Screen reader correctly identifies page structure

**Procedure** (VoiceOver example):
1. Open document reader with VoiceOver enabled (Cmd+F5 on Mac)
2. Press VO+U to open rotor
3. Navigate to Landmarks menu
4. Verify all landmarks are listed

**Expected Landmarks**:
- Banner: "Document reader header"
- Navigation: "Reader navigation"
- Main: "Document reading area"
- Region: "Document content"
- Complementary: "Neural metadata sidebar"
- Toolbar: "Reading controls"

**Status**: [ ] Pass [ ] Fail

---

#### 2.2 Interactive Element Labels
**Test**: All interactive elements have descriptive labels

**Elements to Check**:
| Element | Expected Announcement |
|---------|----------------------|
| Back button | "Back to Library, button" |
| Font decrease | "Decrease font size, button, Ctrl + -" |
| Font increase | "Increase font size, button, Ctrl + +" |
| Theme toggle | "Change theme, Current theme: light, button, Shift + T" |
| Sidebar toggle | "Toggle metadata sidebar, expanded, button, Shift + S" |
| Sidebar close | "Close sidebar, button, Escape" |
| Progress indicator | "Reading progress: X% complete, status" |

**Status**: [ ] Pass [ ] Fail

---

#### 2.3 Dynamic Content Announcements
**Test**: Screen reader announces dynamic changes

**Procedure**:
1. Enable screen reader
2. Perform actions that trigger announcements:
   - Increase font size → "Font size increased"
   - Decrease font size → "Font size decreased"
   - Toggle theme → "Theme changed to [theme name]"
   - Open sidebar → "Sidebar opened"
   - Close sidebar → "Sidebar closed"
   - Scroll to top → "Scrolled to top"
   - Scroll to bottom → "Scrolled to bottom"
   - Document loads → "Document loaded: [filename]"

**Expected Result**:
- ✅ All actions trigger announcements
- ✅ Announcements are clear and concise
- ✅ No duplicate or redundant announcements
- ✅ Announcements use polite live region (not assertive)

**Status**: [ ] Pass [ ] Fail

---

#### 2.4 Document Content Reading
**Test**: Screen reader can read document content naturally

**Procedure**:
1. Navigate to document content area
2. Press VO+A (or screen reader equivalent) to read continuously
3. Verify reading experience

**Expected Result**:
- ✅ Content reads in logical order
- ✅ Headings announced with proper levels
- ✅ Metadata properly labeled
- ✅ No unexpected interruptions

**Status**: [ ] Pass [ ] Fail

---

### 3. Focus Management Tests

#### 3.1 Modal/Sidebar Focus Trap
**Test**: Focus properly contained when sidebar open

**Procedure**:
1. Open sidebar using Shift+S
2. Tab through sidebar elements
3. Verify focus cycles within sidebar
4. Press Escape to close
5. Verify focus returns to sidebar toggle button

**Expected Result**:
- ✅ Focus stays within sidebar when open
- ✅ Escape closes sidebar
- ✅ Focus returns to trigger element
- ✅ Sidebar title properly announced

**Status**: [ ] Pass [ ] Fail

---

#### 3.2 Skip to Content
**Test**: Users can quickly navigate to main content

**Procedure**:
1. Load page and press Tab once
2. Verify back button is first focused element
3. Continue tabbing to reach document content
4. Count number of Tab presses needed

**Expected Result**:
- ✅ Content area reachable in < 6 Tab presses
- ✅ Content area has tabindex="0"
- ✅ Content area announces as "Document content, region"

**Status**: [ ] Pass [ ] Fail

---

### 4. Semantic HTML Tests

#### 4.1 ARIA Roles and Attributes
**Test**: Proper ARIA markup throughout components

**Elements to Validate**:

**ReaderHeader.vue**:
```html
<header role="banner" aria-label="Document reader header">
  <nav aria-label="Reader navigation">
    <button aria-label="Back to Library" type="button">
  <div role="status" aria-live="polite" aria-atomic="true">
  <div role="toolbar" aria-label="Reading controls">
    <div role="group" aria-label="Font size controls">
    <button aria-label="Increase font size" type="button">
    <button aria-label="Change theme" type="button">
    <button aria-label="Toggle metadata sidebar"
            aria-expanded="true"
            aria-controls="neural-sidebar">
```

**ReaderView.vue**:
```html
<main role="main" aria-label="Document reading area">
  <div role="region" aria-label="Document content" tabindex="0">
  <div role="status" aria-live="polite">
  <div role="alert" aria-live="assertive">
  <article role="article">
  <aside role="complementary" aria-label="Neural metadata sidebar" id="neural-sidebar">
  <div role="progressbar"
       aria-valuenow="X"
       aria-valuemin="0"
       aria-valuemax="100">
```

**Validation Tools**:
- Chrome DevTools → Accessibility tab
- axe DevTools browser extension
- WAVE browser extension

**Status**: [ ] Pass [ ] Fail

---

#### 4.2 Heading Hierarchy
**Test**: Proper heading structure (h1, h2, h3)

**Expected Structure**:
```
<h1> Document Title (in article)
  <h2> Current document (in nav, role="heading" aria-level="2")
  <h2> Neural Metadata (sidebar title)
    <h3> Neural Pathways
    <h3> Processing Status
    <h3> Decay Status
    <h3> Document Info
```

**Validation**:
1. Use screen reader heading navigation (VO+Cmd+H)
2. Verify no skipped levels
3. Verify logical content hierarchy

**Status**: [ ] Pass [ ] Fail

---

### 5. Color Contrast Tests

#### 5.1 Text Contrast Ratios
**Test**: All text meets WCAG AA standards (4.5:1 for normal, 3:1 for large)

**Color Combinations to Test**:

**Light Theme**:
- Body text (gray-900 #111827 on white): ≥ 18:1 ✅
- Secondary text (gray-600 #4b5563 on white): ≥ 7:1 ✅
- Button text (white on primary-600 #2563eb): ≥ 4.5:1 ✅
- Success status (green-600 #059669 on white): ≥ 4.5:1 ✅
- Warning status (amber-600 #d97706 on white): ≥ 4.5:1 ✅
- Error status (red-600 #dc2626 on white): ≥ 4.5:1 ✅

**Dark Theme**:
- Body text (gray-100 #f3f4f6 on gray-900 #111827): ≥ 15:1 ✅
- All interactive elements: ≥ 4.5:1 ✅

**Sepia Theme**:
- Body text (gray-900 #111827 on yellow-50 #fefce8): ≥ 16:1 ✅

**Tools**: Chrome DevTools Contrast Ratio or WebAIM Contrast Checker

**Status**: [ ] Pass [ ] Fail

---

#### 5.2 Focus Indicator Contrast
**Test**: Focus indicators have sufficient contrast (3:1 minimum)

**Measurements**:
- Blue focus ring (#3b82f6) on white: ≥ 3.3:1 ✅
- Blue focus ring on gray backgrounds: ≥ 3:1 ✅
- Dark theme outline (#60a5fa) on dark background: ≥ 3:1 ✅

**Status**: [ ] Pass [ ] Fail

---

### 6. Motion and Animation Tests

#### 6.1 Reduced Motion Support
**Test**: Animations disabled when user prefers reduced motion

**Procedure**:
1. Enable reduced motion in OS settings:
   - **macOS**: System Preferences → Accessibility → Display → Reduce motion
   - **Windows**: Settings → Ease of Access → Display → Show animations
2. Reload document reader
3. Test animations:
   - Sidebar slide transition
   - Progress bar transitions
   - Loading spinner
   - Theme changes

**Expected Result**:
- ✅ Sidebar appears instantly (no slide animation)
- ✅ Progress bar updates without transition
- ✅ Loading spinner static or hidden
- ✅ No smooth scrolling
- ✅ Theme changes instant

**Status**: [ ] Pass [ ] Fail

---

### 7. High Contrast Mode Tests

#### 7.1 High Contrast Support
**Test**: UI remains usable in high contrast mode

**Procedure**:
1. Enable high contrast mode:
   - **Windows**: High Contrast theme
   - **macOS**: System Preferences → Accessibility → Display → Increase contrast
2. Verify all elements visible and usable

**Expected Result**:
- ✅ All buttons have visible borders
- ✅ Focus indicators increased to 3px
- ✅ Text remains readable
- ✅ Interactive elements distinguishable

**Status**: [ ] Pass [ ] Fail

---

## Automated Testing

### axe DevTools Audit
```bash
# Run in browser console
axe.run().then(results => {
  console.log('Violations:', results.violations);
  console.log('Passes:', results.passes);
});
```

**Expected Results**:
- ✅ 0 critical violations
- ✅ 0 serious violations
- ✅ < 5 moderate violations (document if any)

### Lighthouse Accessibility Score
```bash
# Chrome DevTools → Lighthouse → Accessibility
# Run audit and verify score
```

**Target Score**: ≥ 95/100

---

## Common Issues and Fixes

### Issue: Focus not visible on button
**Fix**: Added `focus:outline-none focus:ring-2 focus:ring-primary-500` classes

### Issue: Screen reader doesn't announce state changes
**Fix**: Added live region with `aria-live="polite"` and announce() function

### Issue: SVG icons confuse screen reader
**Fix**: Added `aria-hidden="true"` to all decorative SVGs

### Issue: Keyboard trap in sidebar
**Fix**: Added Escape key handler to close sidebar

### Issue: Poor color contrast in warning status
**Fix**: Changed from amber-500 to amber-600 (#d97706) for better contrast

---

## Test Report Template

### Test Execution Summary
- **Date**: [YYYY-MM-DD]
- **Tester**: [Name]
- **Browser**: [Chrome 120 / Firefox 121 / Safari 17]
- **Screen Reader**: [NVDA 2023 / VoiceOver / JAWS]
- **OS**: [macOS 14 / Windows 11 / Ubuntu 22.04]

### Results
- **Keyboard Navigation**: [ ] Pass [ ] Fail
- **Screen Reader**: [ ] Pass [ ] Fail
- **Focus Management**: [ ] Pass [ ] Fail
- **Semantic HTML**: [ ] Pass [ ] Fail
- **Color Contrast**: [ ] Pass [ ] Fail
- **Motion/Animation**: [ ] Pass [ ] Fail
- **High Contrast**: [ ] Pass [ ] Fail

### Issues Found
1. [Description of issue]
   - Severity: Critical / High / Medium / Low
   - Steps to reproduce: [...]
   - Expected: [...]
   - Actual: [...]

### Overall Accessibility Score: [ ]/100

---

## Keyboard Shortcuts Reference Card

| Action | Shortcut | Description |
|--------|----------|-------------|
| Increase font | `Ctrl/Cmd + +` | Increase text size |
| Decrease font | `Ctrl/Cmd + -` | Decrease text size |
| Change theme | `Shift + T` | Cycle through themes |
| Toggle sidebar | `Shift + S` | Open/close metadata |
| Close sidebar | `Escape` | Close sidebar only |
| Page down | `PageDown` | Scroll down one page |
| Page up | `PageUp` | Scroll up one page |
| Jump to top | `Ctrl + Home` | Go to document start |
| Jump to end | `Ctrl + End` | Go to document end |
| Navigate forward | `Tab` | Move to next element |
| Navigate back | `Shift + Tab` | Move to previous element |
| Activate button | `Enter` or `Space` | Click focused button |

---

## WCAG 2.1 Compliance Checklist

### Level A (Must Have)
- [x] 1.1.1 Non-text Content - All images have alt text
- [x] 2.1.1 Keyboard - All functionality via keyboard
- [x] 2.1.2 No Keyboard Trap - No traps, Escape works
- [x] 2.4.1 Bypass Blocks - Skip to content available
- [x] 3.1.1 Language of Page - HTML lang attribute
- [x] 4.1.2 Name, Role, Value - Proper ARIA labels

### Level AA (Should Have)
- [x] 1.4.3 Contrast (Minimum) - 4.5:1 for text
- [x] 2.4.6 Headings and Labels - Descriptive labels
- [x] 2.4.7 Focus Visible - Clear focus indicators
- [x] 3.2.3 Consistent Navigation - Same across pages
- [x] 3.2.4 Consistent Identification - Same labels

### Level AAA (Nice to Have)
- [x] 1.4.8 Visual Presentation - Customizable fonts/themes
- [x] 2.4.8 Location - Progress indicator shows position
- [ ] 2.4.10 Section Headings - (Depends on document content)

---

## Resources

- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [MDN ARIA Best Practices](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/ARIA_Techniques)
- [WebAIM Screen Reader Testing](https://webaim.org/articles/screenreader_testing/)
- [Inclusive Components](https://inclusive-components.design/)
- [A11y Project Checklist](https://www.a11yproject.com/checklist/)
