#!/usr/bin/env node
// Prepare a demo for the published npm packages in the ignored dist/npm/<name>:
// copies only allowlisted sources, configs, package.json/package-lock.json and
// template assets from demos/<name>/, plus a local sequence folder. The all mode links a shared copy;
// never deletes, installs or builds. The html demo takes its JS/CSS from
// demos/html/node_modules/@scrollframe/element (run npm ci --prefix demos/html first).
//
// Usage: node scripts/prepare-demo.mjs <html|react|next|angular|vue|all> <path-to-sequence>
import { copyFileSync, linkSync, lstatSync, mkdirSync, readdirSync, statSync } from 'node:fs';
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

// Follows symlinks, so linked inputs are validated and copied as real files.
const stat = (path) => statSync(path, { throwIfNoEntry: false });
// Each set may have a lighter <set>-light copy (CLI 0.6+, listed under lightSets) for slow connections.
const VARIANTS = ['mobile', 'tablet', 'desktop', 'large'].flatMap((set) => [set, `${set}-light`]);
const args = process.argv.slice(2);
if (args.length !== 2) fail('Uso: node scripts/prepare-demo.mjs <html|react|next|angular|vue|all> <ruta-a-secuencia>');
const [target, sequenceArg] = args;
const shared = target === 'all';
const sharedRoot = join(root, 'dist/shared');
if (shared && lstatSync(sharedRoot, { throwIfNoEntry: false })) {
  fail('Ya existe dist/shared. Usa una salida limpia para preparar las cinco demos.');
}
const names = shared ? Object.keys(DEMOS) : [target];
for (const name of names) {
  if (!Object.hasOwn(DEMOS, name)) fail(`Demo no válida: ${name}. Usa html, react, next, angular, vue o all.`);

  const { required } = DEMOS[name];
  const missing = required.filter((path) => !stat(join(root, 'demos', name, path)));
  if (missing.length > 0) {
    const hint = name === 'html' ? '. Ejecuta antes: npm ci --prefix demos/html' : '';
    fail(`Faltan entradas requeridas de la demo ${name}: ${missing.map((p) => `demos/${name}/${p}`).join(', ')}${hint}`);
  }
}
const sequence = resolve(sequenceArg);
if (!stat(sequence)?.isDirectory()) fail(`No existe la carpeta de secuencia: ${sequenceArg}`);
if (!stat(join(sequence, 'manifest.json'))?.isFile()) {
  fail(`Falta el manifest de la secuencia: ${join(sequenceArg, 'manifest.json')}`);
}
const frames = VARIANTS.flatMap((variant) => {
  const dir = join(sequence, variant);
  if (!stat(dir)?.isDirectory()) return [];
  return readdirSync(dir)
    .filter((entry) => entry.endsWith('.webp') && stat(join(dir, entry))?.isFile())
    .map((entry) => join(variant, entry));
});
if (frames.length === 0) fail(`La secuencia no contiene frames WebP: ${sequenceArg}`);

// Overwrites copied files on repeat runs. Symlinks are followed and written as real files.
function copy(from, to, path, mediaPath) {
  const stats = stat(from);
  if (stats?.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from)) {
      const child = path ? `${path}/${entry}` : entry;
      // The sequence comes only from the CLI argument, never from the demo folder.
      if (!SKIP.has(entry) && child !== mediaPath) copy(join(from, entry), join(to, entry), child, mediaPath);
    }
  } else if (stats?.isFile()) {
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(from, to);
  }
}

const paths = ['manifest.json', ...frames];
function prepareMedia(source, destination, transfer) {
  for (const path of paths) {
    const to = join(destination, path);
    mkdirSync(dirname(to), { recursive: true });
    transfer(join(source, path), to);
  }
}

// Only link generated files to one another, never to the user's originals.
const canonical = join(sharedRoot, 'sequence');
if (shared) {
  mkdirSync(join(root, 'dist'), { recursive: true });
  mkdirSync(sharedRoot);
  prepareMedia(sequence, canonical, copyFileSync);
}
for (const name of names) {
  const { required, optional } = DEMOS[name];
  const relativeOut = shared ? `dist/shared/${name}` : `dist/npm/${name}`;
  const out = join(root, relativeOut);
  const mediaPath = name === 'html' ? 'sequence' : 'public/sequence';
  const present = [...required, ...optional.filter((path) => stat(join(root, 'demos', name, path)))];
  for (const path of present) {
    // html only ships index.html and the element JS/CSS, flattened by basename. Keep those
    // basenames unique and never allowlist a directory for html.
    copy(join(root, 'demos', name, path), join(out, name === 'html' ? basename(path) : path), path, mediaPath);
  }
  const media = join(out, mediaPath);
  if (shared) {
    prepareMedia(canonical, media, linkSync);
    continue;
  }
  prepareMedia(sequence, media, copyFileSync);
  console.log(`Demo ${name} preparada en ${relativeOut}`);
  console.log(name === 'html'
    ? `Sirve ${relativeOut} como sitio estático.`
    : `Siguiente paso: npm ci --prefix ${relativeOut} && npm run build --prefix ${relativeOut}`);
}
if (shared) console.log('Cinco demos preparadas en dist/shared con una sola secuencia.');
