#!/bin/bash
# Safe test script that temporarily moves problematic directories outside project

set -e

BACKUP_DIR="/tmp/synapse-test-backup-$$"
mkdir -p "$BACKUP_DIR"

# Backup directories to /tmp
if [ -d "worktrees" ]; then
  mv worktrees "$BACKUP_DIR/"
fi
if [ -d "reference" ]; then
  mv reference "$BACKUP_DIR/"
fi

# Run tests (pass all arguments to jest)
npx jest "$@"
EXIT_CODE=$?

# Restore directories
if [ -d "$BACKUP_DIR/worktrees" ]; then
  mv "$BACKUP_DIR/worktrees" .
fi
if [ -d "$BACKUP_DIR/reference" ]; then
  mv "$BACKUP_DIR/reference" .
fi

# Cleanup
rmdir "$BACKUP_DIR" 2>/dev/null || true

exit $EXIT_CODE
