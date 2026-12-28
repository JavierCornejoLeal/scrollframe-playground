// Public CLI tests for scripts/prepare-demo.mjs against a synthetic temp repo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./prepare-demo.mjs', import.meta.url));
const NOISE = ['node_modules/pkg/index.js', '.next/cache', 'stage.mjs', 'stage.test.mjs', 'public/sequence/old.webp', 'dist/x.js'];
const FIXTURES = {
  html: ['index.html', 'package.json', 'package-lock.json',
    'node_modules/@scrollframe/element/dist/index.global.js', 'node_modules/@scrollframe/element/dist/scroll-sequence.css'],
  react: ['index.html', 'package.json', 'package-lock.json', 'src/main.tsx', 'public/favicon.svg',
    'tsconfig.app.json', 'tsconfig.json', 'tsconfig.node.json', 'vite.config.ts'],
  vue: ['index.html', 'package.json', 'package-lock.json', 'src/main.ts', 'src/assets/vue.svg', 'public/favicon.svg',
    'tsconfig.app.json', 'tsconfig.json', 'tsconfig.node.json', 'vite.config.ts'],
  next: ['package.json', 'package-lock.json', 'next.config.ts', 'tsconfig.json', 'app/page.tsx', 'app/favicon.ico',
    'components/HeroSequence.tsx', 'public/next.svg'],
  angular: ['angular.json', 'package.json', 'package-lock.json', 'tsconfig.json', 'tsconfig.app.json',
    'tsconfig.spec.json', 'src/main.ts', 'public/favicon.ico'],
};
const EXPECTED = {
  html: ['index.global.js', 'index.html', 'scroll-sequence.css', 'sequence/desktop/0001.webp', 'sequence/manifest.json'],
};

function write(file, content = file) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
}

function files(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(dir, join(entry.parentPath, entry.name)))
    .sort();
}

function setup(t, name = 'react', { omit = [], sequence = ['manifest.json', 'desktop/0001.webp'] } = {}) {
  const repo = mkdtempSync(join(tmpdir(), 'prepare-demo-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  mkdirSync(join(repo, 'scripts'));
  copyFileSync(script, join(repo, 'scripts/prepare-demo.mjs'));
  for (const file of [...FIXTURES[name], ...NOISE].filter((f) => !omit.includes(f))) write(join(repo, 'demos', name, file), file);
  for (const file of sequence) write(join(repo, 'seq', file));
  return repo;
}

function run(repo, ...args) {
  return spawnSync(process.execPath, ['scripts/prepare-demo.mjs', ...args], { cwd: repo, encoding: 'utf8' });
}

function assertRejected(repo, result, stderr) {
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, `${stderr}\n`);
  assert.equal(existsSync(join(repo, 'dist')), false);
}

for (const name of Object.keys(FIXTURES)) {
  test(`prepara ${name} solo con entradas permitidas y la secuencia`, (t) => {
    const repo = setup(t, name);
    write(join(repo, 'seq/hero.mp4'));
    write(join(repo, 'seq/desktop/notes.txt'));
    const result = run(repo, name, 'seq');
    const out = join(repo, 'dist/npm', name);
    const next = name === 'html'
      ? `Sirve dist/npm/${name} como sitio estático.`
      : `Siguiente paso: npm ci --prefix dist/npm/${name} && npm run build --prefix dist/npm/${name}`;
    assert.equal(result.status, 0);
    assert.equal(result.stderr, '');
    assert.equal(result.stdout, `Demo ${name} preparada en dist/npm/${name}\n${next}\n`);
    const sequence = name === 'html' ? [] : ['public/sequence/desktop/0001.webp', 'public/sequence/manifest.json'];
    assert.deepEqual(files(out), EXPECTED[name] ?? [...FIXTURES[name], ...sequence].sort());
  });
}

test('all comparte una sola secuencia entre las cinco demos sin enlazar el original', (t) => {
  const repo = setup(t, 'html');
  for (const [demo, paths] of Object.entries(FIXTURES)) {
    for (const path of paths) write(join(repo, 'demos', demo, path));
  }
  write(join(repo, 'seq/hero.mp4'));
  write(join(repo, 'seq/desktop/poster.webp'));
  const shared = join(repo, 'dist/shared');
  const result = run(repo, 'all', 'seq');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout, 'Cinco demos preparadas en dist/shared con una sola secuencia.\n');
  const media = ['desktop/0001.webp', 'desktop/poster.webp', 'manifest.json'];
  assert.deepEqual(files(join(shared, 'sequence')), media);
  for (const path of media) {
    const source = join(repo, 'seq', path);
    const canonical = join(shared, 'sequence', path);
    const { dev, ino, nlink } = lstatSync(canonical);
    assert.equal(nlink, 6);
    assert.notEqual(ino, lstatSync(source).ino);
    assert.deepEqual(readFileSync(canonical), readFileSync(source));
    for (const demo of Object.keys(FIXTURES)) {
      const folder = join(shared, demo, demo === 'html' ? 'sequence' : 'public/sequence');
      assert.deepEqual(files(folder), media);
      const entry = lstatSync(join(folder, path));
      assert.ok(entry.isFile());
      assert.deepEqual([entry.dev, entry.ino], [dev, ino]);
    }
  }
});

// CLI 0.6 adds a lighter <set>-light folder per set, listed under lightSets; the player loads it on a slow connection.
test('copia las carpetas ligeras de cada set junto a las normales', (t) => {
  const sets = ['mobile', 'tablet', 'desktop', 'large'];
  const media = ['manifest.json', ...sets.flatMap((set) => [`${set}/0001.webp`, `${set}-light/0001.webp`])];
  const repo = setup(t, 'react', { sequence: [...media, 'other-light/0001.webp'] });
  const result = run(repo, 'react', 'seq');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(files(join(repo, 'dist/npm/react/public/sequence')), media.sort());
  const shared = setup(t, 'html', { sequence: media });
  for (const [demo, paths] of Object.entries(FIXTURES)) {
    for (const path of paths) write(join(shared, 'demos', demo, path));
  }
  assert.equal(run(shared, 'all', 'seq').status, 0);
  for (const demo of Object.keys(FIXTURES)) {
    const folder = join(shared, 'dist/shared', demo, demo === 'html' ? 'sequence' : 'public/sequence');
    assert.deepEqual(files(folder), media.sort(), demo);
  }
});

test('all no mezcla secuencias con una salida anterior', (t) => {
  const repo = setup(t);
  const marker = join(repo, 'dist/shared/keep.txt');
  write(marker, 'original');
  const result = run(repo, 'all', 'seq');
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'Ya existe dist/shared. Usa una salida limpia para preparar las cinco demos.\n');
  assert.deepEqual(files(join(repo, 'dist')), ['shared/keep.txt']);
  assert.equal(readFileSync(marker, 'utf8'), 'original');
});

test('la demo html copia JS y CSS desde @scrollframe/element instalado', (t) => {
  const repo = setup(t, 'html');
  assert.equal(run(repo, 'html', 'seq').status, 0);
  assert.equal(readFileSync(join(repo, 'dist/npm/html/index.global.js'), 'utf8'), 'node_modules/@scrollframe/element/dist/index.global.js');
});

test('repetir conserva archivos existentes en la salida', (t) => {
  const repo = setup(t);
  write(join(repo, 'dist/npm/react/keep.txt'));
  assert.equal(run(repo, 'react', 'seq').status, 0);
  assert.equal(run(repo, 'react', 'seq').status, 0);
  assert.ok(existsSync(join(repo, 'dist/npm/react/keep.txt')));
});

test('rechaza nombres de demo no válidos sin escribir', (t) => {
  const repo = setup(t);
  for (const name of ['php', '../react', 'React']) {
    assertRejected(repo, run(repo, name, 'seq'), `Demo no válida: ${name}. Usa html, react, next, angular, vue o all.`);
  }
});

test('rechaza argumentos incompletos sin escribir', (t) => {
  const repo = setup(t);
  const usage = 'Uso: node scripts/prepare-demo.mjs <html|react|next|angular|vue|all> <ruta-a-secuencia>';
  assertRejected(repo, run(repo), usage);
  assertRejected(repo, run(repo, 'react'), usage);
  assertRejected(repo, run(repo, 'react', 'seq', 'extra'), usage);
});

test('rechaza una secuencia inexistente o sin manifest.json', (t) => {
  const repo = setup(t);
  assertRejected(repo, run(repo, 'react', 'nope'), 'No existe la carpeta de secuencia: nope');
  const empty = setup(t, 'react', { sequence: ['desktop/0001.webp'] });
  assertRejected(empty, run(empty, 'react', 'seq'), 'Falta el manifest de la secuencia: seq/manifest.json');
});

test('rechaza una secuencia sin frames WebP sin escribir', (t) => {
  const repo = setup(t, 'react', { sequence: ['manifest.json', 'desktop/notes.txt'] });
  assertRejected(repo, run(repo, 'react', 'seq'), 'La secuencia no contiene frames WebP: seq');
});

test('sigue enlaces simbólicos de la secuencia y copia archivos reales', (t) => {
  const repo = setup(t, 'react', { sequence: [] });
  write(join(repo, 'frames/manifest.json'));
  write(join(repo, 'frames/desktop/0001.webp'));
  mkdirSync(join(repo, 'seq'));
  symlinkSync(join(repo, 'frames/manifest.json'), join(repo, 'seq/manifest.json'));
  symlinkSync(join(repo, 'frames/desktop'), join(repo, 'seq/desktop'));
  symlinkSync(join(repo, 'seq'), join(repo, 'linked-seq'));
  assert.equal(run(repo, 'react', 'linked-seq').status, 0);
  const frame = join(repo, 'dist/npm/react/public/sequence/desktop/0001.webp');
  assert.equal(lstatSync(frame).isFile(), true);
  assert.equal(readFileSync(frame, 'utf8'), join(repo, 'frames/desktop/0001.webp'));
});

test('copia entradas requeridas que son enlaces simbólicos', (t) => {
  const repo = setup(t, 'react', { omit: ['src/main.tsx'] });
  write(join(repo, 'shared/main.tsx'), 'linked source');
  rmSync(join(repo, 'demos/react/src'), { recursive: true, force: true });
  mkdirSync(join(repo, 'demos/react/src'));
  symlinkSync(join(repo, 'shared/main.tsx'), join(repo, 'demos/react/src/main.tsx'));
  assert.equal(run(repo, 'react', 'seq').status, 0);
  assert.equal(readFileSync(join(repo, 'dist/npm/react/src/main.tsx'), 'utf8'), 'linked source');
});

test('omite dependencias y salidas anidadas dentro de carpetas permitidas', (t) => {
  const repo = setup(t);
  for (const file of ['src/node_modules/pkg/index.js', 'src/dist/app.js', 'src/.DS_Store']) write(join(repo, 'demos/react', file));
  assert.equal(run(repo, 'react', 'seq').status, 0);
  assert.deepEqual(files(join(repo, 'dist/npm/react/src')), ['main.tsx']);
});

test('rechaza entradas requeridas ausentes sin escribir', (t) => {
  const react = setup(t, 'react', { omit: ['package-lock.json', 'src/main.tsx'] });
  assertRejected(react, run(react, 'react', 'seq'),
    `Faltan entradas requeridas de la demo react: demos/react/package-lock.json, demos/react/src`);
  const html = setup(t, 'html', { omit: ['node_modules/@scrollframe/element/dist/index.global.js'] });
  assertRejected(html, run(html, 'html', 'seq'),
    'Faltan entradas requeridas de la demo html: demos/html/node_modules/@scrollframe/element/dist/index.global.js'
    + '. Ejecuta antes: npm ci --prefix demos/html');
});
