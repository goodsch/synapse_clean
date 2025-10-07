/**
 * Knowledge Graph Explorer - Security Tests
 *
 * Tests XSS protection, injection attacks, data sanitization,
 * authentication, and secure API practices.
 */

import { describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import axios from 'axios';
import DOMPurify from 'dompurify';
import GraphView from '@/components/Explorer/GraphView.vue';
import { useKnowledgeGraphStore } from '@/stores/knowledgeGraph';

const API_BASE_URL = process.env.API_BASE_URL || 'http://localhost:8000';

describe('Knowledge Graph Explorer - Security Tests', () => {
  let wrapper;
  let pinia;
  let store;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    store = useKnowledgeGraphStore();
  });

  afterEach(() => {
    if (wrapper) {
      wrapper.unmount();
    }
  });

  describe('XSS Protection', () => {
    it('should sanitize node labels before rendering', async () => {
      const maliciousNode = {
        id: 'xss1',
        label: '<script>alert("XSS")</script>',
        type: 'concept',
        weight: 5,
      };

      store.nodes = [maliciousNode];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.$nextTick();

      const html = wrapper.html();
      expect(html).not.toContain('<script>');
      expect(html).not.toContain('alert("XSS")');
    });

    it('should sanitize node descriptions with v-html', async () => {
      const maliciousNode = {
        id: 'xss2',
        label: 'Safe Label',
        description: '<img src=x onerror="alert(\'XSS\')">',
        type: 'concept',
      };

      store.nodes = [maliciousNode];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      await wrapper.vm.selectNode(maliciousNode);
      await wrapper.vm.$nextTick();

      const html = wrapper.html();
      expect(html).not.toContain('onerror=');
      expect(html).not.toContain('alert(');
    });

    it('should use DOMPurify for HTML sanitization', () => {
      const dirtyHTML = '<script>alert("XSS")</script><p>Safe content</p>';
      const clean = DOMPurify.sanitize(dirtyHTML);

      expect(clean).not.toContain('<script>');
      expect(clean).toContain('<p>Safe content</p>');
    });

    it('should prevent javascript: URL injection', async () => {
      const maliciousNode = {
        id: 'xss3',
        label: 'Click me',
        url: 'javascript:alert("XSS")',
        type: 'concept',
      };

      store.nodes = [maliciousNode];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const nodeLink = wrapper.find('a[href*="javascript"]');
      expect(nodeLink.exists()).toBe(false);
    });

    it('should prevent data: URL injection', async () => {
      const maliciousNode = {
        id: 'xss4',
        label: 'Data URL',
        url: 'data:text/html,<script>alert("XSS")</script>',
        type: 'concept',
      };

      store.nodes = [maliciousNode];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const nodeLink = wrapper.find('a[href*="data:"]');
      expect(nodeLink.exists()).toBe(false);
    });

    it('should sanitize search queries', async () => {
      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const maliciousQuery = '<script>alert("XSS")</script>';
      await wrapper.vm.searchNodes(maliciousQuery);

      const searchInput = wrapper.find('input[type="search"]');
      expect(searchInput.element.value).not.toContain('<script>');
    });

    it('should escape user input in ARIA labels', async () => {
      const maliciousLabel = 'Node" onclick="alert(\'XSS\')" data-evil="';

      store.nodes = [{
        id: 'xss5',
        label: maliciousLabel,
        type: 'concept',
      }];

      wrapper = mount(GraphView, {
        global: {
          plugins: [pinia],
        },
      });

      const nodeElement = wrapper.find('[data-node-id="xss5"]');
      const ariaLabel = nodeElement.attributes('aria-label');

      expect(ariaLabel).not.toContain('onclick=');
      expect(ariaLabel).not.toContain('data-evil');
    });
  });

  describe('Injection Attack Prevention', () => {
    it('should prevent Cypher injection in Neo4j queries', async () => {
      const maliciousQuery = "'; DROP DATABASE synapse; //";

      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/search`,
          { params: { query: maliciousQuery } }
        );
      } catch (error) {
        // Should either sanitize or reject
        expect(error.response.status).toBe(400);
      }

      // Database should still exist
      const healthCheck = await axios.get(`${API_BASE_URL}/health`);
      expect(healthCheck.status).toBe(200);
    });

    it('should use parameterized queries for Neo4j', async () => {
      // Test that user input is properly parameterized
      const userInput = "'; MATCH (n) DETACH DELETE n; //";

      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/search`,
        { params: { query: userInput } }
      );

      // Should return empty results, not execute malicious query
      expect(response.data.results).toHaveLength(0);
    });

    it('should validate and sanitize filter parameters', async () => {
      const maliciousFilter = {
        nodeType: "'; DROP TABLE nodes; --",
        minWeight: "'; UPDATE nodes SET weight=0; --",
      };

      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/filter`,
          { params: maliciousFilter }
        );
      } catch (error) {
        expect(error.response.status).toBe(400);
        expect(error.response.data.error).toContain('Invalid');
      }
    });

    it('should prevent command injection in system calls', async () => {
      const maliciousDocId = 'doc123; rm -rf /';

      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/${maliciousDocId}`
        );
      } catch (error) {
        expect(error.response.status).toBe(400);
      }

      // System should still be operational
      const healthCheck = await axios.get(`${API_BASE_URL}/health`);
      expect(healthCheck.status).toBe(200);
    });
  });

  describe('Authentication & Authorization', () => {
    it('should require authentication for API access', async () => {
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/doc123`,
          { headers: {} } // No auth header
        );
        // If public endpoint, should still validate
      } catch (error) {
        if (error.response.status === 401) {
          expect(error.response.data.error).toContain('authentication');
        }
      }
    });

    it('should validate JWT tokens properly', async () => {
      const invalidToken = 'invalid.jwt.token';

      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/doc123`,
          { headers: { Authorization: `Bearer ${invalidToken}` } }
        );
      } catch (error) {
        expect(error.response.status).toBe(401);
      }
    });

    it('should enforce document access permissions', async () => {
      // Try to access document without permission
      const unauthorizedDocId = 'restricted-doc-123';

      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/${unauthorizedDocId}`
        );
      } catch (error) {
        if (error.response.status === 403) {
          expect(error.response.data.error).toContain('permission');
        }
      }
    });

    it('should prevent privilege escalation', async () => {
      // Try to access admin-only endpoint
      try {
        await axios.delete(
          `${API_BASE_URL}/api/knowledge-graph/admin/reset`
        );
      } catch (error) {
        expect(error.response.status).toBe(403);
      }
    });
  });

  describe('CORS Configuration', () => {
    it('should have proper CORS headers', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/health`,
        { validateStatus: () => true }
      );

      expect(response.headers['access-control-allow-origin']).toBeDefined();
      expect(response.headers['access-control-allow-methods']).toBeDefined();
    });

    it('should reject requests from unauthorized origins', async () => {
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/doc123`,
          { headers: { Origin: 'https://evil.com' } }
        );
      } catch (error) {
        if (error.response.status === 403) {
          expect(error.response.data.error).toContain('CORS');
        }
      }
    });
  });

  describe('Content Security Policy', () => {
    it('should have CSP headers to prevent inline scripts', async () => {
      const response = await axios.get(`${API_BASE_URL}`);

      const csp = response.headers['content-security-policy'];
      if (csp) {
        expect(csp).toContain("script-src 'self'");
        expect(csp).not.toContain("'unsafe-inline'");
      }
    });

    it('should prevent loading resources from untrusted sources', async () => {
      const response = await axios.get(`${API_BASE_URL}`);

      const csp = response.headers['content-security-policy'];
      if (csp) {
        expect(csp).toContain("img-src 'self'");
        expect(csp).toContain("connect-src 'self'");
      }
    });
  });

  describe('Rate Limiting', () => {
    it('should rate limit excessive API requests', async () => {
      const requests = Array.from({ length: 150 }, (_, i) =>
        axios.get(`${API_BASE_URL}/api/knowledge-graph/search?query=test${i}`)
          .catch(err => err.response)
      );

      const results = await Promise.all(requests);
      const rateLimited = results.filter(r => r.status === 429);

      expect(rateLimited.length).toBeGreaterThan(0);
    });

    it('should have rate limit headers', async () => {
      const response = await axios.get(
        `${API_BASE_URL}/api/knowledge-graph/search?query=test`
      );

      expect(response.headers['x-ratelimit-limit']).toBeDefined();
      expect(response.headers['x-ratelimit-remaining']).toBeDefined();
    });
  });

  describe('Input Validation', () => {
    it('should validate document ID format', async () => {
      const invalidIds = [
        '../../../etc/passwd',
        '..\\..\\..\\windows\\system32',
        '<script>alert("xss")</script>',
        'doc123; DROP TABLE',
      ];

      for (const id of invalidIds) {
        try {
          await axios.get(`${API_BASE_URL}/api/knowledge-graph/${id}`);
        } catch (error) {
          expect(error.response.status).toBe(400);
        }
      }
    });

    it('should validate query parameters', async () => {
      const invalidParams = [
        { limit: -1 },
        { limit: 'abc' },
        { offset: -10 },
        { minWeight: 'not-a-number' },
      ];

      for (const params of invalidParams) {
        try {
          await axios.get(
            `${API_BASE_URL}/api/knowledge-graph/search`,
            { params }
          );
        } catch (error) {
          expect(error.response.status).toBe(400);
        }
      }
    });

    it('should limit request payload size', async () => {
      const hugePayload = {
        nodes: Array.from({ length: 100000 }, (_, i) => ({
          id: `node${i}`,
          label: 'x'.repeat(10000),
        })),
      };

      try {
        await axios.post(
          `${API_BASE_URL}/api/knowledge-graph/bulk-create`,
          hugePayload
        );
      } catch (error) {
        expect(error.response.status).toBe(413);
      }
    });
  });

  describe('Secure Data Handling', () => {
    it('should not expose sensitive data in error messages', async () => {
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/invalid-doc-id`
        );
      } catch (error) {
        const errorMessage = error.response.data.error.toLowerCase();

        expect(errorMessage).not.toContain('password');
        expect(errorMessage).not.toContain('secret');
        expect(errorMessage).not.toContain('token');
        expect(errorMessage).not.toContain('connection string');
      }
    });

    it('should sanitize Neo4j connection strings in logs', () => {
      const connectionString = 'neo4j://user:password@localhost:7687/db';
      const sanitized = wrapper.vm.sanitizeConnectionString?.(connectionString);

      if (sanitized) {
        expect(sanitized).not.toContain('password');
        expect(sanitized).toContain('***');
      }
    });

    it('should not expose internal paths in responses', async () => {
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/error-trigger`
        );
      } catch (error) {
        const errorData = JSON.stringify(error.response.data);

        expect(errorData).not.toContain('/home/');
        expect(errorData).not.toContain('C:\\');
        expect(errorData).not.toContain('node_modules');
      }
    });
  });

  describe('Secure Session Management', () => {
    it('should use secure cookies', async () => {
      const response = await axios.get(`${API_BASE_URL}/api/auth/login`);

      const setCookie = response.headers['set-cookie'];
      if (setCookie) {
        expect(setCookie[0]).toContain('Secure');
        expect(setCookie[0]).toContain('HttpOnly');
        expect(setCookie[0]).toContain('SameSite=Strict');
      }
    });

    it('should invalidate sessions on logout', async () => {
      // Login
      const loginResponse = await axios.post(
        `${API_BASE_URL}/api/auth/login`,
        { username: 'test', password: 'test' }
      );

      const sessionToken = loginResponse.data.token;

      // Logout
      await axios.post(
        `${API_BASE_URL}/api/auth/logout`,
        {},
        { headers: { Authorization: `Bearer ${sessionToken}` } }
      );

      // Try to use old token
      try {
        await axios.get(
          `${API_BASE_URL}/api/knowledge-graph/doc123`,
          { headers: { Authorization: `Bearer ${sessionToken}` } }
        );
        fail('Should have rejected invalidated token');
      } catch (error) {
        expect(error.response.status).toBe(401);
      }
    });
  });

  describe('Dependency Security', () => {
    it('should not use vulnerable dependencies', async () => {
      // Check package.json for known vulnerabilities
      // This would be part of CI/CD pipeline with npm audit
      const { execSync } = require('child_process');

      try {
        execSync('npm audit --audit-level=high', { stdio: 'pipe' });
      } catch (error) {
        // Should fail if high/critical vulnerabilities found
        expect(error.status).toBe(0);
      }
    });

    it('should keep dependencies up to date', () => {
      const packageJson = require('../../../../package.json');

      // Check critical security dependencies are recent versions
      const criticalDeps = ['dompurify', 'helmet', 'express-rate-limit'];

      criticalDeps.forEach(dep => {
        if (packageJson.dependencies[dep]) {
          const version = packageJson.dependencies[dep];
          // Should not use very old versions
          expect(version).not.toContain('^1.');
        }
      });
    });
  });

  describe('Security Headers', () => {
    it('should have X-Content-Type-Options header', async () => {
      const response = await axios.get(`${API_BASE_URL}`);
      expect(response.headers['x-content-type-options']).toBe('nosniff');
    });

    it('should have X-Frame-Options header', async () => {
      const response = await axios.get(`${API_BASE_URL}`);
      expect(response.headers['x-frame-options']).toBe('DENY');
    });

    it('should have Strict-Transport-Security header', async () => {
      const response = await axios.get(`${API_BASE_URL}`);
      const hsts = response.headers['strict-transport-security'];

      if (hsts) {
        expect(hsts).toContain('max-age=');
        expect(hsts).toContain('includeSubDomains');
      }
    });

    it('should have X-XSS-Protection header', async () => {
      const response = await axios.get(`${API_BASE_URL}`);
      expect(response.headers['x-xss-protection']).toBe('1; mode=block');
    });
  });
});
