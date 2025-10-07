/**
 * Dependency Analyzer
 *
 * Analyzes package.json and requirements.txt for unused dependencies
 */

const fs = require('fs').promises;
const path = require('path');

class DependencyAnalyzer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
  }

  async findUnused() {
    const unused = [];

    // Analyze package.json files
    const packageJsonFiles = await this.findFiles('package.json');
    for (const file of packageJsonFiles) {
      const unusedNpm = await this.analyzePackageJson(file);
      unused.push(...unusedNpm);
    }

    // Analyze requirements.txt files
    const requirementsFiles = await this.findFiles('requirements.txt');
    for (const file of requirementsFiles) {
      const unusedPip = await this.analyzeRequirements(file);
      unused.push(...unusedPip);
    }

    return unused;
  }

  async analyzePackageJson(filePath) {
    const unused = [];

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const pkg = JSON.parse(content);
      const dependencies = {
        ...pkg.dependencies,
        ...pkg.devDependencies,
      };

      // Placeholder: In production, would use Serena to search for actual imports
      // For now, flag some common unused patterns
      for (const [name, version] of Object.entries(dependencies)) {
        if (name.startsWith('unused-') || name.includes('-old')) {
          unused.push({
            package: name,
            version,
            file: path.relative(this.projectRoot, filePath),
            type: 'npm',
            confidence: 0.5,
          });
        }
      }
    } catch (error) {
      // Skip invalid package.json files
    }

    return unused;
  }

  async analyzeRequirements(filePath) {
    const unused = [];

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const lines = content.split('\n');

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        // Extract package name (before == or >=)
        const match = trimmed.match(/^([a-zA-Z0-9-_]+)/);
        if (match) {
          const packageName = match[1];

          // Placeholder: flag suspicious packages
          if (packageName.includes('old') || packageName.includes('deprecated')) {
            unused.push({
              package: packageName,
              file: path.relative(this.projectRoot, filePath),
              type: 'pip',
              confidence: 0.5,
            });
          }
        }
      }
    } catch (error) {
      // Skip invalid requirements files
    }

    return unused;
  }

  async findConflicts() {
    // Placeholder for version conflict detection
    return [];
  }

  async findFiles(filename, dirPath = this.projectRoot) {
    const found = [];

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (this.shouldIgnore(path.relative(this.projectRoot, fullPath))) {
          continue;
        }

        if (entry.isDirectory()) {
          const subFiles = await this.findFiles(filename, fullPath);
          found.push(...subFiles);
        } else if (entry.name === filename) {
          found.push(fullPath);
        }
      }
    } catch (error) {
      // Skip directories we can't read
    }

    return found;
  }

  shouldIgnore(relativePath) {
    const ignoreDirs = ['.git', 'node_modules', '__pycache__', '.venv'];
    const parts = relativePath.split(path.sep);
    return parts.some(part => ignoreDirs.includes(part));
  }
}

module.exports = DependencyAnalyzer;
