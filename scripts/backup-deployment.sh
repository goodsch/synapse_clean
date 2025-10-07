#!/bin/bash
# Backup current deployment before updates

set -e

BACKUP_DIR="/opt/synapse-backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_PATH="$BACKUP_DIR/backup_$TIMESTAMP"

echo "Creating backup at $BACKUP_PATH..."
mkdir -p "$BACKUP_PATH"

# Backup Docker volumes
echo "Backing up Docker volumes..."
docker run --rm \
  -v synapse_postgres_data:/source:ro \
  -v "$BACKUP_PATH":/backup \
  alpine tar czf /backup/postgres_data.tar.gz -C /source .

docker run --rm \
  -v synapse_neo4j_data:/source:ro \
  -v "$BACKUP_PATH":/backup \
  alpine tar czf /backup/neo4j_data.tar.gz -C /source .

docker run --rm \
  -v synapse_qdrant_data:/source:ro \
  -v "$BACKUP_PATH":/backup \
  alpine tar czf /backup/qdrant_data.tar.gz -C /source .

# Backup configuration
echo "Backing up configuration files..."
cp -r /opt/synapse/.env* "$BACKUP_PATH/" 2>/dev/null || true
cp -r /opt/synapse/config "$BACKUP_PATH/" 2>/dev/null || true

# Backup database schema
echo "Backing up database schema..."
docker compose exec -T postgres pg_dump -U synapse -s synapse > "$BACKUP_PATH/schema.sql"

# Backup database data
echo "Backing up database data..."
docker compose exec -T postgres pg_dump -U synapse synapse | gzip > "$BACKUP_PATH/database.sql.gz"

# Keep only last 7 backups
echo "Cleaning old backups..."
cd "$BACKUP_DIR"
ls -t | tail -n +8 | xargs -r rm -rf

echo "Backup completed: $BACKUP_PATH"
echo "Backup size: $(du -sh $BACKUP_PATH | cut -f1)"