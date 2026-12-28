# Video and framework navigation
feat/video-framework-switcher from 682807a (complete preview) • local commits • npm test + browser checks

## Specs
S1. «Cmabiaria varias cosas, porque no parece muy facil de usar como tal arreglalo que sea mas sencillo para poder pasar entre frameworks y videos que sea sencillo»
S2. «Elegir vídeo y framework por separado (recomendado)» — «Podés ver la casa en React, pasar a Vue sin perder el vídeo y después elegir la hamburguesa. Dos selectores compactos, sin volver a la portada.»

## Tasks
T1 S2 | worker + verifier | 1f19564 (independent check blocked) | render selected video in each integration
T2 S1 S2 | worker + verifier | 4a9b918 done | compact navigation and links
T3 S1 S2 | parent | 7227600 done | browser acceptance, documentation and roadmap

## Log
L1. Cmabiaria varias cosas, porque no parece muy facil de usar como tal arreglalo que sea mas sencillo para poder pasar entre frameworks y videos que sea sencillo
L2. Elegir vídeo y framework por separado (recomendado)
L3. Continua
L4. PR #45 head b55484b only has media. Use origin/feat/product-home at 682807a, tree identical to the full #48 preview. No merge or publication.
L5. First slice 682807a..1f19564 (326 changed lines). Build, 20 Chromium loads and React/Next 404 recovery passed. Native approved; independent verifier blocked by home/index.html drift from parallel T2.
L6. Second slice 1f19564..4a9b918 (313 changed lines). Independent T2 PASS 31/31 on both revisions + 8/8; native approved. Chromium, Firefox and WebKit at 320 and 1280 passed the requested flow. Parent T1 isolated archive checks passed, not independent evidence.
L7. Third slice 4a9b918..7227600 (115 changed lines). Fixed WebKit 22–23px select height. Build, 20/20 preview and dev, 3 desktop/mobile browser engines, 8/8 routes, reduced motion and 14/14 smoke fixtures passed. Port 8000 occupied during concurrent preview skipped six tests; standalone npm test 176/176, no skips. Differential use-scrollframe output unchanged. No publication or physical device test.
