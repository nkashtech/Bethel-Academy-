#!/bin/sh
# A private Postgres for this project on port 5442, so development never needs the live database.
# The data lives in backend/pg-data (gitignored). Run: npm run db:local
cd "$(dirname "$0")/.." || exit 1
BIN="${PG_BIN:-/opt/homebrew/opt/postgresql@17/bin}"
DATA="$PWD/pg-data"
if [ ! -d "$DATA" ]; then
  "$BIN/initdb" -D "$DATA" -U postgres --auth=trust -E UTF8 >/dev/null || exit 1
fi
"$BIN/postgres" -D "$DATA" -p 5442 -k /tmp -c listen_addresses=127.0.0.1 &
PID=$!
trap 'kill $PID' INT TERM
until "$BIN/psql" -h 127.0.0.1 -p 5442 -U postgres -tc "SELECT 1" >/dev/null 2>&1; do sleep 1; done
"$BIN/psql" -h 127.0.0.1 -p 5442 -U postgres -tc "SELECT 1 FROM pg_database WHERE datname = 'bhga_web'" | grep -q 1 || "$BIN/createdb" -h 127.0.0.1 -p 5442 -U postgres bhga_web
echo "Postgres ready on 127.0.0.1:5442"
wait $PID
