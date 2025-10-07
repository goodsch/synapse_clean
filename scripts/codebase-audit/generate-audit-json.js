#!/usr/bin/env node
/**
 * Generate structured JSON from raw audit output
 */

const fs = require('fs');
const path = require('path');

const [,, rawFile, jsonFile] = process.argv;

if (!rawFile || !jsonFile) {
  console.error('Usage: generate-audit-json.js <raw-file> <json-file>');
  process.exit(1);
}

const rawContent = fs.readFileSync(rawFile, 'utf8');

// Parse raw output into structured data
const audit = {
  timestamp: new Date().toISOString(),
  discovery: {
    directories: 0,
    files: 0,
    fileTypes: {},
    largeFiles: [],
    emptyDirectories: [],
    nodeModules: [],
    pycache: [],
    markdown: 0,
    diskUsage: {}
  },
  deadCode: {
    unusedJavaScript: [],
    unusedVue: [],
    orphanedTests: [],
    unusedPython: []
  },
  redundancy: {
    duplicateFilenames: [],
    multiplePackageJson: [],
    multipleReadme: [],
    multipleEnv: [],
    multipleConfig: {},
    similarComponents: []
  },
  dependencies: {
    packageJsonCount: 0,
    totalDependencies: 0,
    totalDevDependencies: 0,
    potentiallyUnused: [],
    versionConflicts: []
  },
  documentation: {
    totalMarkdown: 0,
    rootMarkdown: [],
    emptyMarkdown: [],
    largeMarkdown: [],
    outdatedMarkdown: [],
    sessionSummaries: 0
  },
  configuration: {
    inventory: {},
    envFiles: [],
    dockerFiles: [],
    gitConfig: [],
    claudeConfig: [],
    mcpConfig: [],
    taskmasterConfig: []
  },
  bloatSummary: {
    estimatedTotalGB: 0,
    reclaimableGB: 0,
    priorities: {
      p1_high: [],
      p2_medium: [],
      p3_low: []
    }
  }
};

// Parse key metrics from raw output
const lines = rawContent.split('\n');
let currentSection = null;

lines.forEach(line => {
  // Discovery metrics
  if (line.includes('Total directories:')) {
    audit.discovery.directories = parseInt(line.match(/\d+/)?.[0] || 0);
  }
  if (line.includes('Total files:')) {
    audit.discovery.files = parseInt(line.match(/\d+/)?.[0] || 0);
  }
  if (line.includes('Markdown files count:')) {
    audit.discovery.markdown = parseInt(line.match(/\d+/)?.[0] || 0);
  }

  // node_modules locations
  if (line.includes('node_modules') && line.includes('/synapse/')) {
    audit.discovery.nodeModules.push(line.trim());
  }

  // __pycache__ locations
  if (line.includes('__pycache__') && line.includes('/synapse/')) {
    audit.discovery.pycache.push(line.trim());
  }

  // Dependencies
  if (line.includes('Dependencies:')) {
    audit.dependencies.totalDependencies = parseInt(line.match(/\d+/)?.[0] || 0);
  }
  if (line.includes('DevDependencies:')) {
    audit.dependencies.totalDevDependencies = parseInt(line.match(/\d+/)?.[0] || 0);
  }

  // Documentation
  if (line.includes('Total markdown files:')) {
    audit.documentation.totalMarkdown = parseInt(line.match(/\d+/)?.[0] || 0);
  }
});

// Estimate bloat
const nodeModulesCount = audit.discovery.nodeModules.length;
const pycacheCount = audit.discovery.pycache.length;

// Typical sizes (conservative estimates)
const avgNodeModulesSize = 0.15; // GB per node_modules
const avgPycacheSize = 0.01; // GB per __pycache__
const markdownBloat = (audit.documentation.totalMarkdown > 50) ? 0.05 : 0;

const estimatedNodeModulesGB = nodeModulesCount * avgNodeModulesSize;
const estimatedPycacheGB = pycacheCount * avgPycacheSize;
const estimatedMarkdownGB = markdownBloat;

audit.bloatSummary.estimatedTotalGB = parseFloat(
  (estimatedNodeModulesGB + estimatedPycacheGB + estimatedMarkdownGB).toFixed(2)
);

// Reclaimable (can safely delete duplicates, keep one)
const duplicateNodeModules = Math.max(0, nodeModulesCount - 2); // Keep root + neurogarden
audit.bloatSummary.reclaimableGB = parseFloat(
  (duplicateNodeModules * avgNodeModulesSize + estimatedPycacheGB + estimatedMarkdownGB * 0.5).toFixed(2)
);

// Priority recommendations
audit.bloatSummary.priorities.p1_high = [
  { item: 'Delete all __pycache__ directories', savings: `${estimatedPycacheGB.toFixed(2)} GB`, effort: '1 min' },
  { item: 'Consolidate duplicate node_modules', savings: `${(duplicateNodeModules * avgNodeModulesSize).toFixed(2)} GB`, effort: '5 min' },
  { item: 'Clean root markdown files', savings: `${(estimatedMarkdownGB * 0.5).toFixed(2)} GB`, effort: '10 min' }
];

audit.bloatSummary.priorities.p2_medium = [
  { item: 'Remove unused dependencies', savings: '0.1-0.3 GB', effort: '30 min' },
  { item: 'Consolidate duplicate configs', savings: '< 0.01 GB', effort: '20 min' },
  { item: 'Archive old session summaries', savings: '< 0.01 GB', effort: '10 min' }
];

audit.bloatSummary.priorities.p3_low = [
  { item: 'Remove dead code files', savings: '< 0.05 GB', effort: '1-2 hr' },
  { item: 'Optimize Git repository', savings: '0.1-0.5 GB', effort: '30 min' }
];

// Write JSON
fs.writeFileSync(jsonFile, JSON.stringify(audit, null, 2));

console.log(`✅ JSON report generated: ${jsonFile}`);
console.log(`📊 Key metrics:`);
console.log(`   Directories: ${audit.discovery.directories}`);
console.log(`   Files: ${audit.discovery.files}`);
console.log(`   node_modules: ${audit.discovery.nodeModules.length}`);
console.log(`   __pycache__: ${audit.discovery.pycache.length}`);
console.log(`   Markdown files: ${audit.documentation.totalMarkdown}`);
console.log(`   Estimated bloat: ${audit.bloatSummary.estimatedTotalGB} GB`);
console.log(`   Reclaimable: ${audit.bloatSummary.reclaimableGB} GB`);
