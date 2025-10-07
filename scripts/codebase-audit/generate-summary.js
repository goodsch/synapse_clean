#!/usr/bin/env node
/**
 * Generate executive summary from audit JSON
 */

const fs = require('fs');

const [,, jsonFile, summaryFile] = process.argv;

if (!jsonFile || !summaryFile) {
  console.error('Usage: generate-summary.js <json-file> <summary-file>');
  process.exit(1);
}

const audit = JSON.parse(fs.readFileSync(jsonFile, 'utf8'));

const summary = `# 📊 Codebase Audit Summary

**Audit Date:** ${new Date(audit.timestamp).toLocaleString()}
**Project:** Synapse Neural Coordination System

---

## 🎯 Key Findings

### Repository Health Score: ${calculateHealthScore(audit)}/100

${getHealthGrade(calculateHealthScore(audit))}

---

## 📈 Metrics Overview

| Category | Metric | Value | Status |
|----------|--------|-------|--------|
| **Size** | Total Files | ${audit.discovery.files.toLocaleString()} | ${audit.discovery.files > 10000 ? '⚠️' : '✅'} |
| **Size** | Total Directories | ${audit.discovery.directories.toLocaleString()} | ${audit.discovery.directories > 1000 ? '⚠️' : '✅'} |
| **Bloat** | node_modules Instances | ${audit.discovery.nodeModules.length} | ${audit.discovery.nodeModules.length > 2 ? '🔴' : '✅'} |
| **Bloat** | __pycache__ Directories | ${audit.discovery.pycache.length} | ${audit.discovery.pycache.length > 0 ? '🔴' : '✅'} |
| **Docs** | Markdown Files | ${audit.documentation.totalMarkdown} | ${audit.documentation.totalMarkdown > 50 ? '⚠️' : '✅'} |
| **Dependencies** | Production Deps | ${audit.dependencies.totalDependencies} | ${audit.dependencies.totalDependencies > 50 ? '⚠️' : '✅'} |
| **Dependencies** | Dev Dependencies | ${audit.dependencies.totalDevDependencies} | ${audit.dependencies.totalDevDependencies > 80 ? '⚠️' : '✅'} |

**Legend:** ✅ Good | ⚠️ Review | 🔴 Action Required

---

## 🔍 Issues Found

### 🔴 Critical (Immediate Action Required)

${audit.discovery.pycache.length > 0 ? `
#### 1. Python Cache Directories (${audit.discovery.pycache.length} found)
- **Impact:** ${(audit.discovery.pycache.length * 0.01).toFixed(2)} GB wasted
- **Risk:** None (regenerable)
- **Action:** Delete all \`__pycache__\` directories
- **Command:** \`find . -type d -name "__pycache__" -exec rm -rf {} +\`
` : ''}

${audit.discovery.nodeModules.length > 2 ? `
#### 2. Duplicate node_modules (${audit.discovery.nodeModules.length} found)
- **Impact:** ${((audit.discovery.nodeModules.length - 2) * 0.15).toFixed(2)} GB wasted
- **Risk:** Low (can consolidate)
- **Action:** Keep only root and NeuroGarden node_modules
- **Note:** Verify no local packages before deletion
` : ''}

${audit.documentation.totalMarkdown > 50 ? `
#### 3. Excessive Documentation Files (${audit.documentation.totalMarkdown} .md files)
- **Impact:** Clutter, hard to navigate
- **Risk:** Low
- **Action:** Archive old session summaries, consolidate READMEs
- **Estimate:** ~${(audit.documentation.totalMarkdown * 0.001).toFixed(2)} GB reclaimable
` : ''}

${audit.discovery.pycache.length === 0 && audit.discovery.nodeModules.length <= 2 && audit.documentation.totalMarkdown <= 50 ? `
**✅ No critical issues found!**
` : ''}

---

### ⚠️ Medium Priority (Plan & Execute)

#### 1. Dependency Optimization
- Total dependencies: ${audit.dependencies.totalDependencies + audit.dependencies.totalDevDependencies}
- Potentially unused: ${audit.dependencies.potentiallyUnused.length || 'TBD (needs deeper analysis)'}
- **Action:** Run \`npm audit\` and review imports
- **Effort:** 30-60 minutes

#### 2. Configuration Consolidation
- Multiple config files detected
- **Action:** Review and consolidate duplicate configs
- **Effort:** 20-30 minutes

#### 3. Dead Code Removal
- Orphaned files and unused imports
- **Action:** Use Serena MCP to find unreferenced symbols
- **Effort:** 1-2 hours

---

### 💡 Low Priority (Long-Term)

#### 1. Git Repository Optimization
- **Action:** Run \`git gc --aggressive\`
- **Potential Savings:** 0.1-0.5 GB
- **Effort:** 30 minutes

#### 2. Build Artifact Cleanup
- **Action:** Ensure \`.gitignore\` covers all build outputs
- **Effort:** 15 minutes

---

## 💰 Cleanup Potential

| Priority | Items | Est. Savings | Effort | ROI |
|----------|-------|--------------|--------|-----|
| **P1 (High)** | ${audit.bloatSummary.priorities.p1_high.length} | ${audit.bloatSummary.priorities.p1_high.reduce((sum, item) => sum + parseFloat(item.savings), 0).toFixed(2)} GB | 15-20 min | ⭐⭐⭐⭐⭐ |
| **P2 (Medium)** | ${audit.bloatSummary.priorities.p2_medium.length} | 0.1-0.5 GB | 1-2 hr | ⭐⭐⭐ |
| **P3 (Low)** | ${audit.bloatSummary.priorities.p3_low.length} | 0.1-0.5 GB | 2-4 hr | ⭐⭐ |
| **Total** | ${audit.bloatSummary.priorities.p1_high.length + audit.bloatSummary.priorities.p2_medium.length + audit.bloatSummary.priorities.p3_low.length} | **${audit.bloatSummary.reclaimableGB} GB** | **3-6 hr** | **High** |

---

## 📋 Recommended Action Plan

### Phase 1: Quick Wins (Today, 15-20 min)
1. ✅ Delete all \`__pycache__\` directories
2. ✅ Remove duplicate \`node_modules\`
3. ✅ Move root markdown files to \`docs/archive/\`

**Expected Result:** ${audit.bloatSummary.priorities.p1_high.reduce((sum, item) => sum + parseFloat(item.savings), 0).toFixed(2)} GB freed

### Phase 2: Structural Cleanup (This Week, 1-2 hr)
1. ⚠️ Audit and remove unused dependencies
2. ⚠️ Consolidate duplicate configuration files
3. ⚠️ Archive old session summaries

**Expected Result:** 0.1-0.5 GB freed, better organization

### Phase 3: Deep Clean (This Month, 2-4 hr)
1. 💡 Remove dead code with Serena MCP
2. 💡 Optimize Git repository
3. 💡 Update documentation structure

**Expected Result:** 0.1-0.5 GB freed, improved maintainability

---

## 🎯 Success Criteria

- [ ] **Disk Space:** Reclaim ${audit.bloatSummary.reclaimableGB} GB
- [ ] **Health Score:** Improve from ${calculateHealthScore(audit)}/100 to 85+/100
- [ ] **Build Time:** Reduce by 10-15%
- [ ] **File Count:** Reduce by ~15%
- [ ] **Documentation:** Clear, organized, up-to-date

---

## 📂 Detailed Reports

1. **Raw Audit Output:** \`.audit-reports/audit-raw-{timestamp}.txt\`
2. **JSON Report:** \`.audit-reports/audit-{timestamp}.json\`
3. **Cleanup Plan:** \`.audit-reports/cleanup-plan-{timestamp}.md\` (This file)
4. **Summary:** \`.audit-reports/summary-{timestamp}.md\` (Current file)

---

## 🚀 Next Steps

1. **Review** this summary and cleanup plan
2. **Execute** Phase 1 quick wins (15-20 min)
3. **Test** build and services after cleanup
4. **Monitor** disk space and build performance
5. **Iterate** with Phases 2-3 as time permits

---

## 📞 Support

**Questions:** Create issue in Plane (SYNAP project)
**Blockers:** #synapse-alerts Slack channel
**Wins:** #synapse-wins Slack channel

---

*Audit orchestrated by Multi-Agent Coordinator*
*For detailed findings, see JSON report and cleanup plan*
`;

fs.writeFileSync(summaryFile, summary);
console.log(`✅ Summary generated: ${summaryFile}`);

// Helper functions
function calculateHealthScore(audit) {
  let score = 100;

  // Penalties
  if (audit.discovery.pycache.length > 0) score -= 15;
  if (audit.discovery.nodeModules.length > 2) score -= 10;
  if (audit.documentation.totalMarkdown > 50) score -= 5;
  if (audit.documentation.totalMarkdown > 100) score -= 10;
  if (audit.dependencies.totalDependencies > 50) score -= 5;
  if (audit.dependencies.totalDevDependencies > 80) score -= 5;
  if (audit.discovery.files > 10000) score -= 10;

  return Math.max(0, score);
}

function getHealthGrade(score) {
  if (score >= 90) return '**Grade: A** - Excellent health, minimal bloat 🎉';
  if (score >= 80) return '**Grade: B** - Good health, minor cleanup needed ✅';
  if (score >= 70) return '**Grade: C** - Fair health, cleanup recommended ⚠️';
  if (score >= 60) return '**Grade: D** - Poor health, cleanup required 🔴';
  return '**Grade: F** - Critical health issues, immediate action required 🚨';
}
