# Codebase Cleanup System - Complete Guide

Automated codebase optimization workflow with safety features, backups, and rollback capabilities.

## Quick Start

### 1. Run Audit (Identify Issues)
```bash
# Run full audit
node scripts/codebase-audit/orchestrator.js

# Quick audit (faster, less detailed)
node scripts/codebase-audit/orchestrator.js --quick

# Focus on specific areas
node scripts/codebase-audit/orchestrator.js --focus=code
```

**Output:**
- `.audit-reports/audit-YYYY-MM-DD.json` - Detailed audit results
- `.audit-reports/cleanup-plan-YYYY-MM-DD.md` - Prioritized cleanup plan
- Plane epic with sub-issues created automatically

### 2. Review Cleanup Plan
```bash
# Read the generated cleanup plan
cat .audit-reports/cleanup-plan-2025-10-02.md
```

### 3. Execute Cleanup (Safe Mode)
```bash
# Dry-run first (preview only, no changes)
node scripts/codebase-audit/cleanup-executor.js --dry-run --priority=1

# Execute P1 (quick wins, low risk)
node scripts/codebase-audit/cleanup-executor.js --priority=1

# Execute P1 and P2
node scripts/codebase-audit/cleanup-executor.js --priority=1,2

# Execute all priorities
node scripts/codebase-audit/cleanup-executor.js --priority=1,2,3
```

### 4. Verify Results
```bash
# Tests should still pass
npm test

# Check disk savings
du -sh .

# Review changes
git status
git diff --stat
```

### 5. Commit or Rollback
```bash
# If satisfied, commit
git add .
git commit -m "chore: codebase cleanup P1 (1GB savings)"

# If not satisfied, rollback
node scripts/codebase-audit/cleanup-executor.js --rollback=latest
```

---

## Complete Workflow

### Phase 1: Audit

```bash
# Full audit with all analyzers
node scripts/codebase-audit/orchestrator.js
```

**What it does:**
1. Scans entire project directory
2. Identifies bloat (__pycache__, node_modules, .DS_Store)
3. Finds dead code using Serena
4. Detects duplicate files
5. Analyzes dependencies for unused packages
6. Generates prioritized cleanup plan
7. Creates Plane issues automatically

**Time:** 5-15 minutes (depends on repo size)

**Output:**
```
.audit-reports/
  ├── audit-2025-10-02.json          # Detailed results
  └── cleanup-plan-2025-10-02.md     # Action plan

Plane: SYNAP-XXX (epic) with sub-issues
```

### Phase 2: Review

```bash
# Read cleanup plan
cat .audit-reports/cleanup-plan-2025-10-02.md

# Review Plane issues
# Visit: http://192.168.86.60:8887/synapse/projects/.../issues/...
```

**Priorities explained:**
- **P1 (Quick Wins):** 2-4 hours, 800MB-1GB savings, low risk
- **P2 (Structural):** 8-16 hours, 200MB savings, medium risk
- **P3 (Long-term):** 16-32 hours, ongoing savings, low risk

### Phase 3: Execute (with Safety)

```bash
# Always dry-run first!
node scripts/codebase-audit/cleanup-executor.js --dry-run --priority=1
```

**Dry-run shows:**
- What would be deleted
- Estimated savings
- No actual changes made

```bash
# Execute P1 (recommended first cleanup)
node scripts/codebase-audit/cleanup-executor.js --priority=1
```

**Safety features activated:**
1. ✅ Git status checked (must be clean)
2. ✅ Tests run (must pass)
3. ✅ Backup created (automatic)
4. ✅ Step-by-step validation
5. ✅ Auto-rollback on failure

**Time:** 5-10 minutes

### Phase 4: Validation

```bash
# Tests are run automatically, but you can verify:
npm test

# Check build
npm run build

# Measure savings
du -sh .
```

### Phase 5: Commit or Rollback

**Option A: Keep changes**
```bash
git add .
git commit -m "chore: P1 cleanup - remove build artifacts (1GB saved)"
git push
```

**Option B: Rollback**
```bash
# List available backups
node scripts/codebase-audit/cleanup-executor.js --list-backups

# Rollback to specific backup
node scripts/codebase-audit/cleanup-executor.js --rollback=backup-2025-10-02-150000

# Or rollback latest
node scripts/codebase-audit/cleanup-executor.js --rollback=latest
```

---

## Command Reference

### Audit Commands

```bash
# Full audit
node scripts/codebase-audit/orchestrator.js

# Quick audit (skip deep analysis)
node scripts/codebase-audit/orchestrator.js --quick

# Focus on specific area
node scripts/codebase-audit/orchestrator.js --focus=code    # Source code only
node scripts/codebase-audit/orchestrator.js --focus=docs    # Documentation only
node scripts/codebase-audit/orchestrator.js --focus=deps    # Dependencies only
node scripts/codebase-audit/orchestrator.js --focus=config  # Config files only
```

### Cleanup Commands

```bash
# Preview (no changes)
node scripts/codebase-audit/cleanup-executor.js --dry-run --priority=1

# Execute specific priority
node scripts/codebase-audit/cleanup-executor.js --priority=1      # P1 only
node scripts/codebase-audit/cleanup-executor.js --priority=1,2   # P1 + P2
node scripts/codebase-audit/cleanup-executor.js --priority=1,2,3 # All

# Force execution (skip safety checks)
node scripts/codebase-audit/cleanup-executor.js --force --skip-tests --priority=1

# No backup mode (not recommended!)
node scripts/codebase-audit/cleanup-executor.js --no-backup --priority=1

# Verbose mode (show all output)
node scripts/codebase-audit/cleanup-executor.js --verbose --priority=1
```

### Backup Commands

```bash
# List all backups
node scripts/codebase-audit/cleanup-executor.js --list-backups

# Rollback to latest
node scripts/codebase-audit/cleanup-executor.js --rollback=latest

# Rollback to specific backup
node scripts/codebase-audit/cleanup-executor.js --rollback=backup-2025-10-02-150000
```

---

## What Gets Cleaned

### Priority 1: Quick Wins (Low Risk)

**1. __pycache__ directories**
- **What:** Python bytecode cache
- **Why:** Auto-generated, safe to delete
- **Savings:** 50-200MB (Synapse: ~0MB, none found)
- **Restoration:** Auto-recreated on next Python execution

**2. .DS_Store files**
- **What:** macOS metadata files
- **Why:** Not needed in repository
- **Savings:** Small (<1MB)
- **Restoration:** Auto-recreated by macOS

**3. node_modules consolidation**
- **What:** Duplicate Node.js dependencies
- **Why:** Multiple package.json files create redundancy
- **Savings:** 800MB-1GB (Synapse: 927MB from 8 locations)
- **Action:** Implement npm workspaces
- **Risk:** Medium (requires package.json changes)

### Priority 2: Structural (Medium Risk)

**1. Dead code removal**
- **What:** Unused functions/classes
- **Why:** Reduces maintenance burden
- **Savings:** 50KB-1MB
- **Action:** Manual review required
- **Risk:** Medium (verify no dynamic imports)

**2. Unused dependencies**
- **What:** Packages in package.json/requirements.txt not imported
- **Why:** Reduces install time and disk usage
- **Savings:** 150MB
- **Action:** Remove from dependency files
- **Risk:** Medium (verify no dynamic requires)

### Priority 3: Long-term (Low Risk, Configuration)

**1. Monitoring retention policy**
- **What:** Old monitoring metrics
- **Why:** Historical data not needed indefinitely
- **Savings:** Ongoing
- **Action:** Create cleanup script for 90+ day metrics
- **Risk:** Low (archive before delete)

**2. Consolidate root markdown files**
- **What:** 32 markdown files in root
- **Why:** Should be 3-5 essential docs
- **Savings:** 5MB
- **Action:** Move to docs/ or merge related content
- **Risk:** Low (keep backups)

---

## Safety Features

### 🛡️ Automatic Backups

**Every cleanup creates:**
```
.audit-backups/
  └── backup-2025-10-02-150000/
      ├── manifest.json          # What was backed up
      ├── rollback.sh           # One-command restoration
      └── files.tar.gz          # Compressed archive
```

**Backup includes:**
- All files to be deleted
- Current package.json/requirements.txt
- Git status snapshot

**Restoration:**
```bash
bash .audit-backups/backup-2025-10-02-150000/rollback.sh
```

### ✅ Validation Gates

**Pre-execution:**
- Git working directory must be clean (or --force)
- All tests must pass (or --skip-tests)
- User confirmation (unless --auto)

**Post-execution:**
- Tests must still pass
- Build must succeed
- No broken imports

**On failure:**
- Automatic rollback triggered
- Error report generated
- User notified

### 🔄 Rollback System

**When rollback happens:**
- Manual: User decides to undo
- Automatic: Validation failure

**What gets restored:**
- All deleted files
- Original package.json/requirements.txt
- Git state (if changed)

**Rollback verification:**
- Tests run after rollback
- Build verification
- Git status check

---

## Current Synapse Findings

From latest audit (`2025-10-02`):

### Repository Stats
- **Total files:** 3,174
- **Source code:** 714 files
- **Tests:** 1 file
- **Documentation:** 826 files
- **Total size:** 1.96 GB

### Cleanup Potential
- **Total savings:** 1.32 GB (67% reduction)
- **Primary bloat:** 8 node_modules directories (927 MB)
- **Duplicates:** 24 file groups

### Recommended Actions
1. **Consolidate node_modules** (P1) → 927 MB savings
   - Implement npm workspaces
   - Or remove redundant package.json files
   - Estimated effort: 2-4 hours

2. **Consolidate markdown files** (P3) → 5 MB savings
   - Reduce 32 root files to 3-5 essential
   - Move others to docs/
   - Estimated effort: 4-8 hours

3. **Monitoring retention** (P3) → Ongoing savings
   - Archive metrics >90 days old
   - Estimated effort: 8-16 hours (one-time setup)

---

## Troubleshooting

### "Git working directory is not clean"
```bash
# Check what's uncommitted
git status

# Commit changes
git add .
git commit -m "wip: before cleanup"

# Or use --force (not recommended)
node scripts/codebase-audit/cleanup-executor.js --force --priority=1
```

### "Tests failing"
```bash
# Check which tests
npm test

# Fix tests, or skip (risky!)
node scripts/codebase-audit/cleanup-executor.js --skip-tests --priority=1
```

### "Permission denied" errors
```bash
# The executor excludes data/ by default
# If you get other permission errors, add to exclusions in:
# scripts/codebase-audit/cleanup-executor.js

# Line 208: Add your exclusion
-not -path "*/your-protected-dir/*"
```

### Cleanup failed mid-execution
```bash
# Check execution log
cat .audit-reports/cleanup-execution-*.log

# Automatic rollback should have triggered
# Verify with:
git status
npm test

# Manual rollback if needed
node scripts/codebase-audit/cleanup-executor.js --rollback=latest
```

---

## Integration with Task Master

```bash
# Import cleanup plan as tasks
task-master parse-prd .audit-reports/cleanup-plan-2025-10-02.md --append

# View tasks
task-master list

# Execute specific cleanup task
task-master show 15
# (Review task details, then execute manually)
```

---

## Best Practices

### 1. Always audit before cleanup
```bash
node scripts/codebase-audit/orchestrator.js
cat .audit-reports/cleanup-plan-*.md
```

### 2. Always dry-run first
```bash
node scripts/codebase-audit/cleanup-executor.js --dry-run --priority=1
```

### 3. Start with P1 (quick wins)
```bash
node scripts/codebase-audit/cleanup-executor.js --priority=1
```

### 4. Validate before committing
```bash
npm test
npm run build
git diff --stat
```

### 5. Commit with descriptive message
```bash
git commit -m "chore: P1 cleanup - consolidate node_modules (927MB saved)"
```

### 6. Keep backups for 30 days
```bash
# Backups are stored in .audit-backups/
# Clean up old backups manually after 30 days
find .audit-backups -type d -mtime +30 -exec rm -rf {} +
```

---

## Performance Metrics (Synapse)

| Operation | Time | Notes |
|-----------|------|-------|
| Full audit | 0.1 min | 3,174 files analyzed |
| Quick audit | <0.1 min | File system only |
| P1 execution | 5-10 min | With validation |
| Backup creation | 1-2 min | Compressed archives |
| Rollback | 2-3 min | Full restoration |
| Test validation | 3-5 min | npm test |

---

## Support

- **Documentation:** `/docs/codebase-cleanup/`
- **Issues:** Create in Plane with label `cleanup-tool`
- **Questions:** #synapse-cleanup Slack channel

---

## Next Steps

After successful cleanup:

1. **Codify with Cognee**
   ```bash
   # Now that bloat is removed, codify clean codebase
   node scripts/cognee-codify.js
   ```

2. **Set up automated cleanup**
   ```bash
   # Add to CI/CD pipeline
   # Run audit weekly, alert on new bloat
   ```

3. **Monitor improvements**
   ```bash
   # Run periodic audits
   node scripts/codebase-audit/orchestrator.js --quick
   ```

4. **Document learnings**
   ```bash
   # Update Serena memory with cleanup insights
   mcp__serena__write_memory({
     memory_name: "cleanup-learnings-2025-10-02",
     content: "Consolidating node_modules saved 927MB..."
   })
   ```
