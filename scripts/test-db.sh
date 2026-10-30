#!/usr/bin/env bash
# Tests the Supabase migration and RLS rules on a throwaway local PostgreSQL cluster.
# Requires PostgreSQL server binaries (initdb, pg_ctl, postgres, psql). Not part of deployment.
# Usage: scripts/test-db.sh [path-to-postgres-bin]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PGBIN="${1:-$(dirname "$(command -v initdb || echo /usr/lib/postgresql/16/bin/initdb)")}"
WORK="$(mktemp -d)"
PORT="${PGPORT_TEST:-55432}"
cleanup() { "$PGBIN/pg_ctl" -D "$WORK/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$WORK"; }
trap cleanup EXIT
"$PGBIN/initdb" -D "$WORK/data" -U postgres -A trust >/dev/null
"$PGBIN/pg_ctl" -D "$WORK/data" -o "-p $PORT -k $WORK -c listen_addresses=''" -l "$WORK/log" start >/dev/null
# Two modes: Supabase default privileges (auto-expose on) and strict (no default privileges)
for MODE in default strict; do
  DB="test_$MODE"
  "$PGBIN/psql" -h "$WORK" -p "$PORT" -U postgres -d postgres -q -c "create database $DB"
  PSQL=("$PGBIN/psql" -h "$WORK" -p "$PORT" -U postgres -d "$DB" -v ON_ERROR_STOP=1 -q)
  echo "── mode: $MODE"
  "${PSQL[@]}" -f "$ROOT/supabase/tests/supabase_stub.sql"
  if [ "$MODE" = default ]; then "${PSQL[@]}" -f "$ROOT/supabase/tests/supabase_stub_default_grants.sql"; fi
  for f in "$ROOT"/supabase/migrations/*.sql; do "${PSQL[@]}" -f "$f"; done
  "${PSQL[@]}" -f "$ROOT/supabase/tests/rls_test.sql"
done
