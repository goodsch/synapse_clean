# Session Closure Guide - Comprehensive Memory & Context Updates

## Quick Reference

**Use the `/session-close` slash command for automated session closure:**

```bash
/session-close --summary "Brief summary" --next "Next steps"
```

This single command handles **ALL** memory, context, and project management updates automatically.

---

## What Gets Updated Automatically

### 1. Claude-Flow Memory
**Namespace:** `synapse/sessions/*`

Stores:
- Session ID and timestamp
- Git branch and modified files
- Todo completion status
- Session summary and next steps

**Access:**
```bash
npx claude-flow@alpha memory retrieve synapse/sessions/last
npx claude-flow@alpha memory list synapse/sessions/
```

---

### 2. Task Master Snapshots
**Location:** `.taskmaster/.sessions/`

Archives:
- Complete task state snapshot (tasks.json)
- Task completion metrics
- In-progress task notes
- Task priorities and dependencies

**Access:**
```bash
cat .taskmaster/.sessions/session-$(ls -t .taskmaster/.sessions | head -1)
task-master list  # View current state
```

---

### 3. Serena Memories
**Tool:** `mcp__serena__write_memory`

Stores:
- Architectural decisions made during session
- Code patterns learned
- File locations of significant changes
- Design rationale and trade-offs

**Memory naming:** `session-{date}-{summary-slug}`

**Access:**
```javascript
mcp__serena__list_memories()
mcp__serena__read_memory({ memory_file_name: "session-2025-10-02-neural-pipeline.md" })
```

---

### 4. Cognee Knowledge Graph
**Tool:** `mcp__cognee__cognify` (when applicable)

Cognifies:
- Session learnings and discoveries
- Relationships between concepts
- Architectural patterns
- Technical decisions

**Only runs when:** Significant new knowledge created (e.g., major architectural decisions, new patterns)

**Access:**
```javascript
mcp__cognee__search({ search_query: "neural processing pipeline", search_type: "INSIGHTS" })
```

---

### 5. PROJECT_CONTEXT.md
**Location:** `/PROJECT_CONTEXT.md`

Adds session entry with:
- Session timestamp and ID
- Summary of work completed
- Major changes (git diff summary)
- Modified files list
- Next steps
- Session duration
- Current branch

**Format:**
```markdown
## Session {id} - {timestamp}

**Summary**: Brief description

**Changes**:
- File modifications
- Feature additions
- Bug fixes

**Next Steps**:
- Next session priorities

**Modified Files** (count):
- file1.js
- file2.py

**Branch**: codex
**Duration**: 2h 15m
```

---

### 6. Plane Issues
**Project ID:** `67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13`

Updates:
- Issue status (In Progress → Done)
- Progress comments
- Completion timestamps
- File change references

**Tools Used:**
- `mcp__plane__update_issue`
- `mcp__plane__add_issue_comment`

---

### 7. Slack Notifications
**Channels:**
- `#synapse-status` - Session closure announcements
- `#synapse-progress` - Progress metrics

**Includes:**
- Session summary
- Files modified count
- Todo completion rate
- Task Master progress
- Plane issue links
- Next steps

**Tools Used:**
- `mcp__slack-block-mcp__post_interactive_message`

---

### 8. Session Reports
**Location:** `.sessions/session-{id}.json`

Comprehensive JSON report with:
```json
{
  "sessionId": "20251002-2030",
  "timestamp": "2025-10-02T20:30:00.000Z",
  "duration": "2h 15m",
  "branch": "codex",
  "summary": "Session summary",
  "changes": "Git diff summary",
  "nextSteps": "Next steps",
  "metrics": {
    "filesModified": 15,
    "todosCompleted": 8,
    "todosPending": 12,
    "commits": 5,
    "taskmasterTotal": 45,
    "taskmasterCompleted": 28
  },
  "files": [...],
  "todos": {...},
  "commits": [...],
  "taskmaster": {...},
  "serenaMemories": [...],
  "cogneeUpdates": {...}
}
```

---

## Usage Examples

### Basic Session Close
```bash
/session-close
# Uses defaults: "Development session completed" + "Continue from current state"
```

### With Custom Summary
```bash
/session-close --summary "Implemented neural processing pipeline with 15-layer architecture"
```

### With Summary and Next Steps
```bash
/session-close \
  --summary "Fixed memory leak in pathway decay calculations" \
  --next "Performance testing with production dataset"
```

### Skip Notifications (Testing)
```bash
/session-close --summary "Test run" --skip-notifications
```

---

## Manual Execution (Fallback)

If slash command is unavailable:

```bash
# Via Node.js script
node scripts/session-closure-agent.js \
  --summary="Brief summary" \
  --next-steps="Next steps"

# Via npm
npm run session:close -- --summary "Summary"
```

---

## Session Closure Workflow

### Automated by `/session-close`:

1. **Memory Manager Agent**
   - Updates Claude-Flow memory
   - Creates Serena memories
   - Cognifies learnings (if applicable)

2. **Task Master Integration Agent**
   - Exports task snapshots
   - Updates task progress notes
   - Generates completion report

3. **Documentation Updater Agent**
   - Updates PROJECT_CONTEXT.md
   - Checks CLAUDE.md for pattern updates

4. **Plane Integration Agent**
   - Updates issue statuses
   - Adds progress comments

5. **Slack Notifier Agent**
   - Posts session summary
   - Includes all metrics

6. **Report Generator Agent**
   - Creates comprehensive session report
   - Archives in `.sessions/`

---

## Verification Checklist

After running `/session-close`, verify:

- [ ] PROJECT_CONTEXT.md has new session entry
- [ ] `.sessions/` has new session report
- [ ] `.taskmaster/.sessions/` has task snapshot
- [ ] Serena memories created (if applicable)
- [ ] Plane issues updated
- [ ] Slack notification posted to #synapse-status

---

## Troubleshooting

### Command Not Found
```bash
# Check slash commands are loaded
ls .claude/commands/

# Try manual execution
node scripts/session-closure-agent.js --help
```

### Memory Store Failures
```bash
# Check Claude-Flow installation
npx claude-flow@alpha --version

# Verify memory namespace access
npx claude-flow@alpha memory list synapse/
```

### Task Master Snapshot Missing
```bash
# Verify Task Master is initialized
task-master list

# Create directory manually if needed
mkdir -p .taskmaster/.sessions
```

### Serena Memory Errors
```bash
# Check Serena MCP server status
# In Claude Code: Check MCP servers panel

# List existing memories
# Use: mcp__serena__list_memories()
```

---

## Integration Architecture

```
/session-close Command
    │
    ├─► Memory Manager Agent ─────► Claude-Flow Memory
    │                          ├─► Serena Memories
    │                          └─► Cognee Knowledge Graph
    │
    ├─► Task Master Agent ────────► .taskmaster/.sessions/
    │
    ├─► Documentation Agent ───────► PROJECT_CONTEXT.md
    │
    ├─► Plane Agent ───────────────► Plane Issues
    │
    ├─► Slack Agent ───────────────► #synapse-status
    │
    └─► Report Agent ──────────────► .sessions/
```

---

## Best Practices

1. **Always run at session end** - Don't skip session closure
2. **Provide meaningful summaries** - Brief but descriptive
3. **Include next steps** - Help future sessions
4. **Review reports** - Check `.sessions/` for accuracy
5. **Verify Plane updates** - Ensure issues are current
6. **Check Slack notifications** - Confirm team visibility

---

## Related Documentation

- `.claude/commands/README.md` - Full `/session-close` documentation
- `docs/collaborative-development-workflow.md` - Human-AI workflow
- `docs/pm/plane-slack-integration.md` - Plane + Slack patterns
- `PROJECT_CONTEXT.md` - Session history and context

---

**Last Updated:** 2025-10-02
**Command Version:** 2.0.0 (Enhanced with Task Master, Serena, Cognee)
