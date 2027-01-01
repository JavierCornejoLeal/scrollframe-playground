# Faster playground CI
perf/ci-fast from 6db0f24 • local only
## Specs
S1. «los tests para subir lo de playground son excesivamente largos» «Me gustaria revisar esto para que no tarden tanto porque molesta algo» — phase 1: cache media, remove duplicate setup, parallelize independent work and replace fixed waits.
S2. «es mas para subir a pro obviamente tiene que pasar 2 veces entre comillas lo mismos tests no?» — phase 2: reuse verified equivalent results for production including automatic updates; full fallback and remote smoke before promotion.
S3. «añadelo todo esto en el roadmap acuerdate de que dbemos de ir actualizandolo para saber exactamente lo que hemos ido haciendo» — document phases, measurements and pending selective validation (phase 3).
## Tasks
T1 S1 S3 | worker | done 0704a91 | media cache, install and parallel CI
T2 S1 S3 | worker | done bdbfb49 | condition-based browser checks
T3 S2 S3 | parent | done 4d4d99e | verify provenance and integrity, reuse in production with fallback
T4 S1 S2 S3 | parent | pending | integrated validation and roadmap
## Log
L1. Perfecto empezemos con esas fases, añadelo todo esto en el roadmap acuerdate de que dbemos de ir actualizandolo para saber exactamente lo que hemos ido haciendo
L2. Baseline #54: 26:53 + 35:44, including 42:23 frame generation. #53: 11:55 + 13:02. No changes to Scrollframe or remote rules. No publishing.
L3. 1902917 roadmap baseline. Parallel browser and provenance work on disjoint surfaces. #55 required 19:32 for sample and examples; changing the CLI must still exercise the real generator.
L4. Local CI order: 312/312 suite, 14/14 fixtures, ten routes, matrix and three engines, 4:20 with warm caches; fixtures (190 s) are the critical path. restore-site verified against the real PR #53 artifact with a name-mapping gh wrapper and a longer download limit. Media in dist/site identical to the generated folders, so media-cache can feed main after a reuse.
L5. Native review approved (risk, resilience, reliability). Its three advisories fixed in a follow-up commit: late failed frames, bounded background wait with uploaded log, optional media-cache job.
L6. Slice boundary: over 1,600 lines because the provenance check and its 72 tests travel with the workflow that uses them. Not measured in Actions yet; phase 3 stays pending.
