#!/bin/bash
# Startup script for Cortex API
# Ensures all packages are installed before starting

echo "Installing required packages..."
python3 -m pip install --no-cache-dir --break-system-packages python-socketio==5.10.0 simple-websocket bidict python-engineio

# Verify installation
echo "Verifying socketio installation..."
python3 -c "import socketio; print(f'socketio version: {socketio.__version__}')" || {
    echo "ERROR: socketio not found after installation"
    exit 1
}

echo "Python path:"
python3 -c "import sys; print('\n'.join(sys.path))"

echo "Starting Uvicorn..."
uvicorn api.main:app --host 0.0.0.0 --port 8000 --workers 1
