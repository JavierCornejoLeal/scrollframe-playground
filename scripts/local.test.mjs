import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'local-demos-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content = '') => {
    const path = join(cwd, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, { mode: 0o755 });
  };
  for (const file of ['package.json', 'scripts/local.mjs']) cpSync(new URL('../' + file, import.meta.url), join(cwd, file));
  write('custom frames/manifest.json', '{}');
  write('scripts/prepare-demo.mjs', `import { mkdirSync } from 'node:fs';
    if (process.argv[2] !== 'all' || process.argv[3] !== 'custom frames') process.exit(2);
    mkdirSync('dist/shared', { recursive: true });`);
  write('bin/npm', '#!/bin/sh\necho "$@" >> calls\n');
  const run = (action) => {
    const args = JSON.parse(readFileSync(join(cwd, 'package.json'))).scripts[action].split(' ');
    assert.equal(args.shift(), 'node');
    const { status, stdout, stderr } = spawnSync(process.execPath, args, { cwd, encoding: 'utf8',
      env: { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}`, SEQUENCE: 'custom frames' } });
    return { status, stdout, stderr };
  };
  return { cwd, run, write, calls: () => readFileSync(join(cwd, 'calls'), 'utf8') };
}

const frameworks = ['react', 'vue', 'angular', 'next'];
const ok = { status: 0, stdout: '', stderr: '' };
test('setup instala HTML, prepara all y luego instala las cuatro aplicaciones', t => {
  const { run, calls } = fixture(t);
  assert.deepEqual(run('setup'), ok);
  assert.equal(calls(), ['demos/html', ...frameworks.map(d => `dist/shared/${d}`)]
    .map(dir => `ci --prefix ${dir} --ignore-scripts\n`).join(''));
});

test('build compila las cuatro aplicaciones preparadas; HTML ya es estático', t => {
  const { run, calls, write } = fixture(t);
  write('dist/shared/.playground');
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
