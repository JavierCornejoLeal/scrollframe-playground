# Periodic Scrollframe main detection
Branch feat/scrollframe-watch from 1d1c488. Separate from the pending manual preview review.

## Specs
S1. “Detectar nuevos commits de Scrollframe (recomendado)” — “Preparar la detección periódica de cambios en main. La conexión con las previews queda pendiente hasta validar el flujo manual.”

## Tasks
T1 [done] S1 | Periodic head comparison and Actions summary, tests and docs | worker | implementation commit
T2 [in progress] S1 | Verify offline, including unchanged stable workflow | parent + verifier | pending

## Log
L1. Bueno sigamos con lo siguiente
L2. Detectar nuevos commits de Scrollframe (recomendado)
L3. Technical scope: scheduled check every six hours and manual dispatch, only main of the playground. Compare the full current SHA of public JavierCornejoLeal/scrollframe main to the previous successful observation. First observation establishes a baseline. No deployments, preview dispatch, writes upstream, or repository state commits by Actions. Risk: item 5 (new CI workflow).
L4. T1 RED 9 failures before implementation, GREEN 9/9 plus 14 stable CI tests. npm test passed 148/148. Public ls-remote returned c68087a7338b4294c3092623da0e596d6cef5f11. No hosted run.
