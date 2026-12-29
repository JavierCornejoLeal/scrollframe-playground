# Complete playground
feat/complete-playground from main 74a182d • single PR, no merge of this PR

## Specs
S1. «Sí, abrir una PR completa contra main (recomendado)» — «Casa, cerveza, hamburguesa y selectores juntos en una preview. Es una PR grande, pero evita otra cadena de ramas. Sin fusionarla.»
S2. «Actualizar y publicar si pasan las pruebas» — «Preparar una PR automática, validar compilación y navegación, y habilitar la integración automática si las reglas de GitHub lo permiten. Si falla, avisar sin publicar.»
S3. «Autorizar que Actions cree PR en el repositorio» — «Cambiar el ajuste conjunto “crear y aprobar PR”. El flujo usará solo creación, nunca autoaprobación. Fusionará únicamente actualizaciones verificadas de Scrollframe y lanzará el despliegue.»

## Tasks
T1 S1 | parent | b26ce54 done | integrate prior product and switcher commits with 0.9.0
T2 S2 | worker | 6f10e61 + c8bd040 + a9300ac done | stable npm release preparation and validation
T3 S2 S3 | worker | blocked (not included in this PR) | scheduled tested update workflow and deployment
T4 S1 | parent | a9300ac preview candidate | verification, single PR and preview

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
