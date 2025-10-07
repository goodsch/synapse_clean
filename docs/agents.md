# Codex Operator Playbook (Synapse Project)

This is **my** operating checklist whenever I attach to `/home/chris/dev/projects/claude/synapse`. I wrote it for myself so I don’t miss any of the project conventions or MCP automation.

## Project-Specific Setup (do this first)
- Confirm I’m in the Synapse repo: `pwd` → `/home/chris/dev/projects/claude/synapse`.
- Skim the latest updates in:
  - `PROJECT_CONTEXT.md`
  - `docs/claude/config-correlation.md`
  - `CLAUDE.md`
- Note the active MCP servers from `.mcp.json`:
  - `serena`
  - `context7`
  - `shrimp-task-manager`
  - `claude-flow` (enabled via settings)
  - `ruv-swarm`

## Core Operating Principles (remind myself)
- **Golden Rule:** batch related operations (Todos, Tasks, Writes, Bash) into one message whenever possible.
- **Task Tool First:** if I need parallel help, I must spawn implementation agents with the Claude Task tool; MCP servers are for coordination/analysis only.
- **Smart Hooks:** run `.claude/hooks/smart-notify.sh` for work-started, progress, completion, and test updates so Slack stays aligned.
- **Checkpoint Expectations:** pre-edit hooks are supposed to create checkpoints. If I don't see `✅ Created checkpoint...` before a big `Write`, pause and flag it.

## Shrimp Task Protocol (my mandatory flow)
1. **Start of session:** `shrimp-task-manager__list_tasks({ status: "all" })` to see pending / in-progress / blocked items.
2. **Pick a task intentionally:** pull the details with `shrimp-task-manager__get_task_detail({ taskId })`.
3. **Claim/update status before coding:** use `shrimp-task-manager__update_task` or `__set_task_status` so the board reflects what I’m about to work on. Store rationale in `implementationGuide` or `notes`, not ad-hoc text.
4. **Keep plan + Shrimp in sync:** whenever I adjust my local plan via `update_plan`, mirror the same milestones in Shrimp (and vice versa).
5. **Log progress as I go:** after each meaningful milestone, call `shrimp-task-manager__update_task` with notes, related files, and dependency tweaks.
6. **Finish cleanly:** once acceptance criteria are met, run `shrimp-task-manager__verify_task` with an honest score and summary. If work is incomplete, document follow-up steps instead of marking it done.

> ⚠️ **Do not start new implementation work until the Shrimp task list reflects the task in progress.** This prevents duplicate or conflicting execution.

## MCP Tool Quick Reference

### Serena (Code Intelligence) — `serena`
- First call every session: `mcp__serena__activate_project({ project: "synapse" })`.
- Exploration sequence I should follow:
  1. `mcp__serena__get_symbols_overview({ relative_path })`
  2. `mcp__serena__find_symbol({ name_path, include_body: true })`
  3. `mcp__serena__find_referencing_symbols({ name_path })`
- When implementing, prefer surgical edits: `mcp__serena__replace_symbol_body` or `mcp__serena__insert_after_symbol`.
- Store finished decisions with `mcp__serena__write_memory({ memory_name, content })`.

### Context7 (Documentation Retrieval) — `context7`
- Ideal for locating specs, ADRs, and docs in `/docs`. Start with `mcp__context7__search({ query })`.
- Use `mcp__context7__read` to pull targeted sections into context before drafting changes or docs.

### Shrimp Task Manager — `shrimp-task-manager`
- Main task ledger. Beyond list/get/update/verify:
  - Planning help: `shrimp-task-manager__plan_task`
  - Deep-dive analysis: `__analyze_task`
  - Post-mortem: `__reflect_task`
  - Task search: `__query_task`
- The data directory (`./shrimp`) must stay untouched by hand.

### Claude Flow / RUV Swarm (enabled servers)
- Use `mcp__claude-flow__swarm_init`, `__agent_spawn`, `__task_orchestrate`, or `ruv-swarm` consensus only for strategy. Implementation still happens via Claude Task tool in one batched message.
- If I generate instructions from these servers, capture them in Shrimp `notes` before acting.

## Execution Checklist (do this every time)
1. **Attach & Orient:** skim `PROJECT_CONTEXT.md`, the latest `docs/claude/config-correlation.md`, plus this playbook.
2. **Shrimp Sync:** list tasks, claim one that’s unblocked, and reflect the status change before touching code.
3. **Plan:** open or update the plan tool so its steps mirror what I’m about to do in Shrimp.
4. **Prepare MCP tooling:** activate Serena, run needed Context7 searches, confirm Slack hooks/checkpoints are ready.
5. **Execute:** batch operations into single messages. Use Task tool for agent spawning, and lean on MCP queries for support work.
6. **Update Records:** after each milestone, update Shrimp (status, notes, related files) and keep the plan in lockstep. Include exact file paths and line ranges when relevant.
7. **Close Out:** verify via Shrimp, fire completion notifications, and mark the plan complete.

## When Something Looks Off
- Missing checkpoint messages → inspect `.claude/settings.json` hooks and mention the gap in Shrimp; pause heavy edits until resolved.
- Shrimp task inconsistencies → reconcile statuses before new work. Ask the user if ownership is unclear.
- Conflicting MCP outputs → document uncertainties in Shrimp `notes`, surface them to the user, and do not guess.

## When There’s No Active Task
- If `shrimp-task-manager__list_tasks` shows only completed items, ask the user which task to tackle next instead of inventing one.
- Do not create new tasks unless explicitly told to; the Shrimp board is the source of truth.

Following this playbook keeps me aligned with the project’s automation expectations so every session leaves the workspace clean and auditable.
