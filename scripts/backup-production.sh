#!/bin/bash
# Synapse Production Backup Script
# Automated backup for all production data

set -e

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

# Configuration
BACKUP_DIR="./backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-30}

echo -e "${GREEN}📦 Synapse Production Backup${NC}"
echo "========================================"
echo "Timestamp: $TIMESTAMP"
echo ""

# Create backup directories
mkdir -p "$BACKUP_DIR"/{postgres,neo4j,qdrant,redis,cortex}

# PostgreSQL Backup
echo -e "${YELLOW}Backing up PostgreSQL...${NC}"
docker exec synapse-postgres-prod pg_dump -U cortex synapse | gzip > "$BACKUP_DIR/postgres/synapse_$TIMESTAMP.sql.gz"
echo -e "${GREEN}✓ PostgreSQL backup complete${NC}"

# Neo4j Backup
echo -e "\n${YELLOW}Backing up Neo4j...${NC}"
docker exec synapse-neo4j-prod neo4j-admin database dump neo4j --to-path=/backups
docker cp synapse-neo4j-prod:/backups/neo4j.dump "$BACKUP_DIR/neo4j/neo4j_$TIMESTAMP.dump"
echo -e "${GREEN}✓ Neo4j backup complete${NC}"

# Qdrant Backup (snapshot)
echo -e "\n${YELLOW}Backing up Qdrant...${NC}"
curl -X POST "http://localhost:6333/collections/documents/snapshots" > /dev/null 2>&1
curl -X POST "http://localhost:6333/collections/chunks/snapshots" > /dev/null 2>&1
curl -X POST "http://localhost:6333/collections/concepts/snapshots" > /dev/null 2>&1
curl -X POST "http://localhost:6333/collections/relationships/snapshots" > /dev/null 2>&1
docker exec synapse-qdrant-prod tar czf "/backups/qdrant_$TIMESTAMP.tar.gz" -C /qdrant/storage .
docker cp synapse-qdrant-prod:"/backups/qdrant_$TIMESTAMP.tar.gz" "$BACKUP_DIR/qdrant/"
echo -e "${GREEN}✓ Qdrant backup complete${NC}"

# Redis Backup (RDB)
echo -e "\n${YELLOW}Backing up Redis...${NC}"
docker exec synapse-redis-prod redis-cli BGSAVE > /dev/null 2>&1
sleep 2  # Wait for background save
docker cp synapse-redis-prod:/data/dump.rdb "$BACKUP_DIR/redis/redis_$TIMESTAMP.rdb"
echo -e "${GREEN}✓ Redis backup complete${NC}"

# Cortex Logs & Cache
echo -e "\n${YELLOW}Backing up Cortex data...${NC}"
docker exec synapse-cortex-prod tar czf "/backups/cortex_$TIMESTAMP.tar.gz" -C /app logs cache 2>/dev/null || true
docker cp synapse-cortex-prod:"/backups/cortex_$TIMESTAMP.tar.gz" "$BACKUP_DIR/cortex/" 2>/dev/null || true
echo -e "${GREEN}✓ Cortex backup complete${NC}"

# Calculate backup sizes
echo -e "\n${YELLOW}Backup Summary:${NC}"
echo "----------------------------------------"
du -sh "$BACKUP_DIR"/postgres/synapse_$TIMESTAMP.sql.gz 2>/dev/null | awk '{print "PostgreSQL: " $1}'
du -sh "$BACKUP_DIR"/neo4j/neo4j_$TIMESTAMP.dump 2>/dev/null | awk '{print "Neo4j:      " $1}'
du -sh "$BACKUP_DIR"/qdrant/qdrant_$TIMESTAMP.tar.gz 2>/dev/null | awk '{print "Qdrant:     " $1}'
du -sh "$BACKUP_DIR"/redis/redis_$TIMESTAMP.rdb 2>/dev/null | awk '{print "Redis:      " $1}'
du -sh "$BACKUP_DIR"/cortex/cortex_$TIMESTAMP.tar.gz 2>/dev/null | awk '{print "Cortex:     " $1}' || echo "Cortex:     N/A"
echo "----------------------------------------"
du -sh "$BACKUP_DIR" | awk '{print "Total:      " $1}'

# Cleanup old backups
echo -e "\n${YELLOW}Cleaning up old backups (older than $RETENTION_DAYS days)...${NC}"
find "$BACKUP_DIR" -type f -mtime +$RETENTION_DAYS -delete
echo -e "${GREEN}✓ Cleanup complete${NC}"

echo -e "\n${GREEN}🎉 Backup Complete!${NC}"
echo "Backup location: $BACKUP_DIR"
echo "Timestamp: $TIMESTAMP"
