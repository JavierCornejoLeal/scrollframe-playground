# Scrollframe 0.12.1 in the official playground
Branch chore/scrollframe-0121 from 2050334. Risk: item 5 (published dependencies).

## Specs
S1. «Paso el playground a la 0.12.1 y te doy una vista previa nueva para que la pruebes en el móvil» — «dale». The public site is not touched until the user has tried it.

## Tasks
- [x] T1 S1 | parent | the seven npm projects at 0.12.1, lock files checked against npm
- [ ] T2 S1 | user | try the preview on a phone, then merge

## Log
L1. 0.12.1 changes how frames are downloaded (hidden tab, lost connection, leaving the page) and needs Node 22.12 for the command, like 0.12.0. No demo code changes.
L2. Done by hand again: the scheduled update rejects the core that comes with the command (run 52984301849).
