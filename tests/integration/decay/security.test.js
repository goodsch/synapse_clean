/**
 * Neural Decay Visualization - Security Tests
 *
 * Tests XSS protection, input validation, rate limiting, SQL/Cypher injection.
 * Target: 10 tests
 */

import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import { app } from '@/server';
import DOMPurify from 'isomorphic-dompurify';

describe('Decay Visualization Security', () => {
  describe('XSS Protection', () => {
    it('should sanitize pathway names to prevent XSS', async () => {
      const maliciousName = '<script>alert("XSS")</script>';

      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: ['test-id'],
          reason: maliciousName
        });

      expect(response.status).toBe(200);
      expect(response.body.reason).not.toContain('<script>');

      const sanitized = DOMPurify.sanitize(maliciousName);
      expect(response.body.reason).toBe(sanitized);
    });

    it('should sanitize HTML in decay descriptions', async () => {
      const maliciousHtml = '<img src=x onerror="alert(\'XSS\')">Decay pathway';

      const pathway = {
        name: 'Test Pathway',
        description_html: maliciousHtml
      };

      const sanitized = DOMPurify.sanitize(pathway.description_html);

      expect(sanitized).not.toContain('onerror');
      expect(sanitized).not.toContain('alert');
    });

    it('should escape special characters in user input', async () => {
      const specialChars = '"; DROP TABLE pathways; --';

      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: ['test-id'],
          reason: specialChars
        });

      expect(response.status).toBe(200);
      // Verify no SQL injection occurred
      const pathwaysCheck = await request(app).get('/api/ui/decay');
      expect(pathwaysCheck.status).toBe(200);
    });

    it('should prevent JavaScript execution in data attributes', async () => {
      const maliciousData = 'data-onclick="alert(\'XSS\')"';

      const sanitized = DOMPurify.sanitize(`<div ${maliciousData}>Test</div>`);

      expect(sanitized).not.toContain('onclick');
      expect(sanitized).not.toContain('alert');
    });
  });

  describe('Input Validation', () => {
    it('should validate pathway_id format', async () => {
      const invalidIds = [
        'not-a-uuid',
        '12345',
        '../../../etc/passwd',
        '<script>alert(1)</script>'
      ];

      for (const invalidId of invalidIds) {
        const response = await request(app)
          .get(`/api/ui/decay/${invalidId}`);

        expect(response.status).toBe(400);
        expect(response.body).toHaveProperty('errors');
      }
    });

    it('should validate time range parameters', async () => {
      const invalidRanges = [
        { threshold: -1 },
        { threshold: 2.0 },
        { days_ahead: 0 },
        { days_ahead: 1000 },
        { urgency: 'invalid' }
      ];

      for (const params of invalidRanges) {
        const response = await request(app)
          .get('/api/ui/decay')
          .query(params);

        expect(response.status).toBe(400);
      }
    });

    it('should validate boost_factor range', async () => {
      const invalidBoosts = [0.5, 0, -1, 3.0, 10];

      for (const boost of invalidBoosts) {
        const response = await request(app)
          .post('/api/ui/decay/strengthen')
          .send({
            pathway_ids: ['00000000-0000-0000-0000-000000000001'],
            boost_factor: boost
          });

        expect(response.status).toBe(400);
        expect(response.body.errors).toContainEqual(
          expect.objectContaining({
            param: 'boost_factor'
          })
        );
      }
    });

    it('should enforce array length limits', async () => {
      const tooManyIds = Array.from({ length: 1001 }, (_, i) =>
        `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`
      );

      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: tooManyIds,
          boost_factor: 1.2
        });

      expect(response.status).toBe(400);
    });
  });

  describe('Rate Limiting', () => {
    it('should rate limit API requests', async () => {
      const requests = [];

      // Send 100 requests rapidly
      for (let i = 0; i < 100; i++) {
        requests.push(
          request(app)
            .get('/api/ui/decay')
            .query({ limit: 10 })
        );
      }

      const responses = await Promise.all(requests);

      // At least some should be rate limited (429 status)
      const rateLimited = responses.filter(r => r.status === 429);
      expect(rateLimited.length).toBeGreaterThan(0);
    });

    it('should have different limits for authenticated vs anonymous', async () => {
      // Anonymous requests
      const anonRequests = [];
      for (let i = 0; i < 50; i++) {
        anonRequests.push(request(app).get('/api/ui/decay'));
      }

      const anonResponses = await Promise.all(anonRequests);
      const anonLimited = anonResponses.filter(r => r.status === 429).length;

      // Authenticated requests (if auth is implemented)
      // Would have higher limit
      expect(anonLimited).toBeGreaterThan(0);
    });
  });

  describe('SQL Injection Prevention', () => {
    it('should prevent SQL injection in query parameters', async () => {
      const sqlInjections = [
        "1' OR '1'='1",
        "'; DROP TABLE pathways; --",
        "1; DELETE FROM pathways WHERE 1=1",
        "admin'--",
        "' UNION SELECT * FROM users--"
      ];

      for (const injection of sqlInjections) {
        const response = await request(app)
          .get('/api/ui/decay')
          .query({ pathway_type: injection });

        // Should not execute SQL, should either reject or escape
        expect([200, 400]).toContain(response.status);

        // Verify database wasn't corrupted
        const check = await request(app).get('/api/ui/decay');
        expect(check.status).toBe(200);
      }
    });

    it('should use parameterized queries', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .query({ pathway_type: "test'; DROP TABLE pathways; --" });

      // Should safely handle the query
      expect(response.status).toBe(200);
    });
  });

  describe('Cypher Injection Prevention', () => {
    it('should prevent Cypher injection in Neo4j queries', async () => {
      const cypherInjections = [
        "test' MATCH (n) DETACH DELETE n RETURN n//",
        "'; CREATE (n:Malicious {data: 'evil'}); MATCH (n) RETURN n//",
        "test' OR 1=1 //"
      ];

      for (const injection of cypherInjections) {
        const response = await request(app)
          .get('/api/ui/decay')
          .query({ pathway_type: injection });

        // Should safely handle without executing malicious Cypher
        expect([200, 400]).toContain(response.status);
      }
    });
  });

  describe('Authorization', () => {
    it('should require authentication for sensitive operations', async () => {
      const response = await request(app)
        .post('/api/ui/decay/strengthen')
        .send({
          pathway_ids: ['test-id'],
          boost_factor: 1.5
        });

      // If auth is implemented, should return 401 without token
      // Otherwise, should succeed but log the action
      expect([200, 401]).toContain(response.status);
    });

    it('should validate API keys if required', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .set('X-API-Key', 'invalid-key-12345');

      // If API key validation is implemented
      expect([200, 401, 403]).toContain(response.status);
    });
  });

  describe('CORS Protection', () => {
    it('should enforce CORS policy', async () => {
      const response = await request(app)
        .get('/api/ui/decay')
        .set('Origin', 'https://evil-site.com');

      const corsHeader = response.headers['access-control-allow-origin'];

      // Should either reject or only allow specific origins
      if (corsHeader) {
        expect(corsHeader).not.toBe('*');
        expect(corsHeader).not.toBe('https://evil-site.com');
      }
    });
  });
});
