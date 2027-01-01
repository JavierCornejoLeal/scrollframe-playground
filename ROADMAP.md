# Scrollframe Playground — Plan de implementación

**Objetivo:** banco de pruebas para probar cada release de Scrollframe en cinco frameworks, usando la herramienta como lo haría un desarrollador, y llevar el feedback directamente al repositorio de Scrollframe. Debe ser lo más sencillo posible de levantar en local y estar desplegado en Vercel.

**Prioridad:** primero, un banco de pruebas sencillo para probar en vivo cada actualización de Scrollframe, en local y desplegado en Vercel. Optimizar Scrollframe no es tarea de este repositorio: lo que falla se anota en [`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md). Las métricas de SEO, rendimiento y calidad visual quedan para una fase posterior (sección 8).

**Repositorio:** [`JavierCornejoLeal/scrollframe-playground`](https://github.com/JavierCornejoLeal/scrollframe-playground), público e independiente del repositorio de Scrollframe. El playground no modifica Scrollframe, no forma parte de su workspace y no bloquea sus versiones.

**Estado:** las cinco demos están en [producción](https://scrollframe-playground.vercel.app/) con las versiones estables de npm fijadas en `demos/<demo>/package.json` y sus lockfiles; la portada muestra la versión de cada una. Una vez integrado el cambio de esta rama, Dependabot propondrá actualizaciones por paquete y producción cambia solo al integrarla. Las PR internas generan previews; las de Dependabot no. La preview por SHA y el detector de commits están probados en local, no publicados.

## Registro de cambios e incidencias

En cada tarea o actualización, revisá la lista de la sección correspondiente y agregá una entrada fechada si hubo avances, problemas o cambios de alcance, aunque no estuvieran previstos. Si algo queda abierto, indicá el próximo paso. Al resolverlo, agregá el resultado y la evidencia sin borrar el antecedente. Marcá cada tarea solo cuando se cumpla su criterio de cierre.

| Fecha | Tema | Estado y evidencia | Próximo paso |
| --- | --- | --- | --- |
| 2026-12-20 | Portada y demos | Cambio de alcance: las versiones quedan en la portada, junto al commit del playground. Se retiraron el título visible, la frase y el enlace de vuelta de las cinco demos. En Chromium (390×844 y 1366×768), sin texto ni enlaces al inicio, mitad y final del scroll. | Comprobar la portada en el próximo despliegue. |
| 2026-12-20 | Pruebas de las demos | Se corrigió la prueba HTML que aún esperaba el enlace. El smoke local ocupó el puerto 8000: las cinco pruebas omitidas pasaron después por separado. Build y smoke 5/5, Angular 2/2. | Ejecutar la suite y el smoke en serie si comparten el puerto. |
| 2026-12-20 | Vercel | [Preview](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/50628287424) y [producción](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/50660387029) pasaron las pruebas de humo. Portada y cinco rutas: 12/12 respuestas HTTP 200 entre ambos entornos. | Confirmar que un despliegue fallido conserva la versión anterior. |
| 2026-12-20 | Preview por SHA | En Docker, [Scrollframe 238f85c](https://github.com/JavierCornejoLeal/scrollframe/commit/238f85c3f82f879ba7ef27607f7256164ca2db8f) compiló con el playground `d435b4e`. Chromium: 5/5 demos, SHA en portada y 12 manifiestos y lockfiles intactos. | Validar el flujo manual en Actions y Vercel tras publicarlo. |
| 2026-12-20 | Avisos duplicados del detector | Un reintento de una ejecución anterior podía repetir un aviso. Corregido en local: se usa la observación más reciente y se repite una vez la consulta si cambian los totales. `2fa935f`: 155/155 pruebas y 10 escenarios simulados. | Aclarar el mensaje si cambia el total y evitar modificar las respuestas de prueba con `shift()`. |
| 2026-12-20 | Publicación del detector | La [PR #40](https://github.com/JavierCornejoLeal/scrollframe-playground/pull/40) se integró solo con el plan, sin el detector. | Revisar la base de las PR encadenadas antes de publicarlas. |
| 2026-12-20 | Revisión de ambas ramas | Publicación en pausa: `review-risk` no emitió un veredicto. No es un fallo de las pruebas. | Retomar la revisión cuando haya una vía compatible con una evaluación defensiva. |
| 2026-12-28 | Scrollframe 0.6.0 | Demos (`npm run use-scrollframe 0.6.0`) y CLI de la raíz fijadas en 0.6.0 con sus lockfiles. La CLI 0.6.0 añade carpetas `<set>-light` (`lightSets`); `prepare-demo` ahora las copia. | Build y smoke 5/5, 13/13 pruebas de Chromium, 944 recursos ligeros verificados y 5/5 demos con descargas ligeras al simular 2G. Verificación independiente bloqueada por `allowScripts` local. |
| 2026-12-28 | Releases con Dependabot | `.github/dependabot.yml` revisa npm en días hábiles y agrupa por nombre de dependencia las actualizaciones directas de `@scrollframe/*` de la raíz y las cinco demos, con versión exacta y lockfiles. El job `deploy` se salta las PR de `dependabot[bot]` (sin acceso a `VERCEL_TOKEN`); `demos` las compila y comprueba. `scripts/dependabot.test.mjs` y `scripts/ci-workflow.test.mjs` cubren la estructura. | Confirmar en GitHub la primera PR de Dependabot: una PR por paquete en los directorios que lo usan y CI en verde. |
| 2026-12-28 | Scrollframe 0.9.0 | npm ya publicaba 0.9.0 para CLI, core, React y Element; `main` seguía en 0.6.0 y no había PR abierta. Actualizados los seis manifiestos npm y sus lockfiles en una rama desde `f26975e`. | Actualización aislada: sin cambios de navegación, ejemplos ni despliegue a producción. |

| 2026-12-28 | Traspaso de ejemplos | Importación desde `e32d1ca`, sin medios en Git. Pruebas independientes de los ejemplos en Chromium, Firefox y WebKit. Corregidos el selector de vídeo inválido y la aceptación de cachés incompletas. | Comprobado en local; ver la entrada del sitio integrado. |
| 2026-12-28 | Límite de Vercel | Hobby: [100 MB para archivos fuente por CLI](https://vercel.com/docs/limits#static-file-uploads). La secuencia compartida ocupa 94 MB y aun sin variantes grandes los ejemplos superan 129 MB. | Por decisión del dueño, mantener la calidad y confirmar más adelante cómo se aplica a `--prebuilt`. |

| 2026-12-28 | Sitio integrado local | `dist/site`: 271.958.702 bytes, 5.613 archivos, sin MP4; ejemplos: 176.639.936 bytes. Navegación con teclado y táctil simulada, retorno a `#frameworks`, Chromium, Firefox, WebKit y movimiento reducido correctos. Un frame móvil ausente impide el build y elimina la preview obsoleta. | Pendientes Vercel y móvil físico. |
| 2026-12-28 | CI y actualizaciones | Caché de ejemplos a calidad completa por script y lockfile. Dependabot incluye `examples/`. `use-scrollframe` llegó a reinstalar los ejemplos y emitir otro aviso; `b8d3cac` restaura la salida y las llamadas a npm anteriores. 158/158 pruebas, 14/14 de smoke y 8/8 rutas locales. | Validar duración de la primera ejecución en Actions y descargas de Pexels. Si hay 403, preparar copias reducidas de los vídeos. |
| 2026-12-28 | Publicación anterior, sin selectores | CI aprobada en #45–48. La preview de #48 (`b68ebd9`) funcionó en Chromium, Firefox y WebKit a calidad completa en Hobby. Compilación: 27 min 59 s de 30 min. | Las fusiones entre ramas no trasladaron todo a #45 (`b55484b`). `main` seguía en `f26975e`. Revisar la base antes de integrar. |
| 2026-12-28 | Comparador local | `feat/video-framework-switcher` parte de `682807a`, mismo árbol que la preview completa. `1f19564` conecta los vídeos; `4a9b918` monta dos selectores independientes y un enlace de inicio. No cambia la resolución ni se incluyen MP4. | Sin publicar ni desplegar. La preview anterior no muestra la barra. |
| 2026-12-28 | Pruebas y problemas encontrados | 20 combinaciones en desarrollo y preview. Casa en React → casa en Vue → hamburguesa en Vue, recarga, historial y ejemplos en Chromium, Firefox y WebKit a 320 y 1280 px. La altura nativa de WebKit era de 22–23 px pese a `min-height`; se personalizó la flecha manteniendo el control nativo. | Verificar en un teléfono físico. El verificador independiente de T1 no pudo aislar los cambios simultáneos de portada; pasaron las pruebas aisladas del autor y la revisión nativa. T2 sí tuvo verificación independiente. |
| 2026-12-28 | Producción | #49 se integró en `74a182d`. Tras [CI](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/52409392281), las cinco tarjetas de producción mostraron 0.9.0. #45 se cerró sin integrar las ramas hijas. | La interfaz de producción no cambia hasta integrar la PR del playground. |
| 2026-12-28 | Recuperación del traspaso | `b26ce54` reúne `6602edc` y `74a182d`. Se corrigió el desfase de los ejemplos y se verificaron las 20 combinaciones. npm publicó CLI 0.10.0 por separado: el actualizador cambió solo raíz y ejemplos; la segunda ejecución no modificó nada. Core, React y Element continúan en 0.9.0. | Verificar la preview y probar en móvil físico. |
| 2026-12-28 | Automatización | GitHub exige PR actualizada y CI en verde en `main`. El comando `node scripts/scrollframe-update.mjs` prepara las versiones estables, sin publicar. Rechaza argumentos desconocidos. Ejecutarlo en una copia limpia y aislada. | El flujo de merge automático no se publica: queda pendiente asegurar que la PR no cambie de destino durante la integración. Dependabot sigue configurado. |
| 2026-12-29 | Preview | [PR #50](https://github.com/JavierCornejoLeal/scrollframe-playground/pull/50) integrada en `e321049`. CI 52491014489 y Vercel correctos. Ratón de WebKit local desplazado incluso en una página vacía; toque y teclado correctos a 320/1280 px. | Falta dispositivo físico. |
| 2026-12-29 | Protección del destino | La API de PR no fija destino. Regla 30796980 activa fuera de main, excepción solo para administradores. Se mantiene la 30780399 en main. El bot exige la revisión auditada y solo pide commits de merge. | Carrera simulada en local; falta integración real y despliegue. |
| 2026-12-29 | Actualizador independiente | `20b2ffb` verificado: 215 pruebas, ShellCheck, 23 pruebas independientes del flujo y siete variantes de la protección. La PR nueva conserva el comparador de `main`. | La programación diaria solo se activa tras integrar el flujo en `main`. Verificar la primera actualización real y el despliegue. |
| 2026-12-29 | PR #51 | CI 52536310658 aprobada, pero GitHub detectó el merge heredado de #50 al crear la rama. Se activó 30811985 antes de excluir `bot/scrollframe-update-*` de 30796980. El bot crea una rama por ejecución y nunca la actualiza. | Reglas verificadas en la API pública y administrativa. Falta observar la primera propuesta real. |
| 2026-12-31 | Ajustes locales | En las cinco demos, el regreso está junto a los selectores y la secuencia termina sin pie. Burger usa el vídeo vertical sin recortar el póster ni el canvas. Capturas móvil y escritorio y 20 combinaciones verificadas. | Sin publicar. |
| 2026-12-31 | Versiones | #52 actualizó la CLI a 0.11.0. La portada distingue el generador de los reproductores React y Element, aún en 0.9.0 según npm. | Confirmar en la próxima preview. |
| 2026-12-31 | Cinco ejemplos de venta | Casa y cerveza siguen; auriculares, anillo y cosmética sustituyen a la hamburguesa, con páginas de marca ficticia, precio y pedido de demostración sin cobro. Los enlaces `?video=burger` muestran la muestra. CLI y Element 0.11.1; Core y React 0.9.0, según npm. `dist/site` ocupa unos 306 MB (7.534 archivos), sin MP4. | Sin publicar. Confirmar que Vercel admite el nuevo tamaño y probar en un móvil físico. |
| 2026-12-31 | Navegación parada en WebKit | Con la preview en HTTP/1.0 y la CPU saturada, WebKit pedía la página siguiente y no recibía respuesta: 7 de 24 recorridos. Ampliar la cola de conexiones no lo arregló (5 de 24). Con HTTP/1.1 y con HTTP/2, 0 de 24. `npm run preview` usa ahora HTTP/1.1. | Requiere Python 3.11. La causa interna en WebKit no está identificada. |

## Reducir la espera entre PR y producción

- **2026-12-31 · #54 publicada.** La [producción](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/52887067438) pasó la comprobación en Vercel con los cinco ejemplos a resolución completa. La preview se revisó también en móvil.
- **2026-12-31 · Actualización de CLI sin optimizar.** En la [PR #55](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53010559865) la muestra tardó 4:38 y los cinco ejemplos 14:54; las pruebas del propio smoke, otros 3:20. Conservar la generación real si cambia el generador.

**Referencia (2026-12-31).** La [PR #54](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/52883432858) tardó 26:53 y [producción](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/52887067438) 35:44 con el mismo árbol Git. De los 62:37, 42:23 fueron generación de imágenes (10:09 muestra y 32:14 ejemplos). Con caché de ejemplos, #53 tardó 11:55 + 13:02. Una caché creada en una PR no es accesible desde la rama base.

- [x] **Fase 1 · Preparación y pruebas** (publicada en la [PR #56](https://github.com/JavierCornejoLeal/scrollframe-playground/pull/56)). Cachear la muestra y los cinco ejemplos según sus entradas reales, quitar instalaciones duplicadas, solapar trabajos independientes y esperar al contenido en vez de usar pausas fijas. Conservar calidad, rutas, navegadores y comprobaciones.
- [x] **Fase 2 · Producción** (publicada en la PR #56). Evitar repetir la validación del mismo contenido tras una PR o actualización automática. Comprobar procedencia, equivalencia e integridad; ante cualquier duda, ejecutar el flujo completo. Mantener la comprobación en Vercel y la protección de `main` antes de promover.
- [x] **Medición en Actions** (1 de enero de 2027). Comparar PR y producción por separado, con caché fría y caliente, incluyendo cambios de CLI. Objetivos orientativos, no resultados: 3–5 min para cambios visuales, 8–15 min para actualizaciones y 2–4 min para producción con reutilización.
  - Los fotogramas se cachean por lo que los produce (vídeo, scripts, CLI con sus dependencias y FFmpeg). Los navegadores se instalan y prueban mientras se compila. Los ejemplos se instalan una sola vez.
  - La prueba de los ejemplos pasó de 72 a 36 s en local, sin pausas fijas, con las mismas comprobaciones y el texto exacto de cada punto.
  - `main` reutiliza el sitio de la PR solo si coinciden contenido, commits, ejecución y huella; si no, valida todo. Se probó con el paquete real de la PR #53 (5.619 archivos), adaptando los nombres del flujo anterior y ampliando el límite de descarga, y con 62 casos falsificados.
  - Problema previsto y resuelto: al reutilizar, `main` no generaba fotogramas y las PR siguientes no encontraban su caché. El job `media-cache` la guarda desde el sitio ya verificado.
  - Primera PR y primera producción: validación completa y cachés vacías, así que seguirán siendo lentas. La mejora se mide a partir de la siguiente.
  - Tiempos de la PR #56 en [Actions](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53082348231), una ejecución por caso: 19:15 generando todos los fotogramas (#54: 26:53) y 8:33 con las cachés llenas (#53: 11:55). La velocidad de las máquinas de GitHub varía.
  - [Producción de la PR #56](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53115217884): 27:57. Validó todo, como se esperaba, porque el merge cambiaba los flujos de CI. `main` ya tiene las cachés nuevas.
  - De esos 8:33, 2:41 eran esperar a las pruebas del propio smoke, que iban en serie. Ahora van de tres en tres: de unos 190 a 75 s en local, sin fallos en tres rondas libres y tres con la CPU saturada. En la [PR #58](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53132836002) la ejecución completa bajó a 6:51.
  - Primera reutilización real: la producción de la PR #58 tardó 2:33, con la misma comprobación en Vercel, y `media-cache` terminó bien.
  - Con una CLI nueva, [PR #59](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53165874093) (Scrollframe 0.12.1): 23:09 en la PR, 17:28 generando fotogramas, y [1:58 en producción](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53168750885) con la caché de `main` ya renovada.
  - Resumen: PR con caché 11:55 → 6:51; producción 13–36 min → 2–3 min. La PR normal no llega al objetivo de 3–5 min: quedan el smoke (unos 100 s) y el despliegue (unos 90 s). Son ejecuciones sueltas.
  - Actualizador: fallaba desde la 0.12.0 ([31 de diciembre](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/52984301849) y [1 de enero](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53156782887)) al publicarse juntas la CLI y Core, porque tomaba por ajeno el cambio de Core en el lockfile de la raíz. Ahora lo acepta solo si es la última versión oficial. Comprobado con la 0.13.0.
  - PR del arreglo (#61): [5:46](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53169052446) en la PR y [2:27](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53170702484) en producción.
  - Primer ciclo completo tras el arreglo, Scrollframe 0.13.0: una [ejecución lanzada a mano](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53182956175) abrió la [PR #62](https://github.com/JavierCornejoLeal/scrollframe-playground/pull/62), la probó y la fusionó en 43 min, y [producción](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/53188168763) tardó 1:59. Cambió solo los 14 archivos de npm, con versión, dirección y huella iguales a las oficiales. Falta ver el mismo ciclo desde la ejecución diaria.
  - Imprevisto: 14 de esos 43 min fueron instalar FFmpeg (lo normal son unos 20 s), porque el servidor de paquetes de Ubuntu iba a 92 kB/s. Si se repite, guardar los paquetes en caché.
  - Pestaña oculta, medido en producción con Core 0.12.1: 0 descargas nuevas en 5 s en seis pruebas (HTML y React); con la 0.9.0 eran 16 y 21.
- [ ] **Fase 3 · Decidir después de medir.** Evaluar comprobaciones básicas para documentación, pruebas dirigidas para cambios visuales, validación completa de Scrollframe y pruebas exhaustivas programadas. No omitir controles por rutas mientras no se demuestre la cobertura.

## Flujo de trabajo

- Tarea 04 (Next.js): revisar primero las fuentes y luego la preparación con sus pruebas. Integrar ambas partes juntas mediante `feat/playground-04-next`.
- Tarea 05 (Angular): fuentes, preparación y pruebas en `feat/playground-05-angular`.
- Tarea 06 (Vue): fuentes, preparación y pruebas en `feat/playground-06-vue`.
- Crear una rama por tarea desde `origin/main` actualizado. La tarea 01 corresponde a `docs/playground-01-inventory`.
- Incluir las pruebas de cada cambio de comportamiento en la misma rama. Para documentación, comprobar los datos y comandos descritos.
- Preparar una PR por tarea con el alcance, las comprobaciones realizadas y las pendientes. Revisar la PR y esperar a que pase CI antes de integrarla.

## Relación con Scrollframe

- **Producción:** usa las versiones estables publicadas en npm (`@scrollframe/core`, `@scrollframe/react`, `@scrollframe/element` y `@scrollframe/cli`), fijadas en los lockfiles. Actualizar una versión es una PR más de este repositorio.
- **Previews de una versión no publicada:** se construyen a partir de un commit de Scrollframe indicado de forma explícita (SHA completo), nunca de una rama móvil. La preview muestra ese commit y no sustituye la versión de producción.
- **CI independiente:** las pruebas del playground se ejecutan en este repositorio. Un fallo aquí se informa a Scrollframe, pero no bloquea sus PR ni sus publicaciones, y el playground no abre cambios en Scrollframe.

## Experiencia y arquitectura propuestas

Un único proyecto de Vercel sirve el selector y las cinco aplicaciones compiladas por separado, sin iframes, en <https://scrollframe-playground.vercel.app>.

| Ruta | Aplicación | Integración inicial |
| --- | --- | --- |
| `/` | Selector | HTML y CSS, sin cargar las demos |
| `/react` | React + Vite | `@scrollframe/react`, renderizado en cliente |
| `/next` | Next.js | `@scrollframe/react`, exportación estática |
| `/angular` | Angular | `@scrollframe/element`, renderizado en cliente |
| `/vue` | Vue + Vite | `@scrollframe/element`, renderizado en cliente |
| `/html` | HTML + JavaScript | Web Component y póster en el HTML inicial |

PHP queda fuera de esta primera versión: `php/index.php` es un marcador de posición. Agregar nuevas rutas cuando exista una integración funcional que podamos probar.

## Ejecución local actual

Usar Node 24 y npm 12 desde la raíz, con FFmpeg instalado. Un clon limpio funciona sin pasos extra: `npm run frames` usa el vídeo corto de ejemplo `media/sample.mp4` (4,3 MB, versionado) y, si existe, el vídeo completo `hero.mp4` de la raíz (unos 82 MB, fuera de Git).

```sh
npm ci --ignore-scripts  # instala @scrollframe/cli con la versión fijada en package-lock.json
npm run frames   # genera la secuencia en dist/sequence (ignorada por Git)
npm run setup    # prepara las cinco demos con dist/sequence
npm run dev      # cinco demos y la portada en :8000; Ctrl+C para detener todo
npm run build    # compila React, Vue, Angular y Next.js en sus subrutas y reúne el sitio en dist/site
npm run preview  # Sirve dist/site en http://127.0.0.1:8000 con subrutas; detener con Ctrl+C
npm test         # Pruebas del playground; no requiere setup
```

Usá macOS, Linux o WSL con Python 3 para los servidores estáticos. Abrí las URLs de la tabla. Para iniciar una sola demo después de `setup` usá el comando correspondiente. Si un servidor se detiene, se cierran los demás. Al pulsar Ctrl+C, los servidores tienen dos segundos para terminar. Después se fuerza el cierre de los grupos que sigan activos. Un segundo Ctrl+C fuerza el cierre sin esperar. No ejecutes `dev` y `preview` a la vez.

| Demo | Desarrollo individual | URL con `npm run dev` | URL con `npm run preview` |
| --- | --- | --- | --- |
| Portada | — (solo con `npm run dev`) | http://127.0.0.1:8000 | http://127.0.0.1:8000/ |
| HTML | `npm run dev:html` | http://127.0.0.1:8080 | http://127.0.0.1:8000/html/ |
| React | `npm run dev:react` | http://127.0.0.1:5173 | http://127.0.0.1:8000/react/ |
| Next.js | `npm run dev:next` | http://127.0.0.1:3000 | http://127.0.0.1:8000/next/ |
| Angular | `npm run dev:angular` | http://127.0.0.1:4200 | http://127.0.0.1:8000/angular/ |
| Vue | `npm run dev:vue` | http://127.0.0.1:5174 | http://127.0.0.1:8000/vue/ |

Los servidores usan **copias** en `dist/shared/`, no las fuentes de `demos/`. Si cambiás las fuentes, detené los servidores, ejecutá `npm run clean` y repetí `setup` antes de arrancar otra vez. Guardá cualquier cambio que quieras conservar fuera de la salida generada.

`setup` usa `dist/sequence` por defecto; para otra carpeta, indicala con `SEQUENCE=/ruta/absoluta/sequence npm run setup`. `setup` no necesita paquetes en la raíz; solo `frames` los usa.

**Sobre `frames`:** usa `hero.mp4` si está en la raíz y, si no, `media/sample.mp4`. Necesita FFmpeg: con `--ignore-scripts` no se descarga el FFmpeg incluido en la CLI: usá uno del `PATH` o indicá su ruta con `FFMPEG_PATH=/ruta/ffmpeg npm run frames`. Ejecuta `scrollframe <vídeo> --out <carpeta temporal> --base-url /sequence` sin terminal en la entrada, por lo que la CLI solo extrae frames: no pregunta, no instala paquetes ni escribe componentes. La CLI escribe en una carpeta nueva dentro de `dist/` y el resultado pasa a `dist/sequence` solo si termina bien y contiene `manifest.json`. Si falla o se interrumpe, se descarta esa carpeta y no queda salida parcial. Si ya existe `dist/sequence`, `frames` se niega sin tocarla; apartala o borrala para generar otra. No admite argumentos adicionales. `clean` no la elimina. `setup` ejecuta `npm ci` en `demos/html` y en las copias de los cuatro frameworks. Si falta `dist/sequence/manifest.json`, ejecutá `npm run frames` o indicá otra carpeta con `SEQUENCE`.

Para volver a preparar, detené los servidores y ejecutá `npm run clean` y después `npm run setup`. **`clean` borra todo `dist/shared/` si tiene la marca `.playground` que crea `setup`**, incluidos cambios manuales ahí. No elimina `dist/npm/`, la secuencia original ni `demos/html/node_modules/`. Si la carpeta no tiene la marca, apartala primero. No uses enlaces simbólicos en `dist` ni `dist/shared`.

`setup`, `build` y `clean` rechazan argumentos adicionales. `npm run clean -- --dry-run` falla sin borrar archivos; no hay modo de simulación.

**Recuperar una instalación interrumpida** (macOS, Linux o WSL; no se admite Windows nativo):

- `.playground` identifica la salida generada. `.ready` aparece solo después de instalar todas las dependencias. Sin ambas marcas, `build`, `dev` y `preview` no arrancan.
- Si falló una instalación o venís de una versión sin `.ready`, conservá tus cambios fuera de la salida y ejecutá `npm run clean` seguido de `npm run setup`.
- Si se cortó la preparación antes de crear `.playground`, `clean` se niega a borrar la carpeta. Movela a un destino libre, por ejemplo `mv dist/shared "dist/interrumpida-$(date +%s)"`, y repetí `setup`.

### Comandos manuales equivalentes

```sh
# Preparar las cinco demos con una sola secuencia local
SEQUENCE=/ruta/absoluta/sequence
npm ci --prefix demos/html --ignore-scripts
node scripts/prepare-demo.mjs all "$SEQUENCE"

for demo in react vue angular next; do
  npm ci --prefix "dist/shared/$demo" --ignore-scripts &&
    npm run build --prefix "dist/shared/$demo" || break
done
```

`all` requiere que `dist/shared/` no exista y que el sistema de archivos admita enlaces físicos. Copia una vez el manifiesto y los WebP en `dist/shared/sequence/`. Las cinco demos acceden a los mismos archivos mediante enlaces físicos en `sequence/` (HTML) o `public/sequence/` (las demás). React y Next.js pueden importar el manifiesto durante el build. No se enlaza la carpeta original ni se copia el MP4.

Tratar la secuencia generada como de solo lectura: editar un archivo en el mismo lugar afecta a las cinco demos. Para repetir, apartar primero `dist/shared/`, incluso si falló la preparación. Los builds de Vite, Angular y Next.js generan copias adicionales en sus salidas; `npm run build` las omite al reunir `dist/site`, que sirve una sola `sequence/`.

Para preparar una sola demo se mantiene `node scripts/prepare-demo.mjs <demo> <secuencia>` con una copia independiente en `dist/npm/<demo>`. HTML obtiene el JS y CSS del paquete instalado. No se usa `.cli/` ni se copian las instalaciones originales.

Servir cada demo en la raíz de su propio servidor. Para las estáticas usar `python3 -m http.server 8080 --bind 127.0.0.1 --directory <directorio>` con uno de estos directorios: `dist/shared/html`, `dist/shared/react/dist`, `dist/shared/vue/dist` o `dist/shared/angular/dist/angular/browser`. Para Next.js usar `npm start --prefix dist/shared/next -- --hostname 127.0.0.1 --port 3000`. No servir el árbol de dependencias.

Pruebas: `node --test scripts/*.test.mjs demos/*/stage.test.mjs`. Las pruebas sintéticas no sustituyen el build ni la comprobación del scroll con la secuencia real.

**Validación de la tarea 07:** en una copia de los archivos versionados con una secuencia local externa, las cinco demos cargaron y mostraron tres frames distintos al desplazar en Chrome (390 × 844 y 1366 × 768). Solo HTML y Next.js incluyeron el póster en la respuesta inicial. Se copian el manifiesto y los WebP de `mobile`, `tablet`, `desktop` y `large`, no el vídeo. Los paquetes privados se llaman `scrollframe-demo-<demo>` para no coincidir con sus dependencias (npm `ENOSELF`). Los lockfiles de Next.js y Angular superan el contexto del revisor de modelos; los validan las pruebas, `npm ci` y el verificador. La preparación no limpia archivos antiguos; usar una salida nueva para cambiar de secuencia.

## Referencia histórica de las migraciones 02–06

Los comandos `stage.mjs` que siguen reproducen la integración antigua con carpetas locales. Los requisitos y las limitaciones de estas secciones describen esas versiones, no el flujo npm de la tarea 07.

Este inventario describe la copia local del repositorio. Las demos existen en disco, pero **todavía no se publican**: `.gitignore` excluye `angular/`, `html/`, `next/`, `php/`, `react/` y `vue/`, junto con `.cli/`, `scrollframe`, `hero.mp4`, `node_modules/` y las salidas generadas. La tarea 01 solo versiona `.gitignore` y este plan.

Desde la raíz, abrir una terminal por demo. Cada servidor sirve su aplicación en `/`, no en la futura subruta de Vercel. Los comandos fijan puertos distintos para poder compararlas en paralelo.

| Demo | Comando con dependencias instaladas | URL local |
| --- | --- | --- |
| React | `node demos/react/stage.mjs && npm run build --prefix dist/react && python3 -m http.server 5173 --bind 127.0.0.1 --directory dist/react/dist` | http://127.0.0.1:5173/ |
| Next.js | `node demos/next/stage.mjs && npm run build --prefix dist/next && npm start --prefix dist/next -- --port 3000` | http://localhost:3000/ |
| Angular | `node demos/angular/stage.mjs && npm start --prefix dist/angular -- --port 4200` | http://localhost:4200/ |
| Vue | `node demos/vue/stage.mjs && npm run dev --prefix dist/vue -- --port 5174 --strictPort` | http://localhost:5174/ |
| HTML | `node demos/html/stage.mjs && python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/html` | http://127.0.0.1:8080/ |

Las cinco demos se sirven desde las copias del repositorio; ver [Demo HTML migrada](#demo-html-migrada), [Demo React migrada](#demo-react-migrada), [Demo Next.js migrada](#demo-nextjs-migrada), [Demo Angular migrada](#demo-angular-migrada) y [Demo Vue migrada](#demo-vue-migrada). Los servidores anteriores desde `html/`, `react/`, `next/`, `angular/` y `vue/` siguen funcionando mientras se conserven las carpetas originales.

- **Dependencias:** si falta `node_modules`, ejecutar `npm ci` dentro de la demo correspondiente. Las cuatro aplicaciones requieren `@scrollframe/core` y `@scrollframe/react` o `@scrollframe/element` en archivos `.tgz` versión `0.3.0` de `.cli/local-0.5/`, que no se versionan. La demo HTML usa `index.global.js` y `scroll-sequence.css` locales, sin npm.
- **Recursos:** comprobar que `/sequence/manifest.json` responde en cada servidor y que la imagen avanza al hacer scroll. Los cinco manifiestos locales coinciden; están en `public/sequence/` salvo en HTML, donde se sirven desde `html/sequence/`.
- **Inventario verificado en disco:** cada demo tiene 235 frames numerados de `0000` a `0234` y un `poster.webp` en cada variante (`mobile`, `tablet`, `desktop`, `large`). Se verificaron los nombres y tamaños no nulos, no la reproducción en navegador.
- **Carga del manifiesto:** React y Next.js importan el JSON al compilar; Angular, Vue y HTML usan la URL `/sequence/manifest.json`. Al centralizar los recursos, mantener disponible el JSON para ambos tipos de carga.

## Demo HTML migrada

Primera demo migrada, en un paso intermedio. `demos/html/index.html` es una copia exacta de `html/index.html`, con el mismo marcado y las mismas URLs absolutas (`/index.global.js`, `/scroll-sequence.css`, `/sequence/...`), por lo que se sirve en `/`. La carpeta `html/`, incluido su `.git`, sigue ignorada y sin cambios; no se ha movido ningún original.

- **Requisito previo:** la carpeta local `html/` con `index.global.js`, `scroll-sequence.css` y `sequence/`. No se versionan ni se descargan de un CDN; un clon limpio todavía no puede ejecutar la demo.
- **Preparar:** `node demos/html/stage.mjs` copia la página versionada y solo esos tres recursos a `dist/html/`, que está ignorada. Solo usa módulos de Node, sin dependencias. Nunca borra: sobrescribe los archivos copiados y conserva cualquier otro que ya exista en `dist/html/`. Si falta un recurso, termina con código 1 sin escribir nada e indica en stderr las rutas que faltan.
  - `--assets <dir>`: carpeta con `index.global.js`, `scroll-sequence.css` y `sequence/`. Por defecto, `html/`.
  - `--out <dir>`: carpeta de destino. Por defecto, `dist/html/`.
- **Servir:** `python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/html` y abrir http://127.0.0.1:8080/.
- **Prueba:** `node --test demos/html/stage.test.mjs` prepara la demo en un directorio temporal, la sirve por HTTP y comprueba la página, que no hay URLs remotas, que el CSS, el JS, el manifiesto, los pósteres y el primer y último frame de cada variante responden con el contenido copiado, que la preparación no borra archivos y la salida exacta del comando, también cuando faltan recursos. Ninguna prueba se omite: con `html/` presente usa los recursos reales; en un clon limpio genera en el directorio temporal del sistema una copia sintética mínima (texto, sin binarios ni archivos versionados) y repite las mismas comprobaciones HTTP. Esa copia sintética solo valida la preparación y el servido, no la librería ni los frames reales.
- **Comparación en Chrome (tarea 02):** los PNG del canvas original y migrado tuvieron el mismo SHA-256 al 0 %, 50 % y 100 % del scroll en 390 × 844 y 1366 × 768. Es una comprobación puntual, no una medición de rendimiento.
- **Limitaciones:** `hero-sequence.html` no se migra porque carga la librería desde un CDN. La prueba no abre un navegador ni comprueba el scroll. Sustituir los recursos locales por `@scrollframe/element` desde npm y verificar desde un clon limpio siguen pendientes.

## Demo React migrada

Segunda demo migrada, con el mismo paso intermedio que HTML. `demos/react/` versiona solo los archivos activos de `react/`: `index.html`, `src/main.tsx`, `src/App.tsx`, `src/components/HeroSequence.tsx`, la configuración de Vite y los tres `tsconfig*.json`, copiados sin cambios salvo `App.tsx`, que ya no importa `App.css`. `src/index.css` conserva solo los colores claro y oscuro y el marco de `#root` (ancho máximo de 1126 px, bordes laterales, `min-height: 100svh`, columna flex y centrado); se descartan los estilos de la plantilla de Vite, que la demo no usa. No se versionan `App.tsx.save`, `App.css`, `src/assets/`, `icons.svg`, `README.md`, `.oxlintrc.json`, `package.json`, `package-lock.json`, `node_modules/`, `.git` ni la secuencia. La carpeta `react/` sigue ignorada y sin cambios.

- **Requisito previo:** la carpeta local `react/` con `package.json`, `node_modules/` ya instalado (con los `.tgz` de `.cli/local-0.5/`) y `public/sequence/` y `public/favicon.svg`. Un clon limpio todavía no puede construir la demo.
- **Preparar:** `node demos/react/stage.mjs` copia los archivos versionados y solo esos cuatro recursos locales a `dist/react/`, que está ignorada. Solo usa módulos de Node, sin dependencias, y no instala ni compila. Nunca borra: sobrescribe lo copiado, conserva los demás archivos de `dist/react/` y recrea los enlaces de `node_modules/.bin` con su ruta relativa para que apunten dentro de la copia. Si falta un recurso, termina con código 1 sin escribir nada e indica en stderr las rutas que faltan.
  - `--source <dir>`: carpeta con los recursos locales. Por defecto, `react/`.
  - `--out <dir>`: carpeta de destino. Por defecto, `dist/react/`.
- **Construir:** `npm run build --prefix dist/react` ejecuta `tsc -b && vite build` sobre la copia y deja el resultado en `dist/react/dist/`. No ejecutar el build dentro de `react/`.
- **Servir:** `python3 -m http.server 5173 --bind 127.0.0.1 --directory dist/react/dist` y abrir http://127.0.0.1:5173/. Servir solo `dist/react/dist/`, nunca `dist/react/`, que contiene las dependencias.
- **Prueba:** `node --test demos/react/stage.test.mjs` prepara la demo dos veces en un directorio temporal y comprueba la salida exacta del comando, que los archivos versionados y los recursos locales se copian idénticos, que no se copian `.git`, `package-lock.json`, `App.tsx.save` ni otros archivos fuera de la lista, que los enlaces de `.bin` siguen siendo relativos y apuntan dentro de la copia, que la preparación no borra archivos y que, si faltan recursos, falla sin crear la carpeta de destino. Siempre se ejecuta con una copia sintética mínima generada en el directorio temporal del sistema (texto, sin binarios), por lo que funciona en un clon limpio; si existe `react/`, repite las comprobaciones con los recursos reales.
- **Conflictos:** si la ruta de un enlace ya contiene otro archivo o enlace distinto, el comando se detiene sin borrarlo. Usar un destino nuevo con `--out`.
- **Comparación en Chrome (tarea 03):** tras compilar ambas versiones, coincidieron la geometría del scroll y los SHA-256 de los seis PNG del canvas (0 %, 50 % y 100 % en 390 × 844 y 1366 × 768).
- **Limitaciones:** la prueba no compila, no abre un navegador ni comprueba el scroll; el build y la comparación visual se verifican aparte. Sustituir los `.tgz` locales por `@scrollframe/react` desde npm, versionar `package.json` con su lockfile y verificar desde un clon limpio siguen pendientes.

## Demo Next.js migrada

Tercera demo migrada, con el mismo paso intermedio que React. `demos/next/` versiona solo los archivos activos de `next/`, copiados sin cambios: `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `app/page.module.css`, `components/HeroSequence.tsx`, `next.config.ts` y `tsconfig.json`. Se conservan el renderizado en servidor, `ScrollSequence` con el manifiesto importado al compilar, los estilos de la plantilla que definen la geometría de la página y las URLs absolutas (`/next.svg`, `/vercel.svg`, `/sequence/...`). No se versionan `favicon.ico`, los iconos SVG, `next-env.d.ts` (lo genera Next.js), `eslint.config.mjs`, `README.md`, `AGENTS.md`, `package.json`, `package-lock.json`, `node_modules/`, `.next/`, `.git` ni la secuencia. La carpeta `next/` sigue ignorada y sin cambios.

- **Requisito previo:** la carpeta local `next/` con `package.json`, `node_modules/` ya instalado (con los `.tgz` de `.cli/local-0.5/`), `public/sequence/`, `public/next.svg`, `public/vercel.svg` y `app/favicon.ico`. Un clon limpio todavía no puede construir la demo.
- **Preparar:** `node demos/next/stage.mjs` copia los archivos versionados y solo esos seis recursos locales a `dist/next/`, que está ignorada. Solo usa módulos de Node, sin dependencias, y no instala ni compila. No copia `.next/`, los iconos sin usar (`file.svg`, `globe.svg`, `window.svg`) ni los fuentes originales de `next/`. Nunca borra: sobrescribe lo copiado, conserva los demás archivos de `dist/next/` y recrea los enlaces de `node_modules/.bin` con su ruta relativa. Si falta un recurso, termina con código 1 sin escribir nada e indica en stderr las rutas que faltan.
  - `--source <dir>`: carpeta con los recursos locales. Por defecto, `next/`.
  - `--out <dir>`: carpeta de destino. Por defecto, `dist/next/`.
- **Validación de la tarea 04:** Next.js 16.4.6 prerenderizó `/` con el póster en el HTML inicial (`loading="eager"`, `fetchpriority="high"`, 2560 × 1440). Las cuatro variantes respondieron como WebP. En Chrome coincidieron con el original la geometría y los seis SHA-256 del canvas al 0 %, 50 % y 100 % en 390 × 844 y 1366 × 768. El texto alternativo sigue siendo provisional.
- **Construir:** `npm run build --prefix dist/next` ejecuta `next build` sobre la copia y deja `.next/` y los archivos que genera Next.js, como `next-env.d.ts`, dentro de `dist/next/`. `next/font/google` descarga las fuentes Geist durante el build, por lo que requiere red. No ejecutar el build dentro de `next/`.
- **Servir:** `npm start --prefix dist/next -- --port 3000` ejecuta `next start` con renderizado en servidor; abrir http://localhost:3000/. La exportación estática de la tabla de arquitectura sigue pendiente.
- **Prueba:** `node --test demos/next/stage.test.mjs` prepara la demo dos veces en un directorio temporal y comprueba la salida exacta del comando, que los archivos versionados y los recursos locales se copian idénticos, que no se copian `.next/`, `.git`, `package-lock.json`, `next-env.d.ts`, iconos sin usar ni los fuentes originales, que los enlaces de `.bin` siguen siendo relativos y apuntan dentro de la copia, que la preparación no borra archivos ni sustituye una ruta existente y que, si faltan recursos, falla sin crear la carpeta de destino. Solo usa una copia sintética mínima generada en el directorio temporal del sistema (texto, sin binarios), por lo que funciona en un clon limpio; no copia los 440 MB de `next/node_modules`.
- **Conflictos:** si la ruta de un enlace ya contiene otro archivo o enlace distinto, el comando se detiene sin borrarlo. Usar un destino nuevo con `--out`.
- **Limitaciones:** la prueba no compila, no abre un navegador ni comprueba el scroll; el build y la comparación visual se verifican aparte. Sustituir los `.tgz` locales por `@scrollframe/react` desde npm, versionar `package.json` con su lockfile y verificar desde un clon limpio siguen pendientes.

## Demo Angular migrada

Cuarta demo migrada, con el mismo paso intermedio que Next.js. `demos/angular/` conserva los archivos activos de `angular/` y desactiva la analítica de la CLI en `angular.json` para no publicar el identificador local. Incluye: `src/index.html`, `src/main.ts`, `src/styles.css`, `src/app/app.ts`, `src/app/app.html`, `src/app/app.css`, `src/app/app.config.ts`, `src/app/app.routes.ts`, `src/app/hero-sequence/hero-sequence.ts`, la prueba original `src/app/app.spec.ts`, `angular.json` y los tres `tsconfig*.json`. Se conservan la plantilla de bienvenida de Angular bajo `<app-hero-sequence />`, `<scroll-sequence>` con la URL `/sequence/manifest.json` y los estilos de `@scrollframe/element`. No se versionan `README.md`, `.editorconfig`, `.prettierrc`, `.vscode/`, `.gitignore`, `package.json`, `package-lock.json`, `node_modules/`, `.angular/`, `dist/`, `.git`, el favicon ni la secuencia. La carpeta `angular/` sigue ignorada y sin cambios.

- **Requisito previo:** la carpeta local `angular/` con `package.json`, `node_modules/` ya instalado (con los `.tgz` de `.cli/local-0.5/`), `public/sequence/` y `public/favicon.ico`. Un clon limpio todavía no puede construir la demo.
- **Preparar:** `node demos/angular/stage.mjs` copia los archivos versionados y solo esos cuatro recursos locales a `dist/angular/`, que está ignorada. Solo usa módulos de Node, sin dependencias, y no instala ni compila. No copia `.angular/`, `dist/` ni los fuentes originales de `angular/`. Nunca borra: sobrescribe lo copiado, conserva los demás archivos de `dist/angular/` y recrea los enlaces de `node_modules/.bin` con su ruta relativa. Si falta un recurso, termina con código 1 sin escribir nada e indica en stderr las rutas que faltan.
  - `--source <dir>`: carpeta con los recursos locales. Por defecto, `angular/`.
  - `--out <dir>`: carpeta de destino. Por defecto, `dist/angular/`.
- **Construir:** `npm run build --prefix dist/angular` ejecuta `ng build` sobre la copia; la caché queda en `dist/angular/.angular/` y el resultado, por la ruta predeterminada de Angular, en `dist/angular/dist/angular/browser/`. No ejecutar el build dentro de `angular/`.
- **Servir:** `npm start --prefix dist/angular -- --port 4200` ejecuta `ng serve` sobre la copia; abrir http://localhost:4200/.
- **Validación de la tarea 05:** el build de producción y las dos pruebas de Angular pasaron. En Chrome coincidieron con el original la geometría y los seis SHA-256 del canvas al 0 %, 50 % y 100 % en 390 × 844 y 1366 × 768. Los cuatro pósteres WebP respondieron; el póster aparece tras ejecutar JavaScript, no en el HTML inicial (CSR).
- **Pruebas de Angular:** `npm test --prefix dist/angular -- --watch=false` ejecuta `ng test` una vez (Vitest con jsdom) sobre la copia de `app.spec.ts`.
- **Prueba de la preparación:** `node --test demos/angular/stage.test.mjs` prepara la demo dos veces en un directorio temporal y comprueba la salida exacta del comando, que los archivos versionados y los recursos locales se copian idénticos, que no se copian `.angular/`, `dist/`, `.git`, `.vscode/`, `README.md`, `package-lock.json` ni los fuentes originales, que los enlaces de `.bin` siguen siendo relativos y apuntan dentro de la copia, que la preparación no borra archivos ni sustituye una ruta existente y que, si faltan recursos, falla sin crear la carpeta de destino. Solo usa una copia sintética mínima generada en el directorio temporal del sistema (texto, sin binarios), por lo que funciona en un clon limpio; no copia los casi 400 MB de `angular/node_modules`.
- **Conflictos:** si la ruta de un enlace ya contiene otro archivo o enlace distinto, el comando se detiene sin borrarlo. Usar un destino nuevo con `--out`.
- **Limitaciones:** la prueba no compila, no ejecuta `ng test`, no abre un navegador ni comprueba el scroll; el build, las pruebas de Angular y la comparación visual se verifican aparte. Sustituir los `.tgz` locales por `@scrollframe/element` desde npm, versionar `package.json` con su lockfile y verificar desde un clon limpio siguen pendientes.

## Demo Vue migrada

Quinta demo migrada, con el mismo paso intermedio que React. `demos/vue/` versiona solo los archivos activos de `vue/`, copiados sin cambios: `index.html`, `src/main.ts`, `src/App.vue`, `src/style.css`, `src/components/HelloWorld.vue`, `src/components/HeroSequence.vue` y los tres `tsconfig*.json`. La única diferencia intencionada está en `vite.config.ts`: `vue({ template: { compilerOptions: { isCustomElement: (tag) => tag === 'scroll-sequence' } } })`, para que Vue trate `<scroll-sequence>` como Web Component y no muestre en desarrollo el aviso `Failed to resolve component: scroll-sequence` que da el original. Se conservan la plantilla de bienvenida de Vite bajo `<HeroSequence />`, `<scroll-sequence>` con la URL `/sequence/manifest.json` y los estilos de `@scrollframe/element`. No se versionan `README.md`, `.vscode/`, `.gitignore`, `package.json`, `package-lock.json`, `node_modules/`, `dist/`, `.git`, el favicon, `icons.svg`, `src/assets/` ni la secuencia. La carpeta `vue/` sigue ignorada y sin cambios.

- **Requisito previo:** la carpeta local `vue/` con `package.json`, `node_modules/` ya instalado (con los `.tgz` de `.cli/local-0.5/`), `public/sequence/`, `public/favicon.svg`, `public/icons.svg` y `src/assets/` (`hero.png`, `vite.svg`, `vue.svg`). Un clon limpio todavía no puede construir la demo.
- **Preparar:** `node demos/vue/stage.mjs` copia los archivos versionados y solo esos ocho recursos locales a `dist/vue/`, que está ignorada. Solo usa módulos de Node, sin dependencias, y no instala ni compila. No copia `dist/` ni los fuentes originales de `vue/`. Nunca borra: sobrescribe lo copiado, conserva los demás archivos de `dist/vue/` y recrea los enlaces de `node_modules/.bin` con su ruta relativa. Si falta un recurso, termina con código 1 sin escribir nada e indica en stderr las rutas que faltan.
  - `--source <dir>`: carpeta con los recursos locales. Por defecto, `vue/`.
  - `--out <dir>`: carpeta de destino. Por defecto, `dist/vue/`.
- **Validación de la tarea 06:** en Chrome, los seis SHA-256 del canvas y la geometría coincidieron con el original al 0 %, 50 % y 100 % del scroll en 390 × 844 y 1366 × 768. Los cuatro pósteres WebP respondieron; el póster aparece tras ejecutar JavaScript, no en el HTML inicial. En desarrollo se montó el canvas sin el aviso `Failed to resolve component: scroll-sequence` de la demo original.
- **Construir:** `npm run build --prefix dist/vue` ejecuta `vue-tsc -b && vite build` sobre la copia y deja el resultado en `dist/vue/dist/`. No ejecutar el build dentro de `vue/`.
- **Servir:** `npm run dev --prefix dist/vue -- --port 5174 --strictPort` y abrir http://localhost:5174/. Para el build, servir solo `dist/vue/dist/`, nunca `dist/vue/`, que contiene las dependencias.
- **Prueba:** `node --test demos/vue/stage.test.mjs` prepara la demo dos veces en un directorio temporal y comprueba la salida exacta del comando, que los archivos versionados y los recursos locales se copian idénticos, que no se copian `dist/`, `.git`, `.vscode/`, `.gitignore`, `README.md`, `package-lock.json` ni los fuentes originales, que los enlaces de `.bin` siguen siendo relativos y apuntan dentro de la copia, que la preparación no borra archivos ni sustituye una ruta existente y que, si faltan recursos, falla sin crear la carpeta de destino. Solo usa una copia sintética mínima generada en el directorio temporal del sistema (texto, sin binarios), por lo que funciona en un clon limpio.
- **Conflictos:** si la ruta de un enlace ya contiene otro archivo o enlace distinto, el comando se detiene sin borrarlo. Usar un destino nuevo con `--out`.
- **Limitaciones:** la prueba no compila, no abre un navegador ni comprueba el scroll; el build y la comparación visual se verifican aparte. Sustituir los `.tgz` locales por `@scrollframe/element` desde npm, versionar `package.json` con su lockfile y verificar desde un clon limpio siguen pendientes.

## Migración segura desde los repositorios anidados

Cada demo es un repositorio Git anidado en la rama `master`, sin commits y con cambios en el índice o sin seguimiento. Hasta revisarla, una demo no entra en el repositorio público.

1. Antes de mover nada, guardar una copia de seguridad de cada carpeta fuera del repositorio, incluido su `.git`, y registrar `git status` de cada una.
2. Migrar una demo por tarea. Revisar sus archivos; excluir `.git`, `node_modules/`, `.next/`, `.angular/`, `dist/`, secretos y las secuencias copiadas que sustituirá la tarea 2.
3. Retirar de `.gitignore` solo la carpeta de esa demo y comprobar con `git status` que no aparecen dependencias, salidas generadas ni repositorios anidados.
4. Conservar el repositorio anidado original hasta que la demo migrada funcione desde un clon limpio. Después, retirarlo de forma explícita y nunca en la misma tarea que la migración.

## Laboratorio local: un vídeo por prueba

El [plan de trabajo](odd/tasks/video-catalog.md) pertenece al playground. La librería conserva las pruebas automatizadas del motor. El laboratorio complementa las demos normales; no cambia su portada ni su despliegue.

1. **Material.** Conservar cada vídeo completo, sin concatenar escenas. Incluir una toma aérea larga en 4K, textura fina, agua en movimiento y un patrón independiente. Registrar autores, licencias y transformaciones en créditos.
2. **Comparación.** Preparar 1080p, 1440p y 2160p a partir de la misma fuente, con el mismo encuadre y los mismos instantes. No ofrecer resoluciones superiores a la fuente.
3. **Portada.** Mostrar versión, selección de vídeo y calidad y acceso a HTML, React, Next.js, Angular y Vue. Conservar la elección al volver con el navegador.
4. **Prueba.** Mostrar solo la secuencia elegida, sin botón de vuelta, textos, gráficas ni controles adicionales que alarguen el scroll.
5. **Verificación.** Comprobar dimensiones, primer y último fotograma, cambio de sentido y vuelta a la selección. Comparar a mano con el mismo dispositivo y navegador.

Más adelante: una vista separada con gráficas comparativas, sin instrumentación en la página de prueba por defecto. La preview pública queda pendiente de la revisión y de la decisión de publicación.

## Tareas pendientes

### 1. Preparar el repositorio independiente

- [x] Inventariar las cinco demos y registrar cómo se ejecutan hoy. Ver [Ejecución local actual](#ejecución-local-actual).
- [x] Migrar la demo HTML a `demos/html/` sin mover los originales y con los recursos locales copiados a `dist/html/`. Ver [Demo HTML migrada](#demo-html-migrada).
- [x] Migrar la demo React a `demos/react/` sin mover los originales, con las dependencias y la secuencia locales copiadas a `dist/react/`. Ver [Demo React migrada](#demo-react-migrada).
- [x] Migrar la demo Next.js a `demos/next/` sin mover los originales, con las dependencias, la secuencia, los iconos y el favicon locales copiados a `dist/next/`. Ver [Demo Next.js migrada](#demo-nextjs-migrada).
- [x] Migrar la demo Angular a `demos/angular/` sin mover los originales, con las dependencias, la secuencia y el favicon locales copiados a `dist/angular/`. Ver [Demo Angular migrada](#demo-angular-migrada).
- [x] Migrar la demo Vue a `demos/vue/` sin mover los originales, con las dependencias, la secuencia, el favicon, los iconos y los recursos de la plantilla locales copiados a `dist/vue/`. Ver [Demo Vue migrada](#demo-vue-migrada).
- [x] Sustituir los `.tgz` locales y los archivos JS/CSS copiados de la demo HTML por las versiones estables de npm, fijadas en los lockfiles.
- [ ] Permitir construir una preview con los paquetes de un commit explícito de Scrollframe sin editar las demos ni cambiar los lockfiles de producción.
- [x] Verificar desde un clon limpio que se pueden instalar y ejecutar las cinco demos. Registrar el comando reproducible.

### 1.1. Comandos locales desde la raíz

- [x] Preparar e instalar las cinco demos con `npm run setup`.
- [x] Compilar con `npm run build`, ejecutar `npm test` y limpiar lo generado con `npm run clean`.
- [x] Levantar todas con `npm run dev` o una con `npm run dev:html`, `npm run dev:react`, `npm run dev:next`, `npm run dev:angular` o `npm run dev:vue`.
- [x] Servir los builds con `npm run preview`.

- [x] Distinguir las instalaciones incompletas y documentar cómo recuperarlas sin borrar carpetas ajenas.
- [x] Comprobar el cierre coordinado con procesos bloqueados e interrupciones.

### 2. Generar una sola secuencia de prueba

- [x] Versionar un vídeo corto de ejemplo, recortado y comprimido a partir de `hero.mp4` (unos 82 MB, fuera de Git), para que un clon limpio genere la secuencia sin pasos extra. `media/sample.mp4`: 4K, 15,7 s, H.264 CRF 32, 4,3 MB; genera las mismas cuatro variantes que el original.
- [x] Compartir una única copia local de la secuencia al preparar las cinco demos con `prepare-demo.mjs all`.
- [x] Generar localmente la secuencia desde `hero.mp4` con `npm run frames` (CLI 0.5.1 fijada y FFmpeg) y usarla con `npm run setup`, que la toma por defecto.
- [ ] Trasladar a Scrollframe las observaciones de la CLI recogidas en [`docs/scrollframe-feedback.md`](docs/scrollframe-feedback.md): `sharp` con avisos de seguridad, `--yes` sin modo de solo frames y salida de configuración sin terminal.
- [ ] Ejecutar la CLI de Scrollframe con FFmpeg una vez por conjunto de entradas en CI. Compartir `/sequence/manifest.json`, póster y frames entre las cinco rutas.
- [ ] Invalidar la caché cuando cambien el vídeo, la configuración o la versión de la CLI. Comprobar que el despliegue no incluye cinco copias ni el MP4 original.

### 3. Preparar demos comparables

- [ ] Generar las integraciones con la CLI publicada y comprobar que las plantillas resultantes funcionan en cada aplicación.
- [x] Igualar el contenido, la posición de la secuencia, la longitud de scroll y la configuración de calidad. Mantener el renderizado propio de cada framework. Las cinco páginas muestran únicamente la secuencia, sin texto ni enlaces; comparten el mismo reset y toman la longitud de scroll del `manifest.json`. HTML, Angular y Vue incluyen el póster en su marcado inicial. `scripts/comparable-demos.test.mjs` lo comprueba.
- [x] Sustituir los textos de ejemplo por una descripción real de la escena. Dar a cada página un título y una descripción que identifiquen la integración.

### 4. Crear el selector

- [x] Servir en local una página principal con enlaces a las cinco demos, lanzada junto con ellas por `npm run dev`. `setup` genera `dist/shared/home` desde `home/` con el paquete y la versión de cada `demos/<demo>/package.json`; `dev` la sirve en http://127.0.0.1:8000 como sexto proceso; `preview` sirve la versión con subrutas de `dist/site`.
- [x] Añadir `npm run use-scrollframe <versión>` para pasar las cinco demos a otra versión publicada de Scrollframe y dejarlas listas para probar. Acepta una versión exacta o `latest`, comprueba en npm todos los paquetes antes de escribir, fija versión y lockfile de cada demo y rehace `dist/shared` si existe la secuencia; la CLI se actualiza aparte.

- [x] Mostrar primero casa, cerveza y hamburguesa y debajo las cinco integraciones en `#frameworks`. Sustituye el diseño de solo cinco iconos en una pantalla. Probado en desarrollo y preview local a 1440, 390 y 320 px, sin desbordes. El móvil físico queda pendiente.
- [ ] Usar enlaces con nombre accesible, foco visible y respuesta sutil al pasar el cursor. Verificar navegación con teclado y pantalla táctil.
- [x] Comprobar que la portada no descarga frames ni código de las aplicaciones. En Chromium cargó las tres miniaturas `card.webp` y los iconos, sin manifiestos, fotogramas, MP4 ni scripts de las demos.

#### Ejemplos de producto y evolución de la web

- [ ] Confirmar en una preview autorizada si el sitio precompilado completo entra en el plan Hobby. Conservar calidad hasta verificarlo.
- [ ] Ejecutar `examples/test/pages.mjs` contra la preview y comprobar en un móvil físico, incluido el encuadre del vaso de cerveza.
- [ ] No retirar el proyecto original hasta que el dueño confirme el traspaso. No publicar en producción sin su visto bueno.

- [ ] Crear una portada con una demostración interactiva y un ejemplo de instalación.
- [ ] Ajustar en vivo calidad, resolución, fotogramas, longitud de scroll, suavizado, encuadre y textos.
- [ ] Generar código copiable a partir de esos ajustes.
- [ ] Mantener los videos y las demos al día con cada versión relevante.

Quedan para la futura biblioteca: identidad visual, documentación, guías, comparativas, historial de versiones y videos de presentación.

### 5. Validar las subrutas en un único build

- [x] Configurar las rutas base de Vite, Angular y Next.js. Reunir los builds en `dist/`, con `index.html` en la raíz y `sequence/` compartido. `npm run build` compila con `--base`, `--base-href` y `basePath` (exportación estática de Next.js) y reúne `dist/site`, que `npm run preview` sirve en http://127.0.0.1:8000.
- [x] Servir el resultado localmente y comprobar cada enlace, acceso directo y recarga. Verificar que scripts, estilos, manifiesto y frames responden sin errores ni cruces entre aplicaciones. Comprobado con `npm run preview` en el navegador: las cinco rutas abren directamente y se recargan; para volver al selector se usa el historial del navegador; cargan póster, canvas y los 235 frames desde `/sequence/`, sin peticiones a otras apps ni errores HTTP.
- [x] Comprobar la portada y las cinco rutas en la [preview de Vercel de la PR #40](https://scrollframe-playground-7ogum9haf-javier-cornejo.vercel.app/). Las seis URL respondieron con HTTP 200 y las cinco demos pasaron la prueba de humo (sección 7).
- [ ] Comprobar también en la preview la navegación por enlaces, la recarga y el aislamiento de recursos entre aplicaciones.

### 6. Comprobar que cada demo funciona

- [x] Añadir una comprobación de humo que abra las cinco demos en un navegador y verifique que cargan sin errores, muestran el póster y la secuencia avanza al hacer scroll. Ejecutarla al probar una release nueva. `npm run smoke` abre las cinco subrutas en Chromium con Playwright fijado en `package-lock.json`, contra `npm run preview` (http://127.0.0.1:8000) o una URL indicada. Falla con errores de página, consola o red, si el póster no se ve cargado dentro de la pantalla mientras retiene los frames, si la página no se desplaza o si el canvas no cambia al hacer scroll; un error inesperado de la comprobación también hace fallar la demo. Sus pruebas con Chromium van aparte de `npm test`: `node --test scripts/smoke.spec.mjs`. El README lo incluye en el flujo de `npm run use-scrollframe`; CI lo ejecuta en cada PR con `scripts/ci-smoke.sh` y el job de despliegue lo ejecuta también contra Vercel (sección 7).

Las métricas de SEO, rendimiento y calidad visual quedan para la sección 8.

### 7. Automatizar previews y producción

- [x] Configurar GitHub Actions en este repositorio para instalar, construir y probar las demos en cada PR, con las versiones estables de npm. `.github/workflows/ci.yml` (PR, push a `main` y manual): Node 24, npm 12 y FFmpeg de Ubuntu; `npm ci --ignore-scripts`, `npm test`, `frames`, `setup`, `build`, Chromium, `node --test scripts/smoke.spec.mjs` y `scripts/ci-smoke.sh`. Actions fijadas por SHA; cada push tiene su propia ejecución y en las PR se cancela la anterior. `scripts/ci-workflow.test.mjs` comprueba su estructura y `scripts/ci-smoke.test.mjs` el comportamiento de `scripts/ci-smoke.sh`.
- [ ] Permitir construir una preview con los paquetes de un commit explícito de Scrollframe sin editar las demos ni cambiar los lockfiles de producción. En la rama local: `.github/workflows/scrollframe-sha.yml`, solo manual, recibe el SHA completo de un commit de `main` de Scrollframe; un job sin el token de Vercel clona el repositorio público sin credenciales, verifica el commit y su pertenencia a `main`, compila y empaqueta `core`, `react` y `element` con pnpm 11.1.2 (`--ignore-scripts`, sin cachés compartidas), prepara las demos con `scripts/prepare-sha.mjs`, compila y pasa `scripts/ci-smoke.sh`; otro job nuevo sube solo el sitio estático con `scripts/vercel-deploy.sh preview` y resume SHA, URL y enlaces. La CLI de npm no cambia. `scripts/scrollframe-sha-workflow.test.mjs` comprueba su estructura. Pendiente: la primera ejecución en GitHub Actions y Vercel.
- [ ] Detectar periódicamente desde el playground nuevos commits en `main` de Scrollframe. Para cada nueva revisión detectada, resolver el SHA completo y probar sus paquetes en una preview identificada con ese SHA. Permitir repetirla manualmente sin bloquear Scrollframe.
- [ ] Detectar nuevas versiones estables de Scrollframe en npm y abrir PR. En la rama local: `.github/dependabot.yml` (diario, raíz y cinco demos, solo `@scrollframe/cli`, `core`, `element` y `react` directas, `group-by: dependency-name` para agrupar por paquete entre directorios, versiones exactas). CI compila y comprueba la PR sin desplegarla en Vercel; producción cambia al integrarla. Pendiente: la primera PR real en GitHub.
- [x] Configurar el proyecto de Vercel, confirmar el dominio y generar una preview por pull request con enlaces a las cinco rutas. Hecho: proyecto `scrollframe-playground` (equipo `javier-cornejo`, sin conexión a Git, previews públicas), variables `VERCEL_ORG_ID` y `VERCEL_PROJECT_ID` en el repositorio y job `deploy` en `.github/workflows/ci.yml`: en cada PR del repositorio sube el `dist/site` ya comprobado con `scripts/vercel-deploy.sh` (Build Output API, `vercel@69.5.1`), ejecuta `npm run smoke` contra la preview y comenta en la PR la URL y los enlaces a la portada y las cinco demos; las PR de forks se saltan. `scripts/vercel-deploy.test.mjs` prueba el script con una CLI simulada. Verificado en la [PR #40](https://github.com/JavierCornejoLeal/scrollframe-playground/pull/40).
- [x] Publicar producción desde `main`, solo con versiones estables de npm y tras superar la comprobación de humo. Hecho: en cada push a `main` el job `deploy` crea un despliegue de producción sin dominio (`--prod --skip-domain`), ejecuta `npm run smoke` contra él y solo si pasa lo promueve con `vercel promote`; un fallo deja publicada la versión anterior (probado con la CLI simulada). Producción usa el entorno `production` y nunca corre en paralelo ni se cancela a mitad. [Publicación desde main](https://github.com/JavierCornejoLeal/scrollframe-playground/actions/runs/50660387029).
- [ ] Verificar en Vercel que un fallo antes de la promoción conserva la última versión válida. Hasta ahora solo se simuló con la CLI.
- [x] Mostrar en la portada generada la versión o el commit de Scrollframe y el commit del playground. Validado en local.
- [ ] Confirmar ambos identificadores en la portada de cada despliegue.

### 8. Más adelante: métricas y pruebas visuales

Se abordarán cuando el banco de pruebas funcione en local y desplegado. Sirven para medir cada release de Scrollframe; los fallos se reportan a Scrollframe, no se corrigen aquí.

#### Pruebas visuales y funcionales

- [ ] Crear en este repositorio pruebas Playwright sobre las cinco rutas en Chromium, Firefox y WebKit, tomando como referencia las E2E de Scrollframe sin depender de su código.
- [ ] Cubrir móvil (375×667, 390×844, 412×915), tablet (768×1024) y escritorio (1366×768, 1920×1080). Complementar la emulación con dispositivos físicos.
- [ ] Comparar capturas al inicio, mitad y final del scroll. Revisar nitidez, encuadre, proporciones, fijación de la secuencia y ausencia de frames en blanco.
- [ ] Verificar la selección de imágenes según pantalla y densidad, la carga diferida y el comportamiento con movimiento reducido y ahorro de datos.

#### SEO y rendimiento por ruta

- [ ] Inspeccionar la respuesta HTML inicial, la página sin JavaScript y el DOM final por separado. Registrar cuándo aparecen el póster, su texto alternativo, sus dimensiones, la prioridad de carga y el contenido semántico.
- [ ] Ejecutar Lighthouse CI en móvil y escritorio con caché limpia por demo. Conservar resultados por ruta, commit del playground y versión o commit de Scrollframe; comparar varias ejecuciones bajo las mismas condiciones.
- [ ] Medir fluidez durante el scroll, memoria, solicitudes y bytes descargados. Revisar las URLs públicas con PageSpeed Insights.
- [ ] Fijar una línea base y acordar qué regresiones bloquean la integración en este repositorio. No actualizar automáticamente las referencias para aceptar un fallo.

Objetivos iniciales, no resultados medidos: LCP ≤ 2,5 s, CLS ≤ 0,1 e INP ≤ 200 ms. Evaluar INP con datos reales de interacción cuando estén disponibles. En Lighthouse, apuntar a rendimiento ≥ 90, SEO 100 y accesibilidad 100. Las puntuaciones no sustituyen la revisión visual ni garantizan indexación.

## Criterio de cierre

En local, un clon limpio levanta las cinco demos y su página principal con los comandos del README, y un solo comando las pasa a otra versión de Scrollframe. Desde una única URL pública se puede abrir y recargar cada implementación con la versión de Scrollframe desplegada. Al completar cada fase, adjuntar la evidencia correspondiente junto a sus tareas: comando, informe, captura o URL de preview.
