// Staging test for the React demo, through the CLI only. Always runs against a
// synthetic stand-in for react/ (temp dir, text only) and, when the local react/
// checkout exists, also against the real one. Never builds and never touches react/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const demo = join(root, 'demos/react');
const stager = join(demo, 'stage.mjs');
const TRACKED = [
  'index.html',
  'src/App.tsx',
  'src/components/HeroSequence.tsx',
  'src/index.css',
  'src/main.tsx',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
];
const LOCAL = ['package.json', 'node_modules', 'public/sequence', 'public/favicon.svg'];
const localReact = join(root, 'react');

function tempDir(t, prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

// Minimal stand-in for react/, plus files the stager must never copy.
function writeFixture(dir) {
  const files = {
    'package.json': '{"name":"react","scripts":{"build":"tsc -b && vite build"}}\n',
    'package-lock.json': '{}\n',
    'node_modules/tool/cli.js': 'console.log("synthetic tool")\n',
    'public/favicon.svg': '<svg xmlns="http://www.w3.org/2000/svg"/>\n',
    'public/icons.svg': '<svg/>\n',
    'public/sequence/manifest.json': '{"frameCount":1,"baseUrl":"/sequence"}\n',
    'public/sequence/mobile/frame-0000.webp': 'synthetic frame',
    'src/App.tsx.save': 'backup',
    'src/App.css': '.counter{}\n',
    'src/assets/hero.png': 'not a png',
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

function stage(...args) {
  return spawnSync(process.execPath, [stager, ...args], { cwd: root, encoding: 'utf8' });
}

function listFiles(dir, prefix = '') {
  return readdirSync(join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const name = prefix ? `${prefix}/${entry.name}` : entry.name;
    return entry.isDirectory() ? listFiles(dir, name) : [name];
  }).sort();
}

function sameFile(a, b) {
  return readFileSync(a).equals(readFileSync(b));
}

function assertStaged(source, out) {
  assert.deepEqual(readdirSync(out).sort(), [
    'index.html', 'keep.txt', 'node_modules', 'package.json', 'public', 'src',
    'tsconfig.app.json', 'tsconfig.json', 'tsconfig.node.json', 'vite.config.ts',
  ]);
  assert.equal(readFileSync(join(out, 'keep.txt'), 'utf8'), 'previous', 'staging never deletes');
  assert.deepEqual(listFiles(out, 'src'), TRACKED.filter((name) => name.startsWith('src/')));
  assert.deepEqual(readdirSync(join(out, 'public')).sort(), ['favicon.svg', 'sequence']);
  for (const name of TRACKED) assert.ok(sameFile(join(demo, name), join(out, name)), name);
  for (const name of ['package.json', 'public/favicon.svg', 'public/sequence/manifest.json']) {
    assert.ok(sameFile(join(source, name), join(out, name)), name);
  }
  assert.deepEqual(listFiles(out, 'public/sequence'), listFiles(source, 'public/sequence'));
  // HeroSequence imports the manifest relative to its own file.
  assert.ok(existsSync(join(out, 'src/components/../../public/sequence/manifest.json')));

  // npm bin links stay relative and resolve inside the staged copy.
  const bin = join(out, 'node_modules/.bin');
  const links = readdirSync(join(source, 'node_modules/.bin')).sort();
  assert.deepEqual(readdirSync(bin).sort(), links);
  assert.ok(links.length > 0);
  for (const link of links) {
    assert.ok(lstatSync(join(bin, link)).isSymbolicLink(), link);
    assert.equal(readlinkSync(join(bin, link)), readlinkSync(join(source, 'node_modules/.bin', link)));
    assert.ok(!isAbsolute(readlinkSync(join(bin, link))), link);
    assert.ok(realpathSync(join(bin, link)).startsWith(realpathSync(out) + sep), link);
  }
}

const sources = [['synthetic fixture', null]];
if (existsSync(localReact)) sources.push(['local react/ checkout', localReact]);

for (const [label, local] of sources) {
  test(`stages the React demo into a fresh directory (${label})`, (t) => {
    const source = local ?? writeFixture(tempDir(t, 'scrollframe-react-fixture-'));
    const out = tempDir(t, 'scrollframe-react-');
    writeFileSync(join(out, 'keep.txt'), 'previous');

    for (const run of ['first', 'repeat']) {
      const result = stage('--source', source, '--out', out);
      assert.equal(result.stderr, '', run);
      assert.equal(result.stdout, `React demo staged in ${out}\n`, run);
      assert.equal(result.status, 0, run);
      assertStaged(source, out);
    }
  });
}

test('does not delete an existing file to create a bin link', (t) => {
  const source = writeFixture(tempDir(t, 'react-fixture-'));
  const out = tempDir(t, 'react-output-');
  const file = join(out, 'node_modules/.bin/tool');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, 'original');
  const result = stage('--source', source, '--out', out);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, `No se puede reemplazar la ruta existente: ${file}\n`);
  assert.equal(readFileSync(file, 'utf8'), 'original');
});

test('fails without writing when the local inputs are missing', (t) => {
  const empty = tempDir(t, 'scrollframe-react-src-');
  writeFileSync(join(empty, 'package.json'), '{}\n');
  const out = join(tempDir(t, 'scrollframe-react-out-'), 'dist');

  const result = stage('--source', empty, '--out', out);
  assert.equal(result.stdout, '');
  assert.equal(
    result.stderr,
    `Faltan recursos locales de la demo React: ${LOCAL.slice(1).map((name) => join(empty, name)).join(', ')}\n`,
  );
  assert.equal(result.status, 1);
  assert.equal(existsSync(out), false);
});
