# Portada local

`index.html` es la página principal del playground. `npm run setup` la copia a `dist/shared/home/`
con el paquete y la versión de Scrollframe que declara cada `demos/<demo>/package.json`, y
`npm run dev` la sirve en <http://127.0.0.1:8000> con enlaces a los puertos de cada demo. `npm run build`
genera otra copia en `dist/site/` con enlaces a las subrutas (`/html/`, `/react/`, …), que sirve
`npm run preview`.

Los iconos de `icons/` vienen de [Simple Icons](https://simpleicons.org) (licencia CC0 1.0),
descargados de `https://cdn.simpleicons.org/<slug>` con simple-icons 16.41.0. Las marcas
pertenecen a sus titulares.
