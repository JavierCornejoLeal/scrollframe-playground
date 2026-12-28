// Behavior of scripts/ci-smoke.sh in a scratch copy: a stub scripts/serve.mjs stands in for the
// preview server on port 8000, a stub npm run smoke exits with SMOKE_EXIT and a stub
// npm --prefix examples test records its arguments in pages-args and exits with PAGES_EXIT. The
// tests need port 8000 free and are skipped, with the reason, when it is busy.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const portFree = () => new Promise(resolve => {
  const probe = createServer().once('error', () => resolve(false));
  probe.listen(8000, '127.0.0.1', () => probe.close(() => resolve(true)));
});
const skip = await portFree() ? false : 'el puerto 8000 está ocupado';

const serveStub = `
import { createServer } from 'node:http';
import { writeFileSync } from 'node:fs';
if (process.env.PREVIEW_FAILS) { console.error('preview stub failed'); process.exit(1); }
const server = createServer((request, response) => response.end('ok'));
process.on('SIGTERM', () => server.close(() => { writeFileSync('stopped', ''); process.exit(0); }));
// PREVIEW_HANGS keeps the stub alive without answering, so ci-smoke.sh is still waiting for it.
if (process.env.PREVIEW_HANGS) setInterval(() => {}, 1000);
else server.listen(8000, '127.0.0.1');
// Written once the SIGTERM handler is in place, so a signal after it is always handled.
writeFileSync('started', String(process.pid));
`;

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'ci-smoke-'));
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'dist'));
  cpSync(new URL('scripts/ci-smoke.sh', root), join(dir, 'scripts/ci-smoke.sh'));
  writeFileSync(join(dir, 'scripts/serve.mjs'), serveStub);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({
    scripts: { smoke: 'node -e "process.exit(Number(process.env.SMOKE_EXIT))"' },
  }));
  writeFileSync(join(dir, 'scripts/video-matrix.spec.mjs'), 'process.exit(Number(process.env.MATRIX_EXIT ?? 0))');
  writeFileSync(join(dir, 'scripts/switcher.spec.mjs'), 'process.exit(Number(process.env.SWITCHER_EXIT ?? 0))');
  mkdirSync(join(dir, 'examples'));
  writeFileSync(join(dir, 'examples/package.json'), JSON.stringify({ scripts: { test:
    'node -e "require(\'fs\').writeFileSync(\'../pages-args\', process.argv.slice(1).join(\' \')); process.exit(Number(process.env.PAGES_EXIT))" --' } }));
  return dir;
}

// Each run gets its own process group; after a test (also on timeout) the whole group is
// killed, so a stuck script or stub never keeps port 8000 or the test file alive.
let current;
afterEach(() => {
  if (current?.exitCode === null && current.signalCode === null) {
    try { process.kill(-current.pid, 'SIGKILL'); } catch {}
  }
  current = undefined;
});

function run(dir, env = {}, { terminateAfterStart = false } = {}) {
  return new Promise(resolve => {
    const child = current = spawn(join(dir, 'scripts/ci-smoke.sh'), [], {
      env: { ...process.env, SMOKE_EXIT: '0', PAGES_EXIT: '0', ...env }, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
    });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr += chunk; });
    const wait = terminateAfterStart && setInterval(() => {
      if (existsSync(join(dir, 'started'))) { clearInterval(wait); child.kill('SIGTERM'); }
    }, 50);
    child.on('close', code => { clearInterval(wait); resolve({ code, stderr }); });
  });
}

async function withScratch(body) {
  const dir = scratch();
  try {
    await body(dir);
    assert.ok(await portFree(), 'port 8000 must be free afterwards');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('runs the same command as npm run preview', () => {
  const pkg = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  const script = readFileSync(new URL('scripts/ci-smoke.sh', root), 'utf8');
  assert.ok(script.split('\n').includes(`${pkg.scripts.preview} > dist/preview.log 2>&1 &`));
});

test('passes and stops the server when the smoke check and the example pages pass', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const { code } = await run(dir);
  assert.equal(code, 0);
  assert.equal(readFileSync(join(dir, 'pages-args'), 'utf8'), 'http://127.0.0.1:8000');
  assert.ok(existsSync(join(dir, 'stopped')));
}));

for (const key of ['MATRIX_EXIT', 'SWITCHER_EXIT']) {
  test('fails if navigation fails: ' + key, { skip, timeout: 30000 }, () => withScratch(async dir => {
    const { code } = await run(dir, { [key]: '7' });
    assert.equal(code, 7);
    assert.ok(existsSync(join(dir, 'stopped')));
  }));
}

test('returns the smoke exit code and stops the server when it fails, after checking the example pages', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const { code } = await run(dir, { SMOKE_EXIT: '3', PAGES_EXIT: '4' });
  assert.equal(code, 3);
  assert.ok(existsSync(join(dir, 'pages-args')));
  assert.ok(existsSync(join(dir, 'stopped')));
}));

test('returns the example pages exit code and stops the server when only they fail', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const { code } = await run(dir, { PAGES_EXIT: '4' });
  assert.equal(code, 4);
  assert.ok(existsSync(join(dir, 'stopped')));
}));

test('fails with the server log when the preview dies before answering', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, { PREVIEW_FAILS: '1' });
  assert.equal(code, 1);
  assert.match(stderr, /El servidor de preview no respondió en http:\/\/127\.0\.0\.1:8000\//);
  assert.match(stderr, /preview stub failed/);
}));

test('exits 130 and stops the server on SIGTERM', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const { code } = await run(dir, { PREVIEW_HANGS: '1' }, { terminateAfterStart: true });
  assert.equal(code, 130);
  assert.ok(existsSync(join(dir, 'stopped')));
}));

test('refuses a busy port 8000 without starting the preview', { skip, timeout: 30000 }, () => withScratch(async dir => {
  const busy = createHttpServer((request, response) => response.end('busy'));
  await new Promise(resolve => busy.listen(8000, '127.0.0.1', resolve));
  try {
    const { code, stderr } = await run(dir);
    assert.equal(code, 1);
    assert.equal(stderr, 'Ya hay un servidor en http://127.0.0.1:8000/. Detenelo antes de ejecutar este script.\n');
    assert.ok(!existsSync(join(dir, 'started')));
  } finally {
    busy.closeAllConnections();
    await new Promise(resolve => busy.close(resolve));
  }
}));
