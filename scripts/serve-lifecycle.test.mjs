import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'serve-lifecycle-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  cpSync(new URL('./serve.mjs', import.meta.url), join(cwd, 'scripts/serve.mjs'));
  for (const file of ['shared/.playground', 'shared/.ready', 'shared/home/index.html', 'shared/html/index.html',
    'site/index.html']) {
    const path = join(cwd, 'dist', file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, '');
  }
  mkdirSync(join(cwd, 'bin'));
  return { cwd, env: { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` } };
}

if (process.platform === 'win32') {
  test('Windows nativo indica que se necesita WSL', () => {
    const result = spawnSync(process.execPath, ['scripts/serve.mjs', 'dev'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, 'Usá WSL para levantar los servidores.\n');
  });
}

// dev starts the home page, five demos and the examples; preview serves the whole site from one server.
const servers = {
  dev: [7, '-m http.server 8000 --bind 127.0.0.1 --directory dist/shared/home'],
  preview: [1, '-m http.server 8000 --bind 127.0.0.1 --directory dist/site --protocol HTTP/1.1'],
};
const scenarios = [['dev', 'fallo'], ['preview', 'Ctrl+C'], ['dev', 'bloqueo'], ['preview', 'segundo Ctrl+C'],
  ['preview', 'fallo'], ['dev', 'Ctrl+C'], ['preview', 'bloqueo'], ['dev', 'segundo Ctrl+C']];
for (const [mode, scenario] of process.platform === 'win32' ? [] : scenarios) {
  const [count, server] = servers[mode];
  test(`${mode}: ${scenario} cierra ${count === 1 ? 'el servidor del sitio' : 'los siete procesos, portada incluida'}`, async t => {
    const { cwd, env } = fixture(t);
    for (const bin of ['npm', 'python3']) writeFileSync(join(cwd, 'bin', bin), `#!/usr/bin/env node
      require('node:fs').appendFileSync('calls', process.argv.slice(2).join(' ') + '\\n');
      process.on('SIGUSR2', () => process.exit(7));
      process.on('SIGTERM', () => {
        if (process.env.STUCK !== 'yes') process.exit(0);
        if (process.env.INTERRUPT === 'yes') console.log('stopping');
      });
      setTimeout(() => process.exit(9), 6000);
      console.log(process.pid);
    `, { mode: 0o755 });
    const interrupt = scenario === 'segundo Ctrl+C';
    if (scenario === 'bloqueo' || interrupt) env.STUCK = 'yes';
    if (interrupt) env.INTERRUPT = 'yes';
    const child = spawn(process.execPath, ['scripts/serve.mjs', mode], { cwd, env, timeout: 8500 });
    let output = '', errors = '';
    let pids = [];
    let interruptedAt;
    child.stderr.on('data', data => { errors += data; });
    child.stdout.on('data', data => {
      output += data;
      if (pids.length && output.includes('stopping')) {
        if (!interruptedAt) {
          interruptedAt = Date.now();
          child.kill('SIGINT');
        }
        return;
      }
      if (output.split('\n').length !== count + 1) return;
      pids = output.trim().split('\n').map(Number);
      if (scenario === 'fallo') process.kill(pids[0], 'SIGUSR2');
      else child.kill('SIGINT');
    });
    const start = Date.now();
    const exit = await once(child, 'close');
    assert.deepEqual(exit, [scenario === 'fallo' ? 7 : 0, null]);
    assert.equal(errors, scenario === 'fallo' ? 'Un servidor se detuvo. Cerrando los demás.\n' : '');
    assert.equal(new Set(pids).size, count);
    assert.ok(readFileSync(join(cwd, 'calls'), 'utf8').split('\n').includes(server));
    for (const pid of pids) assert.throws(() => process.kill(pid, 0), { code: 'ESRCH' });
    assert.ok(Date.now() - start < 5000, 'Los servidores no cerraron a tiempo');
    if (interrupt) assert.ok(Date.now() - interruptedAt < 1500);
  });
}
