#!/bin/sh
# CI only. `start` runs in the background, while the next steps test, generate, prepare and build:
# the install of Chromium, Firefox and WebKit (examples/test/pages.mjs also opens Firefox and
# WebKit; both lockfiles pin the same Playwright) and then the smoke checks of the fixtures.
# Start it after the apt installs, since playwright install --with-deps also uses apt.
# `wait` waits for that lane, prints its log and exits with its status, so a failure still fails
# the job before the site smoke checks. Its files live in dist/ci-prepare.
set -u
cd "$(dirname "$0")/.." || exit 1

dir=dist/ci-prepare
log=$dir/browsers.log
status=$dir/browsers.status
pid=$dir/browsers.pid

case "${1-}:$#" in
  start:1)
    if [ -e "$dir" ]; then
      echo "Ya existe $dir." >&2
      exit 1
    fi
    mkdir -p "$dir" || exit 1
    # The status is written atomically, after the last command of the lane has finished.
    nohup sh -c 'npx playwright install --with-deps chromium firefox webkit && node --test scripts/smoke.spec.mjs
      code=$?
      echo "$code" > "$1.tmp" && mv "$1.tmp" "$1"' sh "$status" > "$log" 2>&1 < /dev/null &
    echo $! > "$pid"
    ;;
  wait:1)
    if [ ! -f "$pid" ]; then
      echo 'No se inició scripts/ci-prepare.sh start.' >&2
      exit 1
    fi
    lane=$(cat "$pid")
    # Until the lane writes its status; a lane that is gone without one has failed.
    # A stuck lane fails after CI_PREPARE_TIMEOUT seconds instead of using up the whole job.
    limit=${CI_PREPARE_TIMEOUT:-900}
    waited=0
    while [ ! -f "$status" ] && kill -0 "$lane" 2>/dev/null; do
      if [ "$waited" -ge "$limit" ]; then
        cat "$log"
        echo "Los navegadores y los fixtures del smoke check no terminaron en $limit segundos." >&2
        exit 1
      fi
      sleep 1
      waited=$((waited + 1))
    done
    cat "$log"
    code=$(cat "$status" 2>/dev/null)
    case $code in
      0) exit 0 ;;
      '' | *[!0-9]*)
        echo 'Los navegadores y los fixtures del smoke check terminaron sin estado.' >&2
        exit 1 ;;
      *)
        echo "Fallaron los navegadores o los fixtures del smoke check (estado $code)." >&2
        exit "$code" ;;
    esac
    ;;
  *)
    echo 'Uso: scripts/ci-prepare.sh <start|wait>' >&2
    exit 2
    ;;
esac
