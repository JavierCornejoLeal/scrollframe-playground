# Comparable demos
Branch: feat/playground-comparable-demos from main 614db18. ROADMAP section 3.
Shared check: scripts/comparable-demos.test.mjs (RED observed on all five before changes).

## Specs
S1. "3. Demos comparables (recomendado)" — "Inventariar las diferencias entre las cinco demos (contenido, posición, scroll y calidad) y proponer cómo igualarlas antes de tocar código." ROADMAP: "Igualar el contenido, la posición de la secuencia, la longitud de scroll y la configuración de calidad. Mantener el renderizado propio de cada framework." and "Sustituir los textos de ejemplo por una descripción real de la escena. Dar a cada página un título y una descripción que identifiquen la integración."
S2. Language of visible texts: "Inglés".
S3. Structure: "Hero primero y texto después (recomendado)" — "La secuencia ocupa la pantalla inicial; debajo, un H1 con el nombre de la integración, una frase y un enlace al selector."
S4. Alt text: "Sí, este texto" — «Lago en calma que refleja montañas verdes y nubes, con palmeras y una pequeña casa en la orilla; la cámara avanza hasta quedar enmarcada por ramas.» In English (S2): "A calm lake reflecting green mountains and clouds, with palm trees and a small house on the shore; the camera moves forward until it is framed by branches."
S5. Agreed copy per integration (name, package): HTML/@scrollframe/element, React/@scrollframe/react, Next.js/@scrollframe/react, Angular/@scrollframe/element, Vue/@scrollframe/element.
  - Document title and H1: "Scrollframe · <name>"
  - Meta description: "Scrollframe scroll sequence in <name>, rendered with <package>."
  - Sentence: "This page renders the shared Scrollframe sequence with <package>."
  - Link: "Back to all integrations" with href="/".
S6. Technical decisions accepted with the proposal: remove the framework template pages and their styles; same minimal reset in all five (white background, system-ui, full-width hero, no boxes); scroll length only from manifest.json (no explicit 630vh); Angular and Vue ship the poster in the initial HTML like the HTML demo when the element supports it; keep each framework's own rendering.

## Tasks
T1 [done] S1–S6 | Element demos: html, angular, vue | worker A | this commit
T2 [done] S1–S6 | React demos: react, next | worker B | this commit
T3 [done] S1–S6 | Integrate, build all five, visual check, ROADMAP | parent | this commit

## Log
L1. Perfecto, pues continuemos
L2. 3. Demos comparables (recomendado)
L3. Inventory: templates remain in next/angular/vue; titles react, vue, Angular, Create Next App, "scrollframe test: plain HTML"; all alt "Describe the scene…"; wrappers 1126px (react, vue), flex body (next), :host 100dvh (angular); poster in initial HTML only in html; effective scroll length 630vh everywhere (manifest default; @scrollframe/react 0.5.0: scrollLength ?? manifest.scrollLength ?? "300vh"; ships "use client", no CSS file; element needs its CSS).
L4. Answers: Inglés; Hero primero y texto después (recomendado); Sí, este texto.
L5. Workers could not delete files; parent removed the Next and Vue template files (page.module.css, next.svg, vercel.svg, HelloWorld.vue, Vue assets, icons.svg) after checking nothing referenced them. @scrollframe/element 0.5.0 adopts a pre-rendered [data-sf-stage] poster, so Angular and Vue ship it too (in the client render: they are not prerendered).
L6. Visual check (agent-browser, 1280x800, production builds) found React/Next inset 24px: @scrollframe/react renders its own <section>, so "main > section" padded the hero. Fixed with one identical reset in all five and a .page-text class; the shared test now requires that class and forbids styling every <section>. Recheck: all five identical (stage x=0 width 1280, padding 48/24/64px, h1 32px, system-ui, white, link #111, scrollHeight 5270).
L7. Checks: npm test 70/70; setup + build of all five in a clean copy; ng test 2/2; native assess medium, review not due.
L8. Known gap: if serve.mjs itself is SIGKILLed, its detached server groups keep running (job_stop left them; closed by hand).
