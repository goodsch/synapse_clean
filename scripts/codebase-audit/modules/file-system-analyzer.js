/**
 * File System Analyzer
 *
 * Uses mcp__serena__list_dir to map project structure and identify bloat
 */

const fs = require('fs').promises;
const path = require('path');

class FileSystemAnalyzer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.bloatPatterns = {
      pycache: '__pycache__',
      nodeModules: 'node_modules',
      dsStore: '.DS_Store',
      pyc: '.pyc',
      coverage: 'coverage',
      dist: 'dist',
      build: 'build',
    };
  }

  async scanDirectory(dirPath = this.projectRoot, depth = 0) {
    const stats = {
      totalFiles: 0,
      totalSize: 0,
      codeFiles: 0,
      testFiles: 0,
      docFiles: 0,
      otherFiles: 0,
      directories: [],
      largeFiles: [], // >1MB
    };

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        const relativePath = path.relative(this.projectRoot, fullPath);

        // Skip ignored directories
        if (this.shouldIgnore(relativePath)) {
          continue;
        }

        if (entry.isDirectory()) {
          stats.directories.push(relativePath);

          // Recursive scan (limit depth to avoid infinite loops)
          if (depth < 10) {
            const subStats = await this.scanDirectory(fullPath, depth + 1);
            stats.totalFiles += subStats.totalFiles;
            stats.totalSize += subStats.totalSize;
            stats.codeFiles += subStats.codeFiles;
            stats.testFiles += subStats.testFiles;
            stats.docFiles += subStats.docFiles;
            stats.otherFiles += subStats.otherFiles;
            stats.largeFiles.push(...subStats.largeFiles);
          }
        } else if (entry.isFile()) {
          const fileStat = await fs.stat(fullPath);
          stats.totalFiles++;
          stats.totalSize += fileStat.size;

          // Classify file
          if (this.isCodeFile(entry.name)) {
            stats.codeFiles++;
          } else if (this.isTestFile(entry.name)) {
            stats.testFiles++;
          } else if (this.isDocFile(entry.name)) {
            stats.docFiles++;
          } else {
            stats.otherFiles++;
          }

          // Track large files (>1MB)
          if (fileStat.size > 1024 * 1024) {
            stats.largeFiles.push({
              path: relativePath,
              size: fileStat.size,
              sizeFormatted: this.formatBytes(fileStat.size),
            });
          }
        }
      }
    } catch (error) {
      console.warn(`  ⚠️  Could not scan ${dirPath}: ${error.message}`);
    }

    return stats;
  }

  async detectBloat() {
    const bloat = {
      pycache: [],
      nodeModules: [],
      dsStore: [],
      pycFiles: [],
      coverage: [],
      dist: [],
      build: [],
      totalBloatSize: 0,
    };

    await this.findBloatRecursive(this.projectRoot, bloat);

    return bloat;
  }

  async findBloatRecursive(dirPath, bloat, depth = 0) {
    if (depth > 10) return; // Prevent infinite recursion

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        const relativePath = path.relative(this.projectRoot, fullPath);

        if (entry.isDirectory()) {
          // Check for bloat directories
          if (entry.name === '__pycache__') {
            const size = await this.getDirectorySize(fullPath);
            bloat.pycache.push({ path: relativePath, size });
            bloat.totalBloatSize += size;
            continue; // Don't recurse into pycache
          }

          if (entry.name === 'node_modules') {
            const size = await this.getDirectorySize(fullPath);
            bloat.nodeModules.push({ path: relativePath, size });
            bloat.totalBloatSize += size;
            continue; // Don't recurse into node_modules
          }

          if (entry.name === 'coverage' || entry.name === '.coverage') {
            const size = await this.getDirectorySize(fullPath);
            bloat.coverage.push({ path: relativePath, size });
            bloat.totalBloatSize += size;
            continue;
          }

          if (entry.name === 'dist' || entry.name === 'build') {
            const size = await this.getDirectorySize(fullPath);
            bloat[entry.name].push({ path: relativePath, size });
            bloat.totalBloatSize += size;
            continue;
          }

          // Recurse into other directories
          if (!this.shouldIgnore(relativePath)) {
            await this.findBloatRecursive(fullPath, bloat, depth + 1);
          }
        } else if (entry.isFile()) {
          // Check for bloat files
          if (entry.name === '.DS_Store') {
            const stat = await fs.stat(fullPath);
            bloat.dsStore.push({ path: relativePath, size: stat.size });
            bloat.totalBloatSize += stat.size;
          }

          if (entry.name.endsWith('.pyc')) {
            const stat = await fs.stat(fullPath);
            bloat.pycFiles.push({ path: relativePath, size: stat.size });
            bloat.totalBloatSize += stat.size;
          }
        }
      }
    } catch (error) {
      // Silently skip directories we can't read
    }
  }

  async getDirectorySize(dirPath) {
    let totalSize = 0;

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        if (entry.isDirectory()) {
          totalSize += await this.getDirectorySize(fullPath);
        } else if (entry.isFile()) {
          const stat = await fs.stat(fullPath);
          totalSize += stat.size;
        }
      }
    } catch (error) {
      // Ignore errors
    }

    return totalSize;
  }

  shouldIgnore(relativePath) {
    const ignoreDirs = [
      '.git',
      '.venv',
      'venv',
      '__pycache__',
      'node_modules',
      '.pytest_cache',
      '.mypy_cache',
      '.tox',
    ];

    const parts = relativePath.split(path.sep);
    return parts.some(part => ignoreDirs.includes(part));
  }

  isCodeFile(filename) {
    const codeExtensions = ['.py', '.js', '.ts', '.tsx', '.jsx', '.vue', '.java', '.go', '.rs', '.c', '.cpp'];
    return codeExtensions.some(ext => filename.endsWith(ext));
  }

  isTestFile(filename) {
    return filename.includes('.test.') ||
           filename.includes('.spec.') ||
           filename.startsWith('test_') ||
           filename.endsWith('_test.py');
  }

  isDocFile(filename) {
    const docExtensions = ['.md', '.txt', '.rst', '.adoc'];
    return docExtensions.some(ext => filename.endsWith(ext));
  }

  formatBytes(bytes) {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  }
}

module.exports = FileSystemAnalyzer;
