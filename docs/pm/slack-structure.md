# Synapse Slack Workspace Structure

**Version**: 1.0
**Last Updated**: 2025-09-30
**Purpose**: Define comprehensive Slack channel organization for efficient team communication

---

## 🎯 Channel Naming Convention

### Format
```
#[project]-[category]-[specifics]
```

### Rules
1. **All lowercase** - No capital letters
2. **Hyphens for spaces** - Use `-` not `_` or spaces
3. **Prefix with project** - Start with `synapse-` for project channels
4. **Keep under 21 characters** - Slack's display limit
5. **Descriptive and searchable** - Clear purpose from name

### Examples
✅ Good: `#synapse-backend-api`, `#synapse-db-postgres`, `#synapse-sprint-1`
❌ Bad: `#Backend_API`, `#synapse_database_postgresql_team`, `#api`

---

## 📋 Core Channels (Required)

### #general
- **Purpose**: Company-wide announcements and general discussion
- **Audience**: Everyone
- **Post Frequency**: 1-5 per day
- **Notifications**: @channel for critical only
- **Guidelines**:
  - No project-specific discussions (use dedicated channels)
  - Professional tone
  - Search before posting

### #announcements
- **Purpose**: Important company/team announcements only
- **Audience**: Everyone (read-only for most)
- **Post Frequency**: 1-3 per week
- **Notifications**: @everyone enabled
- **Who Can Post**: Admins, team leads
- **Guidelines**:
  - Executive decisions
  - Policy changes
  - Critical system updates
  - Release announcements

### #random
- **Purpose**: Non-work chat, social, memes, off-topic
- **Audience**: Everyone
- **Post Frequency**: Unlimited
- **Notifications**: Off by default
- **Guidelines**:
  - Keep it professional and respectful
  - No politics or controversial topics
  - Share wins, jokes, interesting finds

---

## 🚀 Project Management Channels

### #synapse-status
- **Purpose**: Daily standups, sprint updates, milestone tracking
- **Audience**: Core team, stakeholders
- **Post Frequency**: 2-5 per day
- **Notifications**: Normal
- **Format**:
  ```
  📅 Daily Update - [Date]
  ✅ Completed: [tasks]
  🔄 In Progress: [tasks]
  🎯 Today's Goals: [goals]
  🚧 Blockers: [issues]
  ```
- **Integrations**: Plane project management bot
- **Thread Usage**: All discussions in threads

### #synapse-progress
- **Purpose**: Real-time progress tracking, visual dashboards
- **Audience**: Core team, management
- **Post Frequency**: 10-20 per day
- **Notifications**: Off (monitoring only)
- **Format**:
  - Progress bars and percentages
  - Automated updates from CI/CD
  - Sprint burndown charts
  - Module completion status
- **Integrations**: GitHub Actions, Plane webhooks, custom progress bots
- **Thread Usage**: Minimal (status updates only)

### #synapse-planning
- **Purpose**: Sprint planning, roadmap discussions, feature prioritization
- **Audience**: Core team, product owner
- **Post Frequency**: 5-10 per week
- **Notifications**: Normal
- **Format**:
  - Sprint planning meetings
  - Feature proposals
  - Architecture decisions
  - Resource allocation
- **Thread Usage**: Mandatory for all proposals

### #synapse-retro
- **Purpose**: Sprint retrospectives, lessons learned, process improvements
- **Audience**: Core team
- **Post Frequency**: 1-2 per sprint
- **Notifications**: Normal
- **Format**:
  ```
  🔄 Sprint [X] Retrospective
  ✅ What Went Well:
  ⚠️ What Could Be Better:
  💡 Action Items:
  📊 Metrics: [velocity, quality, etc.]
  ```
- **Thread Usage**: Separate threads per topic

---

## 💻 Development Channels

### #synapse-dev
- **Purpose**: General development discussion, architecture, best practices
- **Audience**: Engineers, architects
- **Post Frequency**: 10-20 per day
- **Notifications**: Normal
- **Topics**:
  - Architecture decisions
  - Code review discussions
  - Technical questions
  - Tool recommendations
  - Design patterns
- **Thread Usage**: Mandatory for detailed discussions
- **Integrations**: GitHub code review links

### #synapse-backend
- **Purpose**: Backend development (Cortex API, processing pipeline)
- **Audience**: Backend engineers
- **Post Frequency**: 5-15 per day
- **Notifications**: Normal
- **Topics**:
  - API design
  - Database queries
  - Performance optimization
  - Service integration
  - Python/FastAPI discussions
- **Thread Usage**: Required for feature discussions

### #synapse-frontend
- **Purpose**: Frontend development (NeuroGarden UI)
- **Audience**: Frontend engineers, UX designers
- **Post Frequency**: 5-15 per day
- **Notifications**: Normal
- **Topics**:
  - UI/UX design
  - Component development
  - Vue.js patterns
  - Styling and responsive design
  - Accessibility
- **Thread Usage**: Required for design discussions

### #synapse-api
- **Purpose**: API design, endpoints, integration contracts
- **Audience**: Full-stack engineers, integrators
- **Post Frequency**: 3-10 per day
- **Notifications**: Normal
- **Topics**:
  - REST endpoint design
  - GraphQL schemas
  - WebSocket protocols
  - API versioning
  - Breaking changes
- **Thread Usage**: Mandatory for API changes
- **Format**: Link to API docs in every discussion

---

## 🗄️ Database & Infrastructure Channels

### #synapse-database
- **Purpose**: Database design, queries, optimization
- **Audience**: Backend engineers, DBAs
- **Post Frequency**: 3-8 per day
- **Notifications**: Normal
- **Topics**:
  - Schema design
  - Migration scripts
  - Query optimization
  - Index strategies
  - Backup/recovery
- **Thread Usage**: Required for schema changes
- **Subtopics**:
  - PostgreSQL (relational data)
  - Neo4j (knowledge graph)
  - Qdrant (vector search)
  - Redis (caching)

### #synapse-ops
- **Purpose**: DevOps, deployment, infrastructure, monitoring
- **Audience**: DevOps engineers, SREs, backend team
- **Post Frequency**: 5-15 per day
- **Notifications**: High (production issues)
- **Topics**:
  - Deployment pipelines
  - Docker/container issues
  - Infrastructure changes
  - Resource scaling
  - Cost optimization
- **Thread Usage**: Required for incident discussions
- **Integrations**: Monitoring alerts, deployment notifications

### #synapse-monitoring
- **Purpose**: System health, metrics, performance tracking
- **Audience**: DevOps, backend engineers
- **Post Frequency**: 20-50 per day (mostly automated)
- **Notifications**: Off (unless critical)
- **Format**: Automated metrics and dashboards
- **Integrations**:
  - Prometheus alerts
  - Grafana dashboards
  - Log aggregation
  - Uptime monitors
- **Thread Usage**: Only for investigating issues

### #synapse-alerts
- **Purpose**: Critical system alerts, incidents, on-call
- **Audience**: On-call engineers, DevOps, team leads
- **Post Frequency**: 0-10 per day (emergency only)
- **Notifications**: @channel enabled, high priority
- **Format**:
  ```
  🚨 ALERT: [Service] - [Issue]
  Severity: [Critical/High/Medium]
  Affected: [Components]
  Started: [Time]
  Impact: [User impact]
  Action: [What's being done]
  ```
- **Thread Usage**: Incident response coordination
- **Escalation**: Page on-call if no response in 5 minutes

---

## 🧠 Specialized Technical Channels

### #synapse-neural
- **Purpose**: Neural processing pipeline, ML models, embeddings
- **Audience**: ML engineers, backend team
- **Post Frequency**: 3-8 per day
- **Notifications**: Normal
- **Topics**:
  - Model training
  - Embedding generation
  - Vector operations
  - Performance tuning
  - Algorithm improvements
- **Thread Usage**: Required for model changes

### #synapse-knowledge-graph
- **Purpose**: Knowledge graph design, Neo4j patterns, entity relationships
- **Audience**: Backend engineers, data architects
- **Post Frequency**: 2-6 per day
- **Notifications**: Normal
- **Topics**:
  - Graph schema design
  - Cypher queries
  - Relationship types
  - Graph algorithms
  - Knowledge extraction
- **Thread Usage**: Required for schema discussions

### #synapse-integration
- **Purpose**: External integrations (Calibre, YouTube, web scraping)
- **Audience**: Backend engineers, integration specialists
- **Post Frequency**: 2-5 per day
- **Notifications**: Normal
- **Topics**:
  - API integrations
  - Data extraction
  - Format parsers
  - Third-party services
  - Rate limiting
- **Thread Usage**: Required for new integrations

---

## ✅ Quality Assurance Channels

### #synapse-testing
- **Purpose**: Testing strategies, QA, bug reports
- **Audience**: QA engineers, developers
- **Post Frequency**: 5-10 per day
- **Notifications**: Normal
- **Topics**:
  - Test coverage
  - Bug reports
  - Testing strategies
  - Automation
  - Performance testing
- **Thread Usage**: Separate thread per bug
- **Format**:
  ```
  🐛 Bug Report: [Title]
  Severity: [Critical/High/Medium/Low]
  Component: [Module]
  Steps to Reproduce:
  Expected: [Expected behavior]
  Actual: [Actual behavior]
  Environment: [Dev/Staging/Prod]
  ```

### #synapse-bugs
- **Purpose**: Bug tracking, triage, fixes
- **Audience**: Engineers, QA
- **Post Frequency**: 3-10 per day
- **Notifications**: High (critical bugs)
- **Format**: Link to Plane issue for tracking
- **Thread Usage**: All bug discussions in threads
- **Integrations**: Automated from error monitoring

### #synapse-security
- **Purpose**: Security issues, vulnerabilities, compliance
- **Audience**: Security team, senior engineers
- **Post Frequency**: 1-5 per week
- **Notifications**: High (security issues)
- **Topics**:
  - Vulnerability reports
  - Security audits
  - Compliance requirements
  - Dependency updates
  - Best practices
- **Thread Usage**: Required (confidential)
- **Access**: Restricted (security-cleared team only)

---

## 📚 Documentation & Learning Channels

### #synapse-docs
- **Purpose**: Documentation updates, technical writing, API docs
- **Audience**: Engineers, technical writers
- **Post Frequency**: 2-5 per day
- **Notifications**: Normal
- **Topics**:
  - Documentation requests
  - API doc updates
  - README improvements
  - Onboarding materials
  - Architecture diagrams
- **Thread Usage**: Required for doc reviews

### #synapse-learning
- **Purpose**: Knowledge sharing, tutorials, best practices
- **Audience**: Everyone
- **Post Frequency**: 2-5 per week
- **Notifications**: Normal
- **Topics**:
  - Tech talks
  - Tutorial links
  - Code examples
  - Conference notes
  - Book recommendations
- **Thread Usage**: Encouraged for discussions

### #synapse-questions
- **Purpose**: Ask anything, no stupid questions
- **Audience**: Everyone
- **Post Frequency**: 3-10 per day
- **Notifications**: Normal
- **Guidelines**:
  - Search before asking
  - Provide context
  - Share solutions found
  - Thank responders
- **Thread Usage**: Each question gets a thread
- **Response SLA**: 2 hours during business hours

---

## 🎉 Social & Culture Channels

### #synapse-wins
- **Purpose**: Celebrate achievements, milestones, successes
- **Audience**: Everyone
- **Post Frequency**: 1-5 per day
- **Notifications**: Normal
- **Format**:
  ```
  🎉 Win: [Achievement]
  Team: [Who was involved]
  Impact: [What this means]
  Next: [What's next]
  ```
- **React with**: 🎉 🚀 💪 🔥 ⭐
- **Thread Usage**: Congratulations and reactions

### #synapse-demos
- **Purpose**: Feature demos, screenshots, progress showcase
- **Audience**: Everyone
- **Post Frequency**: 2-5 per week
- **Notifications**: Normal
- **Format**: Screenshot/video + description
- **Thread Usage**: Feedback and questions

### #synapse-feedback
- **Purpose**: Product feedback, feature requests, user input
- **Audience**: Everyone
- **Post Frequency**: 2-8 per week
- **Notifications**: Normal
- **Format**:
  ```
  💡 Feedback: [Title]
  Type: [Feature Request/Improvement/Issue]
  Context: [Use case]
  Impact: [Who benefits]
  Priority: [User's perspective]
  ```
- **Thread Usage**: Discussion and prioritization

---

## 🤖 Bot & Integration Channels

### #synapse-github
- **Purpose**: Automated GitHub notifications (PRs, commits, releases)
- **Audience**: Developers
- **Post Frequency**: 20-50 per day
- **Notifications**: Off (monitoring only)
- **Integrations**: GitHub webhooks
- **Thread Usage**: None (automation only)

### #synapse-ci-cd
- **Purpose**: Build status, deployment notifications, test results
- **Audience**: Developers, DevOps
- **Post Frequency**: 30-100 per day
- **Notifications**: Off (unless failures)
- **Integrations**: GitHub Actions, Docker builds
- **Thread Usage**: Only for investigating failures

### #synapse-plane
- **Purpose**: Plane project management updates (issues, sprints, modules)
- **Audience**: Core team
- **Post Frequency**: 10-30 per day
- **Notifications**: Off (monitoring only)
- **Integrations**: Plane webhooks
- **Thread Usage**: None (automation only)

---

## 🔔 Notification Best Practices

### Priority Levels

**🔴 Critical (@channel or @here)**
- Production outages
- Security incidents
- Data loss
- Critical bugs affecting users
- **Usage**: < 5 times per month

**🟡 High (mention specific users)**
- Blocking issues
- Urgent code reviews
- Time-sensitive decisions
- **Usage**: As needed, consider timezone

**🟢 Normal (no mentions)**
- Regular updates
- Questions
- Discussions
- Progress reports
- **Usage**: Default for 95% of messages

**⚪ Low (channel only)**
- Automated notifications
- FYI updates
- Non-urgent info
- **Usage**: Bot integrations

### Mention Guidelines

✅ **Do Mention**:
- Specific person for direct question: `@chris`
- On-call engineer for alerts: `@oncall`
- Role for relevant updates: `@backend-team`

❌ **Don't Mention**:
- @channel for non-critical (spams everyone)
- @here during off-hours (respect timezone)
- Multiple people for one question (pick one)
- In threads (auto-notifies participants)

### Thread Etiquette

**Always Use Threads For**:
- Long discussions
- Bug investigations
- Design debates
- Code reviews
- Questions with multiple parts

**Never Use Threads For**:
- Single-line updates
- Time-sensitive alerts
- Quick yes/no questions
- Channel-wide announcements

---

## 📊 Channel Metrics & Success Criteria

### Health Indicators

**Active Channel**:
- 5+ posts per day
- 70%+ messages in threads
- <1 hour average response time
- Regular participation from 5+ people

**Healthy Use**:
- 20-30% of posts are questions
- 70% of questions answered within 4 hours
- <5% use of @channel/@here
- 90%+ relevant content

**Channel Audit**:
- Monthly: Review message patterns
- Quarterly: Archive inactive channels (<1 post/week)
- Bi-annually: Reorganize based on team feedback

### Archive Criteria

Archive a channel if:
- <4 posts per month for 3 consecutive months
- Project/feature completed and no longer active
- Replaced by better-organized channel
- Team consensus to consolidate

**Before Archiving**:
1. Post 7-day warning
2. Export important discussions to docs
3. Update channel description with archive reason
4. Create redirect in topic if merged

---

## 🎨 Channel Emoji & Quick Reactions

### Standard Reactions

Use these for quick acknowledgment without cluttering:

- ✅ Done / Completed / Agreed
- 👀 Seen / Reviewing / Will look
- 🔄 In progress / Working on it
- ❓ Question / Need clarification
- 💡 Good idea / Suggestion
- 🎉 Celebration / Win
- 🚀 Deployed / Shipped
- 🐛 Bug found / Reproducing
- 🔥 Urgent / High priority
- ⏰ Time-sensitive
- 📌 Important / Pin this
- 🙏 Thank you / Appreciate it

### Custom Project Emojis

Create these custom emoji:
- `:cortex:` - Cortex backend discussions
- `:neurogarden:` - NeuroGarden UI topics
- `:plane:` - Plane issue references
- `:postgres:`, `:neo4j:`, `:redis:`, `:qdrant:` - Database references
- `:synapse-logo:` - Project branding

---

## 🔗 Integration Points

### Plane ↔ Slack Integration

**Automatic Posts to Slack**:
- Issue created → #synapse-plane
- Issue moved to "In Progress" → #synapse-status
- Issue completed → #synapse-wins
- Blocker added → #synapse-alerts
- Sprint started/ended → #synapse-planning

**Slack Commands**:
```
/plane issue <title> - Create new issue
/plane sprint - Show current sprint
/plane me - Show my assigned issues
/plane link <issue-id> - Link to issue
```

### GitHub ↔ Slack Integration

**Automatic Posts**:
- PR opened → #synapse-github
- PR approved → #synapse-github
- PR merged → #synapse-status
- Build failed → #synapse-ci-cd
- Release created → #announcements

**Slack Commands**:
```
/github pr <number> - View PR details
/github deploy <env> - Trigger deployment
/github status - Build status
```

### Monitoring ↔ Slack Integration

**Automatic Alerts**:
- Service down → #synapse-alerts
- High CPU/Memory → #synapse-monitoring
- Error rate spike → #synapse-alerts
- Slow response times → #synapse-monitoring

---

## 📋 Quick Reference

### Channel Categories

| Category | Channels | Purpose |
|----------|----------|---------|
| **Core** | general, announcements, random | Company-wide |
| **PM** | status, progress, planning, retro | Project management |
| **Dev** | dev, backend, frontend, api | Development |
| **Data** | database, ops, monitoring, alerts | Infrastructure |
| **Specialized** | neural, knowledge-graph, integration | Technical focus |
| **QA** | testing, bugs, security | Quality assurance |
| **Docs** | docs, learning, questions | Knowledge sharing |
| **Social** | wins, demos, feedback | Culture building |
| **Bots** | github, ci-cd, plane | Automation |

### Recommended Default Notifications

- ✅ ON: status, alerts, your team channels
- 🔕 OFF: github, ci-cd, plane, monitoring, progress
- 🔔 CUSTOM: Set keywords for your name, your modules

### First Day Setup

New team member checklist:
1. Join core channels: general, announcements, status
2. Join your role channels: backend/frontend/ops
3. Join project channels: synapse-dev, synapse-[your-area]
4. Mute bot channels: github, ci-cd, plane
5. Set notification keywords: your name, your modules
6. Read channel topics (descriptions)
7. Introduce yourself in #general

---

## 🚀 Getting Started

### For Developers
1. **Must join**: #synapse-dev, #synapse-status, #synapse-github
2. **Role-specific**: #synapse-backend OR #synapse-frontend
3. **Recommended**: #synapse-learning, #synapse-questions

### For DevOps/SRE
1. **Must join**: #synapse-ops, #synapse-alerts, #synapse-monitoring
2. **Recommended**: #synapse-database, #synapse-ci-cd

### For Project Managers
1. **Must join**: #synapse-status, #synapse-planning, #synapse-progress
2. **Recommended**: #synapse-plane, #synapse-retro, #synapse-feedback

---

**Next Steps**: See `slack-workflows.md` for automation templates and `plane-slack-integration.md` for detailed integration setup.