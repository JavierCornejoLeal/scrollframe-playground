# Observaciones para Scrollframe

Problemas de `@scrollframe/cli` detectados al usarla desde el playground. Esta nota no
exige cambios en el playground: es material para trasladar al repositorio de Scrollframe
cuando convenga. Versión observada: `@scrollframe/cli@0.5.1`.

## 1. `sharp` con avisos de seguridad conocidos

- **Qué pasa:** la CLI declara `sharp@^0.34.0`. El lockfile instala `sharp@0.34.5`, y
  `npm audit --package-lock-only` informa tres avisos de severidad alta:
  - [GHSA-f88m-g3jw-g9cj](https://github.com/advisories/GHSA-f88m-g3jw-g9cj): versiones `<0.35.0`.
  - [GHSA-rgj7-g3m4-5g8c](https://github.com/advisories/GHSA-rgj7-g3m4-5g8c): versiones `<0.35.4`.
  - [GHSA-wq5f-xc86-pv6w](https://github.com/advisories/GHSA-wq5f-xc86-pv6w): versiones `<0.35.5`.
- **Por qué no se corrige desde aquí:** la versión corregida, `0.35.5`, queda fuera del rango
  `^0.34.0`. Forzarla con `overrides` sin verificar la compatibilidad de la CLI sería arriesgado.
- **Propuesta:** subir la dependencia a `sharp@^0.35.5` en la CLI tras comprobar la extracción.

## 2. `--yes` no permite generar solo frames en una carpeta propia

- **Reproducción:**
  ```sh
  scrollframe hero.mp4 --yes --out dist/sequence --base-url /sequence
  ```
  Termina con código 2 y este mensaje:
  ```text
  Setting up with --yes also needs --framework. Nothing was changed.
  For only the frames, leave out -o and --base-url, or leave out --yes (in a terminal, answer n).
  ```
- **Por qué importa:** para extraer solo los frames en una carpeta elegida, sin preguntas,
  hay que quitar `--yes` y ejecutar la CLI sin terminal en la entrada estándar. Es lo que hace
  `scripts/frames.mjs`, pero depende de un comportamiento implícito.
- **Propuesta:** una opción explícita para generar solo los frames, por ejemplo
  `--frames-only`, o que `--yes` con `--out` y sin `--framework` signifique solo frames.

## 3. Salida de configuración cuando no hay terminal

- **Reproducción:** ejecutar la CLI sin terminal con una carpeta de salida absoluta:
  ```sh
  scrollframe hero.mp4 --frames 2 --out /tmp/probe --base-url /sequence </dev/null
  ```
  Además del resumen de extracción, imprime:
  ```text
  import manifest from ".//tmp/probe/manifest.json";
  <ScrollSequence manifest={manifest} alt="Describe the scene" />

  Note: this project was not recognised, so the example above may not work in it.
  ```
- **Problemas:**
  - La ruta del `import` concatena `./` con una ruta absoluta y queda `.//tmp/...`.
  - Sin terminal, la sugerencia de integración no aporta nada y ensucia la salida de
    scripts como `npm run frames`.
- **Propuesta:** calcular la ruta relativa al proyecto y omitir la sugerencia cuando no haya
  terminal o solo se generen frames.
