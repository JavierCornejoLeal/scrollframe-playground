#!/usr/bin/env node
// Prepare a demo for the published npm packages in the ignored dist/npm/<name>:
// copies only allowlisted sources, configs, package.json/package-lock.json and
// template assets from demos/<name>/, plus a local sequence folder. Copies only;
// never deletes, installs or builds. The html demo takes its JS/CSS from
// demos/html/node_modules/@scrollframe/element (run npm ci --prefix demos/html first).
//
// Usage: node scripts/prepare-demo.mjs <html|react|next|angular|vue> <path-to-sequence>
import { copyFileSync, lstatSync, mkdirSync, readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ELEMENT = 'node_modules/@scrollframe/element/dist';
const VITE = ['index.html', 'package.json', 'package-lock.json', 'src', 'tsconfig.app.json', 'tsconfig.json',
  'tsconfig.node.json', 'vite.config.ts'];
// required: must exist; optional: copied when present. Directories are copied recursively.
const DEMOS = {
  html: { required: ['index.html', `${ELEMENT}/index.global.js`, `${ELEMENT}/scroll-sequence.css`], optional: [] },
  react: { required: VITE, optional: ['public'] },
  vue: { required: VITE, optional: ['public'] },
  next: { required: ['package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json', 'app', 'components'],
    optional: ['public', 'next-env.d.ts', 'eslint.config.mjs'] },
  angular: { required: ['angular.json', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json',
    'tsconfig.spec.json', 'src'], optional: ['public'] },
};
// Never copied from inside allowlisted directories; public/sequence comes from the CLI argument.
const SKIP = new Set(['node_modules', '.next', '.angular', 'dist', '.DS_Store', 'stage.mjs', 'stage.test.mjs']);

function fail(message) {
  console.error(message);
  process.exit(1);
}

const stat = (path) => lstatSync(path, { throwIfNoEntry: false });
const args = process.argv.slice(2);
if (args.length !== 2) fail('Uso: node scripts/prepare-demo.mjs <html|react|next|angular|vue> <ruta-a-secuencia>');
const [name, sequenceArg] = args;
if (!Object.hasOwn(DEMOS, name)) fail(`Demo no válida: ${name}. Usa html, react, next, angular o vue.`);

const { required, optional } = DEMOS[name];
const missing = required.filter((path) => !stat(join(root, 'demos', name, path)));
if (missing.length > 0) {
  const hint = name === 'html' ? '. Ejecuta antes: npm ci --prefix demos/html' : '';
  fail(`Faltan entradas requeridas de la demo ${name}: ${missing.map((p) => `demos/${name}/${p}`).join(', ')}${hint}`);
}
const sequence = resolve(sequenceArg);
if (!stat(sequence)?.isDirectory()) fail(`No existe la carpeta de secuencia: ${sequenceArg}`);
if (!stat(join(sequence, 'manifest.json'))?.isFile()) {
  fail(`Falta el manifest de la secuencia: ${join(sequenceArg, 'manifest.json')}`);
}

// Overwrites copied files on repeat runs; regular files and directories only.
function copy(from, to, path = '') {
  const stats = stat(from);
  if (stats.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from)) {
      const child = path ? `${path}/${entry}` : entry;
      if (!SKIP.has(entry) && child !== 'public/sequence') copy(join(from, entry), join(to, entry), child);
    }
  } else if (stats.isFile()) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
}

const relativeOut = `dist/npm/${name}`;
const out = join(root, relativeOut);
const present = [...required, ...optional.filter((path) => stat(join(root, 'demos', name, path)))];
for (const path of present) {
  // html only ships index.html, the element JS/CSS (flattened) and the sequence.
  copy(join(root, 'demos', name, path), join(out, name === 'html' ? basename(path) : path), path);
}
// The source directory may also contain the private video or unrelated files.
const media = join(out, name === 'html' ? 'sequence' : 'public/sequence');
mkdirSync(media, { recursive: true });
copyFileSync(join(sequence, 'manifest.json'), join(media, 'manifest.json'));
for (const variant of ['mobile', 'tablet', 'desktop', 'large']) {
  const dir = join(sequence, variant);
  if (!stat(dir)?.isDirectory()) continue;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith('.webp')) {
      copy(join(dir, entry.name), join(media, variant, entry.name));
    }
  }
}

console.log(`Demo ${name} preparada en ${relativeOut}`);
console.log(name === 'html'
  ? `Sirve ${relativeOut} como sitio estático.`
  : `Siguiente paso: npm ci --prefix ${relativeOut} && npm run build --prefix ${relativeOut}`);
