# Scrollframe 0.12.0 in the official playground
Branch chore/scrollframe-0120 from 6db0f24. Risk: item 5 (published dependencies).

## Specs
S1. «De acuerdo pues hagamoslo» — «actualizar el playground oficial a la 0.12.0».

## Tasks
- [x] T1 S1 | parent | update the seven npm projects and verify | 6c075ad
- [x] T2 S1 | independent verification and review | 6c075ad

## Log
L1. De acuerdo pues hagamoslo, por cierto esta actualizado el ROADMAP???

Porque veo tareas interesantes a realizar o las haremos despues de la 1.0.0??
L2. Reproduced run 52984301849 locally: ./package-lock.json: unexpected change in "node_modules/@scrollframe/core". CLI pulls core transitively. Keep the bot's guard intact.
L3. Node 24.15 (CLI requires >=22.12), npm 12.2: clean installs, 217/217 tests, 14/14 browser tests, build, five demos and examples smoke passed. Chromium, Firefox and WebKit at 320 and 1280. No physical phone tested.
L4. Independent structural check 7/7; parent verified 15 registry entries including integrity, dependencies and peers. Native review approved (review-ec987bf72c0ada73). Deployment separate.
