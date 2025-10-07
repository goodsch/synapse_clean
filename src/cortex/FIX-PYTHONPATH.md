# Fix for Python Path Conflict

## The Problem
Python is importing modules from `/home/chris/dev/projects/claude/second-brain-2.0/src/` instead of the current Synapse project because that path is in your PYTHONPATH environment variable.

## Quick Fix
```bash
# Temporarily unset PYTHONPATH
unset PYTHONPATH

# Run the simple server
cd /home/chris/dev/projects/claude/synapse/src/cortex
./venv/bin/python main_simple.py
```

## Permanent Fix
Remove the second-brain path from your shell configuration:

1. Check which file sets PYTHONPATH:
```bash
grep -r "second-brain-2.0" ~/.bashrc ~/.zshrc ~/.profile 2>/dev/null
```

2. Edit the file and remove or comment out the line that adds `/home/chris/dev/projects/claude/second-brain-2.0/src` to PYTHONPATH

3. Reload your shell:
```bash
source ~/.bashrc  # or ~/.zshrc
```

## Working Server
The simplified FastAPI server (`main_simple.py`) is now running on port 8002 without any import conflicts!

Access it at:
- API: http://localhost:8002
- Docs: http://localhost:8002/docs

This provides all the core functionality:
- Document ingestion
- File upload
- Knowledge graph data
- Search functionality
- Processing status

All without the complex database dependencies!