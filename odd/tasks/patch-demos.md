# Patch demo development dependencies
Branch: fix/patch-demos from main fb2a51d. Keep the frame-generation worktree untouched.

## Specs
S1. “Corregir Next.js y Angular ahora (recomendado)” — “Actualizar los tres paquetes compatibles en una rama aislada y verificar las demos. Dejar sharp pendiente de una CLI compatible.”
S2. “cross-spawn” 7.0.6 → 7.1.1, “minimatch” 11.0.9 → 11.0.10 in Next.js; “css-what” 8.0.0 → 8.1.0 in Angular.

## Tasks
T1 [done] S1–S2 | Refresh lockfiles and verify demos | worker + verifier | fd3495c

## Log
L1. OKay, corrigamos estos problemas
L2. Corregir Next.js y Angular ahora (recomendado)
L3. Original npm audit returned 1 for both demos. No CLI changes.
L4. Both clean installs and production builds passed with local media. npm audit: zero findings in both demos. 49 tests passed; independent comparison confirmed only three entries changed. Review review-c8416897de88ffe3 approved.
