# Cognee Integration for Synapse

## Status: Infrastructure Ready, Configuration Pending

### ✅ What's Complete:

1. **Weaviate Vector Database**
   - Running on port 8081
   - Docker container: `synapse-weaviate`
   - Health check: `curl http://localhost:8081/v1/meta`

2. **Cognee Python Package**
   - Version 0.2.4 installed
   - All dependencies present
   - Anthropic SDK installed

3. **Configuration Scripts**
   - `cognee_config.py` - Environment-based configuration
   - `simple_cognee.py` - Basic integration test
   - `cognee_code_graph.py` - Code graph builder (for Phase 2)

### ⏸️ What's Pending:

**LLM Configuration Issue:**
Cognee requires specific environment variable setup that differs from standard Anthropic configuration. The API key needs to be set via Cognee's config system, not just environment variables.

### 🔧 How to Complete Integration:

#### Option 1: Use Cognee's Config API (Recommended)

```python
import os
os.environ["LOG_LEVEL"] = "INFO"

import cognee

# Configure LLM via Cognee's config system
cognee.config.set_llm_api_key("sk-ant-...")  # Your Anthropic key
cognee.config.set_llm_provider("anthropic")
cognee.config.set_llm_model("claude-3-haiku-20240307")

# Now use Cognee
await cognee.add(content, dataset_name="your_dataset")
await cognee.cognify(dataset_name="your_dataset")
results = await cognee.search("INSIGHTS", "your query")
```

#### Option 2: Environment Variables (Check Cognee Docs)

According to Cognee docs, it may expect:
```bash
# In .env or shell
export LLM_PROVIDER=anthropic
export ANTHROPIC_API_KEY=sk-ant-...
export LLM_MODEL=claude-3-haiku-20240307
```

### 📚 Recommended Next Steps (Phase 2):

1. **Review Official Cognee Docs:**
   - https://docs.cognee.ai/getting-started/configuration
   - https://docs.cognee.ai/examples/code-assistants

2. **Test with Simple Example:**
   ```bash
   # Once config is working
   python scripts/cognee-mcp/simple_cognee.py
   ```

3. **Build Synapse Knowledge Graph:**
   - Add architectural documentation
   - Process key source files
   - Create semantic search indices

4. **Create MCP Server Wrapper:**
   - TypeScript MCP server calling Python Cognee
   - Expose: `add_knowledge`, `search`, `query_graph`
   - Add to Claude Code CLI: `claude mcp add cognee ...`

### 🎯 Interim Solution:

**Use Serena MCP for memory management** (already working):
```javascript
// These tools are already available in Claude Code:
mcp__serena__write_memory({
  memory_name: "architectural-decision-xyz",
  content: "Details about decision..."
})

mcp__serena__read_memory({
  memory_file_name: "architectural-decision-xyz"
})

mcp__serena__list_memories()  // Browse all stored knowledge
```

Serena provides:
- Persistent memory across sessions
- Semantic code intelligence
- Symbol-based navigation
- Reference tracking

### 📖 Resources:

- **Cognee GitHub:** https://github.com/topoteretes/cognee
- **Cognee Docs:** https://docs.cognee.ai
- **Code Assistant Example:** https://docs.cognee.ai/examples/code-assistants
- **Discord Support:** https://discord.gg/m63hxKsp4p

### ✨ Quick Reference:

**Check Weaviate Status:**
```bash
docker ps | grep weaviate
curl http://localhost:8081/v1/meta
```

**Restart Weaviate:**
```bash
docker-compose restart weaviate
```

**View Cognee Data:**
```bash
ls -la .cognee_data/
ls -la .cognee_system/
```

---

**Note:** Full Cognee integration is a Phase 2 task. Core infrastructure is ready, and Serena MCP provides excellent memory capabilities in the meantime.
