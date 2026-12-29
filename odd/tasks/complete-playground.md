# Complete playground
feat/complete-playground from main 74a182d • single PR, no merge of this PR

## Specs
S1. «Sí, abrir una PR completa contra main (recomendado)» — «Casa, cerveza, hamburguesa y selectores juntos en una preview. Es una PR grande, pero evita otra cadena de ramas. Sin fusionarla.»
S2. «Actualizar y publicar si pasan las pruebas» — «Preparar una PR automática, validar compilación y navegación, y habilitar la integración automática si las reglas de GitHub lo permiten. Si falla, avisar sin publicar.»
S3. «Autorizar que Actions cree PR en el repositorio» — «Cambiar el ajuste conjunto “crear y aprobar PR”. El flujo usará solo creación, nunca autoaprobación. Fusionará únicamente actualizaciones verificadas de Scrollframe y lanzará el despliegue.»
S4. «Sí, con excepción solo para administradores» — «Vos podés seguir haciendo merges como administrador. Actions y los demás colaboradores necesitarán squash o rebase fuera de main. El bot usará exclusivamente merge commit.»
S5. «Sí, ramas de un solo uso (recomendado)» — «Solo en bot/scrollframe-update-*, sustituir el historial lineal por una regla que permite crear la rama pero prohíbe actualizarla salvo a administradores. Así el bot no puede fusionar ahí ni sobrescribir commits.»

## Tasks
T1 S1 | parent | b26ce54 done | integrate prior product and switcher commits with 0.9.0
T2 S2 | worker | 6f10e61 + c8bd040 + a9300ac done | stable npm release preparation and validation
T3 S2 S3 S4 S5 | parent | 6ab4585, single-use fix in progress | scheduled tested update workflow and deployment
T4 S1 S2 S3 | parent | PR #50 a5076f3 done | verification, single PR and preview

## Log
L1. Pero una cosa esta solamente en la Preview no??

Aparte que no aparece lo que hicimos en el traspaso que te comente, con luego las ideas que te dije sigue siendo el mismo playground de siempre solo que con la supuesta nueva version

aparte la idea que siempre se actualize con lo de scrollframe para no tener que estar haciendo el moñas
L2. Sí, abrir una PR completa contra main (recomendado)
L3. Actualizar y publicar si pasan las pruebas
L4. Autorizar que Actions cree PR en el repositorio
L5. Actions creation enabled; default permissions read unchanged. No native auto-merge or main protection. #49 merged, #45 closed.
L6. Merge slice 6602edc..b26ce54: seven projects at 0.9.0. Independent and native reviews passed. Build, 20 combinations and desktop/mobile navigation passed on three engines. Production #49 now serves 0.9.0.
L7. Updater CLI slice: 14/14 tests, native correction for unsupported arguments approved. Live npm advanced CLI alone to 0.10.0. Independent preparation for 6f10e61 blocked by live manifest drift. Stable script CI smoke passed after avoiding concurrent script editing.
L8. User: «sigue». «Sí, proteger main y automatizar (recomendado)». GitHub main ruleset 30780399 enabled (strict, GitHub Actions 15368, no bypass). T2 real 0.10.0 CLI-only change and clean-clone unchanged passed; isolated verifier confirmed 5/5 updater cases. T3 d364146 protected merge does not bind PR destination; terminal native review-821898548af4107f. Do not publish automation. T4 publish only the tested playground at a9300ac.
L9. PR #50 feat/playground-products a5076f3 against main (worktree ../scrollframe-products-pr); 192/192 tests, setup, build, 8/8 smoke, matrix, navigation on three engines passed locally. No auto-merge workflow in the PR. GitHub Actions run in progress.
L10. GitHub run 52491014489 passed demos (17m24s) and deployment smoke (2m19s). PR #50 OPEN / CLEAN. https://scrollframe-playground-fwd39751i-javier-cornejo.vercel.app No merge.
L11. Direct preview: Chromium and Firefox navigation incl. mouse passed at 320/1280. WebKit touch and keyboard passed both sizes. WebKit local mouse offsets reproduced on about:blank too, not counted as a pass. Ubuntu CI passed WebKit. Physical device pending.
L12. «Pues sigamos con eso que estaria bien solucionarlo sinceramente». «Sí, con excepción solo para administradores». Ruleset 30796980 active outside main; main still uses 30780399.
L13. New candidate: validate server-side linear history guard and exact merge method, not another PR lookup.
L14. d364146..20b2ffb: native approval review-25c7eff800a73b25; 215/215, ShellCheck, independent 23/23 + seven guard cases. Public and admin read-only GitHub data accepted. No live merge or dispatch. Keep PR #50 unmerged.
L15. «Incluirla en la PR #50 (recomendado)». GitHub now reports #50 merged at e321049 (identical tree to a5076f3). User: «Sí, abrir una PR independiente sin fusionarla».
L16. Standalone slice e321049..6ab4585 PR #51, 215/215, 30/30 independent, CI 52536310658 passed. GitHub caught inherited #50 merge when creating branch.
L17. «Sí, ramas de un solo uso (recomendado)».
