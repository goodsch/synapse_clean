# Session Closure - Quick Reference Card

## 🚀 Single Command

```bash
/session-close --summary "Brief summary" --next "Next steps"
```

---

## ✅ What Gets Updated (7 Systems)

| System | Location | What's Stored |
|--------|----------|---------------|
| **Task Master** | `.taskmaster/.sessions/` | Task snapshots, completion metrics |
| **Serena** | Memories | Architectural decisions, code patterns |
| **Cognee** | Knowledge Graph | Learnings, relationships, concepts |
| **PROJECT_CONTEXT.md** | Root | Session history, summary, next steps |
| **Plane** | Issues | Progress comments, status updates |
| **Slack** | `#synapse-status` | Team notifications, metrics |
| **Reports** | `.sessions/` | Comprehensive JSON reports |

---

## 📋 Usage Examples

```bash
# Basic (auto-summary)
/session-close

# With summary
/session-close --summary "Implemented neural pipeline"

# With summary + next steps
/session-close \
  --summary "Fixed memory leak" \
  --next "Performance testing"

# Testing (no notifications)
/session-close --summary "Test" --skip-notifications
```

---

## 🔍 Verification Commands

```bash
# Check PROJECT_CONTEXT.md updated
head -50 PROJECT_CONTEXT.md

# View latest session report
cat .sessions/$(ls -t .sessions | head -1)

# Check Task Master snapshot
task-master list

# View Serena memories
# Use: mcp__serena__list_memories()

# Check Cognee knowledge graph
# Use: mcp__cognee__search({ search_query: "...", search_type: "INSIGHTS" })
```

---

## 🛠️ Fallback (Manual)

```bash
# Direct script execution
node scripts/session-closure-agent.js \
  --summary="Summary" \
  --next-steps="Next steps"

# Via npm
npm run session:close -- --summary "Summary"
```

---

## ⚠️ Troubleshooting

| Issue | Solution |
|-------|----------|
| Command not found | `ls .claude/commands/session-close.json` |
| Task Master snapshot missing | `mkdir -p .taskmaster/.sessions` |
| Plane not updating | Check project ID in command config |
| Slack not posting | Check channel names in Slack workspace |

---

## 📊 Output Example

```
🔒 Starting Session Closure
────────────────────────────────────────────────────────────
Memory & Knowledge Updates:
✓ Task Master snapshot saved
✓ Serena memory created
✓ Cognee knowledge graph updated

Documentation Updates:
✓ PROJECT_CONTEXT.md updated

Project Management:
✓ Plane issues updated
✓ Session report generated

Team Communication:
✓ Slack notification sent

📊 Session Summary
────────────────────────────────────────────────────────────
Files Modified:     15
Todos Completed:    8/20
Task Master:        28/45 complete
Knowledge Created:  1 memory, 3 concepts
✅ Session Closed Successfully
```

---

## 🔗 Full Documentation

- `.claude/commands/README.md` - Complete usage guide
- `docs/workflow/SESSION_CLOSURE_GUIDE.md` - Detailed documentation
- `PROJECT_CONTEXT.md` - Session history

---

**Remember:** Run `/session-close` at the end of EVERY session!
