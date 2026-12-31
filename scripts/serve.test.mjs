import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

// These fixtures use POSIX shell commands. On Windows run the suite in WSL.
const test = process.platform === 'win32' ? nodeTest.skip : nodeTest;

const demos = ['html', 'react', 'next', 'angular', 'vue'];
const home = 'python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/shared/home';
const files = ['shared/.playground', 'shared/.ready', 'shared/home/index.html', 'shared/html/index.html', 'site/index.html'];
const site = 'python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/site --protocol HTTP/1.1';
const dev = [
  'python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/shared/html',
  'npm run dev --prefix dist/shared/react -- --host 127.0.0.1 --port 5173 --strictPort',
  'npm run dev --prefix dist/shared/next -- --hostname 127.0.0.1 --port 3000',
  'npm run start --prefix dist/shared/angular -- --host 127.0.0.1 --port 4200',
  'npm run dev --prefix dist/shared/vue -- --host 127.0.0.1 --port 5174 --strictPort',
];

// The five product pages, served by their own script on port 4192.
const examples = 'npm run dev --prefix examples';
for (const [action, expected] of [['dev', [home, ...dev, examples]], ['preview', [site]],
  ...demos.map((name, i) => [`dev:${name}`, [dev[i]]])]) {
  test(`${action} lanza los servidores solicitados y propaga el fallo de uno`, t => {
    const cwd = mkdtempSync(join(tmpdir(), 'serve-'));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const write = (file, content = '') => {
      mkdirSync(dirname(join(cwd, file)), { recursive: true });
      writeFileSync(join(cwd, file), content, { mode: 0o755 });
    };
    const scripts = JSON.parse(readFileSync(new URL('../package.json', import.meta.url))).scripts;
    assert.ok(scripts[action]);
    cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
    for (const file of files) write('dist/' + file);
    for (const bin of ['npm', 'python3']) write('bin/' + bin, `#!/bin/sh
      echo "${bin} $@" >> calls
      i=0
      while [ "$i" -lt 100 ]; do
        i=$((i + 1))
        [ $(wc -l < calls) -ge ${expected.length} ] && break
        sleep 0.02
      done
      exit 7\n`);
    const [node, ...args] = scripts[action].split(' ');
    assert.equal(node, 'node');
    const result = spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 5000,
      env: { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` } });
    assert.equal(result.status, 7, result.stderr);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'Un servidor se detuvo. Cerrando los demás.\n');
    assert.deepEqual(readFileSync(join(cwd, 'calls'), 'utf8').trim().split('\n').sort(), [...expected].sort());
  });
}

test('dev cierra el servidor aunque npm termine antes que su descendiente', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'serve-wrapper-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'dist/shared'), { recursive: true });
  writeFileSync(join(cwd, 'dist/shared/.playground'), '');
  cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
  writeFileSync(join(cwd, 'dist/shared/.ready'), '');
  writeFileSync(join(cwd, 'npm'), `#!/usr/bin/env node
    const child = require('node:child_process').spawn(process.execPath, ['-e', \`
      process.once('SIGTERM', () => {
        process.stdout.write('stopped', () => process.exit(0));
      });
      setTimeout(() => process.exit(9), 2000);
      process.send('ready');
    \`], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    child.once('message', () => process.exit(7));
  `, { mode: 0o755 });
  const result = spawnSync(process.execPath, ['scripts/serve.mjs', 'dev', 'react'], {
    cwd, encoding: 'utf8', timeout: 5000, env: { ...process.env, PATH: `${cwd}:${process.env.PATH}` },
  });
  assert.equal(result.status, 7);
  assert.equal(result.stderr, 'Un servidor se detuvo. Cerrando los demás.\n');
  assert.equal(result.stdout, 'stopped');
});

test('dev exige la portada; dev:<demo> no la necesita', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'serve-home-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const file of files.filter(file => file !== 'shared/home/index.html')) {
    mkdirSync(dirname(join(cwd, 'dist', file)), { recursive: true });
    writeFileSync(join(cwd, 'dist', file), '');
  }
  cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
  mkdirSync(join(cwd, 'bin'));
  writeFileSync(join(cwd, 'bin/python3'), '#!/bin/sh\necho "python3 $@" >> calls\nexit 7\n', { mode: 0o755 });
  const env = { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` };
  let result = spawnSync(process.execPath, ['scripts/serve.mjs', 'dev'], { cwd, encoding: 'utf8', env });
  assert.deepEqual([result.status, result.stdout, result.stderr],
    [1, '', 'Falta dist/shared/home/index.html. Revisá setup y build.\n']);
  assert.equal(existsSync(join(cwd, 'calls')), false);
  result = spawnSync(process.execPath, ['scripts/serve.mjs', 'dev', 'html'], { cwd, encoding: 'utf8', env, timeout: 5000 });
  assert.deepEqual([result.status, result.stdout, result.stderr], [7, '', 'Un servidor se detuvo. Cerrando los demás.\n']);
  assert.equal(readFileSync(join(cwd, 'calls'), 'utf8'), dev[0] + '\n');
});

test('preview exige el sitio de npm run build antes de lanzar el servidor', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'serve-site-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const file of files.filter(file => file !== 'site/index.html')) {
    mkdirSync(dirname(join(cwd, 'dist', file)), { recursive: true });
    writeFileSync(join(cwd, 'dist', file), '');
  }
  mkdirSync(join(cwd, 'dist/site'));
  cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
  mkdirSync(join(cwd, 'bin'));
  writeFileSync(join(cwd, 'bin/python3'), '#!/bin/sh\necho "python3 $@" >> calls\nexit 7\n', { mode: 0o755 });
  const result = spawnSync(process.execPath, ['scripts/serve.mjs', 'preview'], { cwd, encoding: 'utf8',
    env: { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` } });
  assert.deepEqual([result.status, result.stdout, result.stderr],
    [1, '', 'Falta dist/site/index.html. Ejecutá npm run build antes de preview.\n']);
  assert.equal(existsSync(join(cwd, 'calls')), false);
});

test('dev y preview rechazan una instalación incompleta antes de lanzar procesos', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'partial-setup-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'dist/shared'), { recursive: true });
  writeFileSync(join(cwd, 'dist/shared/.playground'), '');
  cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
  for (const mode of ['dev', 'preview']) {
    const result = spawnSync(process.execPath, ['scripts/serve.mjs', mode], { cwd, encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'Ejecutá npm run setup antes de arrancar.\n');
  }
});
