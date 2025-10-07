#!/usr/bin/env node

/**
 * External Directory Analyzer for PM-Swarm
 * Analyzes codebases outside the working directory
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

class ExternalAnalyzer {
  constructor() {
    this.externalPaths = this.loadExternalPaths();
  }

  loadExternalPaths() {
    const paths = {};
    
    // Load from environment variables
    if (process.env.SYNAPSE_V1_PATH) {
      paths.synapse_v1 = process.env.SYNAPSE_V1_PATH;
    }
    if (process.env.SYNAPSE_V2_PATH) {
      paths.synapse_v2 = process.env.SYNAPSE_V2_PATH;
    }
    if (process.env.CALIBRE_LIBRARY) {
      paths.calibre = process.env.CALIBRE_LIBRARY;
    }
    if (process.env.LOGSEQ_GRAPHS) {
      paths.logseq = process.env.LOGSEQ_GRAPHS;
    }
    
    return paths;
  }

  async analyzeDirectory(dirPath, name) {
    console.log(`\n📂 Analyzing ${name}: ${dirPath}`);
    
    if (!fs.existsSync(dirPath)) {
      console.log(`  ⚠️  Directory not found: ${dirPath}`);
      return null;
    }
    
    const analysis = {
      path: dirPath,
      name: name,
      exists: true,
      stats: {},
      structure: {},
      findings: []
    };
    
    try {
      // Get directory statistics
      const stats = fs.statSync(dirPath);
      analysis.stats = {
        size: stats.size,
        modified: stats.mtime,
        created: stats.birthtime
      };
      
      // Count files by type
      const fileCount = execSync(`find "${dirPath}" -type f | wc -l`, { encoding: 'utf8' }).trim();
      const dirCount = execSync(`find "${dirPath}" -type d | wc -l`, { encoding: 'utf8' }).trim();
      
      analysis.structure = {
        files: parseInt(fileCount),
        directories: parseInt(dirCount)
      };
      
      // Look for key files
      const keyFiles = ['package.json', 'README.md', 'docker-compose.yml', '.env', 'config'];
      keyFiles.forEach(file => {
        const filePath = path.join(dirPath, file);
        if (fs.existsSync(filePath)) {
          analysis.findings.push(`Found ${file}`);
        }
      });
      
      // Check for source code
      if (fs.existsSync(path.join(dirPath, 'src'))) {
        analysis.findings.push('Has src/ directory');
      }
      if (fs.existsSync(path.join(dirPath, 'lib'))) {
        analysis.findings.push('Has lib/ directory');
      }
      
      // Store in PM memory
      await this.storeAnalysis(name, analysis);
      
      console.log(`  ✓ Files: ${analysis.structure.files}`);
      console.log(`  ✓ Directories: ${analysis.structure.directories}`);
      analysis.findings.forEach(finding => {
        console.log(`  ✓ ${finding}`);
      });
      
    } catch (error) {
      console.error(`  ✗ Error analyzing: ${error.message}`);
      analysis.error = error.message;
    }
    
    return analysis;
  }

  async storeAnalysis(name, analysis) {
    try {
      execSync(`npx claude-flow@alpha memory store \
        --namespace "pm/external-analysis" \
        --key "${name}" \
        --value '${JSON.stringify(analysis)}'`);
    } catch (error) {
      console.error(`Failed to store analysis: ${error.message}`);
    }
  }

  async spawnAnalysisSwarm(targetPath, swarmName) {
    console.log(`\n🐝 Spawning analysis swarm for ${targetPath}...`);
    
    const command = `npx claude-flow@alpha task orchestrate \
      --task "Analyze external codebase at ${targetPath}. Extract architecture, patterns, reusable components, and key learnings." \
      --strategy adaptive \
      --priority high`;
    
    try {
      execSync(command, { stdio: 'inherit' });
      console.log(`✓ Analysis swarm spawned for ${targetPath}`);
    } catch (error) {
      console.error(`✗ Failed to spawn swarm: ${error.message}`);
    }
  }

  async runFullAnalysis() {
    console.log('🔍 Starting External Directory Analysis...\n');
    
    const results = {};
    
    for (const [name, dirPath] of Object.entries(this.externalPaths)) {
      const analysis = await this.analyzeDirectory(dirPath, name);
      if (analysis) {
        results[name] = analysis;
      }
    }
    
    // Store summary in PM memory
    try {
      execSync(`npx claude-flow@alpha memory store \
        --namespace "pm/external-analysis" \
        --key "summary" \
        --value '${JSON.stringify({
          timestamp: new Date().toISOString(),
          directories_analyzed: Object.keys(results).length,
          results: results
        })}'`);
      
      console.log('\n✅ Analysis complete and stored in PM memory');
    } catch (error) {
      console.error(`Failed to store summary: ${error.message}`);
    }
    
    return results;
  }
}

// Command line interface
const analyzer = new ExternalAnalyzer();
const command = process.argv[2];
const args = process.argv.slice(3);

switch(command) {
  case 'analyze':
    if (args[0]) {
      analyzer.analyzeDirectory(args[0], args[1] || 'external');
    } else {
      analyzer.runFullAnalysis();
    }
    break;
    
  case 'spawn':
    if (args[0]) {
      analyzer.spawnAnalysisSwarm(args[0], args[1] || 'External Analysis');
    } else {
      console.log('Usage: analyze-external spawn <path> [swarm-name]');
    }
    break;
    
  case 'list':
    console.log('External paths configured:');
    Object.entries(analyzer.externalPaths).forEach(([name, path]) => {
      console.log(`  ${name}: ${path}`);
    });
    break;
    
  default:
    console.log('External Directory Analyzer');
    console.log('Commands:');
    console.log('  analyze [path] [name] - Analyze directory');
    console.log('  spawn <path> [name]   - Spawn analysis swarm');
    console.log('  list                  - List configured paths');
}