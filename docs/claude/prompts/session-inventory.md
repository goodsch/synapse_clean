# Claude Code Session Inventory

## Snapshot

- **Total session exports:** 215 (`claude-prompts/*.md`)
- **Date span:** 2025-09-10 → 2025-10-05 (parsed from `First Message` metadata)
- **Average conversation length:** 241.7 messages (≈106.7 user / 135.0 assistant)
- **Median conversation length:** 122 messages
- **Sessions containing `<command-message>` payloads:** 196 (91% of exports)

## Thematic Clusters (filename heuristics)

| Theme | Count | % | Sample Files |
| --- | --- | --- | --- |
| Shrimp/TaskMaster workflows (generic) | 82 | 38% | `claude-prompts/e232fe4d-3334-400b-ae4e-933107e1b7be-command-messagetmworkflowsagent-auto-implement-is-full.md`, `claude-prompts/2f435525-871e-4412-be74-e0c19b445a62-command-messagetmworkflowsagent-auto-implement-is-full.md` |
| TaskMaster auto-implement mode | 39 | 18% | `claude-prompts/3b504d4e-bdfa-4fe3-b12b-adc5d17c4fe3-command-messagetmworkflowsagent-auto-implement-is-full.md` |
| General continuation prompts | 12 | 6% | `claude-prompts/d8131ca0-d62a-41cd-b3a2-83ad9366bf29-continue-full.md` |
| Synapse CLI orchestration | 8 | 4% | `claude-prompts/da714afc-f86e-440e-9995-7378233682c9-command-messagesynapse-status-is-running-command-m-full.md` |
| Hive Mind collective workflows | 7 | 3% | `claude-prompts/a4125a96-5595-4057-b2fb-5070a643a9b1-hive-mind-collective-intelligence-full.md` |
| Analysis / audit requests | 7 | 3% | `claude-prompts/8ca51e0d-1273-4e32-a5b9-05c716d9f25a-analyze-the-project-directory-to-full.md` |
| Restart / recovery flows | 6 | 3% | `claude-prompts/fba39f73-1967-4ecb-bec9-d69f34cfc7b6-restart-full.md` |
| Other named command workflows | 54 | 25% | Mixed (Meta Connect, MCP Optimize, TaskMaster learn/utils, agent capability queries) |
| Uncategorized / general asks | 117 | 54% | Files lacking strong keywords; often ad-hoc guidance or follow-up questions |

> Percentages exceed 100% because files can satisfy multiple keyword rules; the table highlights dominant themes.

## Usage Patterns

1. **TaskMaster-first automation**  
   Auto-implement flows (`/tm:workflows:agent-auto-implement`) are the most common structured sessions, each embedding multi-agent instructions, Serena lookups, and smart hook usage (`.claude/hooks/smart-notify.sh`).  
   - Example: `claude-prompts/e232fe4d-3334-400b-ae4e-933107e1b7be-command-messagetmworkflowsagent-auto-implement-is-full.md`

2. **Swarm / Hive Mind experiments**  
   Dedicated hive sessions assign agent roles (researcher, coder, analyst, tester) and lean on consensus mechanisms, signaling heavy interest in multi-agent orchestration.  
   - Example: `claude-prompts/a4125a96-5595-4057-b2fb-5070a643a9b1-hive-mind-collective-intelligence-full.md`

3. **Recovery & restart routines**  
   Recurrent `restart-full` transcripts show reliance on scripted resets when Claude stalls, alongside guidance on resuming automation.  
   - Example: `claude-prompts/fba39f73-1967-4ecb-bec9-d69f34cfc7b6-restart-full.md`

4. **Synapse-specific command wrappers**  
   Sessions labelled `command-messagesynapse-*` demonstrate custom slash commands for status checks, work orchestration, and integration with Task Master / Serena.  
   - Example: `claude-prompts/da714afc-f86e-440e-9995-7378233682c9-command-messagesynapse-status-is-running-command-m-full.md`

5. **Deep-dive analysis prompts**  
   Files containing “analyze” or “codebase” capture directives for code introspection, repository audits, or Serena-assisted comprehension before execution.  
   - Example: `claude-prompts/f1f2e2ca-b23b-46c9-a93f-f628dd119514-command-messagecodebase-audit-is-running-command-m-full.md`

## Observations & Next Steps

- High dependency on `<command-message>` exports indicates the CLI was primarily driven through slash-command automation rather than free-form conversation.
- Shrimp/TaskMaster workflows dominate; future correlation should map these sessions against `.claude/commands/tm/` scripts to detect configuration drift.
- Hive Mind and swarm sessions offer reusable patterns for multi-agent kickoff instructions; catalog best-practice snippets for future templates.
- Restart-related transcripts hint at pain points in long-running or stalled sessions; cross-reference with error logs to identify root causes.
- Proceed to **Task 2 – Correlate Sessions With Configuration** using this inventory as the baseline reference set.
