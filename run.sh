#!/bin/sh
# Serves the project on localhost and opens the game in your browser. Ctrl+C stops it.
# Usage: ./run.sh [port] [--showcase] [--no-open]
cd "$(dirname "$0")" || exit 1
port=8137 open=yes page=
for a in "$@"; do case $a in --no-open) open=no ;; --showcase) page=showcase/ ;; *) port=$a ;; esac; done
log=$(mktemp) || exit 1
python3 tools/serve.py "$port" >"$log" &
server=$!
trap 'kill $server 2>/dev/null; rm -f "$log"' EXIT INT TERM
tries=0
until url=$(head -n 1 "$log") && [ -n "$url" ]; do
  tries=$((tries + 1))
  if [ $tries -gt 50 ] || ! kill -0 $server 2>/dev/null; then echo "The server did not start." >&2; exit 1; fi
  sleep 0.1
done
url=$url$page
echo "Open at: $url  (Ctrl+C to stop)"
if [ $open = yes ]; then
  if command -v powershell.exe >/dev/null; then powershell.exe -NoProfile -Command "Start-Process '$url'" </dev/null
  elif command -v xdg-open >/dev/null; then xdg-open "$url"
  else echo "Open that address in a browser."; fi
fi
wait $server
