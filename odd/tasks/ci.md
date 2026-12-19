# CI workflow (ROADMAP section 7, item 1)
Branch: feat/ci-workflow from main efc5c0e.
Scope: GitHub Actions only. Vercel items need the user's project and domain (later).

## Specs
S1. "Dale continua" (after #35/#37 merged) — continue with "Punto 7".
S2. ROADMAP.md:276: "Configurar GitHub Actions en este repositorio para instalar, construir y probar las demos en cada PR, con las versiones estables de npm."
S3. ROADMAP.md:270 (pending part): "queda pendiente ejecutarlo en CI y en las previews de Vercel (sección 7)." — CI runs `npm run smoke` against `npm run preview`.

## Tasks
T1 [done] S1–S3 | .github/workflows/ci.yml + scripts/ci-smoke.sh + structural test + docs | parent inline | this commit

## Log
L1. Sigue con lo ultimo de la ultima sesion
L2. Dale continua (previous session, after merging PRs; Punto 7 accepted).
L3. Risk: item 5 (CI). Workflow can only run on GitHub after a push, which is the user's decision; local check runs the same steps.
L4. RED (missing workflow) → GREEN 4/4; npm test 102/102. Clean copy ran every workflow step locally (ffmpeg-static 6.0 via FFMPEG_PATH, cached Chromium): exit 0, fixtures passed, ci-smoke 5/5, server stopped afterwards; busy port 8000 → exit 1 without starting. npm 12 blocks install scripts by default, so CI uses Ubuntu's FFmpeg. Not yet run on GitHub (needs a push).
L5. Native review review-d1ac9a5c967118b7 (risk, resilience, reliability) approved 4e42d23 with advisories R1-001, R3-001..R3-004. Independent verifier unavailable (Codex quota); not retried. Follow-up: R3-001 disproved (frames with FFmpeg only on PATH → exit 0); R3-003 ci-smoke.sh runs serve.mjs directly (success exit 0 and SIGTERM exit 130, no orphan server); R3-004 cancel-in-progress only for pull requests; npm test 103/103. Open: R1-001 pin actions to SHAs, R3-002 behavior test for ci-smoke.sh.
L6. Native review review-c36a9131556fac38 (resilience, reliability) approved 90e08ec with advisories: R3-001/R4-001 a concurrency group still drops a queued main run when a third push arrives, so the comment "every push to main is verified" overstates it (fix: per-commit group for push events); R3-002 no behavior test for ci-smoke.sh; R3-003 regex test fragile. Left as follow-ups for the user. Workflow not yet run on GitHub: needs a push (user decision).
L7. Corrige primero los errores y despues publicamos
L8. Fixes for the open advisories: per-commit concurrency group for pushes (PR runs still cancel); actions pinned to SHAs (checkout v7.0.1, setup-node v7.2.0, upload-artifact v7.0.2, verified via ls-remote and action.yml inputs); scripts/ci-smoke.test.mjs covers success, smoke exit code, early preview death, SIGTERM 130, busy port and drift from npm run preview; ci-workflow.test.mjs parses YAML (devDependency yaml 2.9.1). RED 2/6 workflow → GREEN; npm test 110/110.
L9. Native review review-5759688ac0b9e30a approved 247ecc9 with advisories; verifier unavailable again (Codex quota). Fixed: concurrency group keyed by event and commit (a manual run no longer cancels a push run); SIGTERM test synchronizes on a stub that writes 'started' after its handler and never answers, clears its interval on close, 30 s per-test timeout; drift test compares the exact line. 12/12 focused, npm test 110/110.
L10. Native review review-5b2a46fbf83f8763 approved 2347be3 with one suggestion (timed-out test leaves its child alive). Fixed: each run has its own process group and afterEach kills it; forced 2 s timeout with a hanging preview → test cancelled, no leftover processes. npm test 110/110.
L11. Published: PR #38 (feat/ci-workflow → main). First GitHub Actions run 50544098796: success, every step green (preview log step skipped as expected). Independent verifier never ran (Codex quota, twice).
