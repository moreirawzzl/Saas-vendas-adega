#!/usr/bin/env bash
set -euo pipefail
umask 077
: "${PGSERVICE:?Configure serviço PostgreSQL com TLS}" "${BACKUP_DIR:?Destino externo}" "${BACKUP_KEY_FILE:?Arquivo protegido}"
[[ -d "$BACKUP_DIR" && -s "$BACKUP_KEY_FILE" ]]
[[ $(head -1 "$BACKUP_KEY_FILE" | wc -c) -ge 33 ]]
dest="$BACKUP_DIR/adega-$(date -u +%Y%m%dT%H%M%SZ).dump.gpg"
tmp=$(mktemp "$BACKUP_DIR/.partial.XXXXXXXX")
trap 'rm -f "$tmp"' EXIT
pg_dump -Fc -n app -n identity --no-owner | gpg --batch --pinentry-mode loopback --passphrase-file "$BACKUP_KEY_FILE" --symmetric --cipher-algo AES256 > "$tmp"
gpg --batch --pinentry-mode loopback --passphrase-file "$BACKUP_KEY_FILE" -d "$tmp" | pg_restore -f /dev/null
mv "$tmp" "$dest"
echo "$dest"
