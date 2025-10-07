# Slack MCP Setup Guide

## Prerequisites
1. Slack workspace access
2. Slack OAuth token with required permissions

## Installation Steps

### 1. Get Slack OAuth Token
1. Go to https://api.slack.com/apps
2. Create a new app or use existing one
3. Add OAuth scopes:
   - `channels:read` - Read public channels
   - `channels:history` - Read channel messages
   - `chat:write` - Send messages
   - `im:read` - Read direct messages
   - `im:history` - Read DM history
   - `im:write` - Send DMs
   - `users:read` - Read user info
4. Install app to workspace
5. Copy the "Bot User OAuth Token" (starts with `xoxb-`)

### 2. Add Slack MCP to Claude

```bash
# Install the Slack MCP server
npm install -g @modelcontextprotocol/server-slack

# Add to Claude with your token
claude mcp add slack "npx -y @modelcontextprotocol/server-slack" --env SLACK_BOT_TOKEN=xoxb-your-token-here
```

### 3. Restart Claude Desktop
After adding the MCP server, restart Claude Desktop for changes to take effect.

## Available Functions

### Channel Operations
- `channels_list` - List all channels
- `conversations_history` - Get channel messages
- `conversations_add_message` - Send messages
- `conversations_replies` - Get thread replies
- `conversations_search_messages` - Search messages

## Test Commands

Once configured, test with:

```javascript
// List channels
mcp__slack__channels_list({
  channel_types: "public_channel,private_channel,im",
  limit: 10
})

// Send a test message
mcp__slack__conversations_add_message({
  channel_id: "#general",
  payload: "Hello from Claude MCP!"
})

// Search messages
mcp__slack__conversations_search_messages({
  search_query: "important",
  limit: 5
})
```

## Troubleshooting

### "Not connected" Error
- Verify token is correct
- Ensure Claude Desktop was restarted
- Check token has required permissions

### Permission Errors
- Verify OAuth scopes are added
- Reinstall app to workspace
- Generate new token if needed

## Security Notes
- Never commit tokens to git
- Use environment variables for tokens
- Rotate tokens regularly
- Limit scope to minimum required permissions