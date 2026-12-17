#!/usr/bin/env node
// Stage the HTML demo into dist/html: the tracked page plus an explicit list of
// local runtime assets from the ignored html/ checkout. Copies only; never deletes.
//
// Usage: node demos/html/stage.mjs [--assets <dir>] [--out <dir>]
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const RUNTIME_ASSETS = ['index.global.js', 'scroll-sequence.css', 'sequence'];

const { values } = parseArgs({
  options: {
    assets: { type: 'string', default: join(root, 'html') },
    out: { type: 'string', default: join(root, 'dist/html') },
  },
});
const assets = resolve(values.assets);
const out = resolve(values.out);

const missing = RUNTIME_ASSETS.filter((name) => !existsSync(join(assets, name)));
if (missing.length > 0) {
  console.error(`Faltan recursos locales de la demo HTML: ${missing.map((name) => join(assets, name)).join(', ')}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(root, 'demos/html/index.html'), join(out, 'index.html'));
for (const name of RUNTIME_ASSETS) {
  cpSync(join(assets, name), join(out, name), { recursive: true });
}
console.log(`HTML demo staged in ${out}`);
