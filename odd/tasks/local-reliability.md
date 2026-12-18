# Local command reliability and frame generation
Base: main fb2a51d. First branch: fix/playground-local-reliability.
Scope: local demos only; no publishing or changing original checkouts.

## Specs
S1. “cerrar primero los avisos de revisión” — setup ownership, readiness, installation order, interruption recovery and supported platforms.
S2. “cerrar primero los avisos de revisión” — preflight, sibling shutdown, interruption, stuck processes and platform diagnostics.
S3. “después abordar la generación automática de frames” — “Generar automáticamente la secuencia desde `hero.mp4` con Scrollframe CLI y FFmpeg.”

## Tasks
T1 [done] S1 | Setup readiness and recovery | parent | 75cfa3e; 52 local tests passed
T2 [done] S2 | Server lifecycle and regression checks | parent + verifier | 0b9fa5c
T3 [in_progress] S3 | Local generation using the published CLI | parent + verifier | pending

## Log
L1. Pues dale
L2. Accepted recommendation: “cerrar primero los avisos de revisión y después abordar la generación automática de frames”.
L3. Continuamos con las tareas pendientes de la ultima sesion
L4. T2: 56 tests passed, 13 independent server tests passed on macOS, Windows untested. Review approved; follow up PID parsing, stuck descendants and grace period assertions separately.
L5. T3: feat/playground-frame-generation. Local video decoded successfully with FFmpeg.
