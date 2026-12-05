#!/bin/bash
# ==============================================================================
# Mito Reboot Production Database Backup Script
# Automatically dumps MongoDB Atlas 'mitoreboot_db' to local machine,
# compresses into .tar.gz to save disk space, and retains the last 14 daily backups.
# ==============================================================================

set -e

# Configuration
BACKUP_ROOT="${MITO_BACKUP_ROOT:-${HOME}/MitoRebootBackups}"  # outside ~/Documents: macOS blocks background jobs from reading Documents
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="${BACKUP_ROOT}/temp_${TIMESTAMP}"
ARCHIVE_NAME="mitoreboot_db_backup_${TIMESTAMP}.tar.gz"
LOG_FILE="${BACKUP_ROOT}/backup.log"
RETENTION_COUNT=14

MONGODUMP_BIN=$(which mongodump || echo "/opt/homebrew/bin/mongodump")
# The connection string is NOT stored in this repo. Put it in a private file outside git:
#   ~/.config/mitoreboot/backup.env  containing:  PROD_MONGO_URI="mongodb+srv://..."
#   chmod 600 ~/.config/mitoreboot/backup.env
SECRETS_FILE="${HOME}/.config/mitoreboot/backup.env"
if [ -f "${SECRETS_FILE}" ]; then
  # shellcheck source=/dev/null
  source "${SECRETS_FILE}"
fi

mkdir -p "${BACKUP_ROOT}"

if [ -z "${PROD_MONGO_URI}" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: PROD_MONGO_URI not set (expected in ${SECRETS_FILE})" >> "${LOG_FILE}"
  exit 1
fi
echo "--------------------------------------------------------" >> "${LOG_FILE}"
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Starting daily production MongoDB backup..." >> "${LOG_FILE}"

if [ ! -x "${MONGODUMP_BIN}" ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] ERROR: mongodump binary not found at ${MONGODUMP_BIN}!" >> "${LOG_FILE}"
  exit 1
fi

# 1. Run mongodump
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Dumping mitoreboot_db from Atlas..." >> "${LOG_FILE}"
"${MONGODUMP_BIN}" --uri="${PROD_MONGO_URI}" --out="${BACKUP_DIR}" >> "${LOG_FILE}" 2>&1

# 2. Compress the backup to minimize disk usage on local Mac
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Compressing backup to ${ARCHIVE_NAME}..." >> "${LOG_FILE}"
tar -czf "${BACKUP_ROOT}/${ARCHIVE_NAME}" -C "${BACKUP_DIR}" .
rm -rf "${BACKUP_DIR}"

ARCHIVE_SIZE=$(ls -lh "${BACKUP_ROOT}/${ARCHIVE_NAME}" | awk '{print $5}')
echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup successfully created: ${ARCHIVE_NAME} (${ARCHIVE_SIZE})" >> "${LOG_FILE}"

# 3. Rotate old backups: keep the latest $RETENTION_COUNT archives
cd "${BACKUP_ROOT}"
BACKUP_FILES=( $(ls -t mitoreboot_db_backup_*.tar.gz 2>/dev/null || true) )
TOTAL_BACKUPS=${#BACKUP_FILES[@]}

if [ ${TOTAL_BACKUPS} -gt ${RETENTION_COUNT} ]; then
  echo "[$(date '+%Y-%m-%d %H:%M:%S')] Pruning old backups (retaining newest ${RETENTION_COUNT})..." >> "${LOG_FILE}"
  for (( i=${RETENTION_COUNT}; i<${TOTAL_BACKUPS}; i++ )); do
    OLD_BACKUP="${BACKUP_FILES[$i]}"
    echo "[$(date '+%Y-%m-%d %H:%M:%S')] Deleting old archive: ${OLD_BACKUP}" >> "${LOG_FILE}"
    rm -f "${BACKUP_ROOT}/${OLD_BACKUP}"
  done
fi

echo "[$(date '+%Y-%m-%d %H:%M:%S')] Backup completed successfully." >> "${LOG_FILE}"
echo "--------------------------------------------------------" >> "${LOG_FILE}"
exit 0
