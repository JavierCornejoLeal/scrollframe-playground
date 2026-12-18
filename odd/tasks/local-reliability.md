# Local command reliability and frame generation
Base: main fb2a51d. First branch: fix/playground-local-reliability.
Scope: local demos only; no publishing or changing original checkouts.

## Specs
S1. “cerrar primero los avisos de revisión” — setup ownership, readiness, installation order, interruption recovery and supported platforms.
S2. “cerrar primero los avisos de revisión” — preflight, sibling shutdown, interruption, stuck processes and platform diagnostics.
S3. “después abordar la generación automática de frames” — “Generar automáticamente la secuencia desde `hero.mp4` con Scrollframe CLI y FFmpeg.”

## Tasks
T1 [done] S1 | Setup readiness and recovery | parent | 75cfa3e; 52 local tests passed
T2 [in_progress] S2 | Server lifecycle and regression checks | parent + verifier | pending
T3 [pending] S3 | Local generation using the published CLI | parent + verifier | pending

## Log
L1. Pues dale
L2. Accepted recommendation: “cerrar primero los avisos de revisión y después abordar la generación automática de frames”.
