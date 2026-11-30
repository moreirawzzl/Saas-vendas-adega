#!/usr/bin/env bash
set -euo pipefail
: "${MIGRATION_DATABASE_URL:?Set a disposable local migration database URL}"
cd "$(dirname "$0")"
# Provisioning is separate, avoiding a superuser connection in the runtime.
psql "$MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f migrations/001_foundation.sql
