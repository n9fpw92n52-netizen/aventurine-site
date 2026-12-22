#!/usr/bin/env bash
# KEEP=1 leaves it running for tests/e2e-dashboard.mjs and prints its folder.
# Runs backend/schema.sql on a throwaway local Postgres and attacks it as a visitor.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"; bin="$(ls -d /usr/lib/postgresql/*/bin | tail -1)"; dir="$(mktemp -d)"; port="${PGPORT:-54329}"
run() { if [ "$(id -u)" = 0 ]; then su postgres -s /bin/bash -c "$1"; else bash -c "$1"; fi; }
chmod 755 "$dir"; [ "$(id -u)" = 0 ] && chown postgres "$dir"
run "$bin/initdb -D $dir/d -A trust >/dev/null && $bin/pg_ctl -D $dir/d -o '-p $port -k $dir -h 127.0.0.1' -w start >/dev/null"
if [ "${KEEP:-}" != 1 ]; then trap 'run "$bin/pg_ctl -D $dir/d -m immediate stop >/dev/null"; rm -rf "$dir"' EXIT; fi
P="psql -h 127.0.0.1 -p $port -U postgres -v ON_ERROR_STOP=1 -q"; export PGOPTIONS="-c client_min_messages=warning"
$P <<'S'
create role anon; create role authenticated; create schema auth; grant usage on schema auth to anon, authenticated;
create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select coalesce(nullif(current_setting('request.uid', true),''), nullif(current_setting('request.jwt.claims', true),'')::json ->> 'sub')::uuid $$;
alter default privileges in schema public grant all on tables to anon, authenticated;
S
$P -f "$here/backend/schema.sql"; $P -f "$here/backend/schema.sql"   # must be safe to run twice
if [ "${KEEP:-}" = 1 ]; then echo "$dir"; else $P -f "$here/tests/db.sql"; fi
