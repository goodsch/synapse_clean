# CLAUDE.md Migration Guide

## Overview

Step-by-step guide to migrate from current CLAUDE.md files to optimized versions with Task Master workflows, Serena integration, and comprehensive Synapse context.

---

## 🎯 Pre-Migration Checklist

### 1. Review Current State
```bash
# Check current CLAUDE.md files
ls -lh ~/.claude/CLAUDE.md
ls -lh ~/dev/projects/claude/synapse/CLAUDE.md

# Review current content
cat ~/.claude/CLAUDE.md | head -50
cat ~/dev/projects/claude/synapse/CLAUDE.md | head -50
```

### 2. Understand Changes
- [ ] Read `CHANGE-SUMMARY.md` completely
- [ ] Review optimized files in `docs/workflow-optimization/claude-md-optimized/`
- [ ] Understand new Task Master patterns
- [ ] Review Serena integration
- [ ] Check Slack/Plane integration details

### 3. Backup Current Configuration
```bash
# Create backup directory
mkdir -p ~/claude-config-backups/2025-10-02

# Backup current files with timestamps
cp ~/.claude/CLAUDE.md ~/claude-config-backups/2025-10-02/GLOBAL-CLAUDE.md.backup
cp ~/dev/projects/claude/synapse/CLAUDE.md ~/claude-config-backups/2025-10-02/SYNAPSE-CLAUDE.md.backup

# Verify backups
ls -lh ~/claude-config-backups/2025-10-02/
```

---

## 🚀 Migration Steps

### Step 1: Deploy Global Configuration

**What:** Replace global CLAUDE.md with optimized version
**Where:** `~/.claude/CLAUDE.md`
**Impact:** Affects all projects

```bash
# Deploy global configuration
cp ~/dev/projects/claude/synapse/docs/workflow-optimization/claude-md-optimized/GLOBAL-CLAUDE.md ~/.claude/CLAUDE.md

# Verify deployment
ls -lh ~/.claude/CLAUDE.md
head -30 ~/.claude/CLAUDE.md
```

**Expected Output:**
```
# Claude Code Configuration - SPARC Development Environment

## 🚨 CRITICAL: CONCURRENT EXECUTION & FILE MANAGEMENT
...
```

**Validation:**
- [ ] File exists at `~/.claude/CLAUDE.md`
- [ ] File size ~20-25 KB
- [ ] Contains Task Master patterns
- [ ] Contains 54-agent list
- [ ] Contains concurrent execution rules

### Step 2: Deploy Synapse Configuration

**What:** Replace Synapse-specific CLAUDE.md with optimized version
**Where:** `~/dev/projects/claude/synapse/CLAUDE.md`
**Impact:** Only affects Synapse project

```bash
# Deploy Synapse configuration
cp ~/dev/projects/claude/synapse/docs/workflow-optimization/claude-md-optimized/SYNAPSE-CLAUDE.md ~/dev/projects/claude/synapse/CLAUDE.md

# Verify deployment
ls -lh ~/dev/projects/claude/synapse/CLAUDE.md
head -30 ~/dev/projects/claude/synapse/CLAUDE.md
```

**Expected Output:**
```
# CLAUDE.md - Synapse Project Configuration

## Project Overview

Synapse is an advanced neural network coordination system...
```

**Validation:**
- [ ] File exists at `~/dev/projects/claude/synapse/CLAUDE.md`
- [ ] File size ~35-40 KB
- [ ] Contains Slack/Plane mandatory agents
- [ ] Contains Serena integration guide
- [ ] Contains 15-layer pipeline documentation
- [ ] Contains Plane project IDs
- [ ] Contains Slack channels list

### Step 3: Verify File Hierarchy

**Claude Code reads CLAUDE.md files in this order:**
1. Project-specific: `~/dev/projects/claude/synapse/CLAUDE.md`
2. Project parent: `~/dev/projects/claude/CLAUDE.md`
3. Global: `~/.claude/CLAUDE.md`

**Expected hierarchy:**
```
~/.claude/CLAUDE.md                          (Global - all projects)
~/dev/projects/claude/CLAUDE.md              (Parent - Claude projects)
~/dev/projects/claude/synapse/CLAUDE.md      (Project - Synapse only)
```

**Validation:**
```bash
# Check all three levels
ls -lh ~/.claude/CLAUDE.md
ls -lh ~/dev/projects/claude/CLAUDE.md
ls -lh ~/dev/projects/claude/synapse/CLAUDE.md

# Verify content differences
echo "=== GLOBAL ===" && head -10 ~/.claude/CLAUDE.md
echo "=== PARENT ===" && head -10 ~/dev/projects/claude/CLAUDE.md
echo "=== SYNAPSE ===" && head -10 ~/dev/projects/claude/synapse/CLAUDE.md
```

### Step 4: Test in New Session

**Create test session to verify:**

```bash
# Start new Claude Code session in Synapse directory
cd ~/dev/projects/claude/synapse

# Open Claude Code
# (or use existing session, but restart for fresh context)
```

**Test Script:**
```javascript
// Test 1: Verify Task Master patterns available
// Ask: "What Task Master patterns are available?"
// Expected: Should list 4 patterns (Simple, Medium, Complex, Enterprise)

// Test 2: Verify Serena integration
// Ask: "How do I use Serena to find a method?"
// Expected: Should explain mcp__serena__find_symbol

// Test 3: Verify Slack/Plane mandatory agents
// Ask: "What agents should I spawn first?"
// Expected: "Slack Communication Agent and Plane Project Manager"

// Test 4: Verify 15-layer pipeline
// Ask: "What are the 15 layers in the neural pipeline?"
// Expected: Should list layers 1-15 with descriptions

// Test 5: Verify agent selection
// Ask: "What agents should I use for a complex feature with 8 files?"
// Expected: "8-12 agents including multi-agent-coordinator"
```

**Validation Checklist:**
- [ ] Task Master patterns recognized
- [ ] Serena tools explained
- [ ] Slack + Plane agents mentioned first
- [ ] 15-layer pipeline documented
- [ ] Agent selection guidance provided
- [ ] Plane project IDs available
- [ ] Slack channels listed

---

## 🎓 Learning the New Workflow

### Week 1: Basic Patterns

**Goal:** Master simple and medium complexity patterns

**Day 1-2: Simple Pattern (2-3 agents)**
```javascript
[Practice]:
  // Small bug fix or feature
  Task("Slack Agent", "Update #synapse-dev", "general-purpose")
  Task("Plane PM", "Track in SYNAP", "planner")
  Task("Backend Dev", "Fix/implement", "backend-dev")
  TodoWrite { todos: [3-5 todos] }
```

**Day 3-4: Medium Pattern (4-6 agents)**
```javascript
[Practice]:
  // API endpoint or UI component
  Task("Slack Agent", "Track in #synapse-progress", "general-purpose")
  Task("Plane PM", "Create issue", "planner")
  Task("Agent Organizer", "Coordinate", "agent-organizer")
  Task("Backend Dev", "Implement", "backend-dev")
  Task("Tester", "Test", "tester")
  Task("Documenter", "Document", "documentation-engineer")
  TodoWrite { todos: [6-8 todos] }
```

**Day 5: Serena Integration**
```javascript
[Practice]:
  // Use Serena for surgical code edits
  mcp__serena__get_symbols_overview({ relative_path: "..." })
  mcp__serena__find_symbol({ name_path: "Class/method" })
  mcp__serena__replace_symbol_body({ ... })
```

### Week 2: Advanced Patterns

**Goal:** Master complex and enterprise patterns

**Day 6-8: Complex Pattern (8-12 agents)**
```javascript
[Practice]:
  // Full-stack feature
  Task("Slack Agent", "Progress tracker", "general-purpose")
  Task("Plane PM", "Epic with sub-issues", "planner")
  Task("Multi-Agent Coordinator", "Orchestrate", "multi-agent-coordinator")
  Task("Agent Organizer", "Distribute tasks", "agent-organizer")
  // + 6-8 specialist agents
  TodoWrite { todos: [10-12 todos] }
```

**Day 9-10: Enterprise Pattern (12-20 agents)**
```javascript
[Practice]:
  // System-wide change
  // Full coordination stack
  // Multiple teams
  // Quality assurance
  // Operations
  TodoWrite { todos: [15-20 todos] }
```

### Week 3: Optimization

**Goal:** Refine workflow efficiency

**Day 11-12: Batch Operations**
- Practice batching all operations in single messages
- Minimize message count
- Maximize parallel execution

**Day 13-14: Context Management**
- Practice using Serena memory storage
- Create architectural decision records
- Maintain session continuity

**Day 15: Performance Tuning**
- Analyze agent utilization
- Optimize coordination overhead
- Measure session efficiency

---

## 🔧 Troubleshooting

### Issue 1: CLAUDE.md Not Loading

**Symptoms:**
- Agent patterns not recognized
- Serena tools not explained
- Generic responses

**Diagnosis:**
```bash
# Check file exists
ls -lh ~/dev/projects/claude/synapse/CLAUDE.md

# Check file readable
cat ~/dev/projects/claude/synapse/CLAUDE.md | head -20

# Check working directory
pwd
# Should be: /home/chris/dev/projects/claude/synapse
```

**Solution:**
```bash
# Ensure in correct directory
cd ~/dev/projects/claude/synapse

# Restart Claude Code session

# Explicitly mention CLAUDE.md
# In chat: "Please read the CLAUDE.md file in this directory"
```

### Issue 2: Mandatory Agents Not Enforced

**Symptoms:**
- Slack/Plane agents not spawned first
- Work proceeds without communication

**Diagnosis:**
- Check CLAUDE.md contains "🔴 ABSOLUTE REQUIREMENT"
- Verify section 1 present

**Solution:**
```bash
# Verify critical rules section
grep -A 20 "CRITICAL RULES" ~/dev/projects/claude/synapse/CLAUDE.md

# Should show:
# "1. ALWAYS SPAWN COMMUNICATION AGENTS FIRST"
# "🔴 ABSOLUTE REQUIREMENT - NO EXCEPTIONS"
```

### Issue 3: Serena Tools Not Available

**Symptoms:**
- Serena tools not suggested
- Fall back to full file operations

**Diagnosis:**
```bash
# Check Serena MCP server configured
cat ~/.mcp.json | grep -A 5 serena

# Test Serena availability
# In Claude Code: "Is Serena MCP available?"
```

**Solution:**
```bash
# Install/configure Serena MCP if needed
# (See Serena documentation)

# Verify in CLAUDE.md
grep -A 10 "Serena MCP" ~/dev/projects/claude/synapse/CLAUDE.md
```

### Issue 4: Plane/Slack Integration Fails

**Symptoms:**
- mcp__plane__ tools error
- mcp__slack-block-mcp__ tools error

**Diagnosis:**
```bash
# Check MCP servers configured
cat ~/.mcp.json | grep -A 5 plane
cat ~/.mcp.json | grep -A 5 slack

# Verify credentials
echo $PLANE_API_KEY
echo $SLACK_BOT_TOKEN
```

**Solution:**
```bash
# Configure MCP servers if missing
# Add to ~/.mcp.json:
# "plane": { ... }
# "slack-block-mcp": { ... }

# Set environment variables if needed
export PLANE_API_KEY="your-key"
export SLACK_BOT_TOKEN="your-token"
```

### Issue 5: Task Master Patterns Not Recognized

**Symptoms:**
- Generic agent spawning
- No pattern recommendations

**Diagnosis:**
```bash
# Check Task Master section present
grep -A 30 "Task Master" ~/dev/projects/claude/synapse/CLAUDE.md

# Should show decision tree and patterns
```

**Solution:**
```bash
# Re-deploy CLAUDE.md
cp docs/workflow-optimization/claude-md-optimized/SYNAPSE-CLAUDE.md ~/dev/projects/claude/synapse/CLAUDE.md

# Restart session
```

---

## 📊 Success Metrics

### Track These Metrics Post-Migration

**Session Efficiency:**
- [ ] Session startup time: Target <3 minutes
- [ ] Agent selection time: Target <2 minutes
- [ ] Context restoration time: Target <1 minute

**Workflow Quality:**
- [ ] Slack/Plane coverage: Target 100%
- [ ] Serena tool usage: Target 60%+ of code operations
- [ ] Batch operation ratio: Target 80%+ operations in single messages

**Communication:**
- [ ] All work tracked in Plane: Target 100%
- [ ] Major updates in Slack: Target 100%
- [ ] Blocker visibility: Target <5 minutes to alert

**Code Quality:**
- [ ] Surgical edits (Serena) vs. full file rewrites: Target 3:1 ratio
- [ ] Context preservation: Target 80%+ continuity
- [ ] Pattern consistency: Target 90%+ adherence

---

## 🔄 Rollback Procedure

### If Migration Causes Issues

**Step 1: Immediate Rollback**
```bash
# Restore from backups
cp ~/claude-config-backups/2025-10-02/GLOBAL-CLAUDE.md.backup ~/.claude/CLAUDE.md
cp ~/claude-config-backups/2025-10-02/SYNAPSE-CLAUDE.md.backup ~/dev/projects/claude/synapse/CLAUDE.md

# Verify restoration
ls -lh ~/.claude/CLAUDE.md
ls -lh ~/dev/projects/claude/synapse/CLAUDE.md
```

**Step 2: Restart Session**
```bash
# Restart Claude Code to load old configuration
# Verify old patterns are back
```

**Step 3: Document Issues**
```bash
# Create issue in Plane
# Channel: #synapse-alerts
# Document:
# - What broke
# - Error messages
# - Expected vs. actual behavior
```

**Step 4: Analyze & Fix**
```bash
# Review optimized files
# Identify problematic sections
# Create corrected version
# Test in isolated session
# Re-deploy when validated
```

---

## 🎯 Next Steps After Migration

### Immediate (First Week)
1. ✅ Complete migration
2. ✅ Test all patterns (Simple, Medium, Complex)
3. ✅ Validate Slack/Plane integration
4. ✅ Test Serena tool usage
5. ✅ Verify 15-layer pipeline context

### Short-term (First Month)
1. ⏳ Create component-specific CLAUDE.md files
2. ⏳ Build Serena patterns library
3. ⏳ Add troubleshooting guide
4. ⏳ Create custom slash commands
5. ⏳ Document error recovery patterns

### Long-term (First Quarter)
1. ⏳ Automate context restoration
2. ⏳ Build performance optimization playbook
3. ⏳ Create cross-project pattern library
4. ⏳ Implement session analytics
5. ⏳ AI-assisted CLAUDE.md updates

---

## 📞 Support & Questions

**Questions:** #synapse-questions Slack channel
**Issues:** Create in Plane (SYNAP project)
**Documentation:** `docs/workflow-optimization/claude-md-optimized/`
**Backups:** `~/claude-config-backups/2025-10-02/`

---

## ✅ Migration Completion Checklist

### Deployment
- [ ] Global CLAUDE.md backed up
- [ ] Synapse CLAUDE.md backed up
- [ ] Global CLAUDE.md deployed
- [ ] Synapse CLAUDE.md deployed
- [ ] File hierarchy verified

### Validation
- [ ] Task Master patterns recognized
- [ ] Serena integration working
- [ ] Slack/Plane agents mandatory
- [ ] 15-layer pipeline documented
- [ ] Agent selection guidance clear
- [ ] Examples accessible

### Testing
- [ ] Simple pattern tested (2-3 agents)
- [ ] Medium pattern tested (4-6 agents)
- [ ] Complex pattern tested (8-12 agents)
- [ ] Serena tools tested
- [ ] Slack integration tested
- [ ] Plane integration tested

### Learning
- [ ] Change summary reviewed
- [ ] Migration guide understood
- [ ] Before/after comparison completed
- [ ] New patterns practiced
- [ ] Optimization opportunities identified

### Documentation
- [ ] Migration documented in Plane
- [ ] Team notified in Slack
- [ ] Lessons learned captured
- [ ] Next steps defined

---

**Migration Status:** ✅ **READY TO EXECUTE**

**Estimated Time:**
- Deployment: 5 minutes
- Validation: 10 minutes
- Testing: 20 minutes
- Learning: 2-3 weeks
- **Total Active Time:** ~35 minutes

**Recommended Schedule:**
- Deploy during low-activity period
- Test immediately after deployment
- Practice patterns over 2-3 weeks
- Review effectiveness after 1 month

---

*Migration Guide Complete*
*Generated: 2025-10-02*
*By: CLAUDE.md Configuration Optimizer*
*Status: Ready for Execution*
