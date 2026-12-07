#!/usr/bin/env bash
set -euo pipefail
: "${PGSERVICE:?Serviço PostgreSQL de recuperação}" "${BACKUP_KEY_FILE:?Arquivo protegido}" "${1:?Backup criptografado}"
db=$(psql -XAt -v ON_ERROR_STOP=1 -c "SELECT current_database() WHERE NOT EXISTS(SELECT 1 FROM pg_namespace WHERE nspname IN ('app','identity'))")
[[ "$db" == adega_restore_* ]] || { echo "Use banco vazio adega_restore_*"; exit 1; }
gpg --batch --pinentry-mode loopback --passphrase-file "$BACKUP_KEY_FILE" -d "$1" | pg_restore --no-owner -1 -e -d "service=$PGSERVICE"
psql -X -v ON_ERROR_STOP=1 -c 'UPDATE identity.session SET revoked_at=now() WHERE revoked_at IS NULL'
