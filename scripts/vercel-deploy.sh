#!/bin/sh
# Upload dist/site to Vercel as a prebuilt Build Output and smoke-test the deployment.
#   preview     deploy a preview, run npm run smoke against it and write the pull request comment
#               to dist/vercel-preview.md, also when the deploy or the smoke check fails.
#   production  only from GITHUB_REF exactly refs/heads/main and while GITHUB_SHA is still the head
#               of main: deploy without assigning the domains (staged), run npm run smoke against
#               it and promote it only if the smoke check passes and main has not moved on, so a
#               failure or a newer push keeps the right production deployment live.
# Needs VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Writes url=<deployment URL> to
# $GITHUB_OUTPUT once the deployment passed the smoke check (and, in production, was promoted).
# COMMIT_SHA (default GITHUB_SHA) names the commit in the pull request comment.
# VERCEL_BIN and LS_REMOTE_BIN replace the pinned CLI and git ls-remote in tests only.
set -u
cd "$(dirname "$0")/.." || { echo 'No se pudo entrar en la raíz del repositorio.' >&2; exit 1; }

usage='Uso: scripts/vercel-deploy.sh preview|production'
if [ $# -ne 1 ]; then echo "$usage" >&2; exit 1; fi
mode=$1
case $mode in
  preview) deploy_args='--prebuilt --yes' ;;
  production) deploy_args='--prebuilt --prod --skip-domain --yes' ;;
  *) echo "$usage" >&2; exit 1 ;;
esac

if [ "$mode" = production ]; then
  # Exact, case-sensitive: GitHub expressions compare strings ignoring case.
  if [ "${GITHUB_REF:-}" != refs/heads/main ]; then
    echo "Producción solo se publica desde refs/heads/main y esta ejecución es de «${GITHUB_REF:-}»." >&2
    exit 1
  fi
  if [ -z "${GITHUB_SHA:-}" ]; then
    echo 'Falta GITHUB_SHA: no se puede comprobar que el commit sea la cabeza de main.' >&2
    exit 1
  fi
fi

if [ -z "${VERCEL_TOKEN:-}" ]; then
  echo 'Falta el secreto VERCEL_TOKEN. Creá un token en https://vercel.com/account/tokens para el equipo javier-cornejo y cargalo con: gh secret set VERCEL_TOKEN' >&2
  exit 1
fi
if [ -z "${VERCEL_ORG_ID:-}" ] || [ -z "${VERCEL_PROJECT_ID:-}" ]; then
  echo 'Faltan las variables VERCEL_ORG_ID y VERCEL_PROJECT_ID del repositorio.' >&2
  exit 1
fi
if [ ! -d dist/site ]; then
  echo 'No existe dist/site. Ejecutá npm run build antes de desplegar.' >&2
  exit 1
fi

vercel="${VERCEL_BIN:-npx --yes vercel@69.5.1}"
ls_remote="${LS_REMOTE_BIN:-git ls-remote}"
commit=${COMMIT_SHA:-${GITHUB_SHA:-desconocido}}

# Prints the current head of main on the remote; fails when it cannot be read.
main_head() {
  # shellcheck disable=SC2086 # $ls_remote is a word list.
  heads=$(unset VERCEL_TOKEN; $ls_remote origin refs/heads/main) || heads=
  head=$(printf '%s\n' "$heads" | awk '$2 == "refs/heads/main" { print $1; exit }')
  if [ -z "$head" ]; then
    echo 'No se pudo leer la cabeza de main con git ls-remote origin refs/heads/main.' >&2
    exit 1
  fi
}

# The pull request comment when the preview fails, so it never keeps an older success.
preview_failed() {
  if [ "$mode" = preview ]; then
    printf 'La preview de Vercel falló para el commit %s.\n\n%s\n' "$commit" "$1" > dist/vercel-preview.md
  fi
}

# A newer push to main runs its own deploy; this older run must not overwrite it.
if [ "$mode" = production ]; then
  main_head
  if [ "$head" != "$GITHUB_SHA" ]; then
    # ::warning:: makes the skipped publish visible as a GitHub annotation.
    echo "::warning::main ya está en $head: no se despliega $GITHUB_SHA. La ejecución del commit más nuevo publica producción."
    exit 0
  fi
fi

# Build Output API v3: static files only, Vercel builds nothing.
prepare_failed() {
  echo 'No se pudo preparar la Build Output en .vercel/output.' >&2
  preview_failed 'No se pudo preparar la Build Output en .vercel/output.'
  exit 1
}
rm -rf .vercel/output || prepare_failed
mkdir -p .vercel/output || prepare_failed
cp -R dist/site .vercel/output/static || prepare_failed
echo '{"version":3}' > .vercel/output/config.json || prepare_failed

# The CLI prints the deployment URL on stdout and its progress on stderr.
# The CLI reads the token from VERCEL_TOKEN, so it never appears in the process arguments.
# shellcheck disable=SC2086 # $vercel and $deploy_args are word lists.
out=$($vercel deploy $deploy_args)
status=$?
url=$(printf '%s\n' "$out" | grep '^https://' | tail -n 1)
url=${url%/}
if [ $status -ne 0 ]; then
  echo 'Vercel no pudo crear el despliegue.' >&2
  if [ -n "$url" ]; then preview_failed "Vercel no pudo crear el despliegue: $url"
  else preview_failed 'Vercel no pudo crear el despliegue.'; fi
  exit $status
fi
if [ -z "$url" ]; then
  echo 'Vercel no devolvió la URL del despliegue.' >&2
  preview_failed 'Vercel no devolvió la URL del despliegue.'
  exit 1
fi
echo "Despliegue: $url"

# The smoke check runs pull request code, so it never gets the token.
(unset VERCEL_TOKEN; npm run smoke -- "$url")
status=$?
if [ $status -ne 0 ]; then
  if [ "$mode" = production ]; then
    echo "La comprobación de humo falló en $url. No se promueve: producción sigue con el despliegue anterior." >&2
  else
    echo "La comprobación de humo falló en $url." >&2
    preview_failed "La comprobación de humo no pasó en $url."
  fi
  exit $status
fi

if [ "$mode" = production ]; then
  main_head
  if [ "$head" != "$GITHUB_SHA" ]; then
    echo "::warning::main ya está en $head: no se promueve $url ($GITHUB_SHA). La ejecución del commit más nuevo publica producción."
    exit 0
  fi
  # shellcheck disable=SC2086
  $vercel promote "$url" --yes
  status=$?
  if [ $status -ne 0 ]; then
    echo "Vercel no pudo promover $url a producción." >&2
    exit $status
  fi
  if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "url=$url" >> "$GITHUB_OUTPUT"; fi
  exit 0
fi

if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "url=$url" >> "$GITHUB_OUTPUT"; fi
cat > dist/vercel-preview.md <<EOF
Preview de Vercel del commit $commit: $url

- [Portada]($url/)
- [HTML]($url/html/)
- [React]($url/react/)
- [Next.js]($url/next/)
- [Angular]($url/angular/)
- [Vue]($url/vue/)

La comprobación de humo pasó en las cinco demos.
EOF
