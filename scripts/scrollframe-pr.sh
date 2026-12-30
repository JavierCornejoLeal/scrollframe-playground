#!/bin/sh
# Steps of .github/workflows/scrollframe-update.yml. Each one fails loudly, so GitHub reports the run.
# A valid change edits a nonempty set of complete package.json + package-lock.json pairs in the
# seven directories (root, demos/angular, html, next, react, vue, examples), as regular non-executable
# files: nothing else, no new, deleted, renamed, executable or symlinked file.
#   update   run node scripts/scrollframe-update.mjs; it must print exactly unchanged or updated.
#            Writes changed=true|false and base=<checked-out commit> to $GITHUB_OUTPUT and the diff
#            to dist/scrollframe-update.patch. Runs without any write token.
#   propose  apply the patch on BASE and create bot/scrollframe-update-<run ID>.
#            Never update another proposal. Write branch=, pr=, sha= only on success.
#   merge    merge PR only if it is the open bot pull request at SHA, SHA (checked out in CANDIDATE,
#            default candidate) has exactly one parent, BASE, and a valid change, and main is still
#            BASE; then start ci.yml on main, since pushes made with GITHUB_TOKEN start no workflow.
#            A retry after the merge only starts ci.yml again.
# GH_BIN replaces gh in tests only.
set -u
cd "$(dirname "$0")/.." || exit 1
gh=${GH_BIN:-gh}
branch=bot/scrollframe-update
patch=dist/scrollframe-update.patch
bot='github-actions[bot]'
tab=$(printf '\t')

fail() { echo "$*" >&2; exit 1; }
out() { printf '%s\n' "$1" >> "$GITHUB_OUTPUT"; }

# $1 what, $2 changed paths, one per line: nonempty, in scope and in complete pairs.
check_pairs() {
  paths=$(printf '%s\n' "$2" | sed '/^$/d' | LC_ALL=C sort -u)
  [ -n "$paths" ] || fail "$1 no cambia ningún par package.json/package-lock.json."
  while IFS= read -r path; do
    printf '%s\n' "$path" | grep -qxE '((demos/(angular|html|next|react|vue)|examples)/)?package(-lock)?\.json' ||
      fail "$1 cambia $path, fuera de los siete pares package.json/package-lock.json."
    case $path in */package.json | package.json) pair=${path%package.json}package-lock.json ;;
      *) pair=${path%package-lock.json}package.json ;; esac
    printf '%s\n' "$paths" | grep -qxF "$pair" || fail "$1 cambia $path sin $pair."
  done <<EOF
$paths
EOF
}

# $1 what, $2 git diff --raw --no-renames: only edits of regular non-executable files, then pairs.
check_raw() {
  [ -n "$2" ] || fail "$1 no cambia ningún archivo."
  while IFS= read -r line; do
    case $line in ":100644 100644 "*" M$tab"*) ;;
      *) fail "$1 tiene un cambio que no es la edición de un archivo normal: $line" ;; esac
  done <<EOF
$2
EOF
  check_pairs "$1" "$(printf '%s\n' "$2" | cut -f2)"
}

update() {
  base=$(git rev-parse HEAD) || exit 1
  result=$(node scripts/scrollframe-update.mjs) || fail 'scripts/scrollframe-update.mjs falló.'
  changes=$(git status --porcelain --untracked-files=all)
  case $result in
    unchanged)
      [ -z "$changes" ] || fail "scripts/scrollframe-update.mjs respondió unchanged pero cambió:
$changes"
      echo 'Scrollframe ya está al día.'; out changed=false; out "base=$base"; return ;;
    updated)
      extra=$(printf '%s\n' "$changes" | sed '/^$/d' | grep -v '^ M ') && fail "La actualización dejó otros cambios:
$extra"
      check_raw 'La actualización' "$(git diff --raw --no-renames HEAD)" ;;
    *) fail "scripts/scrollframe-update.mjs respondió «$result» en vez de unchanged o updated." ;;
  esac
  mkdir -p dist || exit 1
  git diff --binary HEAD > "$patch" || fail "No se pudo escribir $patch."
  echo 'Scrollframe tiene una versión nueva.'
  out changed=true; out "base=$base"
}

proposal_branch() {
  case ${GITHUB_RUN_ID:-} in ''|*[!0-9]*) fail 'Identificador de ejecución inválido.' ;; esac
  branch=$branch-$GITHUB_RUN_ID
}

propose() {
  [ "$(git rev-parse HEAD)" = "${BASE:-}" ] || fail "La copia no está en BASE «${BASE:-}»."
  [ -s "$patch" ] || fail "Falta $patch."
  summary=$(git apply --summary "$patch") || fail "$patch no es un parche válido."
  [ -z "$summary" ] || fail "El parche crea, borra, renombra o cambia el modo de archivos: $summary"
  check_pairs 'El parche' "$(git apply --numstat "$patch" | cut -f3)"
  proposal_branch
  prior=$(git ls-remote --refs origin "refs/heads/$branch") || fail "No se pudo leer $branch."
  [ -z "$prior" ] || fail 'Rama de propuesta ocupada.'
  git apply --index "$patch" || fail "No se pudo aplicar $patch."
  check_raw 'El commit' "$(git diff --cached --raw --no-renames)"
  git -c user.name="$bot" -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -q --no-verify -m 'chore: update Scrollframe' || fail 'No se pudo crear el commit.'
  sha=$(git rev-parse HEAD)
  git push -q --force-with-lease="refs/heads/$branch:" origin "HEAD:refs/heads/$branch" ||
    fail "No se pudo crear $branch; no se sobrescribe."
  pr=$($gh api -X POST "repos/$GITHUB_REPOSITORY/pulls" -f title='chore: update Scrollframe' \
    -f head="$branch" -f base=main -f body="Actualización diaria de Scrollframe sobre $BASE. \
Se fusiona sola solo si compila y pasa las pruebas de navegación; nunca se aprueba sola." --jq .number) &&
    [ -n "$pr" ] || {
      # The POST may have succeeded despite a lost response. Never delete an open PR's head.
      count=$($gh api "repos/$GITHUB_REPOSITORY/pulls?head=${GITHUB_REPOSITORY%%/*}:$branch&state=open" --jq length) ||
        fail 'No se pudo confirmar la creación de la pull request.'
      if [ "$count" = 0 ]; then
        git push -q --force-with-lease="refs/heads/$branch:$sha" origin ":refs/heads/$branch" ||
          fail 'No se pudo retirar la rama de la propuesta fallida.'
      fi
      fail 'No se pudo abrir la pull request.'
    }
  out "branch=$branch"
  echo "Pull request #$pr con $sha."
  out "pr=$pr"; out "sha=$sha"
}

merge() {
  repo=repos/$GITHUB_REPOSITORY
  proposal_branch
  [ "${PROPOSAL:-}" = "$branch" ] || fail 'Rama de propuesta inesperada.'
  info=$($gh api "$repo/pulls/$PR" \
    --jq '[.state, .merged, .head.sha, .head.ref, .head.repo.full_name, .base.ref, .user.login] | @tsv') ||
    fail "No se pudo leer la pull request #$PR."
  # Tab-separated, with a trailing tab on both sides.
  pull() { printf '%s\t' "$1" "$2" "$SHA" "$branch" "$GITHUB_REPOSITORY" main "$bot"; }
  candidate=${CANDIDATE:-candidate}
  [ "$info$tab" = "$(pull open false)" ] || [ "$info$tab" = "$(pull closed true)" ] ||
    fail "La pull request #$PR cambió desde la prueba: $info"
  [ "$(git -C "$candidate" rev-list --parents -n 1 "$SHA")" = "$SHA $BASE" ] ||
    fail "$SHA no tiene exactamente un padre, $BASE."
  check_raw "La pull request #$PR" "$(git -C "$candidate" diff --raw --no-renames "$BASE" "$SHA")"
  parents=$($gh api "$repo/commits/$SHA" --jq '[.parents[].sha] | join(" ")') ||
    fail 'No se pudo confirmar el padre del commit probado.'
  [ "$parents" = "$BASE" ] || fail "Se esperaba $BASE como único padre de $SHA."
  main=$($gh api "$repo/git/ref/heads/main" --jq .object.sha) || fail 'No se pudo consultar main.'
  if [ "$info$tab" = "$(pull open false)" ]; then
    [ "$main" = "$BASE" ] || fail "main ya no está en $BASE; la próxima ejecución prepara otra actualización."
    # GitHub must atomically enforce PR state, expected head and an up-to-date base.
    # This job only runs after the read-only candidate job has tested this exact SHA.
    check='Install, build and smoke-test the five demos and the examples'
    strict=$($gh api "$repo/rules/branches/main" --jq "any(.[]; .type == \"required_status_checks\" and
      .parameters.strict_required_status_checks_policy == true and
      any(.parameters.required_status_checks[]; .context == \"$check\" and .integration_id == 15368))") ||
      fail 'No se pudo verificar la protección de main.'
    [ "$strict" = true ] || fail 'Falta el control obligatorio de rama actualizada en main.'
    # GitHub enforces these at PUT: no merge commits on ordinary branches,
    # no updates at all on proposal branches. Never retry with squash/rebase.
    guard_error='No se pudo garantizar el destino de la integración.'
    linear=$($gh api "$repo/rulesets/30796980") || fail "$guard_error"
    immutable=$($gh api "$repo/rulesets/30811985") || fail "$guard_error"
    node -e '
      const proposals = "refs/heads/bot/scrollframe-update-*";
      const admin = 5; // GitHub RepositoryRole: administrator
      function audited(rule, id, revision, include, exclude, type) {
        const refs = rule.conditions?.ref_name;
        const bypass = rule.bypass_actors;
        // GitHub hides bypasses from readers. Pin the admin-audited revision.
        return rule.id === id && rule.target === "branch" && rule.enforcement === "active" &&
          Date.parse(rule.updated_at) === Date.parse(revision) &&
          Object.keys(rule.conditions ?? {}).length === 1 &&
          JSON.stringify(refs?.include) === JSON.stringify(include) &&
          JSON.stringify(refs?.exclude) === JSON.stringify(exclude) &&
          rule.rules?.some(r => r.type === type && !r.parameters?.update_allows_fetch_and_merge) &&
          (bypass === undefined || (bypass?.length === 1 && bypass[0].actor_type === "RepositoryRole" &&
            bypass[0].actor_id === admin && bypass[0].bypass_mode === "always"));
      }
      const linear = audited(JSON.parse(process.argv[1]), 30796980, "2026-12-29T17:05:17.786Z",
        ["~ALL"], ["refs/heads/main", proposals], "required_linear_history");
      const immutable = audited(JSON.parse(process.argv[2]), 30811985, "2026-12-29T17:04:57.866Z",
        [proposals], [], "update");
      if (!linear || !immutable) process.exit(1);
    ' "$linear" "$immutable" || fail "$guard_error"
    $gh api -X POST "$repo/check-runs" -f name="$check" -f head_sha="$SHA" -f status=completed \
      -f conclusion=success --silent || fail 'No se pudo registrar la validación del candidato.'
    merged=$($gh api -X PUT "$repo/pulls/$PR/merge" -f sha="$SHA" -f merge_method=merge \
      --jq 'select(.merged == true) | .sha') || fail 'GitHub rechazó la integración de la propuesta.'
  else
    merged=$($gh api "$repo/pulls/$PR" --jq .merge_commit_sha) || fail 'No se pudo recuperar el merge.'
  fi
  [ -n "$merged" ] || fail 'Sin commit de integración.'
  actual=$($gh api "$repo/commits/$merged" --jq '[.parents[].sha] | join(" ")') ||
    fail 'No se pudieron verificar los padres del merge.'
  [ "$actual" = "$BASE $SHA" ] || fail 'El merge no corresponde al candidato probado.'
  live=$($gh api "$repo/git/ref/heads/main" --jq .object.sha) || fail 'No se pudo verificar main.'
  [ "$live" = "$merged" ] || fail 'main ya no coincide con la integración verificada.'
  $gh workflow run ci.yml --repo "$GITHUB_REPOSITORY" --ref main || fail 'No se pudo lanzar ci.yml en main.'
}

[ "$#" -eq 1 ] || fail 'Uso: scripts/scrollframe-pr.sh update|propose|merge'
case ${1:-} in
  update | propose | merge) "$1" ;;
  *) fail 'Uso: scripts/scrollframe-pr.sh update|propose|merge' ;;
esac
