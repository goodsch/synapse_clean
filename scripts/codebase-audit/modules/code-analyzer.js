/**
 * Code Analyzer
 *
 * Uses Serena MCP for semantic code analysis:
 * - mcp__serena__get_symbols_overview
 * - mcp__serena__find_referencing_symbols
 * - mcp__serena__search_for_pattern
 */

const fs = require('fs').promises;
const path = require('path');
const crypto = require('crypto');

class CodeAnalyzer {
  constructor(projectRoot) {
    this.projectRoot = projectRoot;
    this.sourceExtensions = ['.py', '.js', '.ts', '.tsx', '.jsx', '.vue'];
  }

  async findDeadCode() {
    // Note: This is a placeholder implementation
    // In production, this would use mcp__serena__get_symbols_overview
    // and mcp__serena__find_referencing_symbols

    const deadCode = [];

    // Scan for source files
    const sourceFiles = await this.findSourceFiles();

    for (const file of sourceFiles.slice(0, 10)) { // Limit for demo
      // In production: use mcp__serena__get_symbols_overview
      // to get all symbols in this file

      // In production: for each symbol, use mcp__serena__find_referencing_symbols
      // to check if it's referenced anywhere

      // For now, placeholder
      const relativePath = path.relative(this.projectRoot, file);
      if (relativePath.includes('unused') || relativePath.includes('deprecated')) {
        deadCode.push({
          file: relativePath,
          reason: 'Appears to be unused based on path',
          confidence: 0.3,
        });
      }
    }

    return deadCode;
  }

  async findDuplicates() {
    const duplicates = [];
    const fileHashes = new Map();

    const sourceFiles = await this.findSourceFiles();

    for (const file of sourceFiles) {
      try {
        const content = await fs.readFile(file, 'utf-8');

        // Skip very small files
        if (content.length < 100) continue;

        // Create hash of content
        const hash = crypto.createHash('md5').update(content).digest('hex');

        if (fileHashes.has(hash)) {
          const relativePath1 = path.relative(this.projectRoot, fileHashes.get(hash));
          const relativePath2 = path.relative(this.projectRoot, file);

          duplicates.push({
            files: [relativePath1, relativePath2],
            hash,
            similarity: 1.0,
          });
        } else {
          fileHashes.set(hash, file);
        }
      } catch (error) {
        // Skip files we can't read
      }
    }

    return duplicates;
  }

  async analyzeComplexity() {
    // Placeholder for complexity analysis
    // In production, would use Serena to analyze function/method complexity

    return {
      highComplexity: [],
      unmaintainable: [],
      refactoringCandidates: [],
    };
  }

  async findSourceFiles(dirPath = this.projectRoot) {
    const sourceFiles = [];

    try {
      const entries = await fs.readdir(dirPath, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);

        // Skip ignored directories
        if (this.shouldIgnore(path.relative(this.projectRoot, fullPath))) {
          continue;
        }

        if (entry.isDirectory()) {
          const subFiles = await this.findSourceFiles(fullPath);
          sourceFiles.push(...subFiles);
        } else if (entry.isFile()) {
          if (this.sourceExtensions.some(ext => entry.name.endsWith(ext))) {
            sourceFiles.push(fullPath);
          }
        }
      }
    } catch (error) {
      // Skip directories we can't read
    }

    return sourceFiles;
  }

  shouldIgnore(relativePath) {
    const ignoreDirs = [
      '.git',
      'node_modules',
      '__pycache__',
      '.venv',
      'venv',
      'dist',
      'build',
      'coverage',
    ];

    const parts = relativePath.split(path.sep);
    return parts.some(part => ignoreDirs.includes(part));
  }
}

module.exports = CodeAnalyzer;
