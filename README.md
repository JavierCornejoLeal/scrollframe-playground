# Scrollframe Playground

**[Ver las cinco demos en vivo](https://scrollframe-playground.vercel.app/)**

Banco de pruebas de [Scrollframe](https://www.npmjs.com/package/@scrollframe/cli): la misma
secuencia de scroll integrada en cinco frameworks, tal como lo haría cualquier desarrollador con
los paquetes publicados en npm. Sirve para probar cada release y llevar el feedback al repositorio
de Scrollframe.

Este repositorio no optimiza Scrollframe ni mide su SEO o rendimiento: eso es trabajo de
Scrollframe. Aquí se comprueba que la herramienta funciona en cada integración.

## Qué incluye

La portada abre con cinco ejemplos: un recorrido por una casa, una cerveza que se sirve,
auriculares inalámbricos, un anillo de diamantes y un producto de cuidado de la piel.
Los tres últimos muestran cómo presentar un producto, destacar sus detalles y pasar del
vídeo a una oferta. Son demostraciones: no se procesan pedidos ni pagos.
Debajo, [las cinco integraciones](#probar-el-sitio-completo) permiten comparar los seis vídeos (incluida la muestra).
La portada carga solo las cinco imágenes de presentación, no los fotogramas de las páginas.

| Demo | Framework | Paquete de Scrollframe | Carpeta |
| --- | --- | --- | --- |
| HTML | HTML + JavaScript | `@scrollframe/core` y `@scrollframe/element` (Web Component) | `demos/html` |
| React | React + Vite | `@scrollframe/core` y `@scrollframe/react` | `demos/react` |
| Next.js | Next.js (App Router) | `@scrollframe/core` y `@scrollframe/react` | `demos/next` |
| Angular | Angular | `@scrollframe/core` y `@scrollframe/element` (Web Component) | `demos/angular` |
| Vue | Vue + Vite | `@scrollframe/core` y `@scrollframe/element` (Web Component) | `demos/vue` |

Cada integración usa su propio reproductor de Scrollframe. La versión
exacta de cada paquete está fijada en `demos/<demo>/package.json` (y la de la CLI en el
`package.json` de la raíz), con su lockfile; la portada muestra la que usa cada demo.

## Cambiar de vídeo o framework

En cualquier demo, usá los dos selectores de la esquina superior derecha. **Back to all integrations**
(en pantallas estrechas, el icono de inicio) vuelve a la portada. Las cinco demos terminan en
el último fotograma, sin texto debajo.

Por ejemplo, en la preview:

1. Abrí [la casa en React](http://127.0.0.1:8000/react/?video=house).
2. En **Framework**, elegí **Vue**. Seguís viendo la casa.
3. En **Video**, elegí **Earbuds**. Seguís en Vue, en `/vue/?video=earbuds`.

La URL guarda la combinación. Podés copiarla, recargar o volver con Atrás. **Example** abre el
producto con su diseño y sus textos. **Sample** vuelve a la muestra de la integración. Si falta
`video` o el valor no es `house`, `beer`, `earbuds`, `ring` o `skincare`, se reproduce el vídeo original.

## Requisitos

- Node.js 24 y npm 12 (probado con Node 24.15 y npm 12.2).
- FFmpeg en el `PATH` (`brew install ffmpeg` o `sudo apt install ffmpeg`), o la ruta del binario en
  `FFMPEG_PATH`. La CLI lo usa para extraer los frames.
- Python 3.11 o posterior: sirve la demo HTML y las compilaciones estáticas. `npm run preview` necesita su opción `--protocol`.
- macOS o Linux. En Windows, usá WSL.

El vídeo de prueba ya viene en el repositorio: `media/sample.mp4` (4K, 15,7 s, 4,3 MB). Si tenés el
vídeo original `hero.mp4` (unos 82 MB, fuera de Git), copialo a la raíz y `npm run frames` lo usará
en su lugar.

## Levantar todo

```sh
npm ci --ignore-scripts          # instala la CLI de Scrollframe y Playwright fijados en package-lock.json
npm ci --prefix examples --ignore-scripts
npm run media --prefix examples   # descarga cinco vídeos de Pexels y genera los frames
npm run frames                   # genera la secuencia en dist/sequence
npm run setup                    # prepara las cinco demos y la portada con esa secuencia
npm run dev                      # levanta la portada, los ejemplos y las cinco demos
```

Abrí la portada en <http://127.0.0.1:8000>: enlaza los cinco ejemplos y las cinco demos y muestra el paquete y la
versión de Scrollframe que usa cada una. **Frame generator** identifica la CLI que prepara los fotogramas; las tarjetas muestran el paquete que los reproduce. Se publican por separado y sus versiones pueden no coincidir.

`npm run frames` tarda alrededor de un minuto y genera 235 frames por variante (mobile, tablet,
desktop y large) y una variante ligera de cada una (`mobile-light`, ..., listadas en `lightSets` del
manifest), que el reproductor usa solo con conexión lenta en Chrome y Android. `npm run setup` copia la secuencia una sola vez en `dist/shared`, instala cada
demo y genera la portada en `dist/shared/home` a partir de `home/`, con las versiones de
`demos/<demo>/package.json`.

Con `npm run dev` en marcha, la portada y cada demo quedan en su puerto:

| Página | URL |
| --- | --- |
| Portada | <http://127.0.0.1:8000> |
| Ejemplos | <http://127.0.0.1:4192/examples/house/>, [cerveza](http://127.0.0.1:4192/examples/beer/), [auriculares](http://127.0.0.1:4192/examples/earbuds/), [anillo](http://127.0.0.1:4192/examples/ring/) y [cosmética](http://127.0.0.1:4192/examples/skincare/) |
| HTML | <http://127.0.0.1:8080> |
| React | <http://127.0.0.1:5173> |
| Next.js | <http://127.0.0.1:3000> |
| Angular | <http://127.0.0.1:4200> |
| Vue | <http://127.0.0.1:5174> |

Pulsá Ctrl+C una vez para cerrar los siete servidores; si alguno no responde, una segunda vez los
fuerza. Si uno falla al arrancar, se cierran todos.

## Probar el sitio completo

```sh
SITE_URL=https://scrollframe-playground.vercel.app npm run build  # genera dist/site con enlaces para compartir
npm run preview                  # sirve dist/site en un solo puerto
```

Con `npm run preview`, el sitio queda en <http://127.0.0.1:8000> con la misma estructura que en
Vercel: la portada en `/` y cada demo en su subruta, compartiendo una sola secuencia en
`/sequence/`.

| Página | URL |
| --- | --- |
| Portada | <http://127.0.0.1:8000/> |
| Casa | <http://127.0.0.1:8000/examples/house/> |
| Cerveza | <http://127.0.0.1:8000/examples/beer/> |
| Auriculares | <http://127.0.0.1:8000/examples/earbuds/> |
| Anillo | <http://127.0.0.1:8000/examples/ring/> |
| Cosmética | <http://127.0.0.1:8000/examples/skincare/> |
| HTML | <http://127.0.0.1:8000/html/> |
| React | <http://127.0.0.1:8000/react/> |
| Next.js | <http://127.0.0.1:8000/next/> |
| Angular | <http://127.0.0.1:8000/angular/> |
| Vue | <http://127.0.0.1:8000/vue/> |

`npm run build` compila React y Vue con `--base`, Angular con `--base-href` y Next.js como
exportación estática con `basePath`, sin cambiar las páginas. `npm run dev` no usa esas rutas:
cada demo sigue en la raíz de su puerto.

Los ejemplos también enlazan a `/#frameworks`. La barra se incorpora en `setup` a las copias del
playground, no a las demos npm independientes. Si generaste medios después de `setup`, ejecutá
`npm run clean` y `npm run setup` para que cada servidor de desarrollo pueda servirlos.

Con la preview activa, ejecutá `node scripts/video-matrix.spec.mjs` para comprobar los vídeos y
`node scripts/switcher.spec.mjs` para probar navegación e historial. Con los siete servidores de
`npm run dev`, agregá `--dev` a cada comando.

### Regenerar y probar los ejemplos

`examples/.media/` y `examples/public/` son locales y no se versionan. Los vídeos proceden de
Pexels: [casa](https://www.pexels.com/video/7578540/), [cerveza](https://www.pexels.com/video/5538050/),
[auriculares](https://www.pexels.com/video/9636767/), [anillo](https://www.pexels.com/video/4004214/)
y [cosmética](https://www.pexels.com/video/6802248/). Las fuentes se distribuyen con sus licencias OFL.

Si el build informa de un fotograma ausente, regenerá solo el producto afectado y volvé a compilar:

```sh
npm run media --prefix examples -- house  # house, beer, earbuds, ring, skincare o all
npm run build
```

Con `npm run preview` activo en otra terminal, probá las cinco páginas, incluidos cinco puntos del
scroll y el modo de movimiento reducido. Las capturas quedan en `examples/test/out/`.

```sh
npx playwright install chromium firefox webkit
(cd examples && node test/pages.mjs http://127.0.0.1:8000)
```

Para probar solo los ejemplos, ejecutá `npm run build --prefix examples`, luego
`npm run dev --prefix examples` y, desde otra terminal, `npm test --prefix examples`.

## Comprobar las demos en el navegador

```sh
npx playwright install chromium  # solo la primera vez: descarga el navegador de Playwright
npm run preview                  # en otra terminal, con el sitio ya compilado
npm run smoke                    # comprueba las diez páginas en Chromium
```

`npm run smoke` abre `/html/`, `/react/`, `/next/`, `/angular/`, `/vue/` y los cinco ejemplos en Chromium, con
Playwright fijado en `package-lock.json`. Por defecto usa <http://127.0.0.1:8000>, la dirección de
`npm run preview`; para otro sitio con las mismas subrutas, pasá su URL:

```sh
npm run smoke -- https://scrollframe-playground.example.com
```

| Comprobación | Falla si… |
| --- | --- |
| Carga | la página no responde, lanza un error, escribe un error en la consola o alguna petición falla o devuelve un error HTTP. |
| Póster | el póster de la secuencia no se ve cargado antes de los frames (el comando retiene los frames hasta comprobarlo). |
| Secuencia | el canvas no dibuja ningún frame, la página no se desplaza o la imagen del canvas no cambia al hacer scroll hasta la mitad de la secuencia. |

Muestra una línea por página (`✓` o `✗`, con los motivos debajo) y termina con código distinto de
cero si falla alguna, también si la comprobación lanza un error inesperado. Cada paso espera hasta
15 segundos; `SMOKE_TIMEOUT_MS` cambia ese límite.

Las pruebas del propio comando abren Chromium sobre páginas de ejemplo, así que van aparte de
`npm test`:

```sh
node --test scripts/smoke.spec.mjs
```

`scripts/ci-smoke.sh` levanta `npm run preview` y espera a que responda. Ejecuta `npm run smoke`
y las pruebas de los ejemplos en los tres navegadores. Si pasan, comprueba las 30 combinaciones
y el historial de los selectores antes de detener el servidor. Requiere `npm run build` y el puerto 8000
libre; el registro del servidor queda en `dist/preview.log`.

## Integración continua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada pull request, en cada
push a `main` y a mano desde GitHub Actions. En Ubuntu con Node 24 y npm 12 instala FFmpeg y las
dependencias fijadas en los lockfiles (sin `use-scrollframe`) y ejecuta `npm test`. Mientras tanto,
`scripts/ci-prepare.sh` instala los tres navegadores y ejecuta `node --test scripts/smoke.spec.mjs`.
Los fotogramas de la muestra y de los cinco ejemplos salen de la caché. Solo se regeneran, a calidad
completa, si cambia algo que los produce: el vídeo, los scripts, la CLI con sus dependencias o
FFmpeg (`scripts/ci-media-key.mjs`). Después ejecuta `npm run setup`, `npm run build` con la URL
pública y `scripts/ci-smoke.sh`. Si falla, guarda `dist/preview.log` como artefacto `preview-log`;
si pasa, guarda `dist/site` como artefacto.

**Producción no repite lo ya probado.** En `main`, `scripts/restore-site.py` busca el sitio que pasó
todas las pruebas en la PR o en la actualización automática. Solo lo reutiliza si coinciden el
contenido, los commits, la ejecución y la huella del archivo, y si la PR no cambió los flujos de CI.
Ante cualquier duda, ejecuta la validación completa; el resumen de la ejecución indica qué camino
tomó. En ambos casos se comprueba el despliegue en Vercel antes de promoverlo. Al reutilizar, el job
`media-cache` guarda los fotogramas en la caché de `main` para las siguientes PR.

Después, el job `deploy` sube ese mismo `dist/site` a Vercel con
[`scripts/vercel-deploy.sh`](scripts/vercel-deploy.sh) y la CLI `vercel@69.5.1` (Build Output API:
`.vercel/output/static` y `config.json`; Vercel no compila nada) y ejecuta `npm run smoke` contra
la URL del despliegue:

- En las PR del repositorio (salvo forks, Dependabot y GitHub Actions) y en las ejecuciones manuales fuera de `main`,
  crea una preview (entorno `preview`). En la PR deja un comentario, que se actualiza en cada
  ejecución, con el commit, la URL y los enlaces a la portada y a las cinco demos. Si el despliegue
  o la comprobación fallan, el comentario lo dice para ese commit, así nunca queda un éxito viejo.
- En cada push a `main` y en las ejecuciones manuales sobre `main`, crea un despliegue de producción
  sin asignarle el dominio, lo comprueba y solo si pasa lo promueve a
  <https://scrollframe-playground.vercel.app> (entorno `production`). Si la comprobación falla,
  sigue publicada la versión anterior. El script solo publica producción si la ejecución es
  exactamente de `refs/heads/main` (distingue mayúsculas) y si el commit sigue siendo la cabeza de
  `main` (`git ls-remote origin refs/heads/main`) antes de desplegar y otra vez antes de promover:
  si llegó un push más nuevo, termina sin error y deja que esa ejecución publique. Los despliegues
  de producción nunca corren en paralelo ni se cancelan a mitad.

El enlace del entorno ("View deployment") solo aparece cuando el despliegue pasó la comprobación
(y, en producción, fue promovido). El token llega a la CLI de Vercel por el entorno, nunca en los
argumentos, y `npm run smoke` y `git ls-remote` corren sin la variable `VERCEL_TOKEN` (otro proceso
del mismo usuario en el runner todavía podría leerla del entorno del script). Si una ejecución de
`main` no publica porque llegó un commit más nuevo, lo marca con un aviso en GitHub Actions.

Configuración única: el proyecto `scrollframe-playground` del equipo `javier-cornejo` ya existe y
las variables `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` del repositorio ya están cargadas. Falta el
token: crealo en <https://vercel.com/account/tokens> con alcance en el equipo `javier-cornejo` y
cargalo como secreto del repositorio con `gh secret set VERCEL_TOKEN` (lo pide sin mostrarlo).
Sin ese secreto el job `deploy` falla con un mensaje que explica cómo crearlo.

Las actions están fijadas por SHA de commit. Un commit nuevo en una PR cancela la ejecución
anterior de esa PR; los pushes a `main` y las ejecuciones manuales tienen su propia ejecución y
nunca se cancelan. `npm test` incluye
`scripts/ci-workflow.test.mjs`, que lee el YAML, `scripts/ci-smoke.test.mjs`, que prueba
`scripts/ci-smoke.sh` con servidores de prueba en el puerto 8000 (se saltan si está ocupado), y
`scripts/vercel-deploy.test.mjs`, que prueba `scripts/vercel-deploy.sh` con una CLI de Vercel
simulada, sin red ni cuenta.

## Nuevas versiones de Scrollframe

[El flujo de actualizaciones](.github/workflows/scrollframe-update.yml) consulta npm cada día una vez integrado en `main`.

**Destino del merge.** GitHub comprueba el SHA de origen, pero no admite fijar la rama de destino al fusionar una PR. Por eso el bot solo solicita un commit de merge. La regla 30796980 exige historial lineal en todas las ramas salvo `main` y `bot/scrollframe-update-*`. Para estas últimas, la regla 30811985 permite crearlas pero impide actualizarlas. Así GitHub puede aceptar la historia heredada de `main` al crear la propuesta, pero rechaza un merge redirigido. Solo los administradores del repositorio están exentos; nunca Actions.

Cada ejecución crea `bot/scrollframe-update-<id de ejecución>` sin reemplazar ramas anteriores. Si la rama está ocupada, iniciá una ejecución nueva. Si una propuesta falla, puede quedar abierta: revisá las anteriores antes de cerrarlas. Si el merge terminó y falló el despliegue, comprobá `main` y reintentá el job de integración fallido. Una ejecución diaria sin novedades no recupera el despliegue.

Si aparece «No se pudo garantizar el destino de la integración.», revisá ambas reglas con permisos de administración. GitHub oculta las excepciones a los lectores; el script exige las revisiones auditadas (`updated_at`). Si cambian, verificá el alcance y las excepciones antes de actualizar las fechas en `scripts/scrollframe-pr.sh` y su prueba. No cambies las reglas durante una ejecución.

También podés ejecutarlo desde **Actions** en `main`. Si no hay novedades, no abre ninguna PR.
Si hay versiones estables nuevas, reúne los cambios de CLI, core, React y Element en una PR,
con versiones exactas y lockfiles para la raíz, las cinco demos y los ejemplos.

Antes de integrar la actualización se compilan las cinco demos y los cinco ejemplos. Las pruebas
comprueban los pósteres, el scroll, las 30 combinaciones de vídeo y framework, la navegación
y el historial. Solo se permite integrar la actualización automática que pasó las pruebas.
El flujo no aprueba PR ni integra cambios de otras ramas. Registra el resultado de las pruebas
en el commit del bot y pide a GitHub fusionar la PR por su SHA. La regla estricta de `main`
exige una rama actualizada y el control `Install, build and smoke-test the five demos and the examples`
de GitHub Actions. Si falta la regla, se detiene. Si una ejecución se interrumpe antes de abrir la PR,
la siguiente puede usar una rama nueva sin sobrescribir una rama de origen desconocido.
La publicación se hace mediante
el [flujo de producción](.github/workflows/ci.yml) de `main`, que vuelve a comprobar el sitio
antes de promocionarlo en Vercel.

Si una prueba falla, revisá el paso en rojo en **Actions**. Para recibir avisos, activá
las notificaciones de ejecuciones fallidas en GitHub. Las PR automáticas no reciben secretos
de Vercel. El repositorio debe permitir a GitHub Actions crear PR. Las propuestas ordinarias de
Dependabot están desactivadas para no duplicar actualizaciones; el límite no afecta a las
actualizaciones de seguridad.

## Otros comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev:html`, `dev:react`, `dev:next`, `dev:angular`, `dev:vue` | Levanta una sola demo, sin la portada. |
| `npm run build` | Compila las cuatro aplicaciones preparadas en sus subrutas (HTML no necesita compilación) y regenera `dist/site` con la portada, las cinco demos con una secuencia común y los cinco ejemplos con sus propias secuencias. |
| `npm run preview` | Sirve `dist/site` en <http://127.0.0.1:8000> con un solo servidor. Requiere `npm run build`. |
| `npm run smoke [-- URL]` | Comprueba las diez páginas en Chromium contra `npm run preview` o la URL indicada. |
| `npm test` | Ejecuta las pruebas del playground, sin navegador. |
| `node --test scripts/smoke.spec.mjs` | Prueba `npm run smoke` en Chromium con páginas de ejemplo. Requiere `npx playwright install chromium`. |
| `scripts/ci-smoke.sh` | Levanta `npm run preview`, comprueba las demos, los ejemplos, las combinaciones y la navegación, y detiene el servidor. |
| `scripts/vercel-deploy.sh preview\|production` | Lo usa CI: sube `dist/site` a Vercel, ejecuta `npm run smoke` contra el despliegue y, en producción, lo promueve si pasa. Necesita `VERCEL_TOKEN`, `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID`. |
| `npm run clean` | Borra `dist/shared` para volver a ejecutar `setup`. No toca `dist/sequence`. |

Para regenerar la secuencia, borrá `dist/sequence` y volvé a ejecutar `npm run frames`:
el comando nunca sobrescribe una secuencia existente.

## Probar otra versión de Scrollframe

```sh
npm run use-scrollframe latest   # o una versión exacta (1.2.3) o una prerelease (1.2.3-rc.1)
npm run build                    # compila el sitio con la nueva versión
npm run preview                  # en otra terminal
npm run smoke                    # comprueba las diez páginas en el navegador
```

Si `npm run smoke` falla, revisá la demo indicada con `npm run dev` y anotá el problema en
[`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md).

El comando consulta en npm la versión pedida de `@scrollframe/core` y del paquete de cada demo
(`@scrollframe/react` o `@scrollframe/element`); con `latest` toma la última de cada paquete. Si
alguna no existe, lo indica y no cambia nada. Después fija la versión exacta en cada
`demos/<demo>/package.json`, actualiza su `package-lock.json` sin tocar el resto de dependencias
y muestra el cambio de cada demo. Si existe `dist/sequence`, vuelve a preparar `dist/shared`
(`clean` y `setup`) para que la portada muestre la nueva versión; si no, indica que antes hay que
ejecutar `npm run frames` y `npm run setup`. No modifica los paquetes de `examples/` ni cambia `@scrollframe/cli`: actualizala en la raíz
con `npm install --ignore-scripts --save-exact -D @scrollframe/cli@<versión>` (la versión publicada
que quieras probar) y regenerá la secuencia. Para las versiones estables no hace falta: GitHub Actions
abre la PR (ver [Nuevas versiones de Scrollframe](#nuevas-versiones-de-scrollframe)).

## Feedback para Scrollframe

Los problemas de Scrollframe que aparecen al usarlo desde aquí se anotan en
[`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md), con reproducción y propuesta, para
trasladarlos al repositorio de Scrollframe.

## Estado

- Funciona en local con las versiones publicadas indicadas arriba.
- Los ejemplos requieren validar una preview de Vercel y un móvil real antes de publicar. Ver [`ROADMAP.md`](ROADMAP.md).
