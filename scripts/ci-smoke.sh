#!/bin/sh
# Serve dist/site with npm run preview, wait until it answers, run npm run smoke and the example
# pages check (examples/test/pages.mjs, in Chromium, Firefox and WebKit) against it and stop the
# server. Check the matrix and navigation only after both smoke checks pass.
# The server log is kept in dist/preview.log.
set -u
cd "$(dirname "$0")/.." || exit 1

url=http://127.0.0.1:8000/
if curl -s -o /dev/null "$url"; then
  echo "Ya hay un servidor en $url. Detenelo antes de ejecutar este script." >&2
  exit 1
fi

# Run serve.mjs directly so the EXIT trap signals the supervisor itself, which stops its server.
node scripts/serve.mjs preview > dist/preview.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null; wait "$server" 2>/dev/null' EXIT
trap 'exit 130' INT TERM

ready=
for _ in $(seq 60); do
  if curl -sf -o /dev/null "$url"; then ready=1; break; fi
  if ! kill -0 "$server" 2>/dev/null; then break; fi
  sleep 1
done
if [ -z "$ready" ]; then
  echo "El servidor de preview no respondió en $url:" >&2
  cat dist/preview.log >&2
  exit 1
fi

npm run smoke
smoke=$?
npm --prefix examples test -- "${url%/}"
pages=$?
if [ "$smoke" -ne 0 ]; then exit "$smoke"; fi
if [ "$pages" -ne 0 ]; then exit "$pages"; fi
node scripts/video-matrix.spec.mjs || exit $?
node scripts/switcher.spec.mjs
