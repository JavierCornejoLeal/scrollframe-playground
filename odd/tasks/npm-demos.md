# Task 07 — Published Scrollframe dependencies
Branch: build/playground-07-integration
Scope: npm manifests and locks, local-only media, verification of all five demos.

## Specs
S1. “Dale, metele canña” — accepted next roadmap task: “Sustituir los `.tgz` locales y los archivos JS/CSS copiados de la demo HTML por las versiones estables de npm, fijadas en los lockfiles.”
S2. “Mantenerlos locales por ahora”
S3. “Para cada tarea crearemos un rama, eso para empezar, asi tambien vamos organizando, y iremos creando tests y demas, a la par de PRs, vamos a trabajar siempre de forma controlada y seria para ir poco a poco subiendo las cosas”

## Tasks
T1 [in_progress] S1–S3 | Local npm setup, tests, documentation and isolated verification | writer + parent + independent verifier | 664f95b, local reference for smaller review slices

## Log
L1. Dale, metele canña
L2. Mantenerlos locales por ahora
L3. Vue integrated on main 92edbb5. Public npm stable core, element and react: 0.5.0. No video or frame publication.
L4. 31 local tests, 30 tracked-only, 2 Angular specs, 5 demos with local frames at 2 viewport sizes and 3 scroll positions passed. Verifier passed. Native preflight lens_context_budget_exceeded on 437 authored lines + 5 lockfiles; no lineage created. Await delivery shape.
L5. Cadena con rama de integración (recomendada)
L6. Subir ramas y abrir PRs sin fusionar
L7. Split 664f95b into HTML, Vue, React, Next.js, Angular and shared preparation. The original aggregate commit stays local. Review each lockfile with its own manifest. Merge children from the last to the first only after separate authorization.
