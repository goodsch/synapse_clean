# Synapse Collaboration Playbook

_Updated: 2025-09-29_

## Purpose
This playbook consolidates the project-management artifacts already in the repository and defines a lightweight, auditable operating system for day-to-day collaboration **without** Claude-Flow or any other unavailable automation. Treat it as the single starting point for planning, execution, and reporting.

## Existing Project-Management Assets
| Asset | Path | Scope | Notes |
|-------|------|-------|-------|
| Project Context | `PROJECT_CONTEXT.md` | High-level state, vision, collaboration norms | Canonical status doc—refresh at each milestone with a dated checkpoint.
| PM Launch Instructions | `PM-SWARM-LAUNCH.md` | Legacy swarm authority brief | Keep only as historical reference; the workflow described there is retired.
| Implementation Roadmap | `docs/roadmap/development-plan.md` | Multi-phase roadmap (foundation → launch) | Keep the structure; update milestones with actual dates/owners and Now/Next/Later focus.
| Tracking System Blueprint | `docs/project-tracking-system.md` | Layered tracking model (dashboard, memory, docs) | Use its templates for daily/weekly logs in `docs/status/`.
| Collaborative Workflow | `docs/collaborative-development-workflow.md` | Collaboration cadence & role expectations | Aligns with the rituals defined below.
| Task Backlog (JSON) | `TodoWrite` | Detailed task items & priorities | Source of truth for backlog items; mirrored below for fast review.
| Coordination Toolkit | `coordination/` | Agent manifests, orchestration scripts | Legacy artifacts—do **not** execute scripts that call `npx claude-flow@alpha`.

### Gaps Observed
- `package.json` has no `pm:*` scripts even though `docs/PM-INSTRUCTIONS.md` references them; the commands are obsolete.
- Automation scripts such as `pm-system.sh` and `scripts/init-pm-enhanced.sh` depend on `claude-flow@alpha` and should remain unused until rewritten locally.
- Progress folders under `docs/status/` exist but are empty; populate them to activate the layered tracking promised in `docs/project-tracking-system.md`.

## Working Operating System

### 1. Strategy & Scope
- Keep `PROJECT_CONTEXT.md` updated after every major review. Add a short "checkpoint" subsection with the date, decision, and next focus.
- Use `docs/collaborative-development-workflow.md` as the collaboration contract; the rituals below map directly to its cadence.

### 2. Roadmap & Planning
- Maintain the phase roadmap in `docs/roadmap/development-plan.md`. Add real milestone dates, owners, and status flags (`✅`, `🟡`, `🔴`).
- Surface a four-week outlook (Now / Next / Later) at the top of the roadmap so priorities stay visible during reviews.

### 3. Execution Backlog
- Treat the JSON file `TodoWrite` as the authoritative backlog. When items change state, update the JSON (for machine access) **and** the Markdown snapshot below (for human review).
- Group work into weekly slices; during planning, select 3–5 items from the "Immediate" bucket and move them into the current week.

#### Current Pending Items (imported from `TodoWrite`)
| ID | Description | Priority | Suggested Owner |
|----|-------------|----------|-----------------|
| foundation-repair-010 | Make scripts executable and verify system startup functionality | critical | multi-agent-coordinator |
| foundation-repair-011 | Install missing dependencies (supertest, etc.) | high | multi-agent-coordinator |
| foundation-repair-012 | Verify port conflict resolution for 3000/3001/3002 | high | context-manager |
| foundation-repair-013 | Test end-to-end system functionality with `npm start` | critical | task-distributor |
| foundation-repair-014 | Replace Claude-Flow integration with a local coordination workflow | medium | workflow-orchestrator |
| foundation-repair-015 | Create additional error handling and recovery mechanisms | medium | error-coordinator |
| foundation-repair-016 | Set up performance monitoring and optimization baselines | low | performance-monitor |
| foundation-repair-017 | Document the new infrastructure architecture and usage | low | knowledge-synthesizer |

> Completed items (foundation-repair-001 → 009) remain in `TodoWrite` for audit purposes; no additional action required unless regressions appear.

### 4. Rituals & Reporting
- **Weekly Planning (Monday)**: Review roadmap, select sprint scope (3–5 backlog items), update owners. Record the plan under `docs/status/weekly/<YYYY-WW>-summary.md`.
- **Daily Async Update**: Append a short entry under `docs/status/daily/<YYYY-MM-DD>-progress.md` with accomplished work, blockers, and next steps. If the file does not exist, create it using the template from `docs/project-tracking-system.md`.
- **Review & Retrospective (Friday)**: Summarize accomplishments, outstanding work, and lessons learned in `docs/status/retrospectives/<YYYY-WW>-retro.md`.

### 5. Execution Workflow
1. **Plan** – Update roadmap & backlog (sections 2 and 3).<br>
2. **Implement** – Follow repository contribution guidelines; when closing a backlog item, note the path and verification steps in the daily log.<br>
3. **Verify** – Run `npm run test`, `npm run lint`, and other checks as needed; record results in daily log.<br>
4. **Document** – Capture changes in the weekly summary and, if architectural, in `docs/status/milestones/` or ADRs under `docs/adr/`.

### 6. Tooling Checklist
- Prefer existing project scripts (`npm run dev`, `npm run test`, `npm run workflow:status`, etc.) that have no external dependencies.
- **Do not** run any script or instruction that references `claude-flow` or remote swarms; rewrite automation locally before use.
- Capture any temporary manual steps in the daily log so they can later be automated via Node/Python scripts under `scripts/pm/`.

## Immediate Next Steps
1. Populate `docs/status/daily/` with today’s progress report and create the current week’s summary file under `docs/status/weekly/`.
2. Reconcile the backlog: confirm which pending items remain relevant, close or rewrite anything obsolete, and assign owners/dates.
3. Update `docs/roadmap/development-plan.md` with a Now/Next/Later table reflecting the reconciled backlog.
4. Draft a lightweight local automation plan (shell or Node scripts) to cover the highest-friction coordination tasks.

## Collaboration Expectations
- Keep this playbook in sync with reality—if a ritual or artifact changes, update the relevant section immediately.
- Reference file paths (e.g., `docs/status/daily/...`) in status updates for traceability.
- Prefer small, frequent updates to the backlog and logs over large batch changes; this keeps async collaboration smooth.
