# Vercel previews and production (ROADMAP section 7)
Branch: feat/vercel-deploy from main fc530bf (#38 merged).
Scope: Vercel project, deploy from GitHub Actions, previews per PR, production from main.

## Specs
S1. "podrias hacer tu lo de vercel, se supone que tengo el MCP, si pudieras tu crear directamente tu los dominios o lo que necesites seria mejor, porque no me aclaro o explicame como hacerlo"
S2. Decisions: "Actions construye, prueba y sube (recomendado)"; "scrollframe-playground.vercel.app (gratis)"; "Lo creo yo y lo cargo con gh (recomendado)" (the token never passes through the agent).
S3. ROADMAP.md:278: "Configurar el proyecto de Vercel, confirmar el dominio y generar una preview por pull request con enlaces a las cinco rutas."
S4. ROADMAP.md:279: "Publicar producción desde `main`, solo con versiones estables de npm y tras superar la comprobación de humo. Verificar que un fallo conserva la última versión válida."
S5. ROADMAP.md:266: "Comprobar las mismas rutas en una preview de Vercel."

## Tasks
T1 [done] S1-S3 | Create the Vercel project (CLI, no Git connection), public previews, repository variables | parent inline | no repo change
T2 [done] S2-S5 | Deploy job: preview per PR with smoke + links, production staged, smoke, promote | worker + parent | this commit
T2b [in progress] S2-S5 | Fix verifier blockers and review advisories (L8) | worker | —
T3 [pending] S2 | User creates VERCEL_TOKEN and sets it with gh; first preview run | user + parent | —

## Log
L1. Esta pasando basicamente los tests dentro del CI, podrias hacer tu lo de vercel, se supone que tengo el MCP, si pudieras tu crear directamente tu los dominios o lo que necesites seria mejor, porque no me aclaro o explicame como hacerlo
L2. No Vercel MCP in this session; the local Vercel CLI session (team javier-cornejo, Hobby) works. 2FA disabled on the account (told the user).
L3. Risk: item 2 (deployment protection, token) and item 5 (deploy). Previews made public so CI can smoke-test them: the site is a public demo without secrets.
L4. T1: project scrollframe-playground created with the CLI (prj_iI12cU9nJ1Y4ScthRfkQyHG5eSxA, team_6bYb0d0CzAmeW7wmKSNhO9iA), not connected to Git. Vercel Authentication disabled (ssoProtection null); fork protection kept. Repository Actions variables VERCEL_ORG_ID and VERCEL_PROJECT_ID set. `vercel link` in /tmp/vercel-link wrote a local env file with a short-lived OIDC token; the safety policy keeps the agent from deleting it, so the user deletes /tmp/vercel-link.
L5. T2 design (parent decisions):
- Keep job `demos` in .github/workflows/ci.yml; after its smoke step it uploads dist/site as an artifact. A new job `deploy` needs `demos` and skips fork PRs (the token is unavailable to them): `if: github.event_name != 'pull_request' || github.event.pull_request.head.repo.full_name == github.repository`. The deploy step fails with a clear message when the VERCEL_TOKEN repository secret is empty.
- Env: VERCEL_ORG_ID and VERCEL_PROJECT_ID from repository variables (vars.*), VERCEL_TOKEN from the repository secret. Vercel CLI pinned with `npx --yes vercel@69.5.1` (no new package.json dependency).
- Upload with the Build Output API: copy dist/site into .vercel/output/static, write .vercel/output/config.json {"version":3}, then `vercel deploy --prebuilt` (Vercel builds nothing).
- Pull request (and workflow_dispatch outside main): preview deploy, then `npm run smoke -- <deployment URL>`, then one PR comment, created or updated, with the deployment URL and links to /, /html/, /react/, /next/, /angular/, /vue/. Only this job gets `pull-requests: write`; the workflow default stays contents: read.
- Push to main (and workflow_dispatch on main): `vercel deploy --prebuilt --prod --skip-domain` (staged, not live), smoke against that URL, then `vercel promote <url> --yes` only if the smoke passes. A failed smoke leaves the previous production deployment live (S4).
- GitHub environments `preview` and `production` with the deployment URL so the PR shows "View deployment".
- Production deploys never run in parallel nor are cancelled midway (job-level concurrency group `vercel-production`, cancel-in-progress false).
- Prefer the deploy logic in a script (e.g. scripts/vercel-deploy.sh) whose behavior is tested without network through a stub `vercel` command (e.g. a VERCEL_BIN override used only by tests); structure checked in scripts/ci-workflow.test.mjs.
L6. T2 implemented: scripts/vercel-deploy.sh preview|production (Build Output in .vercel/output, `deploy --prebuilt [--prod --skip-domain] --yes --token`, smoke, `promote <url> --yes --token` only after a passing smoke, url to $GITHUB_OUTPUT, PR comment body in dist/vercel-preview.md); job `deploy` in ci.yml; demos uploads artifact `site` (download-artifact v8.0.2 pinned by SHA). RED: 20/26 failing in vercel-deploy + ci-workflow tests; GREEN: 26/26; npm test 130 pass, 0 fail. Decisions beyond L5: the vercel@69.5.1 pin lives in the script default (VERCEL_BIN overrides it in tests); empty VERCEL_ORG_ID/VERCEL_PROJECT_ID also fail with a message; the PR comment uses `gh pr comment --edit-last --create-if-none` (no extra action) and is posted only after a passing smoke; preview job concurrency group `vercel-preview-<ref>`. Pending: T3 (token, first real run); .vercel/ is not in .gitignore (only matters when the script runs locally).
L7. Parent review of T2: the CLI reads VERCEL_TOKEN from the environment (checked with a fake token on vercel@69.5.1), so `--token` was removed from deploy and promote to keep the token out of process arguments; tests now pin the exact arguments without it (RED 6 → GREEN). `.vercel/` added to .gitignore. npm test 130/130. Not yet run for real: waits for the VERCEL_TOKEN secret (T3).
