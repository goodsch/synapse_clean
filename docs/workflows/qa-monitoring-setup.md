# QA Monitoring Setup - Tasks 2 & 6 Parallel Execution

## Overview

Comprehensive quality assurance and performance monitoring system for parallel development of:
- **Task 2**: Frontend SearchBar fuzzy search integration with 15-layer neural pipeline
- **Task 6**: Backend API fuzzy search enhancement with multi-layer data sources

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│              Monitoring Agent (Central Hub)             │
│         scripts/monitoring-agent.sh                      │
└─────────────────────────────────────────────────────────┘
                           │
           ┌───────────────┼───────────────┐
           │               │               │
           ▼               ▼               ▼
    ┌───────────┐   ┌──────────┐   ┌──────────┐
    │  Task 2   │   │  Task 6  │   │   Perf   │
    │  Frontend │   │  Backend │   │ Monitor  │
    │   Tests   │   │   Tests  │   │          │
    └───────────┘   └──────────┘   └──────────┘
```

## Components

### 1. Monitoring Agent (scripts/monitoring-agent.sh)
Central coordination hub that orchestrates all monitoring activities:
- Runs test suites for both tasks
- Executes performance monitoring
- Generates comprehensive reports
- Posts to Slack channels
- Updates Plane issues
- Enforces quality gates

### 2. Task 2 Test Suite (tests/monitoring/task2-test-suite.sh)
Frontend SearchBar fuzzy search testing:
- Unit tests (Fuse.js service, Pinia store)
- Integration tests (Neural pipeline, hybrid search)
- Performance tests (<500ms target)
- E2E tests (Playwright)
- Accessibility tests
- Coverage analysis

### 3. Task 6 Test Suite (tests/monitoring/task6-test-suite.sh)
Backend API fuzzy search testing:
- Backend unit tests (Search API)
- Database integration tests (PostgreSQL, Qdrant, Neo4j)
- Neural pipeline integration (15 layers, 4 decay mechanisms)
- Performance tests (<200ms target)
- Load testing
- Frontend compatibility tests

### 4. QA Monitor (tests/monitoring/qa-monitor.js)
Node.js performance and quality monitoring:
- Real-time performance metrics
- Quality gate enforcement
- Test coverage tracking
- Report generation

## Performance Targets

### Frontend (Task 2)
| Metric | Target | Critical |
|--------|--------|----------|
| **Total Response Time** | <500ms | Yes |
| Fuse.js Init | <100ms | No |
| Search Latency | Variable | No |
| Qdrant API Call | <150ms | No |

### Backend (Task 6)
| Metric | Target | Critical |
|--------|--------|----------|
| **Total API Time** | <200ms | Yes |
| PostgreSQL Query | Auto-optimized | Yes |
| Qdrant Vector Search | <150ms | Yes |
| Neo4j Graph Query | <100ms | No |
| Decay Computation | Minimal | No |

## Quality Gates

All gates must pass before subtask completion:

### Gate 1: Performance Targets
- Frontend: <500ms total response time
- Backend: <200ms API response time
- All database queries within targets

### Gate 2: Test Coverage
- Overall coverage: ≥80%
- New code coverage: ≥80%
- No untested critical paths

### Gate 3: All Tests Passing
- Unit tests: 100% pass rate
- Integration tests: 100% pass rate
- E2E tests: 100% pass rate
- No critical bugs or blockers

## Usage

### Quick Start

```bash
# Single monitoring check (all tasks)
./scripts/monitoring-agent.sh check

# Continuous monitoring (every 2 hours)
./scripts/monitoring-agent.sh continuous

# Check quality gate before completing subtask
./scripts/monitoring-agent.sh gate 2 1  # Task 2, Subtask 1
./scripts/monitoring-agent.sh gate 6 3  # Task 6, Subtask 3
```

### Individual Test Suites

```bash
# Run Task 2 frontend tests only
./scripts/monitoring-agent.sh task2

# Run Task 6 backend tests only
./scripts/monitoring-agent.sh task6

# Run performance monitoring only
./scripts/monitoring-agent.sh perf
```

### Direct Test Suite Execution

```bash
# Task 2 tests (detailed output)
./tests/monitoring/task2-test-suite.sh

# Task 6 tests (detailed output)
./tests/monitoring/task6-test-suite.sh
```

### QA Monitor CLI

```bash
# Single check
node tests/monitoring/qa-monitor.js check

# Continuous monitoring
node tests/monitoring/qa-monitor.js continuous

# Gate check for specific subtask
node tests/monitoring/qa-monitor.js gate 2 1
```

## Development Workflow

### For Each Subtask:

#### 1. Start Work
```bash
# Mark subtask as in-progress
task-master set-status --id=2.1 --status=in-progress

# Continuous monitoring will track progress every 2 hours
```

#### 2. During Implementation
- QA monitor runs automatically every 2 hours
- Alerts posted to #synapse-alerts if issues detected
- Performance metrics tracked continuously
- Test failures reported to #synapse-testing

#### 3. Before Completion
```bash
# Check quality gate
./scripts/monitoring-agent.sh gate 2 1

# If passed (exit code 0):
task-master set-status --id=2.1 --status=done

# If failed (exit code 1):
# - Review report in tests/monitoring/reports/
# - Fix failing tests or performance issues
# - Re-run quality gate check
```

#### 4. On Failure
```bash
# Review detailed test output
./tests/monitoring/task2-test-suite.sh  # or task6

# Check performance metrics
node tests/monitoring/qa-monitor.js check

# Review latest report
ls -lt tests/monitoring/reports/ | head -1
cat tests/monitoring/reports/qa-report-*.json
```

## Slack Integration

Monitoring results posted to:

### #synapse-status
- Regular updates every 2 hours
- Overall quality gate status
- Performance metrics summary
- Test pass rates

### #synapse-testing
- Test execution results
- Coverage reports
- Individual test failures
- Regression alerts

### #synapse-alerts
- Performance target violations
- Quality gate failures
- Critical test failures
- Blocker notifications

## Plane Integration

Quality gate results automatically added as comments to:
- Task 2 subtask issues (format: SYNAP-XXX)
- Task 6 subtask issues (format: SYNAP-XXX)

Comments include:
- Overall gate status
- Performance metrics
- Test results summary
- Actionable recommendations

## Reports

All monitoring reports saved to `tests/monitoring/reports/`:

```
qa-report-2025-10-03T16-30-00-000Z.json
```

Report structure:
```json
{
  "timestamp": "2025-10-03T16:30:00.000Z",
  "performance": {
    "frontend": { "totalResponseTime": 450, "target": 500, "status": "PASS" },
    "backend": { "totalApiTime": 180, "target": 200, "status": "PASS" }
  },
  "tests": {
    "frontend": { "passed": 15, "failed": 0, "coverage": 85 },
    "backend": { "passed": 12, "failed": 0, "coverage": 82 }
  },
  "qualityGate": {
    "passed": true,
    "gates": [
      { "name": "Performance Targets", "passed": true },
      { "name": "Test Coverage", "passed": true },
      { "name": "All Tests Passing", "passed": true }
    ]
  }
}
```

## Environment Variables

Set these for full integration:

```bash
# Slack webhooks (optional)
export SLACK_WEBHOOK_STATUS="https://hooks.slack.com/services/YOUR/STATUS/WEBHOOK"
export SLACK_WEBHOOK_ALERTS="https://hooks.slack.com/services/YOUR/ALERTS/WEBHOOK"

# Plane API (optional)
export PLANE_API_KEY="your_plane_api_key"
export PLANE_API_URL="http://192.168.86.60:8887"
export PLANE_PROJECT_ID="67dfd8a1-bcdf-4c48-9d5f-0a1480e1ee13"
```

## Continuous Monitoring

To run continuous monitoring as a background service:

### Using tmux (Recommended)
```bash
# Start new tmux session
tmux new -s qa-monitor

# Run continuous monitoring
./scripts/monitoring-agent.sh continuous

# Detach: Ctrl+b, then d

# Reattach later
tmux attach -t qa-monitor
```

### Using systemd (Production)
Create `/etc/systemd/system/synapse-qa-monitor.service`:

```ini
[Unit]
Description=Synapse QA Monitoring Agent
After=network.target

[Service]
Type=simple
User=chris
WorkingDirectory=/home/chris/dev/projects/claude/synapse
ExecStart=/home/chris/dev/projects/claude/synapse/scripts/monitoring-agent.sh continuous
Restart=always
RestartSec=60

[Install]
WantedBy=multi-user.target
```

Then:
```bash
sudo systemctl daemon-reload
sudo systemctl enable synapse-qa-monitor
sudo systemctl start synapse-qa-monitor
sudo systemctl status synapse-qa-monitor
```

## Troubleshooting

### Tests Not Found
If test files don't exist yet:
- Test suites will show warnings
- Monitoring continues with available tests
- Gates may fail until tests are implemented

### Performance Targets Exceeded
Check detailed metrics:
```bash
node tests/monitoring/qa-monitor.js check | grep -A 10 "Performance"
```

Investigate bottlenecks:
- Frontend: Check Fuse.js configuration, Qdrant API latency
- Backend: Profile PostgreSQL queries, Qdrant vectors, Neo4j graphs

### Coverage Below Target
Generate detailed coverage report:
```bash
npm run test:coverage
```

Identify untested code:
```bash
cat coverage/lcov-report/index.html  # Open in browser
```

### Continuous Monitoring Stopped
Check process status:
```bash
# If using tmux
tmux ls
tmux attach -t qa-monitor

# If using systemd
sudo systemctl status synapse-qa-monitor
journalctl -u synapse-qa-monitor -f
```

## Best Practices

1. **Run quality gates before every subtask completion**
   - Ensures code quality and performance standards
   - Prevents regressions from reaching main branch

2. **Monitor continuously during active development**
   - Catches issues early
   - Provides real-time feedback
   - Reduces debugging time

3. **Review reports regularly**
   - Identify performance trends
   - Track test coverage evolution
   - Plan optimization efforts

4. **Fix issues immediately**
   - Don't accumulate technical debt
   - Maintain high code quality
   - Keep development velocity high

5. **Update targets as needed**
   - Adjust performance targets based on production data
   - Refine coverage requirements for critical paths
   - Evolve quality gates with project maturity

## Next Steps

1. ✅ Setup complete - monitoring system ready
2. ⏳ Implement missing test files as development progresses
3. ⏳ Configure Slack webhooks for team notifications
4. ⏳ Configure Plane API for automated issue updates
5. ⏳ Start continuous monitoring in tmux session

## Support

For issues or questions:
- Create Plane issue in SYNAP project
- Post in #synapse-questions Slack channel
- Review detailed documentation in tests/monitoring/README.md
