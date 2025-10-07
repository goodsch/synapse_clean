# Synapse Slack Workflow Templates

**Version**: 1.0
**Last Updated**: 2025-09-30
**Purpose**: Automation templates and workflow patterns for Slack communication

---

## 🤖 Workflow Categories

1. **Daily Operations** - Standups, progress updates, status reports
2. **Incident Response** - Alerts, escalation, resolution
3. **Code Review** - PR notifications, review requests, approvals
4. **Deployment** - Build status, deployment notifications, rollbacks
5. **Project Management** - Sprint planning, issue tracking, retrospectives

---

## 📅 Daily Operations Workflows

### 1. Morning Standup Workflow

**Trigger**: 9:00 AM daily (weekdays only)
**Channel**: #synapse-status
**Format**:
```
☀️ Good morning team! Time for daily standup 🚀

Please share in a thread:
1. ✅ What you completed yesterday
2. 🔄 What you're working on today
3. 🚧 Any blockers or help needed

Use reactions:
👍 Done posting
🙋 Need discussion
🚫 Out today
```

**Automation**:
```javascript
// Slack Workflow Builder or Custom Bot
{
  "trigger": "scheduled",
  "time": "09:00",
  "days": ["mon", "tue", "wed", "thu", "fri"],
  "action": "post_message",
  "channel": "#synapse-status",
  "message": "[standup template]",
  "collect_responses": true,
  "summary_channel": "#synapse-planning"
}
```

### 2. Progress Update Workflow

**Trigger**: On Plane issue status change or manual `/progress` command
**Channels**: Multiple (#synapse-progress, #synapse-status)
**Format**:
```
📊 Progress Update

Module: [Module Name]
Issue: [SYNAP-XXX] [Issue Title]
Status: [Old Status] → [New Status]
Progress: [XX%]
Assigned: @engineer
Next: [Next milestone]

[View in Plane](http://192.168.86.60:8887/synapse/projects/.../issues/XXX)
```

**React quickly**:
- 👀 Monitoring
- 🎉 Congrats on completion
- 💬 Need discussion

### 3. Sprint Summary Workflow

**Trigger**: End of day, compile all progress
**Channel**: #synapse-status
**Format**:
```
📈 Daily Sprint Summary - [Date]

✅ Completed Today:
• [SYNAP-X] [Title] - @engineer
• [SYNAP-Y] [Title] - @engineer

🔄 In Progress (X tasks):
• [SYNAP-Z] [Title] - @engineer (75% done)

🚧 Blockers (Y tasks):
• [SYNAP-A] [Title] - @engineer (waiting on...)

📊 Sprint Progress:
▓▓▓▓▓▓▓▓▓░░░░░░ 60% (12/20 tasks)
Days remaining: 3

Sprint Velocity: [X points/day]
Projected completion: [Date]
```

**Automation**: Aggregate from Plane API + GitHub

---

## 🚨 Incident Response Workflows

### 1. Alert Workflow

**Trigger**: Monitoring system detects issue
**Channel**: #synapse-alerts
**Format**:
```
🚨 PRODUCTION ALERT

Service: [Service Name]
Issue: [Brief description]
Severity: 🔴 CRITICAL / 🟡 HIGH / 🟢 MEDIUM
Impact: [User/system impact]
Started: [HH:MM UTC]

Metrics:
• Error rate: [X%]
• Response time: [Xms]
• Affected users: [~X]

📊 Dashboard: [Grafana link]
📋 Runbook: [Wiki link]

@oncall please investigate

Reactions:
👀 Investigating
🔧 Working on fix
✅ Resolved
```

**Auto-escalation**: If no 👀 reaction in 5 minutes, page on-call

### 2. Incident Thread Template

**Used in**: Thread under alert message
**Format**:
```
🔍 Investigation Thread

Timeline:
[HH:MM] 🚨 Alert triggered
[HH:MM] 👀 @engineer investigating
[HH:MM] 🔍 Root cause: [description]
[HH:MM] 🔧 Fix applied: [action taken]
[HH:MM] ✅ Resolved and monitoring

Root Cause: [Detailed explanation]
Fix: [What was done]
Prevention: [How to prevent recurrence]

Post-mortem: [Link when available]
```

### 3. Resolution Workflow

**Trigger**: Incident resolved
**Channels**: #synapse-alerts (original), #synapse-status (summary)
**Format**:
```
✅ INCIDENT RESOLVED

Service: [Service Name]
Duration: [X minutes]
Impact: [Summary]
Resolution: [What fixed it]

Root Cause Analysis: [Link to post-mortem]
Action Items:
• [ ] [SYNAP-XXX] Prevent recurrence
• [ ] [SYNAP-YYY] Improve monitoring
• [ ] [SYNAP-ZZZ] Update runbook

Thank you @team for quick response! 🙏
```

---

## 🔍 Code Review Workflows

### 1. PR Created Workflow

**Trigger**: New PR opened on GitHub
**Channel**: #synapse-github
**Format**:
```
🔀 New Pull Request

PR #[X]: [Title]
Author: @engineer
Branch: [feature-branch] → [base-branch]
Changed: +[X] -[Y] lines in [Z] files

Description:
[First 200 chars of PR description...]

Labels: [labels]
Assignees: @reviewer1, @reviewer2

🔗 [View PR](https://github.com/.../pull/X)

Reactions:
👀 Will review
✅ Approved
🔄 Changes requested
```

### 2. Review Request Workflow

**Trigger**: Manual `/review-request` command or PR ready for review
**Channel**: DM to reviewers + #synapse-dev
**Format (DM)**:
```
👀 Code Review Requested

Hey @reviewer! Your review is needed:

PR #[X]: [Title]
Priority: 🔴 Urgent / 🟡 Normal / 🟢 Low
Complexity: [Small/Medium/Large]
Estimated review time: [X minutes]

Context:
[Brief explanation of changes]

Please review by: [Time/Date]

🔗 [Review Now](https://github.com/.../pull/X)

Reply:
• ✅ - Will review today
• ⏰ - Will review tomorrow
• ❓ - Need more context
```

**Format (Channel)**:
```
📢 Review Needed

PR #[X] needs reviews from:
• @reviewer1 (backend)
• @reviewer2 (API contract)

Priority: [Priority level]
ETA for merge: [When needed]

[Link to PR]
```

### 3. PR Approved Workflow

**Trigger**: All required approvals received
**Channel**: #synapse-dev
**Format**:
```
✅ PR Ready to Merge

PR #[X]: [Title]
Author: @engineer
Approvals: ✅✅ (2/2)

Tests: [Passing/Failing]
Conflicts: [None/Resolved]

@engineer - Ready to merge when you are!

Auto-merge in: [X hours] if no objections

🔗 [View PR](https://github.com/.../pull/X)
```

### 4. Merge Notification

**Trigger**: PR merged to main/develop
**Channels**: #synapse-dev (for all), #synapse-status (if significant)
**Format**:
```
🚀 Merged to [branch]

PR #[X]: [Title]
Author: @engineer
Reviewers: @reviewer1, @reviewer2

Impact:
• [Component affected]
• [Feature added/fixed]

Next Deploy: [Environment] in [X minutes]

Closed Issues:
• [SYNAP-XXX] [Title]
• [SYNAP-YYY] [Title]

🔗 [View Changes](https://github.com/.../commit/abc123)
```

---

## 🚀 Deployment Workflows

### 1. Build Status Workflow

**Trigger**: GitHub Actions build completes
**Channel**: #synapse-ci-cd
**Format (Success)**:
```
✅ Build Passed

Branch: [branch-name]
Commit: [abc1234] [commit message]
Author: @engineer
Duration: [X minutes]

Tests: ✅ All 247 passed
Coverage: ✅ 85.3% (+0.2%)
Linting: ✅ No issues

Artifacts:
• Docker image: synapse-cortex:v1.2.3
• Build logs: [link]

Ready for deployment to: [staging/production]

🔗 [View Build](https://github.com/.../actions/runs/XXX)
```

**Format (Failure)**:
```
❌ Build Failed

Branch: [branch-name]
Commit: [abc1234] [commit message]
Author: @engineer
Duration: [X minutes]

Failed:
• Tests: ❌ 3 failed, 244 passed
  - test_ingestion_pipeline
  - test_vector_search
  - test_knowledge_graph
• Coverage: ⚠️ 82.1% (-3.2% - below threshold)

@engineer please investigate

🔗 [View Build](https://github.com/.../actions/runs/XXX)
🔗 [Failed Tests](https://github.com/.../actions/runs/XXX#failed-tests)
```

### 2. Deployment Workflow

**Trigger**: Manual deployment or automated after merge
**Channels**: #synapse-ci-cd, #synapse-ops
**Format (Starting)**:
```
🚀 Deployment Started

Environment: [Staging/Production]
Version: v1.2.3
Branch: main
Commit: [abc1234] [message]
Triggered by: @engineer

Services deploying:
• synapse-cortex:v1.2.3
• synapse-neurogarden:v1.2.3
• synapse-main:v1.2.3

Estimated time: 8-12 minutes

🔗 [Watch Deployment](https://deploy.synapse.io/status)

Deployment checklist:
• [ ] Database migrations
• [ ] Service health checks
• [ ] Smoke tests
• [ ] Rollback ready
```

**Format (Success)**:
```
✅ Deployment Complete

Environment: [Environment]
Version: v1.2.3
Duration: 10m 34s

Deployed:
✅ synapse-cortex (3 instances)
✅ synapse-neurogarden (2 instances)
✅ synapse-main (2 instances)

Health Checks:
✅ All services healthy
✅ Database migrations applied
✅ Smoke tests passed

Monitoring: [Dashboard link]

@team - New version is live! 🎉

Changelog:
• [Feature] Neural processing improvements
• [Fix] Knowledge graph query optimization
• [Enhancement] API response caching

🔗 [Release Notes](https://github.com/.../releases/v1.2.3)
```

**Format (Failure)**:
```
❌ Deployment Failed

Environment: [Environment]
Version: v1.2.3
Failed at: Database migration (step 2/5)
Duration: 3m 47s

Error: Migration script failed
Details: [Error message]

Status:
❌ Deployment aborted
✅ Rollback initiated
🔄 Rolling back to v1.2.2

@oncall - Deployment failed, investigating

🔗 [Deployment Logs](https://deploy.synapse.io/logs/XXX)
🔗 [Error Details](https://errors.synapse.io/XXX)
```

### 3. Rollback Workflow

**Trigger**: Manual `/rollback` command or automated on deployment failure
**Channels**: #synapse-ops, #synapse-alerts
**Format**:
```
⏪ Rollback Initiated

Reason: [Deployment failure / Critical bug / Performance issue]
Environment: [Production]
Rolling back: v1.2.3 → v1.2.1

Triggered by: @engineer / Automated
Status: 🔄 In progress

Estimated time: 5-8 minutes

Monitoring: [Dashboard]

Update: [Thread with real-time status]
```

---

## 📋 Project Management Workflows

### 1. Sprint Planning Workflow

**Trigger**: Start of sprint planning meeting
**Channel**: #synapse-planning
**Format**:
```
📋 Sprint Planning - Sprint [X]

📅 Sprint Dates: [Start Date] - [End Date]
🎯 Sprint Goal: [High-level objective]

Available Capacity:
• @engineer1: 40 hours
• @engineer2: 35 hours (Friday off)
• @engineer3: 40 hours
Total: 115 hours

Proposed Work (in priority order):
1. [SYNAP-XXX] [Title] - [Priority] - [Estimate]
2. [SYNAP-YYY] [Title] - [Priority] - [Estimate]
...

Carry-over from last sprint:
• [SYNAP-ABC] [Title] - 80% complete

React to vote:
👍 Approve sprint plan
🤔 Need discussion
👎 Concerns

Discussion threads below 👇
```

### 2. Sprint Start Workflow

**Trigger**: Sprint officially starts
**Channels**: #synapse-status, #synapse-planning
**Format**:
```
🚀 Sprint [X] Started!

Duration: [X weeks]
Goal: [Sprint objective]

Sprint Backlog: [Y tasks, Z story points]

Modules:
• Backend Integration: [X tasks]
• Database Setup: [X tasks]
• UI Development: [X tasks]
• Neural Pipeline: [X tasks]

Team Assignments:
• @engineer1: Backend Integration lead
• @engineer2: Database Setup lead
• @engineer3: UI Development lead

📊 Sprint Board: [Plane link]
📈 Burndown Chart: [Dashboard link]

Daily Standups: 9:00 AM in #synapse-status

Let's make it a great sprint! 💪
```

### 3. Sprint End Workflow

**Trigger**: Last day of sprint
**Channel**: #synapse-retro
**Format**:
```
🏁 Sprint [X] Complete

📊 Final Stats:
• Planned: [X tasks, Y points]
• Completed: [A tasks, B points]
• Velocity: [Points per day]
• Success rate: [XX%]

✅ Completed:
• [SYNAP-XXX] [Title]
• [SYNAP-YYY] [Title]
...

🔄 Carried Over:
• [SYNAP-ABC] [Title] - 90% done
• [SYNAP-DEF] [Title] - Blocked

❌ Didn't Start:
• [SYNAP-GHI] [Title] - Deprioritized

🎯 Sprint Goal: [Achieved / Partially / Not achieved]

📝 Retrospective Meeting: [Time/Date]
Please add your thoughts in threads:
• What went well? ✅
• What could be better? ⚠️
• Action items for next sprint 💡
```

### 4. Issue Creation Workflow

**Trigger**: `/create-issue` command or automated from discussions
**Channel**: Context-dependent
**Format**:
```
📝 New Issue Created

[SYNAP-XXX]: [Title]
Module: [Module Name]
Priority: [Priority]
Labels: [labels]
Assigned: @engineer

Description:
[First 200 chars...]

Acceptance Criteria:
• [ ] [Criterion 1]
• [ ] [Criterion 2]

Estimated effort: [X hours/days]

🔗 [View in Plane](http://192.168.86.60:8887/...)

React to claim:
🙋 I'll take this
👀 Interested
❓ Need clarification
```

---

## 🎯 Notification Routing Rules

### When to Post Where

**#synapse-alerts** ← 🚨
- Production outages
- Critical errors
- Security incidents
- Data loss
- Service degradation

**#synapse-status** ← 📊
- Daily standup
- Sprint updates
- Milestone completions
- Significant progress
- Major decisions

**#synapse-progress** ← 📈
- Automated progress updates
- Issue status changes
- Continuous updates
- Real-time dashboards

**#synapse-github** ← 🔀
- PR created/updated
- PR approved/merged
- Commits to main
- Release created

**#synapse-ci-cd** ← 🚀
- Build status
- Test results
- Deployment status
- Docker builds

**#synapse-wins** ← 🎉
- Features completed
- Milestones reached
- Problem solved
- Achievements

---

## 🤖 Slack Bot Commands

### Project Management
```
/plane issue <title>          - Create new issue
/plane sprint                 - Show current sprint
/plane me                     - My assigned issues
/plane search <query>         - Search issues
/plane link <issue-id>        - Get issue link
```

### Deployment
```
/deploy staging               - Deploy to staging
/deploy production            - Deploy to production
/rollback <version>           - Rollback to version
/health                       - Check system health
```

### Development
```
/pr <number>                  - Get PR details
/review-request @user <pr>    - Request review
/build <branch>               - Trigger build
/test <component>             - Run specific tests
```

### Monitoring
```
/status                       - Overall system status
/metrics <service>            - Service metrics
/logs <service> [tail]        - View logs
/alert list                   - Active alerts
```

### Utility
```
/standup                      - Trigger standup prompt
/progress <module>            - Module progress
/who-is-oncall                - Current on-call engineer
/docs <topic>                 - Search documentation
```

---

## 📊 Workflow Metrics

### Track These

**Response Time**:
- Alert acknowledgment: < 5 minutes
- Code review start: < 4 hours
- Question response: < 2 hours
- Bug triage: < 1 hour

**Workflow Efficiency**:
- PRs with automation: > 90%
- Deployment success rate: > 95%
- Alert false positive rate: < 5%
- Thread usage: > 70%

**Communication Quality**:
- @channel usage: < 5 per week
- Thread compliance: > 80%
- Reaction usage: > 60%
- Documentation links: > 50% of answers

---

## 🔧 Workflow Builder Templates

### Template 1: Daily Digest

```yaml
name: Daily Activity Digest
trigger: scheduled
time: 17:00
days: [mon, tue, wed, thu, fri]
actions:
  - aggregate_from: [github, plane, ci-cd]
  - format: daily_summary
  - post_to: synapse-status
  - notify: team-leads
```

### Template 2: Stale PR Reminder

```yaml
name: Stale PR Reminder
trigger: scheduled
time: 10:00
days: [mon, wed, fri]
actions:
  - query: github_prs
    filter: age > 3 days, reviews = 0
  - format: pr_reminder
  - dm_to: pr_author
  - post_to: synapse-dev
```

### Template 3: Sprint Burndown Alert

```yaml
name: Sprint Burndown Alert
trigger: scheduled
time: 16:00
days: [mon, tue, wed, thu, fri]
actions:
  - query: plane_sprint_progress
  - if: progress < expected
    then:
      - post_to: synapse-status
      - notify: scrum_master
      - format: burndown_warning
```

---

**Next**: See `plane-slack-integration.md` for detailed Plane-Slack connection setup and webhook configuration.