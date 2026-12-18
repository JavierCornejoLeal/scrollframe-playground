# Local command reliability and frame generation
Base: main fb2a51d. First branch: fix/playground-local-reliability.
Scope: local demos only; no publishing or changing original checkouts.

## Specs
S1. “cerrar primero los avisos de revisión” — setup ownership, readiness, installation order, interruption recovery and supported platforms.
S2. “cerrar primero los avisos de revisión” — preflight, sibling shutdown, interruption, stuck processes and platform diagnostics.
S3. “después abordar la generación automática de frames” — “Generar automáticamente la secuencia desde `hero.mp4` con Scrollframe CLI y FFmpeg.”
S4. “Todo el plan (recomendado)” — “Arreglar Ctrl+C, dejar la nota de feedback para Scrollframe en el playground y publicar las dos PRs en cadena, sin fusionar.”
S5. Same choice — publish servers (75cfa3e, 0b9fa5c) against main and frames on top, without merging.

## Tasks
T1 [done] S1 | Setup readiness and recovery | parent | 75cfa3e; 52 local tests passed
T2 [done] S2 | Server lifecycle and regression checks | parent + verifier | 0b9fa5c
T3 [done] S3 | Local generation using the published CLI | parent + verifier | dadbda9
T4 [done] S4 | Forward SIGINT in frames, bound the interruption test, record CLI feedback | parent | 7a7a568
T5 [done] S5 | Publish two chained PRs without merging | parent | #27 0b9fa5c, #28 on #27

## Log
L1. Pues dale
L2. Accepted recommendation: “cerrar primero los avisos de revisión y después abordar la generación automática de frames”.
L3. Continuamos con las tareas pendientes de la ultima sesion
L4. T2: 56 tests passed, 13 independent server tests passed on macOS, Windows untested. Review approved; follow up PID parsing, stuck descendants and grace period assertions separately.
L5. T3: feat/playground-frame-generation. Local video decoded successfully with FFmpeg.
L6. T3 dadbda9: 64 tests passed; independent verifier passed; real run generated 235 frames x4 variants plus posters and setup shared them across 5 demos. Review review-6ceb3d2fef4a87aa approved on retry (first risk run refused by reviewer model). Slice boundary: 0b9fa5c (T1+T2) | dadbda9 (T3).
L7. Follow-ups (advisory, not done): SIGINT sent only to the frames PID is swallowed (R3-001/R4-001); unbounded wait in interruption test (R3-002); stale dist/.frames-* after SIGKILL (R3-003/R4-002); symlinked hero.mp4 reported as missing (R3-005). sharp <0.35.5 pending a compatible @scrollframe/cli.
L8. Que recomendarias tu hacer, mi idea mas que nada es aqui simplemente centrarme en hacer como tipo el playground mas que mejorar rendimiento en si del scrollframe, lo que si podemos hacer es transmitirle al scrollframe lo que falla para que lo tenga en cuenta, pasa que claro en el repo de scrollframe estoy trabajando y me preocupa digamoslo de alguna manrea molestarlo
L9. Todo el plan (recomendado)
L10. T4: RED reproduced (SIGINT to the frames PID only exited 0 and published). GREEN 9/9 frames tests, 65/65 suite. Real CLI with hero.mp4: SIGINT to group and to PID only both exit 1 with empty dist. Feedback stays in docs/scrollframe-feedback.md; the Scrollframe repo is not touched.
L11. Slice boundary for publishing: servers PR = 75cfa3e..0b9fa5c (fix/playground-local-reliability → main); frames PR = dadbda9..HEAD (feat/playground-frame-generation → fix/playground-local-reliability). Native assess of fb2a51d..7a7a568: medium, review not due.
L12. Published, unmerged: #27 fix/playground-local-reliability → main (0b9fa5c); #28 feat/playground-frame-generation → #27. No GitHub checks registered. Independent #26 (dependency patches) also open. After merging #27, retarget #28 to main and verify its tree.
