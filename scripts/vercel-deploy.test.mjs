// Behavior of scripts/vercel-deploy.sh in a scratch copy, without network or a Vercel account:
// VERCEL_BIN points to a stub that records its arguments and the Build Output it sees, and a stub
// npm run smoke records its URL and exits with SMOKE_EXIT.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const url = 'https://scrollframe-playground-abc123-javier-cornejo.vercel.app';
const token = 'test-token';

// Appends every call as a JSON line. A deploy also stores the Build Output it found and prints
// the deployment URL on stdout, as the real CLI does when it is not attached to a terminal.
const vercelStub = `
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
const args = process.argv.slice(2);
appendFileSync('vercel-calls', JSON.stringify(args) + '\\n');
if (args[0] === 'deploy') {
  if (process.env.DEPLOY_EXIT) process.exit(Number(process.env.DEPLOY_EXIT));
  appendFileSync('vercel-output', JSON.stringify({
    config: readFileSync('.vercel/output/config.json', 'utf8'),
    home: existsSync('.vercel/output/static/index.html') && readFileSync('.vercel/output/static/index.html', 'utf8'),
    demo: existsSync('.vercel/output/static/html/index.html') && readFileSync('.vercel/output/static/html/index.html', 'utf8'),
  }));
  console.error('Vercel CLI progress on stderr');
  if (!process.env.DEPLOY_NO_URL) console.log(${JSON.stringify(url)});
}
if (args[0] === 'promote' && process.env.PROMOTE_EXIT) process.exit(Number(process.env.PROMOTE_EXIT));
`;

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'vercel-deploy-'));
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'dist/site/html'), { recursive: true });
  cpSync(new URL('scripts/vercel-deploy.sh', root), join(dir, 'scripts/vercel-deploy.sh'));
  writeFileSync(join(dir, 'vercel-stub.mjs'), vercelStub);
  writeFileSync(join(dir, 'dist/site/index.html'), 'home');
  writeFileSync(join(dir, 'dist/site/html/index.html'), 'html demo');
  writeFileSync(join(dir, 'smoke-stub.cjs'),
    "require('node:fs').writeFileSync('smoke-args', JSON.stringify(process.argv.slice(2)));" +
    'process.exit(Number(process.env.SMOKE_EXIT));');
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { smoke: 'node smoke-stub.cjs' } }));
  return dir;
}

function run(dir, args, env = {}) {
  return new Promise(resolve => {
    const child = spawn(join(dir, 'scripts/vercel-deploy.sh'), args, {
      env: {
        ...process.env, GITHUB_OUTPUT: '', VERCEL_TOKEN: token, VERCEL_ORG_ID: 'team_test',
        VERCEL_PROJECT_ID: 'prj_test', VERCEL_BIN: `node ${join(dir, 'vercel-stub.mjs')}`,
        SMOKE_EXIT: '0', ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', chunk => { stdout += chunk; });
    child.stderr.on('data', chunk => { stderr += chunk; });
    child.on('close', code => resolve({ code, stdout, stderr }));
  });
}

async function withScratch(body) {
  const dir = scratch();
  try {
    await body(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const read = (dir, file) => existsSync(join(dir, file)) ? readFileSync(join(dir, file), 'utf8') : null;
const calls = dir => (read(dir, 'vercel-calls') ?? '').split('\n').filter(Boolean).map(line => JSON.parse(line));
const smokeArgs = dir => JSON.parse(read(dir, 'smoke-args') ?? 'null');
// The token reaches the CLI through VERCEL_TOKEN, never in the arguments (visible in ps).
const preview = ['deploy', '--prebuilt', '--yes'];
const staged = ['deploy', '--prebuilt', '--prod', '--skip-domain', '--yes'];
const promote = ['promote', url, '--yes'];

test('pins the Vercel CLI when VERCEL_BIN is not set', () => {
  const script = readFileSync(new URL('scripts/vercel-deploy.sh', root), 'utf8');
  assert.ok(script.includes('vercel="${VERCEL_BIN:-npx --yes vercel@69.5.1}"'));
});

test('preview: uploads dist/site as Build Output, smoke-tests the URL and writes the PR comment',
  { timeout: 30000 }, () => withScratch(async dir => {
    const output = join(dir, 'github-output');
    writeFileSync(output, '');
    const { code } = await run(dir, ['preview'], { GITHUB_OUTPUT: output });
    assert.equal(code, 0);
    assert.deepEqual(calls(dir), [preview]);
    assert.deepEqual(JSON.parse(read(dir, 'vercel-output')),
      { config: '{"version":3}\n', home: 'home', demo: 'html demo' });
    assert.deepEqual(smokeArgs(dir), [url]);
    assert.equal(read(dir, 'github-output'), `url=${url}\n`);
    assert.equal(read(dir, 'dist/vercel-preview.md'), [
      `Preview de Vercel: ${url}`, '',
      `- [Portada](${url}/)`, `- [HTML](${url}/html/)`, `- [React](${url}/react/)`,
      `- [Next.js](${url}/next/)`, `- [Angular](${url}/angular/)`, `- [Vue](${url}/vue/)`, '',
      'La comprobación de humo pasó en las cinco demos.', '',
    ].join('\n'));
  }));

test('preview: replaces a previous Build Output', { timeout: 30000 }, () => withScratch(async dir => {
  mkdirSync(join(dir, '.vercel/output/static'), { recursive: true });
  writeFileSync(join(dir, '.vercel/output/static/stale.html'), 'stale');
  const { code } = await run(dir, ['preview']);
  assert.equal(code, 0);
  assert.ok(!existsSync(join(dir, '.vercel/output/static/stale.html')));
}));

test('preview: fails with the smoke exit code when the smoke check fails', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stderr } = await run(dir, ['preview'], { SMOKE_EXIT: '3' });
    assert.equal(code, 3);
    assert.ok(stderr.endsWith(`La comprobación de humo falló en ${url}.\n`), stderr);
    assert.deepEqual(calls(dir), [preview]);
    assert.ok(!existsSync(join(dir, 'dist/vercel-preview.md')));
  }));

test('production: deploys staged, smoke-tests it and promotes it', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code } = await run(dir, ['production']);
    assert.equal(code, 0);
    assert.deepEqual(calls(dir), [staged, promote]);
    assert.deepEqual(smokeArgs(dir), [url]);
    assert.deepEqual(JSON.parse(read(dir, 'vercel-output')),
      { config: '{"version":3}\n', home: 'home', demo: 'html demo' });
    assert.ok(!existsSync(join(dir, 'dist/vercel-preview.md')));
  }));

test('production: does not promote when the smoke check fails', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stderr } = await run(dir, ['production'], { SMOKE_EXIT: '2' });
    assert.equal(code, 2);
    assert.ok(stderr.endsWith(`La comprobación de humo falló en ${url}. ` +
      'No se promueve: producción sigue con el despliegue anterior.\n'), stderr);
    assert.deepEqual(calls(dir), [staged]);
  }));

test('production: fails when the promotion fails', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, ['production'], { PROMOTE_EXIT: '4' });
  assert.equal(code, 4);
  assert.ok(stderr.endsWith(`Vercel no pudo promover ${url} a producción.\n`), stderr);
  assert.deepEqual(calls(dir), [staged, promote]);
}));

test('fails without smoke check when the deploy fails', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, ['production'], { DEPLOY_EXIT: '5' });
  assert.equal(code, 5);
  assert.equal(stderr, 'Vercel no pudo crear el despliegue.\n');
  assert.deepEqual(calls(dir), [staged]);
  assert.equal(smokeArgs(dir), null);
}));

test('fails when the deploy prints no URL', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, ['preview'], { DEPLOY_NO_URL: '1' });
  assert.equal(code, 1);
  assert.equal(stderr, 'Vercel CLI progress on stderr\nVercel no devolvió la URL del despliegue.\n');
  assert.equal(smokeArgs(dir), null);
}));

test('fails with setup instructions when VERCEL_TOKEN is empty', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stdout, stderr } = await run(dir, ['production'], { VERCEL_TOKEN: '' });
    assert.equal(code, 1);
    assert.equal(stdout, '');
    assert.equal(stderr, 'Falta el secreto VERCEL_TOKEN. Creá un token en ' +
      'https://vercel.com/account/tokens para el equipo javier-cornejo y cargalo con: ' +
      'gh secret set VERCEL_TOKEN\n');
    assert.deepEqual(calls(dir), []);
    assert.ok(!existsSync(join(dir, '.vercel')));
  }));

test('fails when the project variables are missing', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, ['preview'], { VERCEL_PROJECT_ID: '' });
  assert.equal(code, 1);
  assert.equal(stderr, 'Faltan las variables VERCEL_ORG_ID y VERCEL_PROJECT_ID del repositorio.\n');
  assert.deepEqual(calls(dir), []);
}));

test('fails when dist/site was not built', { timeout: 30000 }, () => withScratch(async dir => {
  rmSync(join(dir, 'dist/site'), { recursive: true });
  const { code, stderr } = await run(dir, ['preview']);
  assert.equal(code, 1);
  assert.equal(stderr, 'No existe dist/site. Ejecutá npm run build antes de desplegar.\n');
  assert.deepEqual(calls(dir), []);
}));

test('rejects an unknown mode', { timeout: 30000 }, () => withScratch(async dir => {
  for (const args of [[], ['staging'], ['preview', 'extra']]) {
    const { code, stderr } = await run(dir, args);
    assert.equal(code, 1);
    assert.equal(stderr, 'Uso: scripts/vercel-deploy.sh preview|production\n');
  }
  assert.deepEqual(calls(dir), []);
}));
