# PDF Test Fixtures

This directory contains sample PDF files for testing PDF text extraction functionality.

## Test Files

### Valid PDFs
- **simple.pdf** - Single page, plain text (< 1MB)
- **multi-page.pdf** - 10 pages with mixed content (~ 2MB)
- **large.pdf** - 100+ pages for performance testing (~ 10MB)
- **unicode.pdf** - Multi-language content with Unicode characters
- **formatted.pdf** - Tables, lists, and formatted text
- **metadata.pdf** - Rich metadata (author, title, subject, keywords)

### Edge Cases
- **empty-pages.pdf** - PDF with some empty pages
- **images-only.pdf** - PDF with no extractable text (scanned images)
- **whitespace.pdf** - PDF with only whitespace characters
- **special-chars.pdf** - Special characters and symbols
- **long-lines.pdf** - Extremely long lines of text

### Error Cases
- **corrupted.pdf** - Intentionally corrupted PDF file
- **encrypted.pdf** - Password-protected PDF (password: "test123")
- **truncated.pdf** - Incomplete PDF file (truncated)
- **invalid-header.pdf** - PDF with invalid header
- **fake.pdf** - Non-PDF file with .pdf extension

## Generating Test PDFs

You can generate test PDFs using Python:

```python
from pypdf import PdfWriter
from pypdf.generic import NameObject, TextStringObject
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import letter

def create_simple_pdf():
    """Create a simple single-page PDF"""
    c = canvas.Canvas("simple.pdf", pagesize=letter)
    c.drawString(100, 750, "This is a simple test PDF.")
    c.drawString(100, 730, "It contains plain text for extraction testing.")
    c.save()

def create_multipage_pdf():
    """Create a multi-page PDF"""
    c = canvas.Canvas("multi-page.pdf", pagesize=letter)
    for i in range(1, 11):
        c.drawString(100, 750, f"Page {i} of 10")
        c.drawString(100, 730, f"This is page {i} content.")
        c.showPage()
    c.save()

def create_encrypted_pdf():
    """Create a password-protected PDF"""
    c = canvas.Canvas("temp.pdf", pagesize=letter)
    c.drawString(100, 750, "This is encrypted content.")
    c.save()

    # Encrypt the PDF
    from pypdf import PdfReader, PdfWriter
    reader = PdfReader("temp.pdf")
    writer = PdfWriter()

    for page in reader.pages:
        writer.add_page(page)

    writer.encrypt("test123")

    with open("encrypted.pdf", "wb") as f:
        writer.write(f)

    import os
    os.remove("temp.pdf")

# Run generators
if __name__ == "__main__":
    create_simple_pdf()
    create_multipage_pdf()
    create_encrypted_pdf()
    print("Test PDFs generated successfully!")
```

## Usage in Tests

```javascript
import path from 'path';
import fs from 'fs';

const FIXTURES_DIR = path.join(__dirname, '../fixtures/sample-pdfs');

// Load test PDF
const simplePdf = fs.readFileSync(path.join(FIXTURES_DIR, 'simple.pdf'));

// Use in tests
test('should extract text from simple PDF', () => {
  const extracted = extractPdfText(simplePdf);
  expect(extracted).toContain('simple test PDF');
});
```

## Coverage Goals

These fixtures aim to achieve:
- ✅ 100% code path coverage for PDF extraction
- ✅ All error conditions tested
- ✅ Edge cases and boundary conditions
- ✅ Performance benchmarks
- ✅ Security scenarios (encrypted PDFs)
- ✅ Metadata extraction validation

## Maintenance

- Regenerate fixtures when PDF library updates
- Add new fixtures for newly discovered edge cases
- Keep file sizes reasonable (< 10MB for large test)
- Document any special requirements or conditions
