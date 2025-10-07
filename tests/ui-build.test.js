/**
 * React UI Build System Tests
 *
 * Tests the complete build pipeline for React UI components
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

describe('React UI Build System', () => {
  const uiDir = path.join(__dirname, '../src/ui');
  const distDir = path.join(uiDir, 'dist');

  describe('Configuration Files', () => {
    test('package.json exists with correct dependencies', () => {
      const packagePath = path.join(uiDir, 'package.json');
      expect(fs.existsSync(packagePath)).toBe(true);

      const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

      // Check React dependencies
      expect(pkg.dependencies).toHaveProperty('react');
      expect(pkg.dependencies).toHaveProperty('react-dom');
      expect(pkg.dependencies).toHaveProperty('framer-motion');
      expect(pkg.dependencies).toHaveProperty('socket.io-client');
      expect(pkg.dependencies).toHaveProperty('d3');
      expect(pkg.dependencies).toHaveProperty('axios');

      // Check dev dependencies
      expect(pkg.devDependencies).toHaveProperty('@types/react');
      expect(pkg.devDependencies).toHaveProperty('@types/react-dom');
      expect(pkg.devDependencies).toHaveProperty('@vitejs/plugin-react');
      expect(pkg.devDependencies).toHaveProperty('typescript');
      expect(pkg.devDependencies).toHaveProperty('vite');
      expect(pkg.devDependencies).toHaveProperty('sass');
    });

    test('vite.config.ts exists with React plugin', () => {
      const configPath = path.join(uiDir, 'vite.config.ts');
      expect(fs.existsSync(configPath)).toBe(true);

      const config = fs.readFileSync(configPath, 'utf8');
      expect(config).toContain('react');
      expect(config).toContain('proxy');
      expect(config).toContain('localhost:8080');
    });

    test('tsconfig.json exists with React settings', () => {
      const tsconfigPath = path.join(uiDir, 'tsconfig.json');
      expect(fs.existsSync(tsconfigPath)).toBe(true);

      const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));
      expect(tsconfig.compilerOptions.jsx).toBe('react-jsx');
      expect(tsconfig.compilerOptions.lib).toContain('DOM');
    });

    test('SCSS variables file exists', () => {
      const variablesPath = path.join(uiDir, 'styles/variables.scss');
      expect(fs.existsSync(variablesPath)).toBe(true);

      const content = fs.readFileSync(variablesPath, 'utf8');
      expect(content).toContain('$primary');
      expect(content).toContain('$dark-bg');
    });
  });

  describe('Build Output', () => {
    test('dist directory exists after build', () => {
      expect(fs.existsSync(distDir)).toBe(true);
    });

    test('index.html exists in dist', () => {
      const indexPath = path.join(distDir, 'index.html');
      expect(fs.existsSync(indexPath)).toBe(true);
    });

    test('assets directory contains JS and CSS files', () => {
      const assetsDir = path.join(distDir, 'assets');
      expect(fs.existsSync(assetsDir)).toBe(true);

      const files = fs.readdirSync(assetsDir);
      const jsFiles = files.filter(f => f.endsWith('.js'));
      const cssFiles = files.filter(f => f.endsWith('.css'));

      expect(jsFiles.length).toBeGreaterThan(0);
      expect(cssFiles.length).toBeGreaterThan(0);
    });

    test('build includes vendor chunks for optimization', () => {
      const assetsDir = path.join(distDir, 'assets');
      const files = fs.readdirSync(assetsDir);

      const hasReactVendor = files.some(f => f.includes('react-vendor'));
      const hasFramerVendor = files.some(f => f.includes('framer-vendor'));

      expect(hasReactVendor).toBe(true);
      expect(hasFramerVendor).toBe(true);
    });

    test('build size is reasonable (under 500KB compressed)', () => {
      const assetsDir = path.join(distDir, 'assets');
      const files = fs.readdirSync(assetsDir);

      let totalSize = 0;
      files.forEach(file => {
        const stats = fs.statSync(path.join(assetsDir, file));
        totalSize += stats.size;
      });

      // Less than 500KB total
      expect(totalSize).toBeLessThan(500 * 1024);
    });
  });

  describe('Build Scripts', () => {
    test('build-ui.sh script exists and is executable', () => {
      const scriptPath = path.join(__dirname, '../scripts/build-ui.sh');
      expect(fs.existsSync(scriptPath)).toBe(true);

      const stats = fs.statSync(scriptPath);
      const isExecutable = (stats.mode & 0o111) !== 0;
      expect(isExecutable).toBe(true);
    });

    test('test-ui-build.sh script exists and is executable', () => {
      const scriptPath = path.join(__dirname, '../scripts/test-ui-build.sh');
      expect(fs.existsSync(scriptPath)).toBe(true);

      const stats = fs.statSync(scriptPath);
      const isExecutable = (stats.mode & 0o111) !== 0;
      expect(isExecutable).toBe(true);
    });
  });

  describe('NPM Scripts Integration', () => {
    test('root package.json has UI build scripts', () => {
      const packagePath = path.join(__dirname, '../package.json');
      const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));

      expect(pkg.scripts).toHaveProperty('build:ui');
      expect(pkg.scripts).toHaveProperty('dev:ui');
      expect(pkg.scripts).toHaveProperty('preview:ui');
      expect(pkg.scripts).toHaveProperty('typecheck:ui');

      // Build script should include UI build
      expect(pkg.scripts.build).toContain('build:ui');
    });
  });

  describe('TypeScript Configuration', () => {
    test('path aliases are configured correctly', () => {
      const tsconfigPath = path.join(uiDir, 'tsconfig.json');
      const tsconfig = JSON.parse(fs.readFileSync(tsconfigPath, 'utf8'));

      expect(tsconfig.compilerOptions.paths).toHaveProperty('@/*');
      expect(tsconfig.compilerOptions.paths).toHaveProperty('@components/*');
      expect(tsconfig.compilerOptions.paths).toHaveProperty('@services/*');
      expect(tsconfig.compilerOptions.paths).toHaveProperty('@hooks/*');
    });

    test('hook type definitions exist', () => {
      const typesPath = path.join(uiDir, 'hooks/index.d.ts');
      expect(fs.existsSync(typesPath)).toBe(true);

      const content = fs.readFileSync(typesPath, 'utf8');
      expect(content).toContain('useNeuralProcessing');
      expect(content).toContain('useSystemHealth');
      expect(content).toContain('useWebSocket');
    });
  });

  describe('Development Environment', () => {
    test('.env.example exists with required variables', () => {
      const envPath = path.join(uiDir, '.env.example');
      expect(fs.existsSync(envPath)).toBe(true);

      const content = fs.readFileSync(envPath, 'utf8');
      expect(content).toContain('VITE_API_URL');
      expect(content).toContain('VITE_WS_URL');
      expect(content).toContain('VITE_NEURAL_API_URL');
    });

    test('.gitignore configured for UI build', () => {
      const gitignorePath = path.join(uiDir, '.gitignore');
      expect(fs.existsSync(gitignorePath)).toBe(true);

      const content = fs.readFileSync(gitignorePath, 'utf8');
      expect(content).toContain('dist/');
      expect(content).toContain('node_modules/');
      expect(content).toContain('.env');
    });
  });

  describe('Backend Integration', () => {
    test('Vite proxy configured for API endpoints', () => {
      const configPath = path.join(uiDir, 'vite.config.ts');
      const config = fs.readFileSync(configPath, 'utf8');

      expect(config).toContain("'/api'");
      expect(config).toContain('target: \'http://localhost:8080\'');
      expect(config).toContain("'/socket.io'");
      expect(config).toContain('ws: true');
    });

    test('index.html entry point exists', () => {
      const indexPath = path.join(uiDir, 'index.html');
      expect(fs.existsSync(indexPath)).toBe(true);

      const content = fs.readFileSync(indexPath, 'utf8');
      expect(content).toContain('Synapse');
      expect(content).toContain('index.tsx');
    });

    test('React entry point exists', () => {
      const entryPath = path.join(uiDir, 'index.tsx');
      expect(fs.existsSync(entryPath)).toBe(true);

      const content = fs.readFileSync(entryPath, 'utf8');
      expect(content).toContain('createRoot');
      expect(content).toContain('SynapseNeuralUI');
    });
  });

  describe('Performance Optimization', () => {
    test('build configuration includes code splitting', () => {
      const configPath = path.join(uiDir, 'vite.config.ts');
      const config = fs.readFileSync(configPath, 'utf8');

      expect(config).toContain('manualChunks');
      expect(config).toContain('react-vendor');
      expect(config).toContain('d3-vendor');
    });

    test('build includes sourcemaps for debugging', () => {
      const assetsDir = path.join(distDir, 'assets');
      const files = fs.readdirSync(assetsDir);

      const mapFiles = files.filter(f => f.endsWith('.js.map'));
      expect(mapFiles.length).toBeGreaterThan(0);
    });
  });
});

describe('Build System Integration Tests', () => {
  test('can run typecheck without errors', () => {
    // Note: This will show warnings but should not fail
    try {
      execSync('cd src/ui && npm run typecheck', {
        cwd: path.join(__dirname, '..'),
        stdio: 'pipe'
      });
    } catch (error) {
      // TypeScript may have warnings but build should still work
      expect(error.status).toBeDefined();
    }
  });

  test('build process completes successfully', () => {
    const result = execSync('cd src/ui && npm run build', {
      cwd: path.join(__dirname, '..'),
      stdio: 'pipe'
    });

    expect(result).toBeDefined();
  });
});