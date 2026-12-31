# Product showcases
feat/product-showcases from f458779 • local implementation
## Specs
S1. «Perfecto me gustarian esos ejemplos» «cambialos por los que tenemos» — accepted selection: house (real estate), beer (beverage), earbuds (technology), ring (jewelry), skincare (cosmetics). Replace burger with earbuds. «la idea es dar un ejemplo de venta de un producto por asi decirlo que la gente lo vea, de ideas que pueden tener para la venta desde una web para que queden bien».
S2. «ajusta porfavor lo de las versiones revisalo que esten usando la ultima publicada 0.11.0 si no me equivoco»
## Tasks
T1 S2 | parent | 5a25e4b done | npm latest stable pins per package
T2 S1 | worker | done, commit "feat: replace the burger with three product sales pages" | product media and designed commercial stories
T3 S1 | worker | done, same commit | home, navigation and five framework integrations
T4 S1 S2 | parent | done, same commit and "fix: serve the local preview over HTTP/1.1" | staging, CI, docs and end-to-end verification
## Log
L1. Perfecto me gustarian esos ejemplos

cambialos por los que tenemos y ajusta porfavor lo de las versiones revisalo que esten usando la ultima publicada 0.11.0 si no me equivoco
L2. npm registry 0.11.1 CLI and Element; 0.9.0 Core and React. Pexels: earbuds 9636767, ring 4004214, skincare 6802248. No purchase processing, use demonstrative CTA.
L3. T1 14 direct pins and locks across seven projects, 20 tests passed and native/independent reviews approved. Parallel T2/T3 share slugs house, beer, earbuds, ring, skincare. T3 includes landing cards A house tour, A drink being poured, Wireless earbuds, A diamond ring, Skincare.
L4. Final local run: 217/217 suite, 14/14 smoke fixtures (before the preview protocol change), ten routes, 30 combinations plus burger/unknown fallback, Chromium/Firefox/WebKit at 320/1280, screenshots at 1440 and 390 reviewed. Only the ring uses contain on phones; skincare starts at 1.2 s with the bottle in hand.
L5. WebKit navigation stall under CPU saturation: HTTP/1.0 7/24 (backlog 5) and 5/24 (backlog 128), HTTP/1.1 0/24, HTTP/2 0/24. Preview now uses HTTP/1.1, Python 3.11+. Not checked: physical phone, Vercel with the new size.
