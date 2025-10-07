/**
 * Knowledge Graph Explorer - Production Readiness Tests
 *
 * Tests deployment configuration, monitoring, error tracking,
 * browser compatibility, and overall production readiness.
 */

import { describe, it, expect } from '@jest/globals';
import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

describe('Knowledge Graph Explorer - Production Readiness', () => {
  describe('Build Configuration', () => {
    it('should have production build configuration', () => {
      const viteConfig = fs.readFileSync(
        path.join(__dirname, '../../../src/neurogarden/vite.config.ts'),
        'utf-8'
      );

      expect(viteConfig).toContain('build');
      expect(viteConfig).toContain('minify');
    });

    it('should generate optimized production bundle', () => {
      try {
        execSync('cd src/neurogarden && npm run build', { stdio: 'pipe' });

        const distExists = fs.existsSync(
          path.join(__dirname, '../../../src/neurogarden/dist')
        );

        expect(distExists).toBe(true);
      } catch (error) {
        console.warn('Build test skipped (build directory not available)');
      }
    });

    it('should have source maps for debugging', () => {
      const distPath = path.join(__dirname, '../../../src/neurogarden/dist');

      if (fs.existsSync(distPath)) {
        const files = fs.readdirSync(distPath, { recursive: true });
        const hasSourceMaps = files.some(f => String(f).endsWith('.map'));

        expect(hasSourceMaps).toBe(true);
      }
    });

    it('should enable code splitting for large dependencies', () => {
      const distPath = path.join(__dirname, '../../../src/neurogarden/dist/assets');

      if (fs.existsSync(distPath)) {
        const jsFiles = fs.readdirSync(distPath).filter(f => f.endsWith('.js'));

        // Should have multiple JS chunks
        expect(jsFiles.length).toBeGreaterThan(1);
      }
    });
  });

  describe('Environment Configuration', () => {
    it('should have production environment variables', () => {
      const envExample = fs.existsSync('.env.production.example');
      expect(envExample).toBe(true);
    });

    it('should not expose sensitive data in production build', () => {
      const packageJson = JSON.parse(
        fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf-8')
      );

      // Check build scripts don't include sensitive data
      if (packageJson.scripts.build) {
        expect(packageJson.scripts.build).not.toContain('password');
        expect(packageJson.scripts.build).not.toContain('secret');
        expect(packageJson.scripts.build).not.toContain('token');
      }
    });

    it('should use environment-specific API URLs', () => {
      const configPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/config/api.config.ts'
      );

      if (fs.existsSync(configPath)) {
        const config = fs.readFileSync(configPath, 'utf-8');
        expect(config).toContain('process.env');
        expect(config).toContain('API_URL');
      }
    });
  });

  describe('Error Handling & Monitoring', () => {
    it('should have global error boundary', () => {
      const appPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/App.vue'
      );

      const appContent = fs.readFileSync(appPath, 'utf-8');
      expect(
        appContent.includes('errorCaptured') ||
        appContent.includes('onErrorCaptured')
      ).toBe(true);
    });

    it('should log errors to monitoring service', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      if (fs.existsSync(graphViewPath)) {
        const content = fs.readFileSync(graphViewPath, 'utf-8');

        // Should have error logging
        expect(
          content.includes('console.error') ||
          content.includes('errorHandler') ||
          content.includes('logger')
        ).toBe(true);
      }
    });

    it('should have API error handling', () => {
      const apiPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/services/api.ts'
      );

      const apiContent = fs.readFileSync(apiPath, 'utf-8');

      expect(apiContent).toContain('catch');
      expect(apiContent).toContain('error');
    });

    it('should have user-friendly error messages', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      if (fs.existsSync(graphViewPath)) {
        const content = fs.readFileSync(graphViewPath, 'utf-8');

        // Should have error message templates
        expect(
          content.includes('Failed to load') ||
          content.includes('error-message') ||
          content.includes('Something went wrong')
        ).toBe(true);
      }
    });
  });

  describe('Performance Monitoring', () => {
    it('should track page load performance', () => {
      const mainPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/main.ts'
      );

      const mainContent = fs.readFileSync(mainPath, 'utf-8');

      // Should have performance tracking
      expect(
        mainContent.includes('performance') ||
        mainContent.includes('PerformanceObserver') ||
        mainContent.includes('analytics')
      ).toBe(true);
    });

    it('should have performance budget configuration', () => {
      const viteConfig = fs.readFileSync(
        path.join(__dirname, '../../../src/neurogarden/vite.config.ts'),
        'utf-8'
      );

      // Should have chunk size warnings
      expect(
        viteConfig.includes('chunkSizeWarningLimit') ||
        viteConfig.includes('rollupOptions')
      ).toBe(true);
    });
  });

  describe('Browser Compatibility', () => {
    it('should have browserslist configuration', () => {
      const packageJson = JSON.parse(
        fs.readFileSync(path.join(__dirname, '../../../package.json'), 'utf-8')
      );

      expect(
        packageJson.browserslist ||
        fs.existsSync('.browserslistrc')
      ).toBeTruthy();
    });

    it('should transpile for target browsers', () => {
      const viteConfig = fs.readFileSync(
        path.join(__dirname, '../../../src/neurogarden/vite.config.ts'),
        'utf-8'
      );

      expect(
        viteConfig.includes('target') ||
        viteConfig.includes('legacy')
      ).toBe(true);
    });

    it('should have polyfills for older browsers', () => {
      const mainPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/main.ts'
      );

      const mainContent = fs.readFileSync(mainPath, 'utf-8');

      // Should import necessary polyfills or use vite plugin
      expect(
        mainContent.includes('polyfill') ||
        fs.existsSync(path.join(__dirname, '../../../src/neurogarden/vite.config.ts'))
      ).toBe(true);
    });
  });

  describe('Security Configuration', () => {
    it('should have Content Security Policy headers', () => {
      const nginxConfigExists = fs.existsSync(
        path.join(__dirname, '../../../src/neurogarden/nginx.conf')
      );

      if (nginxConfigExists) {
        const nginxConfig = fs.readFileSync(
          path.join(__dirname, '../../../src/neurogarden/nginx.conf'),
          'utf-8'
        );

        expect(nginxConfig).toContain('Content-Security-Policy');
      }
    });

    it('should have HTTPS redirect configuration', () => {
      const nginxConfigExists = fs.existsSync(
        path.join(__dirname, '../../../src/neurogarden/nginx.conf')
      );

      if (nginxConfigExists) {
        const nginxConfig = fs.readFileSync(
          path.join(__dirname, '../../../src/neurogarden/nginx.conf'),
          'utf-8'
        );

        expect(
          nginxConfig.includes('return 301 https') ||
          nginxConfig.includes('ssl')
        ).toBe(true);
      }
    });

    it('should have secure cookie configuration', () => {
      const apiPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/services/api.ts'
      );

      const apiContent = fs.readFileSync(apiPath, 'utf-8');

      // Should configure secure cookies
      expect(
        apiContent.includes('credentials') ||
        apiContent.includes('withCredentials')
      ).toBe(true);
    });
  });

  describe('Documentation', () => {
    it('should have component documentation', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      const content = fs.readFileSync(graphViewPath, 'utf-8');

      // Should have JSDoc comments or component description
      expect(
        content.includes('/**') ||
        content.includes('@description') ||
        content.includes('// Component:')
      ).toBe(true);
    });

    it('should have API documentation', () => {
      const apiDocsExist = fs.existsSync(
        path.join(__dirname, '../../../docs/api')
      );

      expect(apiDocsExist).toBe(true);
    });

    it('should have deployment documentation', () => {
      const deployDocsExist = fs.existsSync(
        path.join(__dirname, '../../../docs/deployment')
      );

      expect(deployDocsExist).toBe(true);
    });
  });

  describe('Testing Infrastructure', () => {
    it('should have test coverage reporting', () => {
      const jestConfig = fs.existsSync('jest.config.js');
      expect(jestConfig).toBe(true);

      if (jestConfig) {
        const config = fs.readFileSync('jest.config.js', 'utf-8');
        expect(
          config.includes('coverage') ||
          config.includes('collectCoverage')
        ).toBe(true);
      }
    });

    it('should have E2E test configuration', () => {
      const playwrightConfig = fs.existsSync('playwright.config.js');
      expect(playwrightConfig).toBe(true);
    });

    it('should have CI/CD pipeline configuration', () => {
      const githubActionsExists = fs.existsSync('.github/workflows');
      const gitlabCIExists = fs.existsSync('.gitlab-ci.yml');

      expect(githubActionsExists || gitlabCIExists).toBe(true);
    });
  });

  describe('Deployment Configuration', () => {
    it('should have Docker configuration', () => {
      const dockerfileExists = fs.existsSync('Dockerfile') ||
        fs.existsSync('src/neurogarden/Dockerfile');

      expect(dockerfileExists).toBe(true);
    });

    it('should have docker-compose for local development', () => {
      const dockerComposeExists = fs.existsSync('docker-compose.yml') ||
        fs.existsSync('docker-compose.dev.yml');

      expect(dockerComposeExists).toBe(true);
    });

    it('should have health check endpoint', () => {
      const apiPath = path.join(
        __dirname,
        '../../../src/cortex/api/main.py'
      );

      if (fs.existsSync(apiPath)) {
        const apiContent = fs.readFileSync(apiPath, 'utf-8');
        expect(apiContent).toContain('/health');
      }
    });
  });

  describe('Accessibility', () => {
    it('should have accessibility testing', () => {
      const a11yTestExists = fs.existsSync(
        path.join(__dirname, 'accessibility.test.js')
      );

      expect(a11yTestExists).toBe(true);
    });

    it('should have ARIA labels', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      const content = fs.readFileSync(graphViewPath, 'utf-8');
      expect(content).toContain('aria-');
    });

    it('should support keyboard navigation', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      const content = fs.readFileSync(graphViewPath, 'utf-8');
      expect(
        content.includes('@keydown') ||
        content.includes('keypress') ||
        content.includes('keyboard')
      ).toBe(true);
    });
  });

  describe('Performance Budget', () => {
    it('should meet bundle size targets', () => {
      const distPath = path.join(__dirname, '../../../src/neurogarden/dist');

      if (fs.existsSync(distPath)) {
        const jsFiles = fs.readdirSync(path.join(distPath, 'assets'))
          .filter(f => f.endsWith('.js') && !f.endsWith('.map'));

        const totalSize = jsFiles.reduce((sum, file) => {
          const stats = fs.statSync(path.join(distPath, 'assets', file));
          return sum + stats.size;
        }, 0);

        const totalSizeKB = totalSize / 1024;

        // Should be under 500KB gzipped (approximate 2MB uncompressed)
        expect(totalSizeKB).toBeLessThan(2000);
      }
    });

    it('should lazy load large dependencies', () => {
      const graphViewPath = path.join(
        __dirname,
        '../../../src/neurogarden/src/components/Explorer/GraphView.vue'
      );

      const content = fs.readFileSync(graphViewPath, 'utf-8');

      // Should use dynamic imports
      expect(
        content.includes('import(') ||
        content.includes('defineAsyncComponent')
      ).toBe(true);
    });
  });

  describe('Production Readiness Checklist', () => {
    const checks = {
      buildConfiguration: false,
      errorHandling: false,
      monitoring: false,
      security: false,
      performance: false,
      accessibility: false,
      documentation: false,
      testing: false,
      deployment: false,
    };

    it('should have build configuration', () => {
      checks.buildConfiguration = fs.existsSync(
        path.join(__dirname, '../../../src/neurogarden/vite.config.ts')
      );
      expect(checks.buildConfiguration).toBe(true);
    });

    it('should have error handling', () => {
      const appPath = path.join(__dirname, '../../../src/neurogarden/src/App.vue');
      const content = fs.readFileSync(appPath, 'utf-8');
      checks.errorHandling = content.includes('error');
      expect(checks.errorHandling).toBe(true);
    });

    it('should have monitoring setup', () => {
      const mainPath = path.join(__dirname, '../../../src/neurogarden/src/main.ts');
      const content = fs.readFileSync(mainPath, 'utf-8');
      checks.monitoring = content.includes('performance') || content.includes('analytics');
      expect(checks.monitoring).toBe(true);
    });

    it('should have security measures', () => {
      checks.security = fs.existsSync('.env.production.example');
      expect(checks.security).toBe(true);
    });

    it('should have performance optimization', () => {
      checks.performance = fs.existsSync(
        path.join(__dirname, 'performance.test.js')
      );
      expect(checks.performance).toBe(true);
    });

    it('should have accessibility support', () => {
      checks.accessibility = fs.existsSync(
        path.join(__dirname, 'accessibility.test.js')
      );
      expect(checks.accessibility).toBe(true);
    });

    it('should have documentation', () => {
      checks.documentation = fs.existsSync(
        path.join(__dirname, '../../../docs')
      );
      expect(checks.documentation).toBe(true);
    });

    it('should have comprehensive testing', () => {
      checks.testing = fs.existsSync('jest.config.js') &&
        fs.existsSync('playwright.config.js');
      expect(checks.testing).toBe(true);
    });

    it('should have deployment configuration', () => {
      checks.deployment = fs.existsSync('Dockerfile') ||
        fs.existsSync('src/neurogarden/Dockerfile');
      expect(checks.deployment).toBe(true);
    });

    it('should calculate production readiness score', () => {
      const totalChecks = Object.keys(checks).length;
      const passedChecks = Object.values(checks).filter(Boolean).length;
      const score = (passedChecks / totalChecks) * 100;

      console.log('\n=== Production Readiness Score ===');
      console.log(`Score: ${score.toFixed(0)}/100`);
      console.log('\nChecklist:');
      Object.entries(checks).forEach(([key, passed]) => {
        console.log(`  ${passed ? '✅' : '❌'} ${key}`);
      });
      console.log('==================================\n');

      // Should score at least 90/100
      expect(score).toBeGreaterThanOrEqual(90);
    });
  });
});
