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
npm ci --ignore-scripts          # instala la CLI de Scrollframe fijada en package-lock.json
npm run frames                   # genera la secuencia en dist/sequence
npm run setup                    # prepara las cinco demos con esa secuencia
npm run dev                      # levanta los cinco servidores a la vez
```

`npm run frames` tarda alrededor de un minuto y genera 235 frames por variante (mobile, tablet,
desktop y large). `npm run setup` copia la secuencia una sola vez en `dist/shared` e instala cada
demo.

Con `npm run dev` en marcha, cada demo queda en su puerto:

| Demo | URL |
| --- | --- |
| HTML | <http://127.0.0.1:8080> |
| React | <http://127.0.0.1:5173> |
| Next.js | <http://127.0.0.1:3000> |
| Angular | <http://127.0.0.1:4200> |
| Vue | <http://127.0.0.1:5174> |

Pulsá Ctrl+C una vez para cerrar los cinco servidores; si alguno no responde, una segunda vez los
fuerza. Si uno falla al arrancar, se cierran todos.

> Todavía no existe una página principal que enlace las cinco demos. El enlace
> «Back to all integrations» apunta a `/`, que en local recarga la propia demo.

## Otros comandos

| Comando | Qué hace |
| --- | --- |
| `npm run dev:html`, `dev:react`, `dev:next`, `dev:angular`, `dev:vue` | Levanta una sola demo. |
| `npm run build` | Compila las cuatro aplicaciones preparadas (HTML no necesita compilación). |
| `npm run preview` | Sirve las compilaciones de producción en los mismos puertos. Requiere `npm run build`. |
| `npm test` | Ejecuta las pruebas del playground. |
| `npm run clean` | Borra `dist/shared` para volver a ejecutar `setup`. No toca `dist/sequence`. |

Para regenerar la secuencia, borrá `dist/sequence` y volvé a ejecutar `npm run frames`:
el comando nunca sobrescribe una secuencia existente.

## Feedback para Scrollframe

Los problemas de Scrollframe que aparecen al usarlo desde aquí se anotan en
[`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md), con reproducción y propuesta, para
trasladarlos al repositorio de Scrollframe.

## Estado

- Funciona en local con las versiones publicadas indicadas arriba.
- Pendiente: la página principal con enlaces a las cinco demos, un comando para probar otra
  versión de Scrollframe y el despliegue en Vercel. El detalle está en [`ROADMAP.md`](ROADMAP.md).
