# Playground controls

Sources: `home/switcher.js`, `demos/next/app/globals.css`, `demos/react/src/index.css`, `demos/vue/src/style.css`. The demos use system-ui, #111 on #fff.

## Colors

| Role | Value | Source |
|---|---|---|
| `ink` | `#111` | home/switcher.js |
| `paper` | `#fff` | home/switcher.js |
| `muted` | `#555` | home/switcher.js |
| `edge` | `#ccc` | home/switcher.js |
| `outline` | `#1a73e8` | home/switcher.js |
| `border` | `#e5e5e5` | home/switcher.js |
| `hover` | `#f2f2f2` | home/switcher.js |
| `surface` | `rgb(255 255 255/.94)` | home/switcher.js |

## Typography

| Role | Value | Source |
|---|---|---|
| `control` | `600 1rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif` | home/switcher.js |
| `label` | `500 .8125rem/1.2 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif` | home/switcher.js |

## Spacing

| Role | Value | Source |
|---|---|---|
| `gap` | `.375rem` | home/switcher.js |
| `padding` | `.25rem` | home/switcher.js |
| `inset` | `.5rem` | home/switcher.js |

## Radius

| Role | Value | Source |
|---|---|---|
| `control` | `.5rem` | home/switcher.js |
| `toolbar` | `.75rem` | home/switcher.js |

## Shadows

| Role | Value | Source |
|---|---|---|
| `toolbar` | `0 2px 12px rgb(0 0 0/.12)` | home/switcher.js |

## Motion

Static controls: no transitions or stagger, including reduced motion (`home/switcher.js`).

## Components

Use one fixed top-right row, native selects and visible focus. Respect safe areas and keep accessible labels when compact.
