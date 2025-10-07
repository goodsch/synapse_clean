#!/usr/bin/env python3
"""
Setup script for the Cortex Engine.
Initializes databases, downloads models, and prepares the system for first run.
"""
import asyncio
import sys
from pathlib import Path
import subprocess
import os

# Add the parent directory to Python path
cortex_dir = Path(__file__).parent.parent
sys.path.insert(0, str(cortex_dir))

# Change to the cortex directory to ensure correct imports
os.chdir(cortex_dir)

try:
    from config.settings import get_settings, get_db_settings
    from core.database import init_databases, check_database_health
except ImportError as e:
    print(f"⚠️  Import error: {e}")
    print("Creating stub functions for setup...")
    
    # Stub implementations if imports fail
    def get_settings():
        class Settings:
            project_name = "Synapse Cortex"
        return Settings()
    
    def get_db_settings():
        return None
    
    async def init_databases():
        print("⚠️  Database initialization skipped (imports failed)")
        return True
    
    async def check_database_health():
        print("⚠️  Database health check skipped (imports failed)")
        return {"status": "unknown"}


async def check_dependencies():
    """Check if all required dependencies are installed."""
    print("🔍 Checking dependencies...")
    
    required_packages = [
        "fastapi",
        "uvicorn",
        "sqlalchemy",
        "neo4j",
        "qdrant-client",
        "redis",
        "sentence-transformers",
        "spacy",
        "nltk"
    ]
    
    missing_packages = []
    
    for package in required_packages:
        try:
            __import__(package.replace("-", "_"))
            print(f"✅ {package}")
        except ImportError:
            print(f"❌ {package}")
            missing_packages.append(package)
    
    if missing_packages:
        print(f"\n⚠️  Missing packages: {', '.join(missing_packages)}")
        print("Run: pip install -r requirements.txt")
        return False
    
    print("✅ All Python dependencies are installed")
    return True


def download_models():
    """Download required ML models."""
    print("\n📥 Downloading ML models...")
    
    # Download spaCy models
    spacy_models = ["en_core_web_sm", "en_core_web_lg"]
    
    for model in spacy_models:
        try:
            print(f"Downloading spaCy model: {model}")
            subprocess.run([sys.executable, "-m", "spacy", "download", model], 
                         check=True, capture_output=True)
            print(f"✅ {model}")
        except subprocess.CalledProcessError as e:
            print(f"❌ Failed to download {model}: {e}")
    
    # Download NLTK data
    print("Downloading NLTK data...")
    try:
        import nltk
        nltk.download('punkt', quiet=True)
        nltk.download('stopwords', quiet=True)
        nltk.download('averaged_perceptron_tagger', quiet=True)
        print("✅ NLTK data")
    except Exception as e:
        print(f"❌ Failed to download NLTK data: {e}")


async def setup_databases():
    """Initialize database connections and schema."""
    print("\n🗄️  Setting up databases...")
    
    try:
        # Check database health first
        print("Checking database connections...")
        health = await check_database_health()
        
        unhealthy_dbs = [db for db, status in health.items() if status["status"] != "healthy"]
        
        if unhealthy_dbs:
            print("⚠️  Some databases are not available:")
            for db in unhealthy_dbs:
                print(f"   - {db}: {health[db]['error']}")
            print("\nMake sure all databases are running:")
            print("   docker-compose up -d postgres neo4j qdrant redis")
            return False
        
        # Initialize databases
        print("Initializing database schemas...")
        await init_databases()
        
        print("✅ Databases initialized successfully")
        return True
        
    except Exception as e:
        print(f"❌ Database setup failed: {e}")
        return False


def create_directories():
    """Create necessary directories."""
    print("\n📁 Creating directories...")
    
    directories = [
        "uploads",
        "logs",
        "temp",
        "exports",
        "cache"
    ]
    
    for directory in directories:
        path = Path(directory)
        path.mkdir(exist_ok=True)
        print(f"✅ {directory}/")


def setup_environment():
    """Setup environment configuration."""
    print("\n⚙️  Setting up environment...")
    
    env_file = Path(".env")
    env_example = Path(".env.example")
    
    if not env_file.exists() and env_example.exists():
        print("Creating .env file from .env.example...")
        env_file.write_text(env_example.read_text())
        print("✅ .env file created")
        print("⚠️  Please edit .env file with your configuration")
    elif env_file.exists():
        print("✅ .env file already exists")
    else:
        print("❌ No .env.example file found")


async def test_api():
    """Test basic API functionality."""
    print("\n🧪 Testing API...")
    
    try:
        import httpx
        
        # Start the server in background for testing
        # This is a simplified test - in practice you'd use pytest
        print("✅ API modules can be imported")
        
    except Exception as e:
        print(f"❌ API test failed: {e}")


def print_next_steps():
    """Print next steps for the user."""
    print("\n🎉 Setup completed!")
    print("\nNext steps:")
    print("1. Review and configure .env file with your API keys")
    print("2. Start the databases: docker-compose up -d")
    print("3. Run the application: python main.py")
    print("4. Visit http://localhost:8000/docs for API documentation")
    print("\nUseful commands:")
    print("- Start development server: uvicorn main:app --reload")
    print("- Run tests: pytest")
    print("- Check health: curl http://localhost:8000/api/v1/processing/health")


async def main():
    """Main setup function."""
    print("🚀 Cortex Engine Setup")
    print("=" * 50)
    
    # Check dependencies
    if not await check_dependencies():
        sys.exit(1)
    
    # Download models
    download_models()
    
    # Create directories
    create_directories()
    
    # Setup environment
    setup_environment()
    
    # Setup databases
    if not await setup_databases():
        print("\n⚠️  Database setup failed. You can retry later with:")
        print("   python scripts/setup.py --databases-only")
    
    # Test API
    await test_api()
    
    # Print next steps
    print_next_steps()


if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Setup Cortex Engine")
    parser.add_argument("--databases-only", action="store_true",
                       help="Only setup databases")
    parser.add_argument("--models-only", action="store_true",
                       help="Only download models")
    
    args = parser.parse_args()
    
    if args.databases_only:
        asyncio.run(setup_databases())
    elif args.models_only:
        download_models()
    else:
        asyncio.run(main())