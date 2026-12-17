// Staging test for the Angular demo, through the CLI only, against a synthetic
// stand-in for angular/ (temp dir, text only) so it runs in a clean checkout.
// Never builds and never touches angular/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const demo = join(root, 'demos/angular');
const stager = join(demo, 'stage.mjs');
const TRACKED = [
  'angular.json',
  'src/app/app.config.ts',
  'src/app/app.css',
  'src/app/app.html',
  'src/app/app.routes.ts',
  'src/app/app.spec.ts',
  'src/app/app.ts',
  'src/app/hero-sequence/hero-sequence.ts',
  'src/index.html',
  'src/main.ts',
  'src/styles.css',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.spec.json',
];
const LOCAL = ['package.json', 'node_modules', 'public/sequence', 'public/favicon.ico'];

function tempDir(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Minimal stand-in for angular/, plus original sources and outputs never copied.
function writeFixture(dir) {
  const files = {
    'package.json': '{"name":"angular","scripts":{"build":"ng build","test":"ng test"}}\n',
    'package-lock.json': '{}\n',
    'node_modules/tool/cli.js': 'console.log("synthetic tool")\n',
    'public/favicon.ico': 'synthetic icon',
    'public/sequence/manifest.json': '{"frameCount":1,"baseUrl":"/sequence"}\n',
    'public/sequence/mobile/frame-0000.webp': 'synthetic frame',
    'src/app/app.ts': 'export class Original {}\n',
    'angular.json': '{}\n',
    'README.md': '# original\n',
    '.vscode/tasks.json': '{}\n',
    '.angular/cache/stale': 'stale',
    'dist/angular/browser/index.html': 'stale',
    '.git/HEAD': 'ref: refs/heads/master\n',
  };
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
  mkdirSync(join(dir, 'node_modules/.bin'));
  symlinkSync('../tool/cli.js', join(dir, 'node_modules/.bin/tool'));
  return dir;
}

const stage = (...args) => spawnSync(process.execPath, [stager, ...args], { cwd: root, encoding: 'utf8' });
const sameFile = (a, b) => readFileSync(a).equals(readFileSync(b));
const listFiles = (dir, prefix = '') =>
  readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(dir, name) : [name];
  }).sort();

test('stages the Angular demo and repeats without deleting', (t) => {
  const source = writeFixture(tempDir(t, 'scrollframe-angular-fixture-'));
  const out = tempDir(t, 'scrollframe-angular-');
  writeFileSync(join(out, 'keep.txt'), 'previous');

  for (const run of ['first', 'repeat']) {
    const result = stage('--source', source, '--out', out);
    assert.equal(result.stderr, '', run);
    assert.equal(result.stdout, `Angular demo staged in ${out}\n`, run);
    assert.equal(result.status, 0, run);

    assert.deepEqual(readdirSync(out).sort(), [
      'angular.json', 'keep.txt', 'node_modules', 'package.json', 'public', 'src',
      'tsconfig.app.json', 'tsconfig.json', 'tsconfig.spec.json',
    ]);
    assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'previous', 'staging never deletes');
    assert.deepEqual(listFiles(out, 'src'), TRACKED.filter((name) => name.startsWith('src/')));
    assert.deepEqual(readdirSync(join(out, 'public')).sort(), ['favicon.ico', 'sequence']);
    for (const name of TRACKED) assert.ok(sameFile(join(demo, name), join(out, name)), name);
    for (const name of ['package.json', 'public/favicon.ico']) assert.ok(sameFile(join(source, name), join(out, name)), name);
    assert.deepEqual(listFiles(out, 'public/sequence'), listFiles(source, 'public/sequence'));

    const link = join(out, 'node_modules/.bin/tool');
    assert.ok(lstatSync(link).isSymbolicLink());
    assert.equal(readlinkSync(link), '../tool/cli.js');
    assert.ok(realpathSync(link).startsWith(realpathSync(out) + sep));
  }
});

test('does not delete an existing file to create a bin link', (t) => {
  const source = writeFixture(tempDir(t, 'scrollframe-angular-fixture-'));
  const out = tempDir(t, 'scrollframe-angular-');
  const file = join(out, 'node_modules/.bin/tool');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'original');

  const result = stage('--source', source, '--out', out);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, `No se puede reemplazar la ruta existente: ${file}\n`);
  assert.equal(result.status, 1);
  assert.equal(readFileSync(file, 'utf8'), 'original');
});

test('fails without writing when the local inputs are missing', (t) => {
  const partial = tempDir(t, 'scrollframe-angular-src-');
  writeFileSync(join(partial, 'package.json'), '{}\n');
  const out = join(tempDir(t, 'scrollframe-angular-out-'), 'dist');

  const result = stage('--source', partial, '--out', out);
  assert.equal(result.stdout, '');
  assert.equal(
    result.stderr,
    `Faltan recursos locales de la demo Angular: ${LOCAL.slice(1).map((name) => join(partial, name)).join(', ')}\n`,
  );
  assert.equal(result.status, 1);
  assert.equal(existsSync(out), false);
});
