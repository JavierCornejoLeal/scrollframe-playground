# Local playground commands
Branch: feat/playground-local-commands, based on feat/playground-shared-sequence.
Scope: root npm commands for the five demos.

## Specs
S1. “Anadelo en tareas a realizar dentro del ROADMAP y sigamos realizandolo”
S2. “npm run setup” — “Preparar las cinco demos e instalar dependencias”; “npm run build” — “Compilar todas las demos”; “npm test” — “Ejecutar las pruebas”; “npm run clean” — “Limpiar las salidas generadas”.
S3. “npm run dev” — “Levantar los cinco servidores simultáneamente”; “npm run dev:react”, “npm run dev:next”, “npm run dev:angular”, “npm run dev:vue”, “npm run dev:html”; “npm run preview” — “Servir las compilaciones de producción”.

## Tasks
T1 [done] S1 | Record roadmap and shared preparation prerequisite | parent | 920839e + aad22a0
T2 [done] S2 | Setup, builds, tests and scoped cleanup | parent + verifier | 02543c9
T3 [in_progress] S3 | Development and production servers using T2 outputs | parent + verifier | pending

## Log
L1. Okay, pues vamos a prepararlo entonces.

Anadelo en tareas a realizar dentro del ROADMAP y sigamos realizandolo
L2. Separate review slices: shared preparation (920839e), root commands (02543c9), then servers. All five outputs verified in isolation. Root commands: 42 local tests; independent offline check before dry-run fix; native validator accepted rejection of extra arguments.
