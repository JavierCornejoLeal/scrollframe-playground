#!/bin/sh
# Upload dist/site to Vercel as a prebuilt Build Output and smoke-test the deployment.
#   preview     deploy a preview, run npm run smoke against it and write the pull request comment
#               to dist/vercel-preview.md.
#   production  deploy to production without assigning the domains (staged), run npm run smoke
#               against it and promote it only if the smoke check passes, so a failure keeps the
#               previous production deployment live.
# Needs VERCEL_TOKEN, VERCEL_ORG_ID and VERCEL_PROJECT_ID. Writes url=<deployment URL> to
# $GITHUB_OUTPUT when it is set. VERCEL_BIN replaces the pinned CLI in tests only.
set -u
cd "$(dirname "$0")/.."

usage='Uso: scripts/vercel-deploy.sh preview|production'
if [ $# -ne 1 ]; then echo "$usage" >&2; exit 1; fi
mode=$1
case $mode in
  preview) deploy_args='--prebuilt --yes' ;;
  production) deploy_args='--prebuilt --prod --skip-domain --yes' ;;
  *) echo "$usage" >&2; exit 1 ;;
esac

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

# Build Output API v3: static files only, Vercel builds nothing.
rm -rf .vercel/output
mkdir -p .vercel/output
cp -R dist/site .vercel/output/static
echo '{"version":3}' > .vercel/output/config.json

# The CLI prints the deployment URL on stdout and its progress on stderr.
# shellcheck disable=SC2086 # $vercel and $deploy_args are word lists.
# The CLI reads the token from VERCEL_TOKEN, so it never appears in the process arguments.
out=$($vercel deploy $deploy_args)
status=$?
if [ $status -ne 0 ]; then
  echo 'Vercel no pudo crear el despliegue.' >&2
  exit $status
fi
url=$(printf '%s\n' "$out" | grep '^https://' | tail -n 1)
url=${url%/}
if [ -z "$url" ]; then
  echo 'Vercel no devolvió la URL del despliegue.' >&2
  exit 1
fi
echo "Despliegue: $url"
if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "url=$url" >> "$GITHUB_OUTPUT"; fi

npm run smoke -- "$url"
status=$?
if [ $status -ne 0 ]; then
  if [ "$mode" = production ]; then
    echo "La comprobación de humo falló en $url. No se promueve: producción sigue con el despliegue anterior." >&2
  else
    echo "La comprobación de humo falló en $url." >&2
  fi
  exit $status
fi

if [ "$mode" = production ]; then
  # shellcheck disable=SC2086
  $vercel promote "$url" --yes
  status=$?
  if [ $status -ne 0 ]; then
    echo "Vercel no pudo promover $url a producción." >&2
    exit $status
  fi
  exit 0
fi

cat > dist/vercel-preview.md <<EOF
Preview de Vercel: $url

- [Portada]($url/)
- [HTML]($url/html/)
- [React]($url/react/)
- [Next.js]($url/next/)
- [Angular]($url/angular/)
- [Vue]($url/vue/)

La comprobación de humo pasó en las cinco demos.
EOF
