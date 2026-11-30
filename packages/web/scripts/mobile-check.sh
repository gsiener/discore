#!/usr/bin/env bash
# Screenshot every rankings view at phone width and fail on horizontal overflow.
# Builds and serves the PRODUCTION bundle (CSS load order differs from dev and
# has hidden real bugs before), on its own port, and always tears it down.
# Usage: npm run check:mobile [-- <width> <outdir>]
set -uo pipefail
cd "$(dirname "$0")/.."

WIDTH="${1:-390}"
OUT="${2:-${TMPDIR:-/tmp}/rankings-mobile}"
PORT="${PORT:-3123}"
mkdir -p "$OUT"

npx vite build >"$OUT/vite.log" 2>&1 || { echo "build failed"; cat "$OUT/vite.log"; exit 2; }
npx vite preview --port "$PORT" --strictPort >>"$OUT/vite.log" 2>&1 &
VITE_PID=$!
cleanup() {
  kill "$VITE_PID" 2>/dev/null
  pkill -P "$VITE_PID" 2>/dev/null
  agent-browser close >/dev/null 2>&1
}
trap cleanup EXIT

for _ in $(seq 1 40); do
  curl -sf "http://localhost:$PORT/standings.html" >/dev/null && break
  sleep 0.25
done
curl -sf "http://localhost:$PORT/standings.html" >/dev/null || { echo "dev server failed to start"; cat "$OUT/vite.log"; exit 2; }

agent-browser set viewport "$WIDTH" 844 >/dev/null
agent-browser open "http://localhost:$PORT/standings.html" >/dev/null
agent-browser wait 1500 >/dev/null

fail=0
check() { # name
  local sw
  sw=$(agent-browser eval 'document.documentElement.scrollWidth' | tail -1 | tr -d '"')
  agent-browser screenshot "$OUT/$1.png" >/dev/null
  if [ "$sw" -gt "$WIDTH" ]; then echo "FAIL $1: scrollWidth $sw > $WIDTH"; fail=1; else echo "ok   $1 ($sw)"; fi
}
view() { # name, click selector
  agent-browser click "$2" >/dev/null; agent-browser wait 600 >/dev/null; check "$1"
}

check standings
view teams "#tb-teams"
view tournaments "#tb-tournaments"
agent-browser click "#tb-rankings" >/dev/null
agent-browser click "#rankings-body tr" >/dev/null; agent-browser wait 600 >/dev/null; check team
agent-browser click "#back-link" >/dev/null
view connectivity "#tab-connectivity"

echo "screenshots: $OUT"
exit $fail
