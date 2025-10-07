#!/bin/bash
# Synapse Optimized Stack Setup Script
# Installs the recommended 2024 ML/NLP technology stack

set -e

echo "🚀 Setting up Synapse Optimized Text Processing Stack"
echo "=================================================="

# Check Python version
python_version=$(python3 --version 2>&1 | grep -oP '(?<=Python )\d+\.\d+')
if [[ $(echo "$python_version >= 3.9" | bc -l) -eq 0 ]]; then
    echo "❌ Python 3.9+ required. Current version: $python_version"
    exit 1
fi
echo "✅ Python version: $python_version"

# Create virtual environment if it doesn't exist
if [ ! -d "venv_optimized" ]; then
    echo "📦 Creating virtual environment..."
    python3 -m venv venv_optimized
fi

# Activate virtual environment
source venv_optimized/bin/activate
echo "✅ Virtual environment activated"

# Upgrade pip
echo "📈 Upgrading pip..."
pip install --upgrade pip wheel setuptools

# Install core dependencies
echo "📥 Installing optimized requirements..."
pip install -r requirements_optimized.txt

# Install spaCy models
echo "🧠 Installing spaCy language models..."
python -m spacy download en_core_web_sm
python -m spacy download en_core_web_lg

# Setup directories
echo "📁 Creating directory structure..."
mkdir -p {cache,uploads,temp,exports,knowledge,processing}
mkdir -p logs/{performance,errors,access}

# Initialize SQLite database
echo "🗄️ Setting up database..."
python -c "
import sqlite3
import os

# Create optimized database
conn = sqlite3.connect('synapse_optimized.db')
cursor = conn.cursor()

# Enable WAL mode for better concurrency
cursor.execute('PRAGMA journal_mode=WAL;')
cursor.execute('PRAGMA synchronous=NORMAL;')
cursor.execute('PRAGMA cache_size=10000;')
cursor.execute('PRAGMA temp_store=MEMORY;')

print('✅ Database initialized with performance optimizations')
conn.close()
"

# Check GPU availability
echo "🎮 Checking GPU availability..."
python -c "
import torch
if torch.cuda.is_available():
    print(f'✅ GPU available: {torch.cuda.get_device_name(0)}')
    print(f'   VRAM: {torch.cuda.get_device_properties(0).total_memory / 1024**3:.1f} GB')
    print('💡 Consider installing GPU-accelerated packages:')
    print('   pip install faiss-gpu torch torchvision torchaudio --index-url https://download.pytorch.org/whl/cu118')
else:
    print('ℹ️ No GPU detected. Using CPU-optimized packages.')
"

# Run performance benchmark
echo "🏃 Running quick performance test..."
python scripts/performance_benchmark.py

# Create configuration file
echo "⚙️ Creating configuration..."
cat > config_optimized.py << 'EOF'
# Synapse Optimized Configuration
import os
from pathlib import Path

# Performance Settings
MAX_WORKERS = os.cpu_count() or 4
BATCH_SIZE_CPU = 16
BATCH_SIZE_GPU = 64
CACHE_SIZE_MB = 1024
MAX_FILE_SIZE_MB = 100

# Model Settings
EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2"
SPACY_MODEL = "en_core_web_sm"  # or "en_core_web_lg" for higher accuracy
FAISS_INDEX_TYPE = "IndexFlatIP"  # Cosine similarity

# Database Settings
DATABASE_URL = "sqlite:///synapse_optimized.db"
VECTOR_DIMENSION = 384
MAX_RESULTS = 100

# Processing Targets
TARGET_PROCESSING_TIME_SECONDS = 30  # For 100-page PDF
TARGET_SEARCH_LATENCY_MS = 100
TARGET_ACCURACY_THRESHOLD = 0.95

# Paths
BASE_DIR = Path(__file__).parent
UPLOAD_DIR = BASE_DIR / "uploads"
CACHE_DIR = BASE_DIR / "cache"
LOG_DIR = BASE_DIR / "logs"

print("✅ Configuration created: config_optimized.py")
EOF

# Create systemd service file (optional)
if command -v systemctl &> /dev/null; then
    echo "🔧 Creating systemd service file..."
    cat > synapse-cortex-optimized.service << EOF
[Unit]
Description=Synapse Cortex Optimized Text Processing Service
After=network.target

[Service]
Type=exec
User=$USER
Group=$USER
WorkingDirectory=$(pwd)
Environment=PATH=$(pwd)/venv_optimized/bin
ExecStart=$(pwd)/venv_optimized/bin/uvicorn main_simple:app --host 0.0.0.0 --port 8002 --workers 4
Restart=always
RestartSec=3
StandardOutput=journal
StandardError=journal
SyslogIdentifier=synapse-cortex

[Install]
WantedBy=multi-user.target
EOF
    echo "📝 Service file created: synapse-cortex-optimized.service"
    echo "   Install with: sudo cp synapse-cortex-optimized.service /etc/systemd/system/"
    echo "   Enable with: sudo systemctl enable synapse-cortex-optimized"
fi

# Final status
echo ""
echo "🎉 Synapse Optimized Stack Setup Complete!"
echo "=========================================="
echo ""
echo "📊 Performance Targets:"
echo "   • 100-page PDF processing: <30 seconds"
echo "   • Vector search latency: <100ms"
echo "   • Text extraction accuracy: >98%"
echo "   • Entity recognition F1: >90%"
echo ""
echo "🚀 Start the service:"
echo "   source venv_optimized/bin/activate"
echo "   uvicorn main_simple:app --host 0.0.0.0 --port 8002 --reload"
echo ""
echo "🧪 Run benchmarks:"
echo "   python scripts/performance_benchmark.py"
echo ""
echo "📖 Documentation: docs/optimized_text_strategy.md"
echo ""

# Performance tips
echo "💡 Performance Tips:"
echo "   • Use SSD storage for vector indexes"
echo "   • Allocate 16GB+ RAM for production"
echo "   • Consider GPU acceleration for 5x speedup"
echo "   • Monitor with: htop, iotop, nvidia-smi"
echo ""
echo "Happy processing! 🔍✨"