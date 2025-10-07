"""
Security and vulnerability tests for Synapse API endpoints.

Tests cover:
- Input sanitization and XSS prevention
- SQL injection prevention (even though using NoSQL/in-memory)
- Authentication and authorization
- Rate limiting
- CSRF protection
- Request size limits
- Header validation
- Error information disclosure
"""
import pytest
import time
import json
from typing import Dict, Any
from fastapi.testclient import TestClient


class TestInputSanitization:
    """Test input sanitization and XSS prevention."""

    def test_xss_prevention_neural_processing(self, client: TestClient, clean_processors):
        """Test XSS prevention in neural processing endpoints."""
        malicious_payloads = [
            "<script>alert('xss')</script>",
            "javascript:alert('xss')",
            "<img src=x onerror=alert('xss')>",
            "<svg onload=alert('xss')>",
            "';alert('xss');//",
            "<iframe src='javascript:alert(\"xss\")'></iframe>",
            "{{constructor.constructor('alert(1)')()}}"
        ]
        
        for payload in malicious_payloads:
            request_data = {
                "text": f"Normal text {payload} more normal text",
                "mode": "analyze",
                "context": f"Context with {payload}"
            }
            
            response = client.post("/api/neural/process", json=request_data)
            
            # Should either process safely or reject
            assert response.status_code in [200, 400, 422]
            
            if response.status_code == 200:
                response_text = response.text
                # Response should not contain unescaped malicious scripts
                assert "<script>" not in response_text
                assert "javascript:" not in response_text
                assert "onerror=" not in response_text
                assert "onload=" not in response_text

    def test_xss_prevention_knowledge_ingestion(self, client: TestClient, clean_processors):
        """Test XSS prevention in knowledge ingestion endpoints."""
        xss_content = """
        <script>
            fetch('/api/admin/delete-all', {method: 'DELETE'});
            alert('Site compromised');
        </script>
        <p>Normal content with <strong>HTML</strong> tags.</p>
        """
        
        request_data = {
            "content": xss_content,
            "content_type": "html",
            "mode": "fast",
            "tags": ["<script>alert('tag-xss')</script>"]
        }
        
        response = client.post("/api/knowledge/ingest", json=request_data)
        
        # Should handle HTML content safely
        assert response.status_code in [200, 400, 422]
        
        if response.status_code == 200:
            data = response.json()
            # Chunks should not contain executable scripts
            for chunk in data.get("chunks", []):
                chunk_content = chunk.get("content", "")
                assert "fetch(" not in chunk_content
                assert "alert(" not in chunk_content

    def test_html_entity_encoding(self, client: TestClient, clean_processors):
        """Test proper HTML entity encoding in responses."""
        html_entities = [
            "&lt;script&gt;alert('test')&lt;/script&gt;",
            "&amp;#x27; OR 1=1--",
            "&quot;onmouseover=&quot;alert('xss')&quot;",
            "&#x3C;img src=x onerror=alert(1)&#x3E;"
        ]
        
        for entity in html_entities:
            request_data = {
                "text": f"Text with HTML entities: {entity}",
                "mode": "analyze"
            }
            
            response = client.post("/api/neural/process", json=request_data)
            assert response.status_code == 200
            
            # Response should maintain safe encoding
            response_text = response.text
            assert "script>" not in response_text.lower()
            assert "onerror=" not in response_text.lower()

    def test_json_injection_prevention(self, client: TestClient, clean_processors):
        """Test prevention of JSON injection attacks."""
        json_payloads = [
            '{"__proto__": {"admin": true}}',
            '{"constructor": {"prototype": {"admin": true}}}',
            '"<script>alert(1)</script>"',
            '\\u003cscript\\u003ealert(1)\\u003c/script\\u003e'
        ]
        
        for payload in json_payloads:
            # Try injecting via text field
            try:
                request_data = {"text": payload, "mode": "analyze"}
                response = client.post("/api/neural/process", json=request_data)
                
                # Should process safely
                assert response.status_code in [200, 400, 422]
                
                if response.status_code == 200:
                    # Should not leak prototype pollution
                    data = response.json()
                    assert "admin" not in str(data)
                    assert "__proto__" not in str(data)
            
            except json.JSONDecodeError:
                # Invalid JSON should be rejected
                pass


class TestSQLInjectionPrevention:
    """Test SQL injection prevention (applicable to query-like operations)."""

    def test_sql_injection_in_search(self, client: TestClient, populated_knowledge_engine):
        """Test SQL injection prevention in search queries."""
        sql_payloads = [
            "'; DROP TABLE users; --",
            "' OR '1'='1",
            "' UNION SELECT * FROM admin_users --",
            "'; DELETE FROM content; --",
            "' OR 1=1 /*",
            "admin'--",
            "' OR 'a'='a",
            "1' ORDER BY 1--",
            "'; INSERT INTO users VALUES ('hacker', 'password'); --"
        ]
        
        for payload in sql_payloads:
            request_data = {
                "query": f"search term {payload}",
                "max_results": 10
            }
            
            response = client.post("/api/knowledge/search", json=request_data)
            
            # Should handle safely without executing SQL
            assert response.status_code in [200, 400, 422]
            
            if response.status_code == 200:
                data = response.json()
                # Should not contain SQL error messages
                response_text = response.text.lower()
                assert "syntax error" not in response_text
                assert "mysql" not in response_text
                assert "postgresql" not in response_text
                assert "sqlite" not in response_text
                assert "drop table" not in response_text

    def test_nosql_injection_prevention(self, client: TestClient, populated_knowledge_engine):
        """Test NoSQL injection prevention."""
        nosql_payloads = [
            {"$ne": ""},
            {"$gt": ""},
            {"$where": "function() { return true; }"},
            {"$regex": ".*"},
            {"$or": [{"admin": True}]},
            "$where: function() { return true; }",
            "'; return true; var x='"
        ]
        
        for payload in nosql_payloads:
            # Test in query field
            request_data = {
                "query": str(payload),
                "max_results": 5
            }
            
            response = client.post("/api/knowledge/search", json=request_data)
            assert response.status_code in [200, 400, 422]
            
            if response.status_code == 200:
                # Should not execute NoSQL operators
                data = response.json()
                results = data.get("results", [])
                # Should not return all records (which would indicate $ne or similar worked)
                assert len(results) <= 5


class TestAuthenticationSecurity:
    """Test authentication and authorization security."""

    def test_missing_auth_headers(self, client: TestClient):
        """Test behavior with missing authentication headers."""
        # For now, API doesn't require auth, but test structure is ready
        request_data = {
            "text": "Test without auth",
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        # Currently should work without auth
        # When auth is implemented, should return 401
        assert response.status_code in [200, 401]

    def test_invalid_auth_headers(self, client: TestClient):
        """Test behavior with invalid authentication headers."""
        invalid_headers = [
            {"Authorization": "Bearer invalid_token"},
            {"Authorization": "Basic invalid_base64"},
            {"X-API-Key": "invalid_key"},
            {"Authorization": ""},
            {"Authorization": "Bearer "},
            {"X-API-Key": ""}
        ]
        
        request_data = {
            "text": "Test with invalid auth",
            "mode": "analyze"
        }
        
        for headers in invalid_headers:
            response = client.post(
                "/api/neural/process",
                json=request_data,
                headers=headers
            )
            
            # Should either work (no auth required) or return auth error
            assert response.status_code in [200, 401, 403]

    def test_auth_header_injection(self, client: TestClient):
        """Test injection attempts via auth headers."""
        malicious_headers = [
            {"Authorization": "Bearer <script>alert('xss')</script>"},
            {"X-API-Key": "'; DROP TABLE tokens; --"},
            {"Authorization": "Bearer \x00\x01\x02"},
            {"X-Custom-Auth": "admin' OR '1'='1"}
        ]
        
        request_data = {
            "text": "Test header injection",
            "mode": "analyze"
        }
        
        for headers in malicious_headers:
            response = client.post(
                "/api/neural/process",
                json=request_data,
                headers=headers
            )
            
            # Should handle malicious headers safely
            assert response.status_code in [200, 400, 401, 403]
            
            # Response should not leak header content
            if response.status_code >= 400:
                response_text = response.text
                assert "<script>" not in response_text
                assert "DROP TABLE" not in response_text


class TestRateLimitingSecurity:
    """Test rate limiting security measures."""

    def test_rapid_requests_same_ip(self, client: TestClient, clean_processors):
        """Test rate limiting for rapid requests from same IP."""
        request_data = {
            "text": "Rate limiting test",
            "mode": "analyze"
        }
        
        responses = []
        start_time = time.time()
        
        # Send many requests rapidly
        for i in range(20):
            response = client.post("/api/neural/process", json=request_data)
            responses.append(response)
            
            # Small delay to simulate rapid but not simultaneous requests
            time.sleep(0.01)
        
        end_time = time.time()
        
        # Check if rate limiting is applied
        status_codes = [r.status_code for r in responses]
        
        # Either all succeed (no rate limiting) or some are rate limited
        assert all(code in [200, 429] for code in status_codes)
        
        # If rate limited, check headers
        for response in responses:
            if response.status_code == 429:
                # Should include rate limit headers
                assert "retry-after" in response.headers.keys() or "x-ratelimit" in str(response.headers).lower()

    def test_different_rate_limits_by_endpoint(self, client: TestClient, clean_processors):
        """Test different rate limits for different endpoints."""
        endpoints_data = [
            ("/api/neural/process", {"text": "Test", "mode": "analyze"}),
            ("/api/neural/stats", None),
            ("/api/knowledge/stats", None)
        ]
        
        for endpoint, data in endpoints_data:
            responses = []
            
            for i in range(10):
                if data:
                    response = client.post(endpoint, json=data)
                else:
                    response = client.get(endpoint)
                
                responses.append(response)
                time.sleep(0.05)
            
            # Check rate limiting behavior per endpoint
            status_codes = [r.status_code for r in responses]
            
            # Should handle requests appropriately
            assert all(code in [200, 429, 404] for code in status_codes)

    def test_rate_limit_bypass_attempts(self, client: TestClient, clean_processors):
        """Test attempts to bypass rate limiting."""
        bypass_headers = [
            {"X-Forwarded-For": "192.168.1.1"},
            {"X-Real-IP": "10.0.0.1"},
            {"X-Client-IP": "172.16.0.1"},
            {"Client-IP": "203.0.113.1"},
            {"X-Forwarded-For": "127.0.0.1, 8.8.8.8"}
        ] + [{"User-Agent": "Different-Agent-" + str(i)} for i in range(5)]
        
        request_data = {
            "text": "Bypass test",
            "mode": "analyze"
        }
        
        for headers in bypass_headers[:-1]:  # Exclude the User-Agent list
            responses = []
            
            for i in range(15):
                response = client.post(
                    "/api/neural/process",
                    json=request_data,
                    headers=headers
                )
                responses.append(response)
                time.sleep(0.02)
            
            # Rate limiting should still apply
            status_codes = [r.status_code for r in responses]
            assert all(code in [200, 429] for code in status_codes)


class TestRequestSizeLimits:
    """Test request size limit security."""

    def test_large_payload_rejection(self, client: TestClient):
        """Test rejection of oversized payloads."""
        # Create very large text payload
        large_text = "A" * (10 * 1024 * 1024)  # 10MB
        
        request_data = {
            "text": large_text,
            "mode": "analyze"
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        # Should reject large payloads
        assert response.status_code in [413, 422, 400]  # Payload Too Large, Validation Error, or Bad Request

    def test_nested_object_depth_limit(self, client: TestClient):
        """Test deep nested object rejection."""
        # Create deeply nested options object
        deep_nested = {"level1": {"level2": {"level3": {"level4": {"level5": {}}}}}}
        for i in range(100):  # Make it very deep
            deep_nested = {f"level{i}": deep_nested}
        
        request_data = {
            "text": "Test deep nesting",
            "mode": "analyze",
            "options": deep_nested
        }
        
        response = client.post("/api/neural/process", json=request_data)
        
        # Should handle or reject appropriately
        assert response.status_code in [200, 400, 422]

    def test_array_size_limits(self, client: TestClient):
        """Test large array handling."""
        # Test with large tags array
        large_tags = [f"tag_{i}" for i in range(1000)]
        
        request_data = {
            "content": "Test large tags",
            "content_type": "text",
            "tags": large_tags
        }
        
        response = client.post("/api/knowledge/ingest", json=request_data)
        
        # Should reject due to tag limit validation
        assert response.status_code == 422
        
        # Test with large text array
        large_texts = [f"Text number {i}" for i in range(100)]
        
        analysis_data = {
            "texts": large_texts
        }
        
        response = client.post("/api/neural/analyze", json=analysis_data)
        
        # Should reject due to text count limit
        assert response.status_code == 422


class TestHeaderValidation:
    """Test HTTP header validation security."""

    def test_malicious_headers(self, client: TestClient, clean_processors):
        """Test handling of malicious HTTP headers."""
        malicious_headers = [
            {"X-Forwarded-Host": "evil.com"},
            {"Host": "attacker.com"},
            {"Referer": "javascript:alert('xss')"},
            {"User-Agent": "<script>alert('ua-xss')</script>"},
            {"Content-Type": "application/json; charset=utf-7"},
            {"X-Requested-With": "'; DROP TABLE headers; --"},
            {"Accept": "text/html, application/xhtml+xml, application/xml;q=0.9, */*;q=0.8, application/json, text/plain, */*"},
            {"Accept-Language": "en-US,en;q=0.9,<script>alert('lang')</script>"},
            {"Accept-Encoding": "gzip, deflate, <iframe src=x>"},
            {"X-Custom": "\x00\x01\x02\x03"}
        ]
        
        request_data = {
            "text": "Header security test",
            "mode": "analyze"
        }
        
        for malicious_header in malicious_headers:
            response = client.post(
                "/api/neural/process",
                json=request_data,
                headers=malicious_header
            )
            
            # Should handle malicious headers safely
            assert response.status_code in [200, 400]
            
            # Response should not reflect header content
            response_text = response.text
            assert "<script>" not in response_text
            assert "DROP TABLE" not in response_text
            assert "evil.com" not in response_text

    def test_header_length_limits(self, client: TestClient):
        """Test HTTP header length limits."""
        # Very long header value
        long_value = "A" * 10000
        
        long_headers = {
            "X-Very-Long-Header": long_value,
            "User-Agent": long_value,
            "Authorization": f"Bearer {long_value}"
        }
        
        request_data = {
            "text": "Long header test",
            "mode": "analyze"
        }
        
        response = client.post(
            "/api/neural/process",
            json=request_data,
            headers=long_headers
        )
        
        # Should handle appropriately (may accept or reject)
        assert response.status_code in [200, 400, 414, 431]  # Request Header Fields Too Large

    def test_header_injection_attempts(self, client: TestClient):
        """Test header injection attempts."""
        injection_attempts = [
            {"X-Test": "normal\r\nX-Injected: malicious"},
            {"X-Test": "normal\nX-Injected: malicious"},
            {"X-Test": "normal\r\n\r\n<script>alert(1)</script>"},
            {"Content-Length": "0\r\nX-Injected: header"}
        ]
        
        request_data = {
            "text": "Header injection test",
            "mode": "analyze"
        }
        
        for headers in injection_attempts:
            response = client.post(
                "/api/neural/process",
                json=request_data,
                headers=headers
            )
            
            # Should reject or sanitize header injection
            assert response.status_code in [200, 400]
            
            # Response headers should not contain injected content
            response_headers = dict(response.headers)
            assert "X-Injected" not in response_headers


class TestErrorInformationDisclosure:
    """Test prevention of information disclosure through errors."""

    def test_error_message_sanitization(self, client: TestClient):
        """Test that error messages don't leak sensitive information."""
        # Trigger various validation errors
        error_requests = [
            ("POST", "/api/neural/process", {"text": ""}),
            ("POST", "/api/knowledge/ingest", {"content": ""}),
            ("GET", "/api/neural/pathways/nonexistent", None),
            ("POST", "/api/neural/pathways/query", {"min_strength": 2.0}),
            ("POST", "/api/knowledge/search", {"query": ""})
        ]
        
        for method, endpoint, data in error_requests:
            if method == "POST":
                response = client.post(endpoint, json=data)
            else:
                response = client.get(endpoint)
            
            if response.status_code >= 400:
                error_text = response.text.lower()
                
                # Should not leak sensitive information
                sensitive_patterns = [
                    "traceback",
                    "stack trace",
                    "internal server error at line",
                    "/home/",
                    "/usr/",
                    "database connection",
                    "sql error",
                    "password",
                    "secret",
                    "token",
                    "api_key",
                    "internal_api"
                ]
                
                for pattern in sensitive_patterns:
                    assert pattern not in error_text, f"Error message leaked sensitive info: {pattern}"

    def test_debug_information_leakage(self, client: TestClient):
        """Test that debug information is not leaked in responses."""
        # Send malformed requests that might trigger debug output
        malformed_requests = [
            {"text": None, "mode": "analyze"},
            {"text": 12345, "mode": "analyze"},
            {"text": ["list", "instead", "of", "string"], "mode": "analyze"},
            {"content": {"dict": "instead of string"}, "content_type": "text"}
        ]
        
        for malformed_data in malformed_requests:
            response = client.post("/api/neural/process", json=malformed_data)
            
            if response.status_code >= 400:
                response_text = response.text
                
                # Should not contain debug information
                debug_patterns = [
                    "__traceback__",
                    "pdb.set_trace",
                    "import pdb",
                    "print(",
                    "console.log",
                    "DEBUG:",
                    "TRACE:"
                ]
                
                for pattern in debug_patterns:
                    assert pattern not in response_text

    def test_server_version_disclosure(self, client: TestClient):
        """Test that server version information is not disclosed."""
        response = client.get("/api/neural/stats")
        
        # Check response headers for server information
        headers = dict(response.headers)
        
        # Should not reveal server technology
        sensitive_headers = [
            "server",
            "x-powered-by",
            "x-aspnet-version",
            "x-runtime"
        ]
        
        for header in sensitive_headers:
            if header in headers:
                value = headers[header].lower()
                # Should not contain version numbers
                assert not any(char.isdigit() for char in value), f"Server header leaked version info: {header}={value}"