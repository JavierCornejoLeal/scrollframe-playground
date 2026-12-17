#!/usr/bin/env node
// Stage the Vue demo into dist/vue: the tracked sources plus an explicit list of
// local inputs from the ignored vue/ checkout (package.json, installed
// node_modules, sequence, favicon, icons and template assets).
// Copies only; never deletes or builds.
// Then build the copy with: npm run build --prefix dist/vue
//
// Usage: node demos/vue/stage.mjs [--source <dir>] [--out <dir>]
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, readlinkSync, symlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const demo = join(root, 'demos/vue');
const TRACKED = [
  'index.html',
  'src/App.vue',
  'src/components/HelloWorld.vue',
  'src/components/HeroSequence.vue',
  'src/main.ts',
  'src/style.css',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
];
const LOCAL = [
  'package.json',
  'node_modules',
  'public/sequence',
  'public/favicon.svg',
  'public/icons.svg',
  'src/assets/hero.png',
  'src/assets/vite.svg',
  'src/assets/vue.svg',
];

const { values } = parseArgs({
  options: {
    source: { type: 'string', default: join(root, 'vue') },
    out: { type: 'string', default: join(root, 'dist/vue') },
  },
});
const source = resolve(values.source);
const out = resolve(values.out);

const missing = LOCAL.filter((name) => !existsSync(join(source, name)));
if (missing.length > 0) {
  console.error(`Faltan recursos locales de la demo Vue: ${missing.map((name) => join(source, name)).join(', ')}`);
  process.exit(1);
}

// Overwrites copied files on repeat runs; symlinks (npm's relative .bin links)
// are recreated verbatim and an existing different path is never replaced.
function copy(from, to) {
  const stats = lstatSync(from);
  if (stats.isDirectory()) {
    mkdirSync(to, { recursive: true });
    for (const entry of readdirSync(from)) copy(join(from, entry), join(to, entry));
  } else if (stats.isSymbolicLink()) {
    const target = readlinkSync(from);
    const current = lstatSync(to, { throwIfNoEntry: false });
    if (current?.isSymbolicLink() && readlinkSync(to) === target) return;
    if (current) {
      console.error(`No se puede reemplazar la ruta existente: ${to}`);
      process.exit(1);
    }
    symlinkSync(target, to);
  } else {
    copyFileSync(from, to);
  }
}

for (const [from, names] of [[demo, TRACKED], [source, LOCAL]]) {
  for (const name of names) {
    mkdirSync(dirname(join(out, name)), { recursive: true });
    copy(join(from, name), join(out, name));
  }
}
console.log(`Vue demo staged in ${out}`);
