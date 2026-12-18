# Testbench focus: ROADMAP, sample video, home page, release command
Branch: feat/playground-comparable-demos (continues after 9e4b8a7 and README 1f1ab3c).

## Specs
S1. User intent (verbatim): "La idea es un banco de pruebas donde sea lo mas sencillo posible para la persona poder proba r la herramienta, es decir que simplemente haga como lo que haria una persona para desarrollar con dicha herramienta" / "Y coja se desplieguen en todos los frameworks y tenerlos tanto localmente como en un futuro en paginas desplegadas en vercel por asi decirlo" / "aqui no buscamos optimizar lo que vendria siendo el scrollframe o meterle mas o menos SEo, buscamos un banco de pruebas, la optimizacion SEO y demas de los frames van ligados exclusivamente con scrollframe en ese repositorio" / "Este es el banco para comprobar las ultimas actaulizaciones releases de scrollframe para poder darle feedback directo a el repositorio de scrollframe y poder trabajar comodamente"
S2. README: "necesitariamos crear ya un README sencillito para explicar como levantar directamente todos los servicios de una para hacer la comprobacion y que enlaces te generarian, aparte del enlace padre que hace de conexion entre todos los frameworks por asi decirlo" — "COn datos y demas".
S3. ROADMAP: "Sí, reorientarlo (recomendado)", corrected by L6: "sigo queriendo realmente metricas y demas, pero lo pondria mas como para mas adelante, al final lo que busco es simplemente un banco de pruebas, donde podamos probar todas las actualizaciones de scrollframe en vivo por asi decirlo tanto en local como en despliegue por asi decirlo, por eso tenemos que tenerlo en cuenta tambien pero mas adelante". Objective = testbench first; SEO, performance and visual metrics kept as a later phase, not removed.
S4. Video: "Vídeo corto de ejemplo en Git (recomendado)" — "Recortar y comprimir hero.mp4 a unos pocos MB y versionarlo, para que clonar y ejecutar funcione sin pasos extra."
S5. Order: "Ambos, en ese orden (recomendado)" — "Primero la portada y después el comando de release; con eso el banco de pruebas queda completo en local."
  - Home: "El «enlace padre»: una portada con las cinco demos, que funcione en local con un solo comando."
  - Release: "Por ejemplo npm run use-scrollframe 0.6.0: actualiza las cinco demos a esa versión y deja listas las pruebas."

S6. Home design: "Portada en :8000 con enlaces a los puertos (recomendado)" — "npm run dev también levanta http://127.0.0.1:8000 con los cinco iconos, sus enlaces y la versión de Scrollframe de cada demo. El enlace de vuelta de las demos sigue apuntando a / y se arregla con el build único (punto 5)."

S7. use-scrollframe design (parent's technical decisions, reported to the user):
  - Usage: npm run use-scrollframe <version|latest>. Updates the Scrollframe runtime packages each demo already uses (@scrollframe/core and @scrollframe/react or @scrollframe/element) in demos/*/package.json, exact versions, and refreshes each demo's package-lock.json. @scrollframe/cli (root, versioned separately) is not changed.
  - Before writing anything, resolve the version on npm for every package involved ("latest" resolves per package to its dist-tag latest); if any package lacks that version, fail and change nothing.
  - Leave it ready to test: if dist/sequence/manifest.json exists, rebuild dist/shared (clean when it carries the setup marker, then setup) so the home page shows the new version; otherwise print the next steps (npm run frames, npm run setup). Then npm run dev.
  - Risk: item 5 (dependencies and lockfiles).

## Tasks
T0 [done] S2 | README with real commands, URLs and requirements | parent | 1f1ab3c
T1 [done] S1, S3 | Realign ROADMAP objective and sections | parent | this commit
T2 [done] S4 | Versioned sample video; frames and setup work from a fresh clone | parent | this commit
T3 [done] S5–S6 | Local home page linking the five demos, started with npm run dev | worker + parent | this commit
T4 [done] S5, S7 | npm run use-scrollframe <version> for the five demos | worker + verifier + parent | this commit

## Log
L1. No se muy bien que estamos haciendo en este repositorio … (full message quoted in S1 and S2)
L2. Assessment given: on track = npm-published packages, root commands, frames with the CLI, comparable demos, feedback doc. Drift = ROADMAP objective "detectar regresiones de SEO, calidad visual y rendimiento" and sections 6–7; hand-added poster markup in Angular/Vue. Gaps = video not in Git, no home page, no release command.
L3. Answers: Sí, reorientarlo (recomendado); Vídeo corto de ejemplo en Git (recomendado); Ambos, en ese orden (recomendado).
L4. README fix before commit: npm ci --ignore-scripts does not download ffmpeg-static, so FFmpeg on PATH or FFMPEG_PATH is a stated requirement.
L5. T1: objective and out-of-scope rewritten; sections 6 (visual tests) and 7 (SEO/performance) replaced by one smoke check; home page and use-scrollframe tasks added to section 4; hero.mp4 item now the versioned sample video; closing criterion is local-first.
L6. A ver, sigo queriendo realmente metricas y demas, pero lo pondria mas como para mas adelante, al final lo que busco es simplemente un banco de pruebas, donde podamos probar todas las actualizaciones de scrollframe en vivo por asi decirlo tanto en local como en despliegue por asi decirlo, por eso tenemos que tenerlo en cuenta tambien pero mas adelante
L7. T1 reopened and fixed: the removed sections 6–7 restored verbatim as section 8 "Más adelante: métricas y pruebas visuales"; out-of-scope line rewritten as priority.
L8. T2: media/sample.mp4 = hero.mp4 4K re-encoded H.264 CRF 32, no audio, 4.3 MB (CRF 28: 8.3 MB; 1440p CRF 26: 4.9 MB but changes mobile variant size). frames uses hero.mp4 if present, else the sample; setup defaults to dist/sequence. RED 5 new/changed tests, GREEN 18/18. Fresh copy without hero.mp4: README flow works, frames 61 s, 235 frames per variant, same four sizes, npm test 72/72.
L9. Portada en :8000 con enlaces a los puertos (recomendado)
L10. T3: home/ source (static, no JS, Simple Icons CC0), generated by setup into dist/shared/home with each demo's exact Scrollframe version, served on :8000 by dev and preview as a sixth process. RED 18/25 → GREEN 26/26; npm test 78/78. Browser (dev, clean copy): six servers 200; five links with versions; 0 scripts; only icons requested; mobile 2-column grid; visible focus; React link opens the demo. Minor: @scrollframe/element text is tight inside the card.
L11. T4 design decided by the parent (S7) and announced; T3 committed as 95d5418.
L12. T4: RED 11/11 (missing script) → GREEN 11/11; npm test 90/90. Native review review-f4507c390354b921 approved after a 429 on the first run; advisories R3-1/R4-1 (mid-run npm failure leaves demos on mixed releases; only the failing demo is restored), R3-2 (fake npm never writes lockfiles), R4-2 (non-atomic manifest write) left as follow-up.
L13. Verifier (one quota-recovery attempt): usage errors leave all 12 manifests/lockfiles identical; could not reach npm. Parent real-npm check on an isolated export: 0.5.0 leaves all files byte-identical; 9.9.9 exits 1 with no changes; latest moves only @scrollframe entries (core 0.5.0 → 0.5.2, react/element stay 0.5.0) with registry URLs and sha512, no unrelated lockfile changes, root CLI untouched; npm ci --ignore-scripts passes in react and html.
L14. Si, arreglalo y despues publicamos
L15. Fix for R3-1/R4-1/R4-2/R3-2: any npm or write failure restores every demo touched so far (all-or-nothing, message "…de todas las demos. No se cambió nada."); manifests and lockfiles written atomically (temp file + rename); summary printed only after all five succeed; fake npm now rewrites each lockfile before failing. RED: rollback test failed (html/react left updated) → GREEN 11/11, npm test 90/90. Real npm on an isolated export: 0.5.0 no changes; injected npm failure in next restores all ten files byte for byte; latest updates only Scrollframe entries; no temp files left.
