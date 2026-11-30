#!/usr/bin/env bash
set -euo pipefail
: "${TEST_DATABASE_URL:?Set disposable test database URL (never production)}"
cd "$(dirname "$0")"
psql "$TEST_DATABASE_URL" -X -v ON_ERROR_STOP=1 -f isolation.sql
