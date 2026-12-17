# Task 07 — Published Scrollframe dependencies
Branch: build/playground-07-integration
Scope: npm manifests and locks, local-only media, verification of all five demos.

## Specs
S1. “Dale, metele canña” — accepted next roadmap task: “Sustituir los `.tgz` locales y los archivos JS/CSS copiados de la demo HTML por las versiones estables de npm, fijadas en los lockfiles.”
S2. “Mantenerlos locales por ahora”
S3. “Para cada tarea crearemos un rama, eso para empezar, asi tambien vamos organizando, y iremos creando tests y demas, a la par de PRs, vamos a trabajar siempre de forma controlada y seria para ir poco a poco subiendo las cosas”

## Tasks
T1 [in_progress] S1–S3 | Local npm setup, tests, documentation and isolated verification | writer + parent + independent verifier | 664f95b, slices html b2ce83a, vue d37ed0b, react 931f893, next eb97bb9+7ef29a0, angular acae867+3fbe051, prepare pending

## Log
L1. Dale, metele canña
L2. Mantenerlos locales por ahora
L3. Vue integrated on main 92edbb5. Public npm stable core, element and react: 0.5.0. No video or frame publication.
L4. 31 local tests, 30 tracked-only, 2 Angular specs, 5 demos with local frames at 2 viewport sizes and 3 scroll positions passed. Verifier passed. Native preflight lens_context_budget_exceeded on 437 authored lines + 5 lockfiles; no lineage created. Await delivery shape.
L5. Cadena con rama de integración (recomendada)
L6. Subir ramas y abrir PRs sin fusionar
L7. Split 664f95b into HTML, Vue, React, Next.js, Angular and shared preparation. The original aggregate commit stays local. Review each lockfile with its own manifest. Merge children from the last to the first only after separate authorization.
L8. Revisalo porfavor ahora con el claude que el codex se acabo
L9. Reviewer profiles switched to anthropic/claude-opus-5-5 in ~/.gentle-shell/agent/subagents.json (backup subagents.json.bak-codex).
L10. Next.js and Angular lockfiles exceed the review context alone. User chose: Revisión de Claude sin lockfile y lockfile por test (recomendado). Lockfiles validated by npm-demos.test.mjs, npm ci and verifier; no model review for those two commits.
L11. Review advisory R3-001: demo packages named like their dependency (ENOSELF). Renamed to scrollframe-demo-<name> with RED/GREEN test.
