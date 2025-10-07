# Using One Slack App for Both MCP Servers

## Overview

Both the **Slack MCP Server** and **Slack Block Kit MCP Server** can share the same Slack app and token. This simplifies management and reduces the number of apps in your workspace.

## Why This Works

Both MCP servers use:
- The same authentication method (OAuth token)
- The same Slack Web API endpoints
- Compatible OAuth scopes

The only difference is their **interface**:
- **Slack MCP**: Basic messaging, search, channels
- **Slack Block Kit MCP**: Advanced UI components, modals, workflows

## Unified Configuration

### Step 1: Create One Slack App

1. Go to https://api.slack.com/apps
2. Click **"Create New App"** → **"From scratch"**
3. Name it: **"Synapse Bot"** or **"NeuroSync Bot"**
4. Select your workspace: **NeuroSync**

### Step 2: Add All Required Scopes

In **OAuth & Permissions** → **User Token Scopes**, add:

**For Basic Slack MCP:**
- `channels:read` - List public channels
- `channels:history` - Read channel messages
- `chat:write` - Send messages
- `groups:read` - Access private channels
- `im:read` - Access DMs
- `im:write` - Send DMs
- `search:read` - Search messages

**For Block Kit MCP:**
- All of the above (both servers use same scopes)
- No additional scopes needed!

**Optional but Recommended:**
- `files:read` - Access files
- `files:write` - Upload files
- `reactions:read` - Read reactions
- `reactions:write` - Add reactions
- `users:read` - Get user info
- `team:read` - Workspace info

### Step 3: Install App to Workspace

1. Click **"Install to Workspace"**
2. Review permissions
3. Click **"Allow"**
4. Copy the **User OAuth Token** (starts with `xoxp-`)

### Step 4: Configure Both MCP Servers

Update your `~/.mcp.json` to use the **same token** for both:

```json
{
  "mcpServers": {
    "slack": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-slack"
      ],
      "env": {
        "SLACK_BOT_TOKEN": "xoxp-your-token-here",
        "SLACK_TEAM_ID": "T07RXFVSQ1J"
      }
    },
    "slack-block-mcp": {
      "command": "npx",
      "args": [
        "-y",
        "@slack/mcp-server"
      ],
      "env": {
        "SLACK_BOT_TOKEN": "xoxp-your-token-here",
        "SLACK_TEAM_ID": "T07RXFVSQ1J"
      }
    }
  }
}
```

**Important**: Use the **same token** (`xoxp-`) for both `SLACK_BOT_TOKEN` values.

## Token Types Explained

### User Token (xoxp-) ✅ Recommended
- Acts on behalf of a user
- Can access channels the user has access to
- Can send messages as the user
- **Use this for both MCP servers**

### Bot Token (xoxb-) ❌ Not Recommended for MCP
- Acts as a bot user
- Requires separate bot user configuration
- More complex setup
- Stick with user tokens for MCP

## Configuration Files

### Current Config Location
```bash
~/.mcp.json
```

### Environment Variables (Alternative)
```bash
# Add to ~/.bashrc or ~/.zshrc
export SLACK_BOT_TOKEN="xoxp-your-token-here"
export SLACK_TEAM_ID="T07RXFVSQ1J"
```

Then reference in `.mcp.json`:
```json
{
  "mcpServers": {
    "slack": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-slack"],
      "env": {
        "SLACK_BOT_TOKEN": "${SLACK_BOT_TOKEN}",
        "SLACK_TEAM_ID": "${SLACK_TEAM_ID}"
      }
    },
    "slack-block-mcp": {
      "command": "npx",
      "args": ["-y", "@slack/mcp-server"],
      "env": {
        "SLACK_BOT_TOKEN": "${SLACK_BOT_TOKEN}",
        "SLACK_TEAM_ID": "${SLACK_TEAM_ID}"
      }
    }
  }
}
```

## Testing Both Servers

### Test Script
```bash
#!/bin/bash
# test-slack-both-servers.sh

echo "Testing Basic Slack MCP Server..."
# Test with basic server (search works without extra scopes)
node -e "
const { Client } = require('@slack/web-api');
const client = new Client({ token: process.env.SLACK_BOT_TOKEN });
(async () => {
  try {
    const result = await client.search.messages({ query: 'test' });
    console.log('✅ Basic Slack MCP: Working');
  } catch (err) {
    console.log('❌ Basic Slack MCP:', err.message);
  }
})();
"

echo ""
echo "Testing Block Kit MCP Server..."
# Test with Block Kit server
node -e "
const { WebClient } = require('@slack/web-api');
const client = new WebClient(process.env.SLACK_BOT_TOKEN);
(async () => {
  try {
    const result = await client.auth.test();
    console.log('✅ Block Kit MCP: Authenticated as', result.user);
  } catch (err) {
    console.log('❌ Block Kit MCP:', err.message);
  }
})();
"
```

### Quick Test Commands

**Test Basic Server:**
```bash
# Via Claude Code MCP tools
mcp__slack__search_messages({ query: "test" })
```

**Test Block Kit Server:**
```bash
# Via Claude Code MCP tools
mcp__slack-block-mcp__post_interactive_message({
  channel: "#test",
  text: "Test message",
  blocks: [...]
})
```

## Scope Management

### Current Scopes (from your app)
```
search:read (already have ✅)
```

### Required Additional Scopes
```
channels:read     - For both servers
channels:history  - For both servers
chat:write        - For both servers
groups:read       - For both servers
im:read          - For both servers
im:write         - For both servers
```

### How to Add Scopes

1. Go to https://api.slack.com/apps
2. Select **"Synapse Bot"** (or your app name)
3. Click **"OAuth & Permissions"** in left sidebar
4. Scroll to **"User Token Scopes"**
5. Click **"Add an OAuth Scope"**
6. Add each scope from the list above
7. Scroll to top, click **"Reinstall to Workspace"**
8. Copy the **new token** (old one will be invalidated)
9. Update **both** MCP server configs with new token

## Benefits of One App

### ✅ Advantages
- **Single token** to manage
- **Unified permissions** across both servers
- **Simpler workspace management** (one app vs two)
- **Consistent authentication**
- **Easier token rotation**

### ⚠️ Considerations
- Both servers share rate limits
- Both servers have same permissions
- Single point of failure (if token revoked)

## Rate Limits

Slack API rate limits apply **per token**:
- **Tier 1**: 1+ requests/minute
- **Tier 2**: 20+ requests/minute
- **Tier 3**: 50+ requests/minute
- **Tier 4**: 100+ requests/minute

Both MCP servers sharing one token means they share the rate limit bucket.

For high-volume usage, consider:
- Separate apps with separate tokens
- Request rate limit increases from Slack
- Implement request queuing

## Security Best Practices

### Token Storage
```bash
# ❌ Don't commit to git
git add .mcp.json  # NO!

# ✅ Use environment variables
export SLACK_BOT_TOKEN="xoxp-..."

# ✅ Use secure secret management
# - 1Password
# - AWS Secrets Manager
# - HashiCorp Vault
```

### Token Rotation
```bash
# Rotate tokens every 90 days
1. Generate new token in Slack
2. Update ~/.mcp.json
3. Restart Claude Code
4. Verify both servers work
5. Delete old token
```

### Audit Logging
```bash
# Check Slack app audit logs
https://api.slack.com/apps/<APP_ID>/general
# View token usage, API calls, errors
```

## Troubleshooting

### Issue: "missing_scope" Error

**Solution**: Add the missing scope to your app, reinstall, update token

```bash
# Check which scope is missing
# Error message will show: "missing_scope: chat:write"

# Add scope in Slack app settings
# Reinstall to workspace
# Copy new token
# Update both server configs
```

### Issue: "token_revoked" Error

**Solution**: Token was revoked, generate new one

```bash
# Go to Slack app OAuth & Permissions
# Click "Reinstall to Workspace"
# Copy new token
# Update ~/.mcp.json
```

### Issue: "not_in_channel" Error

**Solution**: Invite bot to channel

```bash
# In Slack channel:
/invite @Synapse Bot
```

### Issue: One Server Works, Other Doesn't

**Solution**: Likely different package versions or missing dependencies

```bash
# Reinstall both packages
npm uninstall -g @modelcontextprotocol/server-slack
npm uninstall -g @slack/mcp-server

# Clear cache
npm cache clean --force

# Reinstall
npx -y @modelcontextprotocol/server-slack
npx -y @slack/mcp-server
```

## Example: Using Both Servers Together

```javascript
// Use Basic Slack for simple tasks
async function sendSimpleMessage() {
  await mcp__slack__post_message({
    channel: "#general",
    text: "Hello from basic Slack!"
  });
}

// Use Block Kit for rich UI
async function sendRichMessage() {
  await mcp__slack-block-mcp__post_interactive_message({
    channel: "#general",
    text: "Hello from Block Kit!",
    blocks: [
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: "*Rich formatted message* with buttons"
        }
      },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Click Me" },
            action_id: "button_click"
          }
        ]
      }
    ]
  });
}

// Use together in workflow
async function synapseWorkflow() {
  // Simple notification via basic server
  await sendSimpleMessage();

  // Rich progress tracker via Block Kit
  await mcp__slack-block-mcp__create_progress_tracker({
    channel: "#synapse-progress",
    title: "Processing Document",
    total_steps: 15
  });
}
```

## Summary

**Yes, you can use the same Slack app for both MCP servers!**

### Quick Setup Checklist
- [ ] Create one Slack app
- [ ] Add all required OAuth scopes
- [ ] Install to workspace
- [ ] Copy user token (xoxp-)
- [ ] Configure both MCP servers with same token
- [ ] Test both servers
- [ ] Verify all scopes working

### Key Points
1. ✅ Same token works for both
2. ✅ Same scopes apply to both
3. ✅ Simpler to manage
4. ✅ Unified permissions
5. ⚠️ Shared rate limits
6. 🔒 Secure token storage

Need help adding scopes or testing? Let me know!