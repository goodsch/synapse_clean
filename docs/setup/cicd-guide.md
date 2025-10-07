# CI/CD Pipeline Guide

## Overview

The Synapse CI/CD pipeline provides automated testing, building, and deployment using GitHub Actions with comprehensive quality gates and zero-downtime deployments.

## Pipeline Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CI Pipeline (PRs/Commits)                 │
├─────────────────────────────────────────────────────────────┤
│  Lint → Test Node → Test Python → Integration → Build       │
│    ↓        ↓            ↓              ↓           ↓       │
│  ESLint   Jest      pytest        E2E Tests    Artifacts    │
│  TypeCheck Coverage   Coverage                              │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                Docker Build (main/develop/tags)              │
├─────────────────────────────────────────────────────────────┤
│  Build Cortex → Build NeuroGarden → Build Neural API        │
│       ↓                  ↓                    ↓             │
│  Push to GHCR     Push to GHCR        Push to GHCR         │
│       ↓                  ↓                    ↓             │
│  Security Scan    Security Scan        Security Scan        │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│              Deployment (tags/manual trigger)                │
├─────────────────────────────────────────────────────────────┤
│  Backup → Migrate → Deploy → Health Check → Smoke Tests     │
│                      ↓                                       │
│                  Success/Rollback                            │
└─────────────────────────────────────────────────────────────┘
```

## Workflows

### 1. CI - Continuous Integration (`.github/workflows/ci.yml`)

**Triggers:**
- Push to `main`, `develop`, `codex` branches
- Pull requests to `main`, `develop`

**Jobs:**

#### Lint & Type Check
- Runs ESLint on all JavaScript/Node.js code
- Performs JSDoc type checking
- Fast feedback on code quality issues

#### Test - Node.js
- Spins up PostgreSQL, Redis, Neo4j services
- Runs Jest test suite with coverage
- Uploads coverage to Codecov
- **Services:** PostgreSQL 16, Redis 7, Neo4j 5.25.1

#### Test - Python/Cortex
- Spins up PostgreSQL, Qdrant services
- Runs pytest with coverage
- Tests Python Cortex module
- **Services:** PostgreSQL 16, Qdrant latest

#### Test - Integration
- Full service stack: PostgreSQL, Redis, Neo4j, Qdrant
- End-to-end integration tests
- Tests cross-module communication
- Validates API contracts

#### Build
- Verifies project builds successfully
- Ensures no build-time errors
- Prepares for deployment

**Success Criteria:**
- All linting passes
- Test coverage > 80%
- All tests pass
- Build completes without errors

### 2. Docker Build (`.github/workflows/docker-build.yml`)

**Triggers:**
- Push to `main`, `develop` branches
- Push of version tags (`v*`)
- Pull requests to `main`

**Jobs:**

#### Build Cortex Image
- Builds Cortex processing engine Docker image
- Multi-stage build for optimal size
- Caches layers for faster builds
- Pushes to GitHub Container Registry (GHCR)

#### Build NeuroGarden Image
- Builds NeuroGarden UI Docker image
- Includes Nginx configuration
- Production-optimized Vue.js build
- Pushes to GHCR

#### Build Neural API Image
- Builds Neural processing API image
- Python FastAPI service
- Includes all ML dependencies
- Pushes to GHCR

#### Security Scan
- Runs Trivy vulnerability scanner
- Scans all built images
- Uploads results to GitHub Security
- Fails on critical vulnerabilities

**Image Tags:**
- `main` - Latest stable from main branch
- `develop` - Latest development
- `v1.2.3` - Semantic version tags
- `sha-abc123` - Specific commit SHA

### 3. Deploy Production (`.github/workflows/deploy-production.yml`)

**Triggers:**
- Push of version tags (`v*`)
- Manual workflow dispatch

**Deployment Steps:**

1. **Backup Current Deployment**
   - Backup Docker volumes (PostgreSQL, Neo4j, Qdrant)
   - Backup configuration files
   - Backup database schema and data
   - Keep last 7 backups

2. **Pull Latest Images**
   - Pull from GHCR based on tag
   - Verify image signatures
   - Pre-download all layers

3. **Run Database Migrations**
   - Execute migration scripts
   - Track applied migrations
   - Rollback on failure

4. **Zero-Downtime Deployment**
   - Start new containers
   - Wait for health checks
   - Switch traffic to new containers
   - Stop old containers

5. **Health Checks**
   - Verify all services responding
   - Check database connectivity
   - Validate API endpoints
   - 60-second timeout

6. **Smoke Tests**
   - Run critical path tests
   - Verify core functionality
   - Test database operations
   - Check response times

7. **Rollback on Failure**
   - Automatic rollback if any check fails
   - Restore from backup
   - Alert team via Slack

**Environments:**
- **staging** - Pre-production testing
- **production** - Live production system

### 4. Health Monitoring (`.github/workflows/health-monitoring.yml`)

**Triggers:**
- Cron schedule: Every 15 minutes
- Manual workflow dispatch

**Checks:**
- Cortex API health endpoint
- NeuroGarden UI availability
- Database connectivity
- Neo4j connectivity
- Qdrant connectivity
- Response time metrics

**Alerts:**
- Slack notification on failure
- Includes error details
- Links to GitHub Action run

## Environment Configuration

### Required Secrets

#### Deployment Secrets
```
STAGING_HOST           # Staging server hostname
STAGING_USER           # SSH user for staging
PRODUCTION_HOST        # Production server hostname
PRODUCTION_USER        # SSH user for production
DEPLOY_SSH_KEY         # Private SSH key for deployments
```

#### Service URLs
```
CORTEX_URL            # Cortex API base URL
NEUROGARDEN_URL       # NeuroGarden UI base URL
```

#### Notifications
```
SLACK_WEBHOOK         # General notifications
SLACK_WEBHOOK_ALERTS  # Critical alerts
```

### Environment Variables

#### Development (`.env`)
```bash
NODE_ENV=development
POSTGRES_HOST=localhost
POSTGRES_PORT=5432
POSTGRES_DB=synapse_dev
POSTGRES_USER=synapse
POSTGRES_PASSWORD=dev_password

REDIS_HOST=localhost
REDIS_PORT=6379

NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=dev_password

QDRANT_URL=http://localhost:6333
```

#### Staging (`.env.staging`)
```bash
NODE_ENV=staging
POSTGRES_HOST=postgres-staging
POSTGRES_DB=synapse_staging
# ... staging-specific values
```

#### Production (`.env.production`)
```bash
NODE_ENV=production
POSTGRES_HOST=postgres-prod
POSTGRES_DB=synapse
# ... production values from secrets
```

## Deployment Process

### Automatic Deployment (Tags)

1. **Create Release Tag**
   ```bash
   git tag -a v1.0.0 -m "Release version 1.0.0"
   git push origin v1.0.0
   ```

2. **CI/CD Pipeline Executes**
   - Runs full CI pipeline
   - Builds Docker images
   - Runs security scans
   - Deploys to production
   - Runs smoke tests

3. **Monitor Deployment**
   - Check GitHub Actions tab
   - Watch Slack notifications
   - Verify health checks

### Manual Deployment

1. **Trigger Workflow**
   - Go to Actions tab
   - Select "Deploy Production"
   - Click "Run workflow"
   - Choose environment (staging/production)

2. **Monitor Progress**
   - Watch workflow logs
   - Check deployment status
   - Verify health checks

3. **Verify Deployment**
   ```bash
   # Check service health
   curl https://your-domain.com/health

   # Run smoke tests
   ./scripts/smoke-tests.sh
   ```

## Rollback Procedures

### Automatic Rollback

The pipeline automatically rolls back if:
- Health checks fail
- Smoke tests fail
- Any deployment step errors

### Manual Rollback

1. **Via Deployment Script**
   ```bash
   ssh user@production-host
   cd /opt/synapse
   ./scripts/rollback.sh
   ```

2. **Via Docker Compose**
   ```bash
   # Use previous images
   docker compose -f docker-compose.prod.yml down
   docker compose -f docker-compose.prod.yml pull --policy missing
   docker compose -f docker-compose.prod.yml up -d
   ```

3. **Via Restore Backup**
   ```bash
   # List available backups
   ls -la /opt/synapse-backups/

   # Restore specific backup
   ./scripts/restore-backup.sh backup_20250930_120000
   ```

## Monitoring & Alerts

### GitHub Actions Monitoring

- **Actions Tab:** View all workflow runs
- **Status Badges:** Add to README for visibility
- **Email Notifications:** Configure in GitHub settings

### Slack Integration

**Channels:**
- `#synapse-deployments` - Deployment notifications
- `#synapse-alerts` - Critical alerts
- `#synapse-builds` - Build status

**Message Format:**
```
🚀 Deployment to production started
   Version: v1.0.0
   Commit: abc123
   Triggered by: user

✅ Deployment to production succeeded
   Duration: 3m 45s
   Health: All checks passed

❌ Deployment to production failed
   Reason: Health check timeout
   Action: Automatic rollback initiated
```

### Health Check Monitoring

**15-minute intervals:**
- API availability
- Database connectivity
- Response times
- Error rates

**Alerts on:**
- Service downtime
- Slow response times (>1s)
- Database connection failures
- High error rates (>5%)

## Best Practices

### Branch Protection Rules

Configure for `main` and `develop` branches:
- ✅ Require pull request reviews
- ✅ Require status checks to pass
- ✅ Require branches to be up to date
- ✅ Include administrators
- ✅ Restrict force pushes

### Pull Request Workflow

1. Create feature branch from `develop`
2. Commit and push changes
3. Open PR to `develop`
4. CI pipeline runs automatically
5. Request code review
6. Merge after approval and passing checks

### Release Workflow

1. Merge `develop` to `main`
2. Create release tag
3. Automatic deployment to staging
4. Run manual QA tests
5. Manual deployment to production
6. Monitor health checks

### Security

- ✅ Never commit secrets to repository
- ✅ Use GitHub Secrets for sensitive data
- ✅ Rotate SSH keys regularly
- ✅ Review security scan results
- ✅ Update dependencies regularly
- ✅ Enable 2FA for GitHub accounts

## Troubleshooting

### Build Failures

**Issue:** Docker build fails
```bash
# Check build logs
docker build -f src/cortex/Dockerfile .

# Clear cache
docker buildx prune -a
```

**Issue:** Tests fail in CI but pass locally
- Check service versions match
- Verify environment variables
- Review service startup timing

### Deployment Failures

**Issue:** Health checks timeout
```bash
# Check service logs
docker compose logs cortex

# Verify services running
docker compose ps

# Test health endpoints
curl http://localhost:8000/health
```

**Issue:** Database migration fails
```bash
# Check migration logs
docker compose logs postgres

# Verify migration version
psql -U synapse -d synapse -c "SELECT * FROM schema_migrations"

# Rollback migration
./scripts/rollback-migration.sh
```

### Rollback Issues

**Issue:** Rollback fails
```bash
# Check backup integrity
tar -tzf /opt/synapse-backups/backup_*/postgres_data.tar.gz

# Manual restore
docker run --rm \
  -v synapse_postgres_data:/target \
  -v /opt/synapse-backups/backup_20250930:/backup \
  alpine sh -c "cd /target && tar xzf /backup/postgres_data.tar.gz"
```

## Performance Optimization

### Build Speed

- ✅ Use layer caching
- ✅ Optimize Dockerfile order
- ✅ Use multi-stage builds
- ✅ Cache npm/pip dependencies

### Test Speed

- ✅ Run tests in parallel
- ✅ Use test database snapshots
- ✅ Mock external services
- ✅ Skip integration tests on simple PRs

### Deployment Speed

- ✅ Pre-pull images during backup
- ✅ Optimize migration scripts
- ✅ Parallel container starts
- ✅ CDN for static assets

## Future Enhancements

- [ ] Blue-green deployment strategy
- [ ] Canary deployments
- [ ] A/B testing support
- [ ] Performance regression testing
- [ ] Load testing in CI
- [ ] Automated database backups to S3
- [ ] Multi-region deployments
- [ ] Disaster recovery automation