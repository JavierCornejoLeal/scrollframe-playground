# Product examples
feat/product-examples from f26975e • local work units only • npm test, build, smoke, pages

## Specs
S0. «Seguí el traspaso completo» — «Integrar casa, cerveza y hamburguesa, adaptar la portada, el build y la CI, y validar en local. Sin publicar ni borrar el original.»
**Objetivo:** que la portada muestre primero tres páginas de ejemplo (casa, cerveza y hamburguesa) y, debajo, las cinco demos por framework, que no cambian.

El código ya está hecho y probado en esta carpeta. Falta integrarlo en el playground.

## Decisiones del dueño

| Decisión | Motivo |
| --- | --- |
| Los ejemplos viven en el playground, sin repositorio propio | Una sola web que mantener. Quedan tres repositorios: librería, playground y, más adelante, la biblioteca |
| Las cinco demos siguen iguales, sin textos ni adornos | Sirven para comprobar cada framework |
| Los ejemplos no se repiten por framework | Serían 15 páginas que mantener y no comprueban nada nuevo |
| El roadmap de la web se lleva desde el playground | Lo pidió el dueño |
| La biblioteca con toda la explicación será otro repositorio | Lo creará él más adelante; no empezarla aquí |
| Videos lentos, nítidos y de productos que alguien pondría en su web | Rechazó un corredor (salía borroso al parar el scroll) y un bosque («mal grabado») |

Falta su visto bueno para publicar: **no desplegar a producción sin preguntarle**.


S1. Traer los archivos

Desde la raíz del playground, en una rama nueva creada desde `origin/main`:

```sh
SRC=~/Desktop/Proyectos/scrollframe-examples
mkdir examples
git -C "$SRC" archive HEAD | tar -x -C examples
rm examples/TRASPASO.md
cp -R "$SRC/public" "$SRC/.media" examples/   # evita regenerar los fotogramas en este Mac
npm ci --prefix examples --ignore-scripts
```

El `.gitignore` incluido ya excluye lo generado. Con `--ignore-scripts` no se descarga el FFmpeg incluido: se usa `FFMPEG_PATH` o el del sistema, que el playground ya exige.

S2. Sumarlos al sitio

- En `npm run build`, ejecutar `node examples/scripts/build.mjs` y copiar `examples/public` a `dist/site/examples` dentro de `writeSite()` (`scripts/site.mjs`).
- Si faltan los fotogramas, que falle con un mensaje claro. `build.mjs` ya lo hace.
- Todas las direcciones empiezan por `/examples`. Para cambiarlo: `ROOT_PATH=/otra-ruta`.
- Las páginas enlazan a `/#frameworks`, así que la portada necesita ese `id`.
- Para que las vistas previas de los enlaces funcionen, compilar con `SITE_URL=https://scrollframe-playground.vercel.app`.

S3. Cambiar la portada

En `home/index.html`, poner los ejemplos antes de las cinco tarjetas y dar `id="frameworks"` a la sección que las contiene:

```html
<section class="examples">
  <h1>Show the product while people scroll.</h1>
  <ul>
    <li><a class="example" href="/examples/house/"><img src="/examples/house/card.webp" alt="" width="1200" height="900"><span>A house tour</span></a></li>
    <li><a class="example" href="/examples/beer/"><img src="/examples/beer/card.webp" alt="" width="1200" height="900"><span>A drink being poured</span></a></li>
    <li><a class="example" href="/examples/burger/"><img src="/examples/burger/card.webp" alt="" width="1200" height="900"><span>A product that turns</span></a></li>
  </ul>
</section>
```

Cuidado con esto:

- **No usar la clase `card` en los ejemplos.** `scripts/home.mjs` la busca para reescribir los enlaces de las cinco demos.
- El CSS actual centra todo en una pantalla y aplica una rejilla de cinco columnas a cualquier `ul`. Hay que limitarlo a la sección de frameworks.
- Al dar `width` y `height` a las imágenes, poner también `height: auto` en CSS o salen estiradas.
- En `npm run dev` la portada está en el puerto 8000 y los ejemplos en el 4192. Hacer como con las demos: enlace al puerto en desarrollo y a la subruta en el sitio compilado, y sumar ese servidor a `scripts/serve.mjs`.

S4. «Conservar calidad y validar primero en local» — «No tocar las cinco demos. Medir el sitio completo y dejar pendiente una preview autorizada para confirmar cómo aplica el límite a --prebuilt.» Supersedes any reduction for release below.

Resolver el peso antes de publicar

**Es el riesgo principal.** Los ejemplos pesan 176 MB y [Vercel limita a 100 MB las subidas por CLI en el plan Hobby](https://vercel.com/docs/limits#static-file-uploads) (1 GB en Pro). No comprobé qué plan tiene la cuenta ni si el límite se aplica igual a `--prebuilt`, que es como publica el playground.

1. Mirar el plan de la cuenta y cuánto pesa hoy `dist/site`.
2. Si no entra, regenerar con `SKIP_LARGE=1 npm run media --prefix examples`: quita los tamaños de 2560 px y baja a unos 128 MB.
3. Si sigue sin entrar, bajar en `scripts/media.sh` el número de fotogramas y la calidad de casa y hamburguesa, que son las más pesadas, y volver a mirar cómo se ven.

S5. Integración continua

- Generar los tres ejemplos tardó unos 6 minutos en el Mac del dueño. En GitHub Actions será más lento y el trabajo tiene un límite de 30 minutos.
- Guardar `examples/public` en caché con una clave que dependa de `examples/scripts/media.sh` y `examples/package-lock.json`. Las páginas se compilan siempre.
- Los videos se descargan de Pexels. Si Actions recibe un error 403, guardar en el repositorio una copia reducida de cada video, como ya se hace con `media/sample.mp4`.

S6. Comprobar

```sh
npm --prefix examples run dev     # en una terminal
npm --prefix examples test        # en otra
node examples/test/pages.mjs http://127.0.0.1:8000   # contra npm run preview
```

La prueba exige, en cinco puntos del scroll por página: como mucho un texto visible y entero en pantalla, sin desbordes ni peticiones fallidas, y todos los textos visibles con movimiento reducido.

Conviene añadir estas rutas a `npm run smoke` y revisar que las cinco demos siguen pasando.

S7. Actualizar el roadmap del playground

Hay dos puntos de «4. Crear el selector» que cambian con esta decisión:

- «Mostrar únicamente los cinco iconos […] sin cabecera, pie ni desplazamiento» ya no vale: la portada muestra primero los ejemplos.
- «Comprobar que la portada no descarga frames» sigue valiendo: solo carga las tres imágenes `card.webp`.

Del roadmap local de Scrollframe pasan al playground estas tareas de la web:

- [ ] Crear una portada con una demostración interactiva y un ejemplo de instalación.
- [ ] Ajustar en vivo calidad, resolución, fotogramas, longitud de scroll, suavizado, encuadre y textos.
- [ ] Generar código copiable a partir de esos ajustes.
- [ ] Mantener los videos y las demos al día con cada versión relevante.

Quedan para la futura biblioteca: identidad visual, documentación, guías, comparativas, historial de versiones y videos de presentación.

## Cierre

- [ ] La portada muestra los tres ejemplos y las cinco demos, en escritorio y móvil.
- [ ] Las tres páginas pasan `test/pages.mjs` sobre `npm run preview` y sobre la preview de Vercel.
- [ ] Las cinco demos no cambian y pasan `npm run smoke`.
- [ ] El despliegue entra en el límite de la cuenta.
- [ ] Probado en un móvil real. Hasta ahora solo hay pruebas con tamaño de móvil en navegadores de escritorio.
- [ ] README y roadmap actualizados.
- [ ] Avisar al dueño para que borre `~/Desktop/Proyectos/scrollframe-examples`. No antes: es la única copia.

## Para cambiar un ejemplo

- **Textos y estilos:** `scripts/build.mjs`. Cada texto tiene un inicio y un final entre 0 y 1 (`--in` y `--out`), y el CSS los compara con `--sf-progress`, que publica Scrollframe.
- **Videos:** `scripts/media.sh`. Elegir tomas lentas y mirar varios fotogramas a tamaño completo: si uno se grabó movido, se verá borroso al parar el scroll.
- **Límite conocido:** en móvil, la cerveza llena la pantalla pero no se ve la forma del vaso.

**Videos (Pexels):** [casa](https://www.pexels.com/video/video-of-a-house-interior-7578540/), [cerveza](https://www.pexels.com/video/pouring-beer-in-a-drinking-glass-5538050/), [hamburguesa](https://www.pexels.com/video/rotating-video-shot-of-an-hamburger-8879542/). Las fuentes llevan licencia SIL OFL, que se copia junto a ellas.

## Tasks
T1 S0 S1 | parent + verifier | done 216ca88 + 79f298a | import and validate source
T2 S0 S2 S3 | worker + verifier | done e4b1d3c | build, dev and home
T3 S0 S4 S5 S6 | worker + verifier | done 4c54c3d | CI, media and checks
T5 S0 S2 | parent + verifier | done b8d3cac | isolate demo-only refresh
T4 S0 S6 S7 | parent | done docs: document product examples and local acceptance | local acceptance and docs

## Log
L1. Mientras se hace eso hagamos lode TRASPASO.md donde lo que busco
L2. Seguí el traspaso completo
L3. Original e32d1ca preserved. Standalone pages passed Chromium desktop/mobile, Firefox, WebKit and reduced motion. T1 6 independent checks, missing frame and bad selector RED/GREEN; native approval. Hobby plan, 176 MiB examples, 94 MiB shared demo sequence on disk.
L4. Conservar calidad y validar primero en local. SKIP_LARGE=1 on scratch copy still used 131 MiB on disk, shared demo sequence alone 94,019,729 bytes.
L5. T2 independent and parent checks 39/39; site built with production metadata, 271,958,702 bytes (5,613 files), examples 176,639,936 bytes. Demo sources unchanged. Native approval. Separate review slices: import + correction, build/home, CI, docs.
L6. Full suite exposed additional setup output and npm install on use-scrollframe. Preserve demo-only refresh behavior. CI unit approved, automated browser tests passed standalone.
L7. CI and refresh reviews approved. Independent 26/26 and 28/28. Local npm test 158/158; Chromium smoke fixtures 14/14; ci-smoke.sh 8/8 plus desktop, mobile, Firefox, WebKit and reduced motion. Refresh differential vs f26975e matches stdout, stderr, status and npm calls.
L8. Local scope accepted: homepage 1440/390/320 px in dev and preview, no frame downloads, keyboard/touch return, OG links and negative build check. Docs structural checks passed. Not published. Vercel --prebuilt, Actions timing, physical phone and any source retirement remain outside this local delivery.
