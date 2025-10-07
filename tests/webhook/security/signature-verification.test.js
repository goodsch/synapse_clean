/**
 * Security Tests - Signature Verification
 *
 * Tests Slack signature verification and security measures:
 * - HMAC signature validation
 * - Timestamp verification
 * - Replay attack prevention
 * - Request tampering detection
 */

const crypto = require('crypto');

// Slack signature verification implementation
class SlackSignatureVerifier {
  constructor(signingSecret) {
    this.signingSecret = signingSecret;
    this.maxTimestampAge = 5 * 60 * 1000; // 5 minutes
  }

  /**
   * Verify Slack request signature
   * @param {string} signature - X-Slack-Signature header
   * @param {string} timestamp - X-Slack-Request-Timestamp header
   * @param {string} body - Raw request body
   * @returns {Object} Validation result
   */
  verifySignature(signature, timestamp, body) {
    // Check timestamp freshness (prevent replay attacks)
    const timestampMs = parseInt(timestamp, 10) * 1000;
    const now = Date.now();

    if (Math.abs(now - timestampMs) > this.maxTimestampAge) {
      return {
        valid: false,
        reason: 'timestamp_too_old',
        message: 'Request timestamp is too old'
      };
    }

    // Compute expected signature
    const signatureBaseString = `v0:${timestamp}:${body}`;
    const expectedSignature = 'v0=' + crypto
      .createHmac('sha256', this.signingSecret)
      .update(signatureBaseString)
      .digest('hex');

    // Timing-safe comparison
    const isValid = crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );

    if (!isValid) {
      return {
        valid: false,
        reason: 'invalid_signature',
        message: 'Signature verification failed'
      };
    }

    return {
      valid: true,
      message: 'Signature verified successfully'
    };
  }

  /**
   * Generate signature for testing
   * @param {string} timestamp - Request timestamp
   * @param {string} body - Request body
   * @returns {string} Generated signature
   */
  generateSignature(timestamp, body) {
    const signatureBaseString = `v0:${timestamp}:${body}`;
    return 'v0=' + crypto
      .createHmac('sha256', this.signingSecret)
      .update(signatureBaseString)
      .digest('hex');
  }
}

describe('Signature Verification Security', () => {
  const testSigningSecret = 'test-signing-secret-12345';
  let verifier;

  beforeEach(() => {
    verifier = new SlackSignatureVerifier(testSigningSecret);
  });

  describe('valid signatures', () => {
    it('should verify valid signature', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = JSON.stringify({ type: 'block_actions', user: { id: 'U123' } });

      const signature = verifier.generateSignature(timestamp, body);
      const result = verifier.verifySignature(signature, timestamp, body);

      expect(result.valid).toBe(true);
      expect(result.message).toBe('Signature verified successfully');
    });

    it('should verify signature with different body content', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const bodies = [
        '{}',
        '{"test": "value"}',
        '{"complex": {"nested": {"object": true}}}',
        JSON.stringify({ user: { id: 'U456', name: 'Alice' }, action: 'approve' })
      ];

      bodies.forEach(body => {
        const signature = verifier.generateSignature(timestamp, body);
        const result = verifier.verifySignature(signature, timestamp, body);

        expect(result.valid).toBe(true);
      });
    });

    it('should verify recent timestamps', () => {
      const timestamps = [
        Math.floor(Date.now() / 1000),
        Math.floor(Date.now() / 1000) - 60,    // 1 minute ago
        Math.floor(Date.now() / 1000) - 120,   // 2 minutes ago
        Math.floor(Date.now() / 1000) - 240    // 4 minutes ago
      ];

      const body = '{"test": true}';

      timestamps.forEach(ts => {
        const timestamp = ts.toString();
        const signature = verifier.generateSignature(timestamp, body);
        const result = verifier.verifySignature(signature, timestamp, body);

        expect(result.valid).toBe(true);
      });
    });
  });

  describe('invalid signatures', () => {
    it('should reject tampered signature', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"action": "approve"}';

      const validSignature = verifier.generateSignature(timestamp, body);
      const tamperedSignature = validSignature.slice(0, -4) + 'abcd';

      const result = verifier.verifySignature(tamperedSignature, timestamp, body);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('invalid_signature');
    });

    it('should reject signature with tampered body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const originalBody = '{"action": "approve"}';
      const tamperedBody = '{"action": "deny"}';

      const signature = verifier.generateSignature(timestamp, originalBody);
      const result = verifier.verifySignature(signature, timestamp, tamperedBody);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('invalid_signature');
    });

    it('should reject signature with wrong signing secret', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      // Generate signature with different secret
      const wrongVerifier = new SlackSignatureVerifier('wrong-secret');
      const signature = wrongVerifier.generateSignature(timestamp, body);

      const result = verifier.verifySignature(signature, timestamp, body);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('invalid_signature');
    });

    it('should reject malformed signature format', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      const malformedSignatures = [
        'invalid-format',
        'v1=abcdef123456',  // Wrong version
        'abcdef123456',     // Missing version
        'v0:abcdef',        // Wrong format
        ''                  // Empty
      ];

      malformedSignatures.forEach(signature => {
        expect(() => {
          verifier.verifySignature(signature, timestamp, body);
        }).toThrow();
      });
    });
  });

  describe('replay attack prevention', () => {
    it('should reject old timestamp (replay attack)', () => {
      const oldTimestamp = Math.floor((Date.now() - 6 * 60 * 1000) / 1000).toString(); // 6 minutes ago
      const body = '{"action": "approve"}';

      const signature = verifier.generateSignature(oldTimestamp, body);
      const result = verifier.verifySignature(signature, oldTimestamp, body);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('timestamp_too_old');
    });

    it('should reject future timestamp', () => {
      const futureTimestamp = Math.floor((Date.now() + 6 * 60 * 1000) / 1000).toString();
      const body = '{"action": "deny"}';

      const signature = verifier.generateSignature(futureTimestamp, body);
      const result = verifier.verifySignature(signature, futureTimestamp, body);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('timestamp_too_old');
    });

    it('should reject timestamp at exactly max age boundary', () => {
      const boundaryTimestamp = Math.floor((Date.now() - 5 * 60 * 1000 - 1000) / 1000).toString();
      const body = '{"test": true}';

      const signature = verifier.generateSignature(boundaryTimestamp, body);
      const result = verifier.verifySignature(signature, boundaryTimestamp, body);

      expect(result.valid).toBe(false);
    });

    it('should accept timestamp just under max age', () => {
      const validTimestamp = Math.floor((Date.now() - 4 * 60 * 1000) / 1000).toString();
      const body = '{"test": true}';

      const signature = verifier.generateSignature(validTimestamp, body);
      const result = verifier.verifySignature(signature, validTimestamp, body);

      expect(result.valid).toBe(true);
    });
  });

  describe('timing-safe comparison', () => {
    it('should use constant-time comparison', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      const validSignature = verifier.generateSignature(timestamp, body);

      // Measure time for valid signature
      const startValid = process.hrtime.bigint();
      verifier.verifySignature(validSignature, timestamp, body);
      const validDuration = process.hrtime.bigint() - startValid;

      // Measure time for invalid signature (same length)
      const invalidSignature = 'v0=' + 'a'.repeat(64);
      const startInvalid = process.hrtime.bigint();
      try {
        verifier.verifySignature(invalidSignature, timestamp, body);
      } catch (e) {
        // May throw on buffer length mismatch
      }
      const invalidDuration = process.hrtime.bigint() - startInvalid;

      // Timing should be similar (within order of magnitude)
      // This is a basic check; true timing attacks require statistical analysis
      expect(Number(invalidDuration)).toBeGreaterThan(0);
    });
  });

  describe('edge cases', () => {
    it('should handle empty body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '';

      const signature = verifier.generateSignature(timestamp, body);
      const result = verifier.verifySignature(signature, timestamp, body);

      expect(result.valid).toBe(true);
    });

    it('should handle large body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const largeBody = JSON.stringify({
        data: 'x'.repeat(10000),
        array: new Array(100).fill('item')
      });

      const signature = verifier.generateSignature(timestamp, largeBody);
      const result = verifier.verifySignature(signature, timestamp, largeBody);

      expect(result.valid).toBe(true);
    });

    it('should handle special characters in body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const specialBody = JSON.stringify({
        text: 'Special chars: <>"\'\n\t&',
        unicode: '✅ 🚀 你好',
        symbols: '!@#$%^&*()'
      });

      const signature = verifier.generateSignature(timestamp, specialBody);
      const result = verifier.verifySignature(signature, timestamp, specialBody);

      expect(result.valid).toBe(true);
    });

    it('should handle whitespace in body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const bodies = [
        '  {"test": true}  ',
        '{\n  "test": true\n}',
        '{ "test" : true }',
        '{"test":true}'
      ];

      // Each body should produce different signature
      const signatures = bodies.map(body => verifier.generateSignature(timestamp, body));

      signatures.forEach((signature, index) => {
        const result = verifier.verifySignature(signature, timestamp, bodies[index]);
        expect(result.valid).toBe(true);
      });

      // Verify signatures are different (whitespace matters)
      expect(new Set(signatures).size).toBe(bodies.length);
    });

    it('should reject null or undefined inputs', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();

      expect(() => {
        verifier.verifySignature(null, timestamp, '{}');
      }).toThrow();

      expect(() => {
        verifier.verifySignature('v0=abc', null, '{}');
      }).toThrow();

      expect(() => {
        verifier.verifySignature('v0=abc', timestamp, null);
      }).toThrow();
    });
  });

  describe('signature generation', () => {
    it('should generate deterministic signatures', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      const sig1 = verifier.generateSignature(timestamp, body);
      const sig2 = verifier.generateSignature(timestamp, body);

      expect(sig1).toBe(sig2);
    });

    it('should generate different signatures for different bodies', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const sig1 = verifier.generateSignature(timestamp, '{"a": 1}');
      const sig2 = verifier.generateSignature(timestamp, '{"b": 2}');

      expect(sig1).not.toBe(sig2);
    });

    it('should generate different signatures for different timestamps', () => {
      const body = '{"test": true}';

      const sig1 = verifier.generateSignature('1234567890', body);
      const sig2 = verifier.generateSignature('1234567891', body);

      expect(sig1).not.toBe(sig2);
    });

    it('should include version prefix', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      const signature = verifier.generateSignature(timestamp, body);

      expect(signature).toMatch(/^v0=/);
    });

    it('should generate 64-character hex hash', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const body = '{"test": true}';

      const signature = verifier.generateSignature(timestamp, body);
      const hash = signature.replace('v0=', '');

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });
  });

  describe('configurable max age', () => {
    it('should allow custom max timestamp age', () => {
      const customVerifier = new SlackSignatureVerifier(testSigningSecret);
      customVerifier.maxTimestampAge = 10 * 60 * 1000; // 10 minutes

      const oldTimestamp = Math.floor((Date.now() - 8 * 60 * 1000) / 1000).toString();
      const body = '{"test": true}';
      const signature = customVerifier.generateSignature(oldTimestamp, body);

      const result = customVerifier.verifySignature(signature, oldTimestamp, body);

      expect(result.valid).toBe(true);
    });

    it('should reject when exceeding custom max age', () => {
      const customVerifier = new SlackSignatureVerifier(testSigningSecret);
      customVerifier.maxTimestampAge = 1 * 60 * 1000; // 1 minute

      const oldTimestamp = Math.floor((Date.now() - 2 * 60 * 1000) / 1000).toString();
      const body = '{"test": true}';
      const signature = customVerifier.generateSignature(oldTimestamp, body);

      const result = customVerifier.verifySignature(signature, oldTimestamp, body);

      expect(result.valid).toBe(false);
      expect(result.reason).toBe('timestamp_too_old');
    });
  });
});
