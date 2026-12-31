import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { products, writeHome } from './home.mjs';

export const site = 'dist/site';
const shared = 'dist/shared';
// npm run build writes the product pages into examples/public, served under /examples.
const examples = products.map(slug => `examples/public/${slug}/index.html`);
// Where each demo's static output lands in dist/shared after npm run build.
const outputs = { html: 'html', react: 'react/dist', next: 'next/out', angular: 'angular/dist/angular/browser',
  vue: 'vue/dist' };
// The HTML page loads its script and styles from the root, like the other demos load their builds.
const htmlAssets = /(href|src)="\/(scroll-sequence\.css|index\.global\.js)"/g;

// Assembles dist/site: the home page at the root, each demo under /<demo>/ and one /sequence/.
// The caller removes the previous dist/site first.
export function writeSite() {
  const missing = [...Object.values(outputs).map(dir => `${shared}/${dir}/index.html`),
    `${shared}/sequence/manifest.json`, ...examples].find(file => !existsSync(file));
  if (missing) throw new Error('Falta ' + missing + '. Revisá setup y build.');
  const page = `${shared}/html/index.html`;
  const html = readFileSync(page, 'utf8');
  if (html.match(htmlAssets)?.length !== 2) throw new Error('No se encuentran el script y los estilos en ' + page + '.');
  writeHome(site, { site: true });
  for (const [demo, dir] of Object.entries(outputs)) {
    // Each build carries its own copy of the sequence; the site serves the shared one.
    const skip = new Set(['sequence', 'examples'].map(path => resolve(shared, dir, path)));
    cpSync(`${shared}/${dir}`, `${site}/${demo}`, { recursive: true, filter: from => !skip.has(resolve(from)) });
  }
  writeFileSync(`${site}/html/index.html`, html.replace(htmlAssets, '$1="/html/$2"'));
  cpSync(`${shared}/sequence`, `${site}/sequence`, { recursive: true });
  // Old media caches can outlive a product. Never publish retired pages or source clips.
  cpSync('examples/public', `${site}/examples`, {
    recursive: true,
    filter: path => path !== 'examples/public/burger' && !/\.mp4$/i.test(path),
  });
}
