# Synapse Quick Reference Card

One-page reference for common operations and commands.

## 🚀 Essential Commands

### Starting Services
```bash
# Start everything
./scripts/start-all.sh

# Individual services
python src/neural_api_simple.py          # Neural API (port 8001)
node src/index.js                        # Main server (port 8080)
cd design && npm run dev                 # UI (port 5173)
```

### Stopping Services
```bash
# Stop all
./scripts/stop-all.sh

# Kill individual
pkill -f neural_api_simple
pkill -f "node.*index.js"
```

### Health Checks
```bash
# Quick check all
./scripts/health-check.sh

# Individual checks
curl http://localhost:8001/health        # Neural API
curl http://localhost:8080/health        # Main server
curl http://localhost:5173               # UI
```

## 🔌 API Quick Reference

### Process Text
```bash
curl -X POST http://localhost:8001/neural/process \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Your text here",
    "mode": "analyze"
  }'
```

### Query Pathways
```bash
curl -X POST http://localhost:8001/neural/pathways/query \
  -H "Content-Type: application/json" \
  -d '{"min_strength": 0.7, "max_results": 20}'
```

### Get Concept
```bash
curl http://localhost:8001/neural/concepts/{concept_id}
```

### Get Stats
```bash
curl http://localhost:8001/neural/stats
```

## 📊 Processing Modes

| Mode | Purpose | Use Case |
|------|---------|----------|
| `analyze` | Extract concepts & relationships | Understanding structure |
| `extract` | Entity extraction | Data mining |
| `synthesize` | Generate summaries | Quick overview |
| `transform` | Restructure content | Content optimization |

## 🗄️ Database Commands

### PostgreSQL
```bash
# Connect
psql -U synapse_user -d synapse

# Common queries
SELECT COUNT(*) FROM documents;
SELECT COUNT(*) FROM concepts;
SELECT * FROM pathways ORDER BY strength DESC LIMIT 10;
```

### Neo4j
```cypher
// Connect
cypher-shell -u neo4j -p password

// Common queries
MATCH (c:Concept) RETURN count(c);
MATCH (c1:Concept)-[r:RELATED_TO]->(c2:Concept) RETURN c1.label, c2.label, r.strength ORDER BY r.strength DESC LIMIT 10;
```

### Redis
```bash
# Connect
redis-cli

# Common commands
KEYS *                      # List all keys
GET cache:some_key          # Get cached value
FLUSHALL                    # Clear all cache (careful!)
```

## 🐛 Quick Troubleshooting

### Port Already in Use
```bash
# Find process using port
sudo lsof -i :8001
sudo lsof -i :8080

# Kill process
kill -9 <PID>
```

### Service Won't Start
```bash
# Check logs
tail -f logs/neural_api_simple.log

# Check environment
printenv | grep -E 'POSTGRES|REDIS|NEO4J'

# Verify dependencies
pip list | grep fastapi
npm list | grep express
```

### Processing Errors
```bash
# Test with minimal text
curl -X POST http://localhost:8001/process \
  -H "Content-Type: application/json" \
  -d '{"text": "Test", "mode": "analyze"}'

# Check API docs
open http://localhost:8001/docs
```

## 📁 Key File Locations

### Configuration
```
.env                        # Environment variables
claude-flow.config.json     # Claude Flow settings
config/sparc-phases.yaml    # SPARC configuration
```

### Application Code
```
src/index.js                     # Main server
src/neural_api_simple.py         # Neural API
src/api/routes/neural.py         # Neural routes
design/src/App.tsx               # UI entry point
```

### Logs
```
logs/neural_api_simple.log       # Neural API logs
/var/log/synapse-backend.log     # Backend logs (systemd)
Browser console                  # Frontend logs
```

## 🔑 Environment Variables

### Required Variables
```bash
# Application
NODE_ENV=production
API_PORT=8080
NEURAL_API_PORT=8001

# PostgreSQL
POSTGRES_HOST=localhost
POSTGRES_DB=synapse
POSTGRES_USER=synapse_user
POSTGRES_PASSWORD=your_password

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379

# Security
SECRET_KEY=your_secret_key
JWT_SECRET=your_jwt_secret
```

## 🎯 Rate Limits

| Endpoint | Limit | Window |
|----------|-------|--------|
| /process | 100 req | 1 hour |
| /analyze | 50 req | 1 hour |
| /search | 200 req | 1 hour |
| /ingest | 20 req | 1 hour |

## 📊 Performance Targets

| Metric | Target |
|--------|--------|
| API Response | <500ms (p95) |
| Neural Processing | <30s per 10 pages |
| Search Query | <200ms |
| WebSocket Latency | <50ms |
| Concurrent Users | 1000+ |

## 🔐 Security Checklist

- [ ] Change default passwords
- [ ] Set strong SECRET_KEY and JWT_SECRET
- [ ] Enable SSL/TLS in production
- [ ] Configure firewall rules
- [ ] Set up rate limiting
- [ ] Enable audit logging
- [ ] Regular security updates

## 🚨 Emergency Procedures

### System Down
```bash
# 1. Stop everything
./scripts/stop-all.sh

# 2. Check services
docker-compose ps
systemctl status synapse-*

# 3. Restart
./scripts/start-all.sh

# 4. Verify
./scripts/health-check.sh
```

### Database Issues
```bash
# 1. Check connections
psql -U synapse_user -d synapse -c "SELECT 1"

# 2. Restart PostgreSQL
sudo systemctl restart postgresql

# 3. Check logs
sudo journalctl -u postgresql -n 50
```

### High Load
```bash
# 1. Check resource usage
top
htop
docker stats

# 2. Scale services
docker-compose up -d --scale neural-api=3

# 3. Clear cache
redis-cli FLUSHALL
```

## 📞 Support Contacts

- **Documentation**: http://localhost:8001/docs
- **GitHub Issues**: github.com/yourusername/synapse/issues
- **Slack**: #synapse-support
- **Email**: support@yourdomain.com

## 🔗 Quick Links

- **User Guide**: [docs/user-guide.md](user-guide.md)
- **API Docs**: [docs/api/README.md](api/README.md)
- **Component Docs**: [docs/components.md](components.md)
- **Architecture**: [docs/architecture/system-architecture.md](architecture/system-architecture.md)
- **Deployment**: [docs/deployment.md](deployment.md)

---

**Version**: 1.0 | **Last Updated**: 2025-09-29 | **Print this page for quick reference!**