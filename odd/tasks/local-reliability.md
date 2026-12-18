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
T3 [done] S3 | Local generation using the published CLI | parent + verifier | dadbda9

## Log
L1. Pues dale
L2. Accepted recommendation: “cerrar primero los avisos de revisión y después abordar la generación automática de frames”.
L3. Continuamos con las tareas pendientes de la ultima sesion
L4. T2: 56 tests passed, 13 independent server tests passed on macOS, Windows untested. Review approved; follow up PID parsing, stuck descendants and grace period assertions separately.
L5. T3: feat/playground-frame-generation. Local video decoded successfully with FFmpeg.
L6. T3 dadbda9: 64 tests passed; independent verifier passed; real run generated 235 frames x4 variants plus posters and setup shared them across 5 demos. Review review-6ceb3d2fef4a87aa approved on retry (first risk run refused by reviewer model). Slice boundary: 0b9fa5c (T1+T2) | dadbda9 (T3).
L7. Follow-ups (advisory, not done): SIGINT sent only to the frames PID is swallowed (R3-001/R4-001); unbounded wait in interruption test (R3-002); stale dist/.frames-* after SIGKILL (R3-003/R4-002); symlinked hero.mp4 reported as missing (R3-005). sharp <0.35.5 pending a compatible @scrollframe/cli.
