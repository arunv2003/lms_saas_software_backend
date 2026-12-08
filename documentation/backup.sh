#!/usr/bin/env bash
# ==============================================================================
# LMS SaaS MongoDB Production Automated Backup Script
# Usage: ./backup.sh
# Add to crontab: 0 2 * * * /var/www/lms-saas/backend/documentation/backup.sh
# ==============================================================================

set -euo pipefail

# Configuration
BACKUP_DIR="/var/backups/mongodb/lms-saas"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_PATH="${BACKUP_DIR}/lms_backup_${TIMESTAMP}"
RETENTION_DAYS=7

# Load environment variables from .env
if [ -f "/var/www/lms-saas/backend/.env" ]; then
    export $(grep -v '^#' /var/www/lms-saas/backend/.env | xargs)
fi

MONGO_URI="${MONGO_URI:-mongodb://localhost:27017/lms_saas}"

mkdir -p "${BACKUP_DIR}"

echo "[$(date)] Starting MongoDB backup for LMS SaaS..."

# Execute mongodump with gzip compression
mongodump --uri="${MONGO_URI}" --archive="${BACKUP_PATH}.gz" --gzip

echo "[$(date)] Backup completed successfully: ${BACKUP_PATH}.gz"

# Calculate file size
FILE_SIZE=$(du -sh "${BACKUP_PATH}.gz" | cut -f1)
echo "[$(date)] Backup archive size: ${FILE_SIZE}"

# Optional: Upload to remote cloud storage bucket (AWS S3 or Google Cloud Storage)
if command -v aws &> /dev/null && [ -n "${S3_BACKUP_BUCKET:-}" ]; then
    echo "[$(date)] Syncing backup archive to S3 bucket ${S3_BACKUP_BUCKET}..."
    aws s3 cp "${BACKUP_PATH}.gz" "s3://${S3_BACKUP_BUCKET}/backups/$(basename ${BACKUP_PATH}.gz)"
fi

# Retention Cleanup: remove local archives older than 7 days
echo "[$(date)] Purging local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "lms_backup_*.gz" -type f -mtime +${RETENTION_DAYS} -delete

echo "[$(date)] Backup process finished successfully."
