#!/bin/bash
# Environment Setup Wizard
# Interactive script to safely configure .env file with Slack credentials
# and prevent future credential exposure

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

ENV_FILE=".env"
GITIGNORE_FILE=".gitignore"

echo "=========================================="
echo "   Environment Setup Wizard"
echo "=========================================="
echo ""

# Check if .env already exists
if [ -f "$ENV_FILE" ]; then
    echo -e "${YELLOW}Warning: .env file already exists!${NC}"
    echo ""
    read -p "Do you want to overwrite it? (yes/no): " OVERWRITE
    if [ "$OVERWRITE" != "yes" ]; then
        echo -e "${RED}Setup cancelled.${NC}"
        exit 1
    fi
    echo ""
fi

# Function to read password/token without displaying it
read_masked() {
    local prompt="$1"
    local var_name="$2"

    echo -n "$prompt"
    read -s value
    echo ""

    if [ -z "$value" ]; then
        echo -e "${RED}Error: This field cannot be empty${NC}"
        read_masked "$prompt" "$var_name"
    else
        eval "$var_name='$value'"
    fi
}

# Function to read regular input with validation
read_input() {
    local prompt="$1"
    local var_name="$2"
    local required="$3"

    read -p "$prompt" value

    if [ "$required" = "true" ] && [ -z "$value" ]; then
        echo -e "${RED}Error: This field is required${NC}"
        read_input "$prompt" "$var_name" "$required"
    else
        eval "$var_name='$value'"
    fi
}

echo "Please provide the following credentials:"
echo ""
echo "Note: You can obtain a Slack Bot Token by:"
echo "  1. Going to https://api.slack.com/apps"
echo "  2. Creating a new app or selecting an existing one"
echo "  3. Navigate to 'OAuth & Permissions'"
echo "  4. Copy the 'Bot User OAuth Token' (starts with xoxb-)"
echo ""

# Prompt for SLACK_BOT_TOKEN (masked input)
read_masked "SLACK_BOT_TOKEN (xoxb-...): " SLACK_BOT_TOKEN

# Validate token format
if [[ ! "$SLACK_BOT_TOKEN" =~ ^xoxb- ]]; then
    echo -e "${YELLOW}Warning: Token doesn't start with 'xoxb-'. Are you sure this is correct?${NC}"
    read -p "Continue anyway? (yes/no): " CONTINUE
    if [ "$CONTINUE" != "yes" ]; then
        echo -e "${RED}Setup cancelled. Please run the script again with the correct token.${NC}"
        exit 1
    fi
fi

# Prompt for SLACK_TEAM_ID
read_input "SLACK_TEAM_ID (e.g., T01234567): " SLACK_TEAM_ID "true"

# Prompt for PLANE_API_KEY (optional)
echo ""
echo "The following credential is optional:"
read_input "PLANE_API_KEY (optional, press Enter to skip): " PLANE_API_KEY "false"

echo ""
echo "Generating .env file..."

# Generate .env file
cat > "$ENV_FILE" << EOF
# Slack Configuration (Required for hooks)
SLACK_BOT_TOKEN="$SLACK_BOT_TOKEN"
SLACK_TEAM_ID="$SLACK_TEAM_ID"

EOF

# Add PLANE_API_KEY if provided
if [ -n "$PLANE_API_KEY" ]; then
    cat >> "$ENV_FILE" << EOF
# Plane Configuration (Optional)
PLANE_API_KEY="$PLANE_API_KEY"

EOF
fi

# Add other API keys from .env.example as comments for reference
cat >> "$ENV_FILE" << 'EOF'
# API Keys (Required to enable respective provider)
# Uncomment and fill in the keys you need:
# ANTHROPIC_API_KEY="your_anthropic_api_key_here"       # Required: Format: sk-ant-api03-...
# PERPLEXITY_API_KEY="your_perplexity_api_key_here"     # Optional: Format: pplx-...
# OPENAI_API_KEY="your_openai_api_key_here"             # Optional, for OpenAI models. Format: sk-proj-...
# GOOGLE_API_KEY="your_google_api_key_here"             # Optional, for Google Gemini models.
# MISTRAL_API_KEY="your_mistral_key_here"               # Optional, for Mistral AI models.
# XAI_API_KEY="YOUR_XAI_KEY_HERE"                       # Optional, for xAI AI models.
# GROQ_API_KEY="YOUR_GROQ_KEY_HERE"                     # Optional, for Groq models.
# OPENROUTER_API_KEY="YOUR_OPENROUTER_KEY_HERE"         # Optional, for OpenRouter models.
# AZURE_OPENAI_API_KEY="your_azure_key_here"            # Optional, for Azure OpenAI models.
# OLLAMA_API_KEY="your_ollama_api_key_here"             # Optional: For remote Ollama servers.
# GITHUB_API_KEY="your_github_api_key_here"             # Optional: For GitHub import/export features.
EOF

# Set permissions to 600 (owner read/write only)
chmod 600 "$ENV_FILE"
echo -e "${GREEN}✓ .env file created with permissions set to 600${NC}"

# Verify .env is in .gitignore
if ! grep -q "^\.env$" "$GITIGNORE_FILE" 2>/dev/null; then
    echo ""
    echo -e "${YELLOW}Warning: .env is not in .gitignore${NC}"
    read -p "Do you want to add it? (yes/no): " ADD_TO_GITIGNORE
    if [ "$ADD_TO_GITIGNORE" = "yes" ]; then
        echo "" >> "$GITIGNORE_FILE"
        echo "# Environment variables" >> "$GITIGNORE_FILE"
        echo ".env" >> "$GITIGNORE_FILE"
        echo -e "${GREEN}✓ .env added to .gitignore${NC}"
    fi
else
    echo -e "${GREEN}✓ .env is already in .gitignore${NC}"
fi

echo ""
echo "=========================================="
echo -e "${GREEN}   Setup Complete!${NC}"
echo "=========================================="
echo ""
echo -e "${YELLOW}IMPORTANT SECURITY NOTICE:${NC}"
echo "If you had a previous Slack token hardcoded in any files,"
echo "you MUST revoke it immediately to prevent unauthorized access."
echo ""
echo "To revoke the old token:"
echo "  1. Go to https://api.slack.com/apps"
echo "  2. Select your app"
echo "  3. Navigate to 'OAuth & Permissions'"
echo "  4. Click 'Revoke' next to the old token"
echo ""
echo "Your new credentials have been saved to .env"
echo "Make sure to source it in your hooks and scripts."
echo ""

exit 0
