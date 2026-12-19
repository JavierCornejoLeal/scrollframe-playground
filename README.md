# Scrollframe Playground

Banco de pruebas de [Scrollframe](https://www.npmjs.com/package/@scrollframe/cli): la misma
secuencia de scroll integrada en cinco frameworks, tal como lo haría cualquier desarrollador con
los paquetes publicados en npm. Sirve para probar cada release y llevar el feedback al repositorio
de Scrollframe.

Este repositorio no optimiza Scrollframe ni mide su SEO o rendimiento: eso es trabajo de
Scrollframe. Aquí se comprueba que la herramienta funciona en cada integración.

## Qué incluye

| Demo | Framework | Paquete de Scrollframe | Carpeta |
| --- | --- | --- | --- |
| HTML | HTML + JavaScript | `@scrollframe/element` 0.5.0 (Web Component) | `demos/html` |
| React | React + Vite | `@scrollframe/react` 0.5.0 | `demos/react` |
| Next.js | Next.js (App Router) | `@scrollframe/react` 0.5.0 | `demos/next` |
| Angular | Angular | `@scrollframe/element` 0.5.0 (Web Component) | `demos/angular` |
| Vue | Vue + Vite | `@scrollframe/element` 0.5.0 (Web Component) | `demos/vue` |

Las cinco páginas son iguales: la secuencia ocupa la pantalla y, debajo, aparece el nombre de la
integración y el paquete usado. La secuencia se genera con `@scrollframe/cli` 0.5.1.

## Requisitos

- Node.js 24 y npm 12 (probado con Node 24.15 y npm 12.2).
- FFmpeg en el `PATH` (`brew install ffmpeg` o `sudo apt install ffmpeg`), o la ruta del binario en
  `FFMPEG_PATH`. La CLI lo usa para extraer los frames.
- Python 3: sirve la demo HTML y las compilaciones estáticas.
- macOS o Linux. En Windows, usá WSL.

El vídeo de prueba ya viene en el repositorio: `media/sample.mp4` (4K, 15,7 s, 4,3 MB). Si tenés el
vídeo original `hero.mp4` (unos 82 MB, fuera de Git), copialo a la raíz y `npm run frames` lo usará
en su lugar.

## Levantar todo

```sh
npm ci --ignore-scripts          # instala la CLI de Scrollframe y Playwright fijados en package-lock.json
npm run frames                   # genera la secuencia en dist/sequence
npm run setup                    # prepara las cinco demos y la portada con esa secuencia
npm run dev                      # levanta la portada y los cinco servidores a la vez
```

Abrí la portada en <http://127.0.0.1:8000>: enlaza las cinco demos y muestra el paquete y la
versión de Scrollframe que usa cada una.

`npm run frames` tarda alrededor de un minuto y genera 235 frames por variante (mobile, tablet,
desktop y large). `npm run setup` copia la secuencia una sola vez en `dist/shared`, instala cada
demo y genera la portada en `dist/shared/home` a partir de `home/`, con las versiones de
`demos/<demo>/package.json`.

Con `npm run dev` en marcha, la portada y cada demo quedan en su puerto:

| Página | URL |
| --- | --- |
| Portada | <http://127.0.0.1:8000> |
| HTML | <http://127.0.0.1:8080> |
| React | <http://127.0.0.1:5173> |
| Next.js | <http://127.0.0.1:3000> |
| Angular | <http://127.0.0.1:4200> |
| Vue | <http://127.0.0.1:5174> |

Pulsá Ctrl+C una vez para cerrar los seis servidores; si alguno no responde, una segunda vez los
fuerza. Si uno falla al arrancar, se cierran todos.

## Probar el sitio completo

```sh
npm run build                    # compila las demos en sus subrutas y reúne el sitio en dist/site
npm run preview                  # sirve dist/site en un solo puerto
```

Con `npm run preview`, el sitio queda en <http://127.0.0.1:8000> con la misma estructura que en
Vercel: la portada en `/` y cada demo en su subruta, compartiendo una sola secuencia en
`/sequence/`.

| Página | URL |
| --- | --- |
| Portada | <http://127.0.0.1:8000/> |
| HTML | <http://127.0.0.1:8000/html/> |
| React | <http://127.0.0.1:8000/react/> |
| Next.js | <http://127.0.0.1:8000/next/> |
| Angular | <http://127.0.0.1:8000/angular/> |
| Vue | <http://127.0.0.1:8000/vue/> |

`npm run build` compila React y Vue con `--base`, Angular con `--base-href` y Next.js como
exportación estática con `basePath`, sin cambiar las páginas. `npm run dev` no usa esas rutas:
cada demo sigue en la raíz de su puerto.

> El enlace «Back to all integrations» de cada demo apunta a `/`: con `npm run preview` vuelve a la
> portada; con `npm run dev` recarga la propia demo, así que volvé a la portada con
> <http://127.0.0.1:8000>.

## Comprobar las demos en el navegador

```sh
npx playwright install chromium  # solo la primera vez: descarga el navegador de Playwright
npm run preview                  # en otra terminal, con el sitio ya compilado
npm run smoke                    # abre las cinco demos en Chromium y las comprueba
```

`npm run smoke` abre `/html/`, `/react/`, `/next/`, `/angular/` y `/vue/` en Chromium, con
Playwright fijado en `package-lock.json`. Por defecto usa <http://127.0.0.1:8000>, la dirección de
`npm run preview`; para otro sitio con las mismas subrutas, pasá su URL:

```sh
npm run smoke -- https://scrollframe-playground.example.com
```

| Comprobación | Falla si… |
| --- | --- |
| Carga | la página no responde, lanza un error, escribe un error en la consola o alguna petición falla o devuelve un error HTTP. |
| Póster | el póster de `/sequence/` no se ve cargado antes de los frames (el comando retiene los frames hasta comprobarlo). |
| Secuencia | el canvas no dibuja ningún frame, la página no se desplaza o la imagen del canvas no cambia al hacer scroll hasta la mitad de la secuencia. |

Muestra una línea por demo (`✓` o `✗`, con los motivos debajo) y termina con código distinto de
cero si falla alguna, también si la comprobación lanza un error inesperado. Cada paso espera hasta
15 segundos; `SMOKE_TIMEOUT_MS` cambia ese límite.

Las pruebas del propio comando abren Chromium sobre páginas de ejemplo, así que van aparte de
`npm test`:

```sh
node --test scripts/smoke.spec.mjs
```

`scripts/ci-smoke.sh` hace las dos cosas en una terminal: levanta `npm run preview`, espera a que
responda, ejecuta `npm run smoke` y detiene el servidor. Requiere `npm run build` y el puerto 8000
libre; el registro del servidor queda en `dist/preview.log`.

## Integración continua

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada pull request, en cada
push a `main` y a mano desde GitHub Actions. En Ubuntu con Node 24 y npm 12 instala FFmpeg y las
dependencias fijadas en los lockfiles (sin `use-scrollframe`), ejecuta `npm test`, `npm run frames`
con `media/sample.mp4`, `npm run setup` y `npm run build`, instala Chromium y termina con
`node --test scripts/smoke.spec.mjs` y `scripts/ci-smoke.sh`. Si falla, guarda `dist/preview.log`
como artefacto `preview-log`.

Las actions están fijadas por SHA de commit. Un commit nuevo en una PR cancela la ejecución
anterior de esa PR; cada push a `main` tiene su propia ejecución. `npm test` incluye
`scripts/ci-workflow.test.mjs`, que lee el YAML, y `scripts/ci-smoke.test.mjs`, que prueba
`scripts/ci-smoke.sh` con servidores de prueba en el puerto 8000 (se saltan si está ocupado).

## Otros comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev:html`, `dev:react`, `dev:next`, `dev:angular`, `dev:vue` | Levanta una sola demo, sin la portada. |
| `npm run build` | Compila las cuatro aplicaciones preparadas en sus subrutas (HTML no necesita compilación) y regenera `dist/site` con la portada, las cinco demos y una sola secuencia. |
| `npm run preview` | Sirve `dist/site` en <http://127.0.0.1:8000> con un solo servidor. Requiere `npm run build`. |
| `npm run smoke [-- URL]` | Comprueba las cinco demos en Chromium contra `npm run preview` o la URL indicada. |
| `npm test` | Ejecuta las pruebas del playground, sin navegador. |
| `node --test scripts/smoke.spec.mjs` | Prueba `npm run smoke` en Chromium con páginas de ejemplo. Requiere `npx playwright install chromium`. |
| `scripts/ci-smoke.sh` | Levanta `npm run preview`, ejecuta `npm run smoke` y detiene el servidor. |
| `npm run clean` | Borra `dist/shared` para volver a ejecutar `setup`. No toca `dist/sequence`. |

Para regenerar la secuencia, borrá `dist/sequence` y volvé a ejecutar `npm run frames`:
el comando nunca sobrescribe una secuencia existente.

## Probar otra versión de Scrollframe

```sh
npm run use-scrollframe 0.6.0    # o una prerelease como 0.6.0-rc.1, o latest
npm run build                    # compila el sitio con la nueva versión
npm run preview                  # en otra terminal
npm run smoke                    # comprueba las cinco demos en el navegador
```

Si `npm run smoke` falla, revisá la demo indicada con `npm run dev` y anotá el problema en
[`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md).

El comando consulta en npm la versión pedida de `@scrollframe/core` y del paquete de cada demo
(`@scrollframe/react` o `@scrollframe/element`); con `latest` toma la última de cada paquete. Si
alguna no existe, lo indica y no cambia nada. Después fija la versión exacta en cada
`demos/<demo>/package.json`, actualiza su `package-lock.json` sin tocar el resto de dependencias
y muestra el cambio de cada demo. Si existe `dist/sequence`, vuelve a preparar `dist/shared`
(`clean` y `setup`) para que la portada muestre la nueva versión; si no, indica que antes hay que
ejecutar `npm run frames` y `npm run setup`. No cambia `@scrollframe/cli`.

## Feedback para Scrollframe

Los problemas de Scrollframe que aparecen al usarlo desde aquí se anotan en
[`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md), con reproducción y propuesta, para
trasladarlos al repositorio de Scrollframe.

## Estado

- Funciona en local con las versiones publicadas indicadas arriba.
- Pendiente: el despliegue en Vercel. El detalle está en [`ROADMAP.md`](ROADMAP.md).
