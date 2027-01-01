# The scheduled Scrollframe update works again
Branch fix/updater-core from ed21ec3. Risk: item 2 (it decides which dependency changes are trusted), item 5 (it leads to production).

## Specs
S1. «Que el playground se actualice solo otra vez: hoy falla y lo hago a mano» — "Dale caña". Run 52984301849: ./package-lock.json: unexpected change in "node_modules/@scrollframe/core".
S2. (parent) The checks stay as strict. The core that comes with the command may move only where the project does not pin it, and only to the published latest: same version, address, integrity and kind of dependency. Anything else restores every file.

## Tasks
- [x] T1 S1-S2 | parent | script and tests
- [ ] T2 S1-S2 | user | merge. From then on the bot updates, tests, merges and publishes the playground by itself, as it did before.

## Log
L1. Since 0.12.0 the command asks for one exact core, so updating it in the root project moves core too.
L2. One test red before the change, 20 of 20 after. With the real npm, a copy of main goes from 0.12.0 to 0.12.1 in the seven projects, and a second run says unchanged.
