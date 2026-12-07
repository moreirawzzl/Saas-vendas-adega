#!/usr/bin/env bash
set -euo pipefail
[[ "$TEST_DATABASE_URL" == postgresql://postgres:*@localhost:5432/adega_test ]]
export BACKUP_DIR=$(mktemp -d)
export BACKUP_KEY_FILE="$BACKUP_DIR/key" PGSERVICEFILE="$BACKUP_DIR/services" GNUPGHOME="$BACKUP_DIR"
trap 'rm -rf "$BACKUP_DIR"' EXIT
openssl rand -hex 32 > "$BACKUP_KEY_FILE"
for db in adega_test adega_restore_ci; do
 printf '[%s]\nhost=localhost\nport=5432\nuser=postgres\npassword=ephemeral-ci-only\ndbname=%s\n' "$db" "$db" >> "$PGSERVICEFILE"
done
# Use the same PostgreSQL image as the CI database for archive compatibility.
for tool in pg_dump pg_restore; do
 cat > "$BACKUP_DIR/$tool" <<'WRAPPER'
#!/bin/bash
exec docker run --rm -i --network host --user "$(id -u):$(id -g)" -v "$PGSERVICEFILE:/tmp/pg_service.conf:ro" -e PGSERVICEFILE=/tmp/pg_service.conf -e PGSERVICE postgres:16 "$(basename "$0")" "$@"
WRAPPER
 chmod +x "$BACKUP_DIR/$tool"
done
export PATH="$BACKUP_DIR:$PATH"
export PGSERVICE=adega_test
psql -X -v ON_ERROR_STOP=1 -c "CREATE DATABASE adega_restore_ci" -c "INSERT INTO app.tenant(id,slug,name) VALUES(gen_random_uuid(),'restore-ci','Teste')"
file=$(bash scripts/backup.sh)
export PGSERVICE=adega_restore_ci
bash scripts/restore.sh "$file"
[[ $(psql -XAtc "SELECT count(*) FROM app.tenant WHERE slug='restore-ci'") == 1 ]]
psql -X -v ON_ERROR_STOP=1 -f packages/db/tests/orders-isolation.sql
