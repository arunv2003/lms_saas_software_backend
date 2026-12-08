#!/usr/bin/env bash
# ==============================================================================
# LMS SaaS MongoDB Production Disaster Recovery & Restore Script
# Usage: ./restore.sh /path/to/lms_backup_YYYYMMDD_HHMMSS.gz
# ==============================================================================

set -euo pipefail

if [ $# -lt 1 ]; then
    echo "Error: Missing backup archive path."
    echo "Usage: $0 /path/to/lms_backup_YYYYMMDD_HHMMSS.gz"
    exit 1
fi

BACKUP_FILE="$1"

if [ ! -f "${BACKUP_FILE}" ]; then
    echo "Error: Backup file ${BACKUP_FILE} not found."
    exit 1
fi

# Load environment variables
if [ -f "/var/www/lms-saas/backend/.env" ]; then
    export $(grep -v '^#' /var/www/lms-saas/backend/.env | xargs)
fi

MONGO_URI="${MONGO_URI:-mongodb://localhost:27017/lms_saas}"

echo "================================================================="
echo "   ⚠️ WARNING: RESTORING MONGODB DATABASE FROM ARCHIVE          "
echo "================================================================="
echo "Target DB URI: ${MONGO_URI}"
echo "Archive File : ${BACKUP_FILE}"
echo ""
read -p "Are you sure you want to proceed with restore and drop existing collections? (type 'RESTORE' to confirm): " CONFIRM

if [ "${CONFIRM}" != "RESTORE" ]; then
    echo "Restore cancelled by user."
    exit 0
fi

echo "[$(date)] Restoring database collections..."
mongorestore --uri="${MONGO_URI}" --archive="${BACKUP_FILE}" --gzip --drop

echo "[$(date)] Database restoration completed successfully!"
