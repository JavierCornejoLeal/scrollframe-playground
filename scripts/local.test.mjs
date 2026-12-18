import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These fixtures use POSIX shell commands. On Windows run the suite in WSL.
const test = process.platform === 'win32' ? nodeTest.skip : nodeTest;

// Fixture versions differ from the real demos to prove setup reads each package.json.
const versions = [['html', '@scrollframe/element', '1.0.1'], ['react', '@scrollframe/react', '1.0.2'],
  ['next', '@scrollframe/react', '1.0.3'], ['angular', '@scrollframe/element', '1.0.4'], ['vue', '@scrollframe/element', '1.0.5']];

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'local-demos-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content = '') => {
    const path = join(cwd, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, { mode: 0o755 });
  };
  for (const file of ['package.json', 'scripts/local.mjs', 'scripts/home.mjs', 'home']) {
    cpSync(new URL('../' + file, import.meta.url), join(cwd, file), { recursive: true });
  }
  for (const [demo, pkg, version] of versions) {
    write(`demos/${demo}/package.json`, JSON.stringify({ dependencies: { '@scrollframe/core': '7.7.7', [pkg]: version } }));
  }
  write('custom frames/manifest.json', '{}');
  write('scripts/prepare-demo.mjs', `import { appendFileSync, mkdirSync } from 'node:fs';
    appendFileSync('calls', 'prepare ' + process.argv.slice(2).join(' ') + '\\n');
    if (process.argv[2] !== 'all') process.exit(2);
    mkdirSync('dist/shared', { recursive: true });`);
  write('bin/npm', '#!/bin/sh\necho "$@" >> calls\n');
  const run = (action, env = { SEQUENCE: 'custom frames' }) => {
    const args = JSON.parse(readFileSync(join(cwd, 'package.json'))).scripts[action].split(' ');
    assert.equal(args.shift(), 'node');
    const base = { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` };
    delete base.SEQUENCE;
    const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', env: { ...base, ...env } });
    return { status, stdout, stderr };
  };
  const calls = () => existsSync(join(cwd, 'calls')) ? readFileSync(join(cwd, 'calls'), 'utf8') : '';
  return { cwd, run, write, calls };
}

const frameworks = ['react', 'vue', 'angular', 'next'];
const ok = { status: 0, stdout: '', stderr: '' };
test('setup instala HTML, prepara all y luego instala las cuatro aplicaciones', t => {
  const { cwd, run, calls } = fixture(t);
  assert.deepEqual(run('setup'), ok);
  assert.ok(existsSync(join(cwd, 'dist/shared/.ready')));
  assert.equal(calls(), 'ci --prefix demos/html --ignore-scripts\nprepare all custom frames\n'
    + frameworks.map(d => `ci --prefix dist/shared/${d} --ignore-scripts\n`).join(''));
});

const packageTexts = html => [...html.matchAll(/data-demo="(\w+)">([^<]*)</g)].map(([, demo, text]) => [demo, text]);
const withoutPackages = html => html.replace(/(data-demo="\w+">)[^<]*/g, '$1');

test('setup genera la portada con el paquete y la versión de cada demo', t => {
  const { cwd, run } = fixture(t);
  assert.deepEqual(run('setup'), ok);
  const source = readFileSync(join(cwd, 'home/index.html'), 'utf8');
  const home = readFileSync(join(cwd, 'dist/shared/home/index.html'), 'utf8');
  assert.deepEqual(packageTexts(home), versions.map(([demo, pkg, version]) => [demo, `${pkg} ${version}`]));
  assert.equal(withoutPackages(home), withoutPackages(source));
  const icons = readdirSync(join(cwd, 'home/icons')).sort();
  assert.deepEqual(icons, ['angular.svg', 'html5.svg', 'nextdotjs.svg', 'react.svg', 'vuedotjs.svg']);
  assert.deepEqual(readdirSync(join(cwd, 'dist/shared/home')).sort(), ['icons', 'index.html']);
  assert.deepEqual(readdirSync(join(cwd, 'dist/shared/home/icons')).sort(), icons);
  for (const icon of icons) {
    assert.deepEqual(readFileSync(join(cwd, 'dist/shared/home/icons', icon)), readFileSync(join(cwd, 'home/icons', icon)));
  }
});

test('setup falla sin .ready si una demo no declara su paquete de Scrollframe', t => {
  const { cwd, run, write, calls } = fixture(t);
  write('demos/vue/package.json', JSON.stringify({ dependencies: { '@scrollframe/core': '7.7.7' } }));
  assert.deepEqual(run('setup'), { status: 1, stdout: '',
    stderr: 'Falta @scrollframe/react o @scrollframe/element en demos/vue/package.json.\n' });
  assert.equal(calls(), 'ci --prefix demos/html --ignore-scripts\nprepare all custom frames\n'
    + frameworks.map(d => `ci --prefix dist/shared/${d} --ignore-scripts\n`).join(''));
  assert.equal(existsSync(join(cwd, 'dist/shared/.ready')), false);
  assert.deepEqual(run('build'), { status: 1, stdout: '', stderr: 'Ejecutá npm run setup antes de compilar.\n' });
});

test('setup usa por defecto la secuencia de npm run frames en dist/sequence', t => {
  const { run, write, calls } = fixture(t);
  write('dist/sequence/manifest.json', '{}');
  assert.deepEqual(run('setup', {}), ok);
  assert.equal(calls(), 'ci --prefix demos/html --ignore-scripts\nprepare all dist/sequence\n'
    + frameworks.map(d => `ci --prefix dist/shared/${d} --ignore-scripts\n`).join(''));
});

test('setup sin secuencia indica npm run frames y no instala nada', t => {
  const { cwd, run, calls } = fixture(t);
  assert.deepEqual(run('setup', {}), { status: 1, stdout: '',
    stderr: 'Falta dist/sequence/manifest.json. Ejecutá npm run frames o indicá otra carpeta con SEQUENCE.\n' });
  assert.equal(calls(), '');
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
});

test('build compila las cuatro aplicaciones preparadas; HTML ya es estático', t => {
  const { run, calls, write } = fixture(t);
  write('dist/shared/.playground');
  write('dist/shared/.ready');
  assert.deepEqual(run('build'), ok);
  assert.equal(calls(), frameworks.map(d => `run build --prefix dist/shared/${d}\n`).join(''));
});

test('clean solo elimina la salida de setup y admite repetir', t => {
  const { cwd, run, write } = fixture(t);
  write('dist/npm/keep', 'original');
  assert.deepEqual(run('setup'), ok);
  assert.deepEqual(run('clean'), ok);
  assert.deepEqual(run('clean'), ok);
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
  assert.equal(readFileSync(join(cwd, 'dist/npm/keep'), 'utf8'), 'original');
});

test('clean conserva una carpeta que no creó setup', t => {
  const { cwd, run, write } = fixture(t);
  write('dist/shared/keep', 'original');
  assert.deepEqual(run('clean'), { status: 1, stdout: '', stderr: 'No se reconoce dist/shared como salida de setup.\n' });
  assert.equal(readFileSync(join(cwd, 'dist/shared/keep'), 'utf8'), 'original');
});

test('clean rechaza --dry-run sin borrar la salida marcada', t => {
  const { cwd, write } = fixture(t);
  write('dist/shared/.playground');
  write('dist/shared/keep', 'original');
  const result = spawnSync(process.execPath, ['scripts/local.mjs', 'clean', '--dry-run'], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'No se admiten argumentos adicionales.\n');
  assert.equal(readFileSync(join(cwd, 'dist/shared/keep'), 'utf8'), 'original');
  assert.ok(existsSync(join(cwd, 'dist/shared/.playground')));
});

test('una instalación fallida no permite compilar pero sí limpiar', t => {
  const { cwd, run, calls, write } = fixture(t);
  write('bin/npm', '#!/bin/sh\necho "$@" >> calls\nif [ "$3" = dist/shared/vue ]; then exit 8; fi\n');
  assert.deepEqual(run('setup'), { status: 8, stdout: '', stderr: '' });
  const expected = 'ci --prefix demos/html --ignore-scripts\nprepare all custom frames\n'
    + 'ci --prefix dist/shared/react --ignore-scripts\nci --prefix dist/shared/vue --ignore-scripts\n';
  assert.equal(calls(), expected);
  assert.equal(existsSync(join(cwd, 'dist/shared/.ready')), false);
  assert.equal(existsSync(join(cwd, 'dist/shared/home')), false);
  assert.deepEqual(run('build'), { status: 1, stdout: '', stderr: 'Ejecutá npm run setup antes de compilar.\n' });
  assert.equal(calls(), expected);
  assert.deepEqual(run('clean'), ok);
  assert.equal(existsSync(join(cwd, 'dist/shared')), false);
});
