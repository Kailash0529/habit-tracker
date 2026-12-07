#!/usr/bin/env bash
set -euo pipefail

# Exports PostgreSQL tables via psql \copy (independent of pg_dump client/server version)
# and optionally encrypts the archive using BACKUP_PASSPHRASE.

if [ -z "${DATABASE_URL:-}" ]; then
  echo "ERROR: DATABASE_URL environment variable is required" >&2
  exit 1
fi

OUT_DIR="${1:-./db-backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

mkdir -p "$OUT_DIR"

psql "$DATABASE_URL" -c "\copy (SELECT id, email, password_hash, name, created_at, role, active, last_login_at FROM users ORDER BY id) TO '$WORK_DIR/users.csv' CSV HEADER"
psql "$DATABASE_URL" -c "\copy (SELECT id, user_id, name, description, frequency_type, days_of_week, target_time, color, archived, created_at, deleted_at FROM habits ORDER BY id) TO '$WORK_DIR/habits.csv' CSV HEADER"
psql "$DATABASE_URL" -c "\copy (SELECT id, habit_id, log_date, completed, note FROM habit_logs ORDER BY id) TO '$WORK_DIR/habit_logs.csv' CSV HEADER"
psql "$DATABASE_URL" -c "\copy (SELECT installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success FROM flyway_schema_history ORDER BY installed_rank) TO '$WORK_DIR/flyway_schema_history.csv' CSV HEADER"

ARCHIVE_PATH="$OUT_DIR/habit-tracker-backup-$TIMESTAMP.tar.gz"
tar -czf "$ARCHIVE_PATH" -C "$WORK_DIR" .

if [ -n "${BACKUP_PASSPHRASE:-}" ]; then
  openssl enc -aes-256-cbc -pbkdf2 -salt -in "$ARCHIVE_PATH" -out "$ARCHIVE_PATH.enc" -pass env:BACKUP_PASSPHRASE
  rm -f "$ARCHIVE_PATH"
  echo "Encrypted backup created: $ARCHIVE_PATH.enc"
else
  echo "Backup created: $ARCHIVE_PATH"
fi
