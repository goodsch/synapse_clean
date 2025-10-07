# XSS Vulnerability Fix - Implementation Guide

**Issue**: SYNAP-57 - XSS vulnerability in search result highlighting
**Priority**: 🔴 **CRITICAL** - Blocks production deployment
**Estimated Time**: 2-3 hours

---

## The Vulnerability

**Location**: `src/neurogarden/src/components/Search/SearchResults.vue` (lines 87-88, 93-96)

```vue
<!-- VULNERABLE CODE -->
<h3 v-html="highlightMatches(result.filename, query)"></h3>
<p v-html="highlightMatches(result.excerpt, query)"></p>
```

**Problem**: User input (search query) is inserted into DOM without sanitization.

**Attack Example**:
```javascript
query = "<img src=x onerror=alert('XSS')>"
// This will execute JavaScript when rendered
```

---

## The Fix

### Good News ✅

**DOMPurify is already installed!**
```json
"dompurify": "^3.2.7",
"@types/dompurify": "^3.0.5"
```

### Implementation Steps

**1. Update SearchResults.vue**

Replace the `highlightMatches` function with this secure version:

```vue
<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import DOMPurify from 'dompurify'  // ADD THIS IMPORT

// ... existing props and state ...

// REPLACE THIS FUNCTION
function highlightMatches(text, query) {
  if (!text || !query) return text

  // Step 1: Escape HTML entities in both text and query
  const escapedText = escapeHtml(text)
  const escapedQuery = escapeHtml(query)

  // Step 2: Apply highlighting to safe text
  const terms = escapedQuery.trim().split(/\s+/)
  let highlighted = escapedText

  terms.forEach(term => {
    const regex = new RegExp(`(${escapeRegExp(term)})`, 'gi')
    highlighted = highlighted.replace(
      regex,
      '<mark class="bg-yellow-200 text-gray-900 font-medium">$1</mark>'
    )
  })

  // Step 3: Sanitize with DOMPurify (only allow <mark> tags)
  return DOMPurify.sanitize(highlighted, {
    ALLOWED_TAGS: ['mark'],
    ALLOWED_ATTR: ['class'],
    KEEP_CONTENT: true
  })
}

// ADD THIS HELPER FUNCTION
function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}

// KEEP EXISTING escapeRegExp FUNCTION (line 311)
function escapeRegExp(string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
</script>
```

**2. Test the Fix**

Create test file: `tests/unit/components/SearchResults.test.js`

```javascript
import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import SearchResults from '@/components/Search/SearchResults.vue'

describe('SearchResults XSS Protection', () => {
  it('should escape malicious script tags', async () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [{
          id: '1',
          filename: 'test.pdf',
          excerpt: 'Normal text',
          type: 'pdf',
          relevance: 0.9
        }],
        query: '<script>alert("XSS")</script>',
        totalResults: 1,
        currentPage: 1,
        perPage: 20
      }
    })

    // The malicious script should be escaped
    expect(wrapper.html()).not.toContain('<script>alert("XSS")</script>')
    expect(wrapper.html()).toContain('&lt;script&gt;')
  })

  it('should escape img onerror attacks', async () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [{
          id: '1',
          filename: 'test.pdf',
          excerpt: 'Normal text',
          type: 'pdf',
          relevance: 0.9
        }],
        query: '<img src=x onerror=alert("XSS")>',
        totalResults: 1,
        currentPage: 1,
        perPage: 20
      }
    })

    // The malicious img tag should be escaped
    expect(wrapper.html()).not.toContain('<img src=x')
    expect(wrapper.html()).not.toContain('onerror=')
  })

  it('should only allow mark tags with class attribute', async () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [{
          id: '1',
          filename: 'Important document',
          excerpt: 'This is an important document',
          type: 'pdf',
          relevance: 0.9
        }],
        query: 'important',
        totalResults: 1,
        currentPage: 1,
        perPage: 20
      }
    })

    // Should contain safe mark tags
    expect(wrapper.html()).toContain('<mark class="bg-yellow-200')
    expect(wrapper.html()).toContain('important</mark>')
  })

  it('should handle mixed content safely', async () => {
    const wrapper = mount(SearchResults, {
      props: {
        results: [{
          id: '1',
          filename: 'test.pdf',
          excerpt: 'Search for <script>alert("bad")</script> terms',
          type: 'pdf',
          relevance: 0.9
        }],
        query: 'Search',
        totalResults: 1,
        currentPage: 1,
        perPage: 20
      }
    })

    // Should highlight "Search" but escape script tag
    expect(wrapper.html()).toContain('<mark')
    expect(wrapper.html()).toContain('Search</mark>')
    expect(wrapper.html()).not.toContain('<script>')
    expect(wrapper.html()).toContain('&lt;script&gt;')
  })
})
```

**3. Run Tests**

```bash
cd src/neurogarden
npm run test:unit
```

**4. Manual Testing**

Test these XSS payloads in the search interface:

```javascript
// Test cases
const xssPayloads = [
  '<script>alert("XSS")</script>',
  '<img src=x onerror=alert("XSS")>',
  '<svg onload=alert("XSS")>',
  'javascript:alert("XSS")',
  '<iframe src="javascript:alert(\'XSS\')">',
  '<body onload=alert("XSS")>',
  '<input onfocus=alert("XSS") autofocus>',
  '<marquee onstart=alert("XSS")>',
  '<a href="javascript:alert(\'XSS\')">Click</a>',
  '<div style="background:url(javascript:alert(\'XSS\'))">',
]
```

**Expected Results**:
- ✅ No JavaScript execution
- ✅ All tags escaped to HTML entities
- ✅ Search terms properly highlighted with `<mark>` tags
- ✅ Normal search functionality works

---

## Alternative Implementation (If DOMPurify Has Issues)

If DOMPurify causes build issues, use this server-side approach:

**1. Backend Implementation** (`src/api/routes/search.py`):

```python
import html
import re
from typing import List

def safe_highlight(text: str, query: str) -> str:
    """
    Server-side highlighting with HTML escaping.

    Args:
        text: Text to highlight
        query: Search query

    Returns:
        HTML-safe text with <mark> tags around matches
    """
    if not text or not query:
        return html.escape(text) if text else ""

    # Escape HTML first
    safe_text = html.escape(text)
    safe_query = html.escape(query)

    # Split query into terms
    terms = safe_query.split()

    # Highlight each term
    for term in terms:
        if not term:
            continue

        # Create case-insensitive pattern
        pattern = re.compile(f'({re.escape(term)})', re.IGNORECASE)
        safe_text = pattern.sub(r'<mark>\1</mark>', safe_text)

    return safe_text

# Update SearchResultResponse model
class SearchResultResponse(BaseModel):
    # ... existing fields ...
    excerpt_highlighted: str  # Pre-highlighted, safe HTML
    title_highlighted: str    # Pre-highlighted, safe HTML

# In search endpoint, add highlighting
results = [
    SearchResultResponse(
        document_id=row.document_id,
        # ... other fields ...
        excerpt=row.excerpt,
        excerpt_highlighted=safe_highlight(row.excerpt, query),
        title_highlighted=safe_highlight(row.title, query),
        # ... remaining fields ...
    )
    for row in rows
]
```

**2. Frontend Update** (`SearchResults.vue`):

```vue
<template>
  <!-- Use pre-highlighted content from backend -->
  <h3 v-html="result.title_highlighted || escapeHtml(result.filename)"></h3>
  <p v-html="result.excerpt_highlighted || escapeHtml(result.excerpt)"></p>
</template>

<script setup>
function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}
</script>
```

---

## Verification Checklist

After implementing the fix:

- [ ] DOMPurify imported and configured
- [ ] `highlightMatches()` function updated
- [ ] `escapeHtml()` helper function added
- [ ] Unit tests created and passing
- [ ] Manual XSS payload testing completed
- [ ] No JavaScript execution from search queries
- [ ] Normal search highlighting still works
- [ ] Code review completed
- [ ] Security scan passed (OWASP ZAP)
- [ ] Documentation updated

---

## Additional Security Measures

### Content Security Policy

Add CSP headers in `src/api/server.js`:

```javascript
const helmet = require('helmet')

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],  // For Tailwind
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'", process.env.API_URL],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    }
  },
  crossOriginEmbedderPolicy: false  // If embedding resources
}))
```

### Input Validation

Add query length limits in `src/api/routes/search.py`:

```python
from fastapi import Query, HTTPException

MAX_QUERY_LENGTH = 1000
MAX_SEARCH_TERMS = 50

@router.post("/text")
async def full_text_search(
    query: str = Query(
        ...,
        min_length=2,
        max_length=MAX_QUERY_LENGTH,
        description="Search query"
    ),
    # ... other params ...
):
    # Validate term count
    terms = query.split()
    if len(terms) > MAX_SEARCH_TERMS:
        raise HTTPException(
            status_code=400,
            detail=f"Query contains too many terms (max {MAX_SEARCH_TERMS})"
        )

    # Continue with search...
```

---

## Deployment Notes

**Before deploying**:

1. ✅ Run full test suite
2. ✅ Perform security scan
3. ✅ Test with real XSS payloads
4. ✅ Verify CSP headers
5. ✅ Check DOMPurify version (latest)
6. ✅ Review all user input points
7. ✅ Update security documentation

**Rollback Plan**:

If issues arise after deployment:

```bash
# Immediate rollback (disable search highlighting)
git revert <commit-hash>
npm run build
pm2 restart neurogarden

# Alternative: Server-side highlighting
# Switch to backend implementation (described above)
```

---

## Estimated Timeline

| Task | Time | Notes |
|------|------|-------|
| Update highlightMatches() | 30 mins | Import DOMPurify, update function |
| Add escapeHtml() helper | 15 mins | Simple helper function |
| Write unit tests | 1 hour | Comprehensive XSS test cases |
| Manual testing | 30 mins | Test all XSS payloads |
| Code review | 30 mins | Security review |
| Documentation | 15 mins | Update this doc |
| **Total** | **3 hours** | Includes testing and review |

---

## Support

**Questions?**
- Security Specialist: Available for consultation
- Reference: `/docs/security/search-security-review.md`
- OWASP XSS Guide: https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html

**Testing Tools**:
- OWASP ZAP: https://www.zaproxy.org/
- XSS Payloads: https://github.com/payloadbox/xss-payload-list

---

**Document Version**: 1.0
**Last Updated**: 2025-09-30
**Next Review**: After implementation
