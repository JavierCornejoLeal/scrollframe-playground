# Local playground commands
Branch: feat/playground-local-commands, based on feat/playground-shared-sequence.
Scope: root npm commands for the five demos.

## Specs
S1. “Anadelo en tareas a realizar dentro del ROADMAP y sigamos realizandolo”
S2. “npm run setup” — “Preparar las cinco demos e instalar dependencias”; “npm run build” — “Compilar todas las demos”; “npm test” — “Ejecutar las pruebas”; “npm run clean” — “Limpiar las salidas generadas”.
S3. “npm run dev” — “Levantar los cinco servidores simultáneamente”; “npm run dev:react”, “npm run dev:next”, “npm run dev:angular”, “npm run dev:vue”, “npm run dev:html”; “npm run preview” — “Servir las compilaciones de producción”.

S4. “Continuamos con la revision una vez se revise sube la PR y continuamos con lo pendiente”

## Tasks
T1 [done] S1 | Record roadmap and shared preparation prerequisite | parent | 920839e + aad22a0
T2 [done] S2 | Setup, builds, tests and scoped cleanup | parent + verifier | 02543c9
T3 [done] S3 | Development and production servers using T2 outputs | parent + verifier | 9fa80fe
T4 [done] S4 | Publish reviewed changes without merging | parent | #23 920839e, #24 02543c9, #25 7008bf1

## Log
L1. Okay, pues vamos a prepararlo entonces.

Anadelo en tareas a realizar dentro del ROADMAP y sigamos realizandolo
L2. Separate review slices: shared preparation (920839e), root commands (02543c9), then servers. All five outputs verified in isolation. Root commands: 42 local tests; independent offline check before dry-run fix; native validator accepted rejection of extra arguments.
L3. Continuamos con la revision una vez se revise sube la PR y continuamos con lo pendiente
L4. 30 HTTP checks and shutdown in both modes. Independent lifecycle probes passed. Review R3-1 reproduced and fixed: signal the group before forgetting its exited wrapper. 50 local tests passed; native review closed.
L5. Direct stack verified on GitHub: #23 targets main, #24 targets #23, #25 targets #24. Clean archives passed 36, 41 and 49 tests respectively. No checks registered. Retarget the next PR to main after each merge and verify its tree.
