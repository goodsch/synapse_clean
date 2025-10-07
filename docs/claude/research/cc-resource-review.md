# Claude Code External Resource Review

_Updated: 2025-10-08_

This review targets tooling, agent orchestration patterns, and configuration practices that strengthen vibe coding workflows for the Synapse project. Findings focus on impacts to `CLAUDE.md`, `AGENTS.md`, smart-notify hooks, and complementary MCP integrations.

## Resource Snapshot

| Name | Integration Type | Summary | Actionable Insight | Confidence |
| --- | --- | --- | --- | --- |
| ruvnet/claude-flow | Automation Framework | Enterprise swarm orchestration (hive-mind agents, SPARC plan mode, Serena/TaskMaster wiring). | Mirror swarm presets (architect/coder/tester/reviewer) in `AGENTS.md` and link golden-rule reminders in `CLAUDE.md` to SPARC plan batches. | 0.85 |
| hesreallyhim/awesome-claude-code | Documentation | Curated CLAUDE.md templates, slash-commands, validation protocols, vibe-tools command pack. | Pull documentation update checklist into smart-notify progress script; embed vibe-tools YouTube summarizer command in `CLAUDE.md` research section. | 0.80 |
| superclaude-org/SuperClaude_Framework | Automation Framework | System prompt framework with depth flags (`/sc:analyze --think-hard`), persona modes, evidence-first principles. | Add lightweight `/sc:`-style aliases to `AGENTS.md` so vibe sessions choose quick vs deep analysis; reinforce evidence logging in `CLAUDE.md`. | 0.75 |
| ryoppippi/ccusage | Tooling | CLI/MCP server parsing Claude Code JSONL logs for cost, cache, and model usage insights. | Schedule weekly ccusage exports and feed anomalies into smart-notify progress updates; document workflow in `CLAUDE.md` compliance section. | 0.80 |
| zilliztech/claude-context | Tooling | Milvus-backed semantic code search MCP plugin with customizable ignore patterns. | Index Synapse repo and add search macros to `AGENTS.md` so vibe coding swaps `rg` for semantic queries during Serena lookups. | 0.75 |
| oraios/serena | Tooling | LSP-powered toolkit with configurable modes/contexts, editing tools, and indexing commands. | Align `AGENTS.md` with Serena’s context/mode separation (planning vs interactive) and script `uv run serena tools list` into onboarding checklist. | 0.70 |
| airweave-ai/airweave | Tooling | Connector framework syncing SaaS data into vector stores with standardized entity schemas. | Use connector/entity patterns to spec future Slack/Notion ingestion so Serena/Claude Flow can query vibe research artifacts. | 0.65 |
| coleam00/context-engineering-intro | Documentation | Context engineering blueprint (INITIAL briefs, PRP plans, example patterns, anti-patterns). | Update `CLAUDE.md` example briefs and add PRP-style dependency tables to `AGENTS.md` to enforce structured planning before vibe execution. | 0.75 |
| freshtechbro/vibe-coder-mcp | Automation Framework | Workflow-oriented MCP server bundling research manager, PRD generator, git summaries, dependency analyzer. | Replicate workflow config to define Synapse “vibe macro” (research → plan → implement) and expose as `Task` presets in automation hooks. | 0.70 |
| Anthropic PRP Workflow (`/generate-prp`, `/execute-prp`) | Workflow | Claude Code commands that convert INITIAL.md briefs into validated Product-Requirements Prompts and execute gated implementation loops. | Document PRP usage in `CLAUDE.md`, require INITIAL.md refresh before `/generate-prp`, and add smart-notify checkpoints for PRP plan completion and execution verdicts. | 0.80 |
| punkpeye/awesome-mcp-servers | Documentation | Comprehensive catalog of MCP servers categorized by capability with endpoint metadata. | Curate shortlist (Kubernetes, Git, security) in `AGENTS.md` optional tooling and track onboarding requirements in `CLAUDE.md`. | 0.70 |
| playbooks.com/mcp/nckgnd-tmux | Tooling | DeepWiki search redirects to placeholder repo; Context7 has no indexed source and `git ls-remote` against likely GitHub orgs returned “repository not found.” | Capture tmux workflow by screen recording or vendor handoff before documenting recommended usage. | 0.15 |
| Vibe Coding Mode (Playbooks) | Workflow | Playbooks guidance frames vibe coding as a conversational build loop where the assistant gathers product vision, translates goals into iterative steps, and quietly enforces best practices. | Mirror the “coach” expectations in `CLAUDE.md`, outlining discovery questions, iteration cadence, and hidden guardrails (validation, security, transactions) for non-developer sessions. | 0.60 |
| Anthropic Claude Code Best Practices | Documentation | Official engineering guidance on packaging repo context, running validation loops, and coordinating agents safely when vibing with Claude Code. | Distill checklist items (context bundles, validation gates, test enforcement) into `CLAUDE.md` compliance section and reference them in smart-notify pre-flight reminders. | 0.65 |

## Configuration & Workflow Recommendations

### Updates to `CLAUDE.md`
- Add **Swarm Presets** section referencing Claude Flow hive templates with explicit command blocks and smart-notify expectations.
- Embed **Documentation Hygiene Checklist** from Awesome Claude Code (files updated, major changes, completion metrics).
- Create **Context Brief Examples** inspired by Context Engineering (vague vs. comprehensive) to set vibe session intent.
- Add **PRP Workflow Playbook** covering INITIAL.md upkeep, `/generate-prp` validation phases, `/execute-prp` loops, and how vibe coding assistants report progress.
- Link **ccusage Audit Routine** under compliance, describing weekly `ccusage weekly --json` exports and notification tie-ins.

### Updates to `AGENTS.md`
- Introduce a **Mode Matrix** (planning, interactive, deep analysis) aligned with Serena contexts and SuperClaude depth flags.
- Document **Semantic Search Playbook** using Claude Context (`semanticSearch` macro) alongside Serena symbol lookups.
- Catalog **Optional MCP Toolchain** with entries from the awesome MCP list (e.g., Kubernetes, Git, security) including onboarding notes.
- Provide **Workflow Templates** for vibe macros cloned from Vibe Coder MCP workflows (research → plan → implement).
- Include **Vibe Coding Coach Checklist** prompting assistants to capture product vision, decompose goals, explain trade-offs simply, and confirm best-practice guardrails each iteration.

### Hooks & Automation
- Extend `.claude/hooks/smart-notify.sh` messaging to include `ccusage` anomaly summaries and documentation status check.
- Create pre-flight script to ensure **Serena indexing** (`uv run index-project`) and **Claude Context indexing** complete before large edits.
- Define `Task Master` presets referencing Claude Flow swarm deployments for common vibe tasks (analysis, implementation, review).

### Agent Orchestration Improvements
- Favor Claude Flow hive-mind workflows for multi-agent vibe sessions, pairing Serena for symbol intelligence and ccusage for telemetry.
- Adopt SuperClaude-style persona depth flags to modulate reasoning cost versus speed during vibe coding.
- Queue research via Vibe Coder MCP’s Research Manager before drafting PRDs or implementation plans to maintain evidence trails.

## Follow-Up Actions
1. Escalate maintainer requests (or GitHub access credentials) for nckgnd-tmux and Vibe Coding Mode documentation since Context7/DeepWiki/GitHub MCP couldn’t retrieve primary sources.
2. Configure `claude-context` indexing and document the command flow in `docs/claude/config-correlation.md`.
3. Prototype ccusage weekly report automation and integrate summary calls with smart-notify progress hook.
4. Draft swarm presets and mode matrix updates in `CLAUDE.md` / `AGENTS.md`, ensuring alignment with existing golden rule enforcement.
