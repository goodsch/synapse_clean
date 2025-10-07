# 📚 Reference Directory Access Configuration

## ✅ Configured Reference Paths

The PM-Swarm has access to your previous iterations through symlinks in the `reference/` directory:

### Accessible Directories:

1. **Second Brain v1** (`./reference/second-brain`)
   - First iteration - fairly robust and functional
   - Contains core architecture and features
   - Source: `/home/chris/dev/projects/claude/second-brain/`

2. **Second Brain v2.0** (`./reference/second-brain-2.0`)
   - Second iteration with Claude-flow integration
   - Contains feature improvements
   - Source: `/home/chris/dev/projects/claude/second-brain-2.0/`

3. **Integrations** (`./reference/integrations`)
   - Integration repositories and connectors
   - Contains Calibre, Karakee, Logseq connectors
   - Source: `/home/chris/dev/projects/claude/references/`

## 🚀 How PM-Swarm Uses These

During **Phase 1: Legacy Analysis**, the PM-Swarm will:

1. **Automatically scan** all reference directories
2. **Extract** architecture patterns, features, and best practices
3. **Identify** reusable components and code
4. **Learn** from previous decisions and improvements
5. **Create** a unified vision combining the best of both iterations

## 📋 Commands

```bash
# Check what references are available
npm run analyze:references

# Manually spawn analysis swarm for references
npm run analyze:spawn ./reference/second-brain "Analyze v1"

# Start full PM system (includes automatic analysis)
npm run pm:init
```

## 🔄 Workflow

When you run `npm run pm:init`, the PM-Swarm will:

1. Store reference paths in memory
2. Spawn Legacy Analyst Swarm (5 agents)
3. Analyze each reference directory in parallel
4. Extract and synthesize findings
5. Present unified vision for approval (first checkpoint)

## 🎯 What PM Extracts

From **second-brain v1**:
- Core architecture patterns
- Working features
- UI/UX patterns
- Integration approaches

From **second-brain-2.0**:
- Claude-flow integration patterns
- Improvements over v1
- Enhanced features
- Lessons learned

From **integrations**:
- Calibre connector implementation
- Logseq integration patterns
- API designs
- Data flow patterns

## 💡 Benefits

- **No manual copying** - PM reads directly from references
- **Preserves context** - Understands evolution from v1 to v2
- **Learns patterns** - Identifies what worked and what didn't
- **Unified vision** - Combines best of all iterations
- **Autonomous** - PM handles all analysis without interruption

The PM-Swarm now has full access to learn from your previous work and will use this knowledge to build a better, unified Synapse system!