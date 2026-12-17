// Staging test for the Next.js demo, through the CLI only, against a synthetic
// stand-in for next/ (temp dir, text only) so it runs in a clean checkout.
// Never builds and never touches next/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const demo = join(root, 'demos/next');
const stager = join(demo, 'stage.mjs');
const TRACKED = [
  'app/globals.css',
  'app/layout.tsx',
  'app/page.module.css',
  'app/page.tsx',
  'components/HeroSequence.tsx',
  'next.config.ts',
  'tsconfig.json',
];
const LOCAL = ['package.json', 'node_modules', 'public/sequence', 'public/next.svg', 'public/vercel.svg', 'app/favicon.ico'];

function tempDir(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Minimal stand-in for next/, plus original sources and outputs never copied.
function writeFixture(dir) {
  const files = {
    'package.json': '{"name":"next","scripts":{"build":"next build"}}\n',
    'package-lock.json': '{}\n',
    'node_modules/tool/cli.js': 'console.log("synthetic tool")\n',
    'public/next.svg': '<svg id="next"/>\n',
    'public/vercel.svg': '<svg id="vercel"/>\n',
    'public/file.svg': '<svg id="unused"/>\n',
    'public/sequence/manifest.json': '{"frameCount":1,"baseUrl":"/sequence"}\n',
    'public/sequence/mobile/frame-0000.webp': 'synthetic frame',
    'app/favicon.ico': 'synthetic icon',
    'app/page.tsx': 'export default function Original() {}\n',
    'components/HeroSequence.tsx': '// original\n',
    'next-env.d.ts': '// generated\n',
    '.next/BUILD_ID': 'stale',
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

test('stages the Next.js demo and repeats without deleting', (t) => {
  const source = writeFixture(tempDir(t, 'scrollframe-next-fixture-'));
  const out = tempDir(t, 'scrollframe-next-');
  writeFileSync(join(out, 'keep.txt'), 'previous');

  for (const run of ['first', 'repeat']) {
    const result = stage('--source', source, '--out', out);
    assert.equal(result.stderr, '', run);
    assert.equal(result.stdout, `Next.js demo staged in ${out}\n`, run);
    assert.equal(result.status, 0, run);

    assert.deepEqual(readdirSync(out).sort(), [
      'app', 'components', 'keep.txt', 'next.config.ts', 'node_modules', 'package.json', 'public', 'tsconfig.json',
    ]);
    assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'previous', 'staging never deletes');
    assert.deepEqual(listFiles(out, 'app'), ['app/favicon.ico', ...TRACKED.filter((name) => name.startsWith('app/'))]);
    assert.deepEqual(readdirSync(join(out, 'public')).sort(), ['next.svg', 'sequence', 'vercel.svg']);
    for (const name of TRACKED) assert.ok(sameFile(join(demo, name), join(out, name)), name);
    for (const name of LOCAL.filter((name) => name !== 'node_modules' && name !== 'public/sequence')) {
      assert.ok(sameFile(join(source, name), join(out, name)), name);
    }
    assert.deepEqual(listFiles(out, 'public/sequence'), listFiles(source, 'public/sequence'));
    // HeroSequence imports the manifest relative to its own file.
    assert.ok(existsSync(join(out, 'components/../public/sequence/manifest.json')));

    const link = join(out, 'node_modules/.bin/tool');
    assert.ok(lstatSync(link).isSymbolicLink());
    assert.equal(readlinkSync(link), '../tool/cli.js');
    assert.ok(realpathSync(link).startsWith(realpathSync(out) + sep));
  }
});

test('does not delete an existing file to create a bin link', (t) => {
  const source = writeFixture(tempDir(t, 'scrollframe-next-fixture-'));
  const out = tempDir(t, 'scrollframe-next-');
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
  const partial = tempDir(t, 'scrollframe-next-src-');
  writeFileSync(join(partial, 'package.json'), '{}\n');
  const out = join(tempDir(t, 'scrollframe-next-out-'), 'dist');

  const result = stage('--source', partial, '--out', out);
  assert.equal(result.stdout, '');
  assert.equal(
    result.stderr,
    `Faltan recursos locales de la demo Next.js: ${LOCAL.slice(1).map((name) => join(partial, name)).join(', ')}\n`,
  );
  assert.equal(result.status, 1);
  assert.equal(existsSync(out), false);
});
