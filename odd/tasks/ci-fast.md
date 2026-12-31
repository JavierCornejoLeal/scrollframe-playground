# Faster playground CI
perf/ci-fast from 6db0f24 • local only
## Specs
S1. «los tests para subir lo de playground son excesivamente largos» «Me gustaria revisar esto para que no tarden tanto porque molesta algo» — phase 1: cache media, remove duplicate setup, parallelize independent work and replace fixed waits.
S2. «es mas para subir a pro obviamente tiene que pasar 2 veces entre comillas lo mismos tests no?» — phase 2: reuse verified equivalent results for production including automatic updates; full fallback and remote smoke before promotion.
S3. «añadelo todo esto en el roadmap acuerdate de que dbemos de ir actualizandolo para saber exactamente lo que hemos ido haciendo» — document phases, measurements and pending selective validation (phase 3).
## Tasks
T1 S1 S3 | worker | pending | media cache, install and parallel CI
T2 S1 S3 | worker | pending | condition-based browser checks
T3 S2 S3 | parent | pending | verify provenance and integrity, reuse in production with fallback
T4 S1 S2 S3 | parent | pending | integrated validation and roadmap
## Log
L1. Perfecto empezemos con esas fases, añadelo todo esto en el roadmap acuerdate de que dbemos de ir actualizandolo para saber exactamente lo que hemos ido haciendo
L2. Baseline #54: 26:53 + 35:44, including 42:23 frame generation. #53: 11:55 + 13:02. No changes to Scrollframe or remote rules. No publishing.
