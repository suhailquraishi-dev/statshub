#!/usr/bin/env bash
# Start a throwaway Postgres cluster for tests and print its DATABASE_URL.
# Usage: eval "$(scripts/test-pg.sh start)"   ...   scripts/test-pg.sh stop
set -euo pipefail
DIR="${PGTEST_DIR:-${TMPDIR:-/tmp}/fanpulse-pgtest}"
PORT="${PGTEST_PORT:-55432}"
BIN="$(dirname "$(ls /usr/lib/postgresql/*/bin/initdb 2>/dev/null | sort -V | tail -1)")"
[ -x "$BIN/initdb" ] || BIN="$(dirname "$(command -v initdb)")"
case "${1:-start}" in
  start)
    if [ ! -f "$DIR/PG_VERSION" ]; then
      mkdir -p "$DIR"
      # initdb refuses to run as root; use the postgres user when we are root.
      if [ "$(id -u)" = "0" ]; then chown -R postgres "$DIR"; RUN="runuser -u postgres --"; else RUN=""; fi
      $RUN "$BIN/initdb" -D "$DIR" -U fanpulse --auth=trust >/dev/null
    fi
    if [ "$(id -u)" = "0" ]; then RUN="runuser -u postgres --"; else RUN=""; fi
    $RUN "$BIN/pg_ctl" -D "$DIR" -o "-p $PORT -k $DIR -c listen_addresses=127.0.0.1" -l "$DIR/log" -w status >/dev/null 2>&1 \
      || $RUN "$BIN/pg_ctl" -D "$DIR" -o "-p $PORT -k $DIR -c listen_addresses=127.0.0.1" -l "$DIR/log" -w start >/dev/null
    $RUN "$BIN/psql" -h 127.0.0.1 -p "$PORT" -U fanpulse -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='fanpulse_test'" | grep -q 1 \
      || $RUN "$BIN/createdb" -h 127.0.0.1 -p "$PORT" -U fanpulse fanpulse_test
    echo "export DATABASE_URL=postgres://fanpulse@127.0.0.1:$PORT/fanpulse_test"
    ;;
  stop)
    if [ "$(id -u)" = "0" ]; then RUN="runuser -u postgres --"; else RUN=""; fi
    $RUN "$BIN/pg_ctl" -D "$DIR" -m fast stop >/dev/null 2>&1 || true
    ;;
esac
