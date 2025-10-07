"""
Cognee Configuration for Synapse Project
Simple configuration using environment variables
"""
import os

# Load .env file
from pathlib import Path
env_file = Path(__file__).parent.parent.parent / ".env"
if env_file.exists():
    from dotenv import load_dotenv
    load_dotenv(env_file)

# Set environment variables for Cognee
os.environ["LOG_LEVEL"] = "INFO"

# LLM configuration (Cognee needs this for knowledge extraction)
# Cognee uses litellm which supports Anthropic
if os.getenv("ANTHROPIC_API_KEY"):
    os.environ["LLM_API_KEY"] = os.getenv("ANTHROPIC_API_KEY")
    # Tell litellm to use Anthropic/Claude
    os.environ["LLM_PROVIDER"] = "anthropic"
    os.environ["LLM_MODEL"] = "claude-3-haiku-20240307"  # Fast and cost-effective for knowledge extraction

# Weaviate configuration
os.environ["WEAVIATE_URL"] = "http://localhost:8081"
os.environ["WEAVIATE_API_KEY"] = ""  # Anonymous access

# Neo4j configuration (if Cognee supports it)
os.environ["NEO4J_URI"] = os.getenv("NEO4J_URI", "bolt://localhost:7687")
os.environ["NEO4J_USER"] = os.getenv("NEO4J_USER", "neo4j")
os.environ["NEO4J_PASSWORD"] = os.getenv("NEO4J_PASSWORD", "synapse-password")

def initialize_cognee():
    """Initialize Cognee with environment-based configuration"""
    import cognee

    print("Cognee initialized with:")
    print(f"  Weaviate: {os.environ.get('WEAVIATE_URL', 'default')}")
    print(f"  Neo4j: {os.environ.get('NEO4J_URI', 'not configured')}")

    return cognee

if __name__ == "__main__":
    print("Initializing Cognee...")
    cog = initialize_cognee()
    print("✓ Cognee ready!")
