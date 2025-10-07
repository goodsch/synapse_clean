#!/bin/bash
# Run database migrations safely

set -e

echo "Starting database migrations..."

# Check if database is accessible
docker compose exec -T postgres pg_isready -U synapse

# Create migrations table if not exists
docker compose exec -T postgres psql -U synapse -d synapse << 'EOF'
CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(255) PRIMARY KEY,
  applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
EOF

# Run migration files
MIGRATION_DIR="/opt/synapse/src/database/migrations"

if [ -d "$MIGRATION_DIR" ]; then
  for migration_file in $(ls -1 $MIGRATION_DIR/*.sql | sort); do
    version=$(basename "$migration_file" .sql)

    # Check if already applied
    applied=$(docker compose exec -T postgres psql -U synapse -d synapse -t -c \
      "SELECT COUNT(*) FROM schema_migrations WHERE version='$version'")

    if [ "$applied" -eq 0 ]; then
      echo "Applying migration: $version"
      docker compose exec -T postgres psql -U synapse -d synapse < "$migration_file"

      # Record migration
      docker compose exec -T postgres psql -U synapse -d synapse << EOF
INSERT INTO schema_migrations (version) VALUES ('$version');
EOF
      echo "✓ Migration $version applied"
    else
      echo "✓ Migration $version already applied"
    fi
  done
else
  echo "No migrations directory found at $MIGRATION_DIR"
fi

echo "Database migrations completed"