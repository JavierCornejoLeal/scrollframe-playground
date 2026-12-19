# Browser smoke check
Branch: feat/playground-smoke from dcd4f67.

## Specs
S1. “Punto 6: automatizar las pruebas (recomendado)” — “Comprobar las cinco demos en el navegador con un comando y reutilizar la prueba en CI y Vercel.”
S2. ROADMAP.md:270: “Añadir una comprobación de humo que abra las cinco demos en un navegador y verifique que cargan sin errores, muestran el póster y la secuencia avanza al hacer scroll. Ejecutarla al probar una release nueva.”

## Tasks
T1 [done] S1–S2 | Browser smoke command and release instructions | worker + verifier | d35c5cd + 31f0b51

## Log
L1. Seguimos desde la ultima sesion
L2. Punto 6: automatizar las pruebas (recomendado)
L3. Risk: item 5 (Playwright development dependency). Local preview and optional deployed URL; no publishing.
L4. Slice dcd4f67..31f0b51: high / high_risk, review-b68418403b2f6e79 approved after R3-001–003. RED then GREEN 9/9 browser, 98/98 Node, 5/5 real demos. Independent verification blocked: isolated HOME lacks Chromium (4/8 on d35c5cd); setup retry exhausted. Requires human request for new check with PLAYWRIGHT_BROWSERS_PATH pointing to installed cache. No push.
L5. Sí, verificar con Chromium local
L6. Independent verification 31f0b51 with cached Chromium: S1 and S2 met; npm run smoke default port 8000 passed 5/5, browser fixtures passed 9/9. Server stopped. No deployment.
