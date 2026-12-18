# Single build with subpaths (ROADMAP section 5)
Branch: feat/playground-single-build from main d04fe73.

## Specs
S1. "Subido las 3 PRs, vamos con el punto 5". ROADMAP section 5:
  - "Configurar las rutas base de Vite, Angular y Next.js. Reunir los builds en `dist/`, con `index.html` en la raíz y `sequence/` compartido."
  - "Servir el resultado localmente y comprobar cada enlace, acceso directo y recarga. Verificar que scripts, estilos, manifiesto y frames responden sin errores ni cruces entre aplicaciones."
  - "Comprobar las mismas rutas en una preview de Vercel. Si alguna integración requiere servidor, evaluar un despliegue separado con rewrite antes de recurrir a subdominios visibles." (out of this feature: needs the Vercel project, section 7)
S2. Serving decision: "npm run preview sirve el sitio en :8000 (recomendado)" — "npm run build genera el sitio completo en dist/site y preview lo sirve en un solo puerto con subrutas, como en Vercel. npm run dev sigue con un puerto por demo para desarrollar."
S3. Parent technical decisions: each framework gets its base path at build time (Vite --base, Angular --base-href, Next basePath with static export), without changing the demo pages; one shared /sequence at the site root; the site home links to /html/, /react/, /next/, /angular/, /vue/ while the dev home keeps the port links; "Back to all integrations" (href="/") returns to the home in the site.

## Tasks
T1 [done] S1–S3 | Build dist/site with base paths and serve it from npm run preview on :8000 | worker | this commit
T2 [done] S1 | Browser check of links, direct access, reload and requests; docs | parent | this commit

## Log
L1. Subido las 3 PRs, vamos con el punto 5
L2. npm run preview sirve el sitio en :8000 (recomendado)
L3. T1 (worker): RED 22/32 → GREEN 34/34; npm test 98/98. Decisions accepted by the parent: Next static export turns off cacheComponents/partialPrefetching only when PLAYGROUND_BASE_PATH is set (export mode rejects PPR); the assembled HTML demo rewrites its two root asset URLs to /html/; build removes the old dist/site first.
L4. T2 browser check (preview, clean copy): html, react, next, angular ok; Vue requested /vue/sequence/desktop/poster.webp (404) because @vitejs/plugin-vue rewrote the absolute poster URLs with --base. Fixed with transformAssetUrls.includeAbsolute: false in demos/vue/vite.config.ts (inert in dev). Recheck: all five direct access, reload, back link and home card work; poster, canvas and 235 frames each; 0 foreign requests; no 4xx/5xx.
