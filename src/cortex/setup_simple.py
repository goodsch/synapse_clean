#!/usr/bin/env python3
"""
Simple setup script for Synapse Cortex
"""

import os
import subprocess
import sys
from pathlib import Path

def main():
    print("🚀 Synapse Cortex Setup")
    print("=" * 50)
    
    # Check if we're in the right directory
    cortex_dir = Path(__file__).parent
    os.chdir(cortex_dir)
    print(f"📁 Working directory: {cortex_dir}")
    
    # 1. Check for virtual environment
    print("\n📦 Checking virtual environment...")
    venv_path = cortex_dir / "venv"
    if not venv_path.exists():
        print("Creating virtual environment...")
        subprocess.run([sys.executable, "-m", "venv", "venv"], check=True)
        print("✅ Virtual environment created")
    else:
        print("✅ Virtual environment exists")
    
    # Get pip path from venv
    pip_path = venv_path / "bin" / "pip" if os.name != 'nt' else venv_path / "Scripts" / "pip.exe"
    
    # 2. Install requirements
    print("\n📦 Installing Python dependencies...")
    requirements_file = cortex_dir / "requirements.txt"
    
    if requirements_file.exists():
        try:
            subprocess.run([str(pip_path), "install", "-r", "requirements.txt"], check=True)
            print("✅ Dependencies installed")
        except subprocess.CalledProcessError:
            print("⚠️  Some dependencies failed to install")
            print("You may need to install them manually")
    else:
        print("⚠️  requirements.txt not found")
    
    # 3. Download spaCy model
    print("\n🧠 Downloading spaCy language model...")
    try:
        python_path = venv_path / "bin" / "python" if os.name != 'nt' else venv_path / "Scripts" / "python.exe"
        subprocess.run([str(python_path), "-m", "spacy", "download", "en_core_web_sm"], check=True)
        print("✅ spaCy model downloaded")
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("⚠️  Could not download spaCy model")
        print("Run manually: python -m spacy download en_core_web_sm")
    
    # 4. Download NLTK data
    print("\n📚 Downloading NLTK data...")
    try:
        subprocess.run([str(python_path), "-c", 
                       "import nltk; nltk.download('punkt'); nltk.download('stopwords')"], 
                      check=True)
        print("✅ NLTK data downloaded")
    except:
        print("⚠️  Could not download NLTK data")
        print("Run manually: python -c \"import nltk; nltk.download('punkt'); nltk.download('stopwords')\"")
    
    # 5. Create .env file if it doesn't exist
    print("\n⚙️  Setting up environment configuration...")
    env_file = cortex_dir / ".env"
    env_example = cortex_dir / ".env.example"
    
    if not env_file.exists() and env_example.exists():
        import shutil
        shutil.copy(env_example, env_file)
        print("✅ Created .env file from .env.example")
        print("⚠️  Please edit .env to configure your settings")
    elif env_file.exists():
        print("✅ .env file exists")
    else:
        print("⚠️  No .env.example file found")
    
    # 6. Check Docker
    print("\n🐳 Checking Docker...")
    try:
        subprocess.run(["docker", "--version"], check=True, capture_output=True)
        print("✅ Docker is installed")
        
        # Check if docker-compose.yml exists
        compose_file = cortex_dir / "docker-compose.yml"
        if compose_file.exists():
            print("\n📦 Docker services available:")
            print("  - PostgreSQL (port 5432)")
            print("  - Neo4j (port 7474, 7687)")
            print("  - Redis (port 6379)")
            print("  - Qdrant (port 6333)")
            print("\nRun 'docker-compose up -d' to start services")
        else:
            print("⚠️  docker-compose.yml not found")
    except (subprocess.CalledProcessError, FileNotFoundError):
        print("⚠️  Docker not installed or not running")
        print("Install Docker from https://docs.docker.com/get-docker/")
    
    # 7. Final instructions
    print("\n" + "=" * 50)
    print("✅ Setup complete!")
    print("\n📋 Next steps:")
    print("1. Activate virtual environment:")
    print(f"   source {venv_path}/bin/activate")
    print("\n2. Start Docker services:")
    print("   docker-compose up -d")
    print("\n3. Run the application:")
    print("   uvicorn main:app --reload")
    print("\n4. Visit API docs:")
    print("   http://localhost:8000/docs")
    
    print("\n💡 Tip: Check README.md for detailed documentation")

if __name__ == "__main__":
    main()