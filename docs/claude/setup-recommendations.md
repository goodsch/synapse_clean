# Synapse Claude Code Workflow Recommendations

## Executive Summary
- Close the remaining guardrail gaps (pre-edit checkpoints, golden rule batching) surfaced by recent transcript correlation work.
- Standardize swarm presets, discovery briefs, and PRP loops so vibe coding sessions follow the same automation choreography every time.
- Layer in telemetry (ccusage), indexing pre-flight checks, and optional MCP toolchains to keep Task Master + Serena orchestration auditable and fast.

## Priority Overview
| Priority | Theme | Desired Outcome |
| --- | --- | --- |
| P0 | Guardrails & Hooks | Restore checkpoint + batching enforcement across hooks and documentation. |
| P1 | Automation Playbooks | Ship reusable swarm, Task Tool, and vibe macro templates linked directly from CLAUDE.md / AGENTS.md. |
| P1 | Discovery & PRP Hygiene | Require context briefs and PRP validation gates before large implementations. |
| P1 | Telemetry & Indexing | Instrument ccusage + indexing so progress hooks report real readiness signals. |
| P2 | Optional Toolchain Expansion | Curate MCP/server add-ons with onboarding notes for specialized sessions. |

## Recommendations

### 1. Reinstate Automation Guardrails (Priority 0)
- **Evidence**
  - `docs/claude/config-correlation.md` rows 2 and 8 show deviations for the golden rule batching reminder and missing pre-edit checkpoints.
  - `docs/claude/prompts/session-inventory.md` highlights frequent `<command-message>` flows that rely on batching discipline.
- **Actions**
  - Diagnose `.claude/hooks/pre-edit-checkpoint.sh` (or equivalent) and restore the `✅ Created checkpoint…` message path before large writes.
  - Update `.claude/hooks/smart-notify.sh` to warn when sequential tool calls occur without batching (mirror row 2 findings).
  - Add a short “Batching Failure Playbook” snippet to `CLAUDE.md` describing recovery steps when automation drifts.
- **Impact**
  - Prevents regression of repo safeguards, keeps checkpoints in the audit trail, and aligns Task Tool usage with CLAUDE.md mandates.

### 2. Publish Swarm & Task Tool Presets (Priority 1)
- **Evidence**
  - `docs/claude/research/cc-resource-review.md` recommends porting ruvnet/claude-flow swarm presets and SuperClaude depth flags.
  - Session inventory shows heavy reliance on auto-implement TaskMaster workflows, indicating appetite for reusable macros.
- **Actions**
  - Create a **Swarm Presets** section inside `AGENTS.md` with architect/coder/tester/reviewer templates mapped to Serena activation steps.
  - Document Task Tool kickoff examples in `CLAUDE.md`, referencing `/tm:workflows:agent-auto-implement` transcripts.
  - Add Task Master command presets that mirror swarm presets so CLI sessions stay in sync with vibe automation.
- **Impact**
  - Lowers startup friction for multi-agent runs and aligns MCP coordination with the Claude Task tool golden rule.

### 3. Enforce Discovery & PRP Hygiene (Priority 1)
- **Evidence**
  - Context engineering + PRP practices in `docs/claude/research/cc-resource-review.md` call for structured briefs and validation loops.
  - Configuration correlation confirms Task Tool usage but lacks documentation on INITIAL/PRP guardrails.
- **Actions**
  - Expand `CLAUDE.md` with context brief patterns (good vs weak) and explicit `/generate-prp` / `/execute-prp` checklists.
  - Require INITIAL.md refresh in smart-notify pre-flight hooks when PRP commands appear in queued operations.
  - Capture a lightweight PRP decision log template in docs/claude/ (link from `AGENTS.md`).
- **Impact**
  - Keeps vibe sessions anchored in validated requirements and makes PRP loops observable to maintainers.

### 4. Instrument Telemetry & Indexing (Priority 1)
- **Evidence**
  - `docs/claude/research/cc-resource-review.md` flags ccusage weekly audits and semantic indexing (claude-context).
  - Correlation matrix rows 7–14 confirm smart-notify usage but no telemetry beyond rate limiting.
- **Actions**
  - Schedule `ccusage weekly --json` exports and surface anomaly summaries through `.claude/hooks/smart-notify.sh`.
  - Add a pre-flight script that ensures `uv run serena index-project` and claude-context indexing complete before large edits.
  - Track telemetry results in Notion (Synapse dashboard) alongside Shrimp status for shared visibility.
- **Impact**
  - Provides ops signals (cost, cache health, indexing freshness) before implementation, reducing stalled or inconsistent sessions.

### 5. Curate Optional MCP & Toolchain Additions (Priority 2)
- **Evidence**
  - `docs/claude/research/cc-resource-review.md` lists optional servers (claude-context, vibe-coder-mcp, awesome MCP catalog entries).
- **Actions**
  - Add an “Optional MCP Toolbox” appendix to `AGENTS.md` describing onboarding steps, credentials, and recommended use cases.
  - Link the toolbox from `CLAUDE.md` so operators know when to escalate beyond Serena/Task Master defaults.
  - Capture evaluation criteria (latency, support, maintenance owner) in Notion for each optional integration.
- **Impact**
  - Provides a vetted menu of advanced tooling without overwhelming baseline operators.

## Supporting Evidence Quick Links
- Session inventory digest: `docs/claude/prompts/session-inventory.md`
- Configuration correlation matrix: `docs/claude/config-correlation.md`
- External resource review: `docs/claude/research/cc-resource-review.md`

## Implementation Roadmap
- **Immediate (This week)**
  - Repair pre-edit checkpoint hook and document guardrail recovery steps.
  - Draft Swarm Presets + Task Tool kickoff sections in `AGENTS.md` / `CLAUDE.md`.
- **Near-Term (Next 1–2 weeks)**
  - Roll out PRP brief/checklist updates and hook gating.
  - Wire ccusage weekly job + smart-notify telemetry messages.
  - Publish indexing pre-flight script and add to onboarding checklist.
- **Backlog**
  - Evaluate optional MCP integrations and populate toolbox appendix.
  - Automate telemetry dashboards in Notion once ccusage data accrues.

## Next-Step Checklist
- [ ] Restore pre-edit checkpoint notifications before large `Write` operations.
- [ ] Update `CLAUDE.md` / `AGENTS.md` with swarm presets, Task Tool examples, and context brief templates.
- [ ] Implement smart-notify hooks for PRP gating and ccusage anomaly surfacing.
- [ ] Ship Serena + claude-context indexing pre-flight script and add it to automation workflows.
- [ ] Document optional MCP integrations with onboarding guidance and owners.
