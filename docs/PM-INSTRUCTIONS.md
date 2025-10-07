# 🤖 Synapse Project Management Instructions (No Claude-Flow)

> **Status:** Claude-Flow-based automation is decommissioned. Follow the manual workflow described here and in `docs/pm/collaboration-playbook.md`.

## Quick Start Checklist
1. **Review the Collaboration Playbook**
   - Path: `docs/pm/collaboration-playbook.md`
   - Confirms current rituals, backlog snapshot, and next steps.
2. **Sync the Roadmap**
   - Path: `docs/roadmap/development-plan.md`
   - Update milestone dates, owners, and the Now/Next/Later table.
3. **Open Today’s Daily Log**
   - Path pattern: `docs/status/daily/<YYYY-MM-DD>-progress.md`
   - Log accomplishments, blockers, planned work, and verification commands run.
4. **Select This Week’s Focus**
   - Path: `docs/status/weekly/<YYYY-WW>-summary.md`
   - Record planned work (3–5 backlog items), owners, and expected verification.

## Core Commands
Run standard project commands locally:
- `npm run dev` – Run the Node orchestrator
- `npm run test` / `pytest` – Execute JavaScript or Python tests
- `npm run lint` – Enforce repository style rules
- `npm run workflow:status` – Check automation scripts that do **not** depend on Claude-Flow

> If a command references `claude-flow`, do **not** run it. Rewrite the automation before use.

## Daily Flow
1. **Plan**: Confirm priorities using the backlog table in `docs/pm/collaboration-playbook.md`.
2. **Do**: Implement tasks, recording key file paths and validations in the daily log.
3. **Check**: Capture test outputs or validations in the daily log.
4. **Act**: Update roadmap/backlog based on new findings; mention follow-ups in the weekly summary.

## Weekly Rituals
- **Monday Planning**: Update roadmap outlook, select focus items, create or update the weekly summary.
- **Midweek Sync (async)**: Note progress and blockers in daily logs; adjust backlog if priorities change.
- **Friday Review**: Close the weekly summary with outcomes, add a retrospective entry under `docs/status/retrospectives/`, and refresh `PROJECT_CONTEXT.md` with a checkpoint note when milestones shift.

## Backlog Hygiene
- `TodoWrite` remains the machine-readable backlog. Keep it in sync with Markdown snapshots.
- When closing an item, note the closing date, verification steps, and related commits in the daily log.
- Promote new work by appending entries to `TodoWrite` and resurfacing them in the playbook table during planning.

## Automation Replacement
- Identify pain points in daily logs; batch them into “automation candidates.”
- Implement replacements under `scripts/pm/` (Node, Bash, or Python) and document usage in the playbook.
- Always include dry-run/test commands so automation can be verified before adoption.

## Escalations & Decisions
- Architectural changes → update roadmap and note in `PROJECT_CONTEXT.md`.
- Cross-functional impacts (e.g., UI + backend) → coordinate via the weekly summary and open tasks in `TodoWrite`.
- Blockers exceeding 24 hours → highlight in daily log and propose next actions in the weekly summary.

## Reference
- Collaboration Playbook: `docs/pm/collaboration-playbook.md`
- Roadmap: `docs/roadmap/development-plan.md`
- Status Logs: `docs/status/`
- Backlog (JSON): `TodoWrite`
- Context Overview: `PROJECT_CONTEXT.md`

Keep these documents synchronized to maintain a reliable manual project-management loop.
