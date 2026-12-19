// Behavior of scripts/vercel-deploy.sh in a scratch copy, without network or a Vercel account:
// VERCEL_BIN points to a stub that records its arguments and the Build Output it sees,
// LS_REMOTE_BIN to a stub that answers the head of main from MAIN_HEADS, and a stub
// npm run smoke records its URL and environment and exits with SMOKE_EXIT.
// Every production test sets GITHUB_REF and GITHUB_SHA explicitly: CI runs these tests inside a
// pull request run, whose own values must never leak in.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const url = 'https://scrollframe-playground-abc123-javier-cornejo.vercel.app';
const token = 'test-token-3f9c';
const sha = '1111111111111111111111111111111111111111';
const newer = '2222222222222222222222222222222222222222';
const main = { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: sha };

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

// git ls-remote stand-in: call N answers the Nth head of MAIN_HEADS (the last one afterwards).
const lsRemoteStub = `
import { appendFileSync, readFileSync } from 'node:fs';
appendFileSync('ls-remote-calls', JSON.stringify(process.argv.slice(2)) + '\\n');
if (process.env.LS_REMOTE_EXIT) process.exit(Number(process.env.LS_REMOTE_EXIT));
const calls = readFileSync('ls-remote-calls', 'utf8').split('\\n').filter(Boolean).length;
const heads = (process.env.MAIN_HEADS ?? '').split(',').filter(Boolean);
const head = heads[Math.min(calls, heads.length) - 1];
if (head) console.log(head + '\\trefs/heads/main');
`;

function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'vercel-deploy-'));
  mkdirSync(join(dir, 'scripts'));
  mkdirSync(join(dir, 'dist/site/html'), { recursive: true });
  cpSync(new URL('scripts/vercel-deploy.sh', root), join(dir, 'scripts/vercel-deploy.sh'));
  writeFileSync(join(dir, 'vercel-stub.mjs'), vercelStub);
  writeFileSync(join(dir, 'ls-remote-stub.mjs'), lsRemoteStub);
  writeFileSync(join(dir, 'dist/site/index.html'), 'home');
  writeFileSync(join(dir, 'dist/site/html/index.html'), 'html demo');
  writeFileSync(join(dir, 'smoke-stub.cjs'),
    "require('node:fs').writeFileSync('smoke-args', JSON.stringify({ args: process.argv.slice(2), " +
    "token: process.env.VERCEL_TOKEN ?? null }));" +
    'process.exit(Number(process.env.SMOKE_EXIT));');
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ scripts: { smoke: 'node smoke-stub.cjs' } }));
  writeFileSync(join(dir, 'github-output'), '');
  return dir;
}

function run(dir, args, env = {}) {
  return new Promise(resolve => {
    const child = spawn(join(dir, 'scripts/vercel-deploy.sh'), args, {
      env: {
        ...process.env, GITHUB_OUTPUT: join(dir, 'github-output'), GITHUB_REF: '', GITHUB_SHA: '',
        COMMIT_SHA: '', VERCEL_TOKEN: token, VERCEL_ORG_ID: 'team_test', VERCEL_PROJECT_ID: 'prj_test',
        VERCEL_BIN: `node ${join(dir, 'vercel-stub.mjs')}`,
        LS_REMOTE_BIN: `node ${join(dir, 'ls-remote-stub.mjs')}`, MAIN_HEADS: sha,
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
const lines = (dir, file) => (read(dir, file) ?? '').split('\n').filter(Boolean).map(line => JSON.parse(line));
const calls = dir => lines(dir, 'vercel-calls');
const lsRemote = dir => lines(dir, 'ls-remote-calls');
const smoke = dir => JSON.parse(read(dir, 'smoke-args') ?? 'null');
// The token reaches the CLI through VERCEL_TOKEN, never in the arguments (visible in ps).
const preview = ['deploy', '--prebuilt', '--yes'];
const staged = ['deploy', '--prebuilt', '--prod', '--skip-domain', '--yes'];
const promote = ['promote', url, '--yes'];
const headOfMain = ['origin', 'refs/heads/main'];

// The token never shows up in the logs or in the CLI arguments, and the smoke check (which runs
// pull request code) never sees it.
function assertTokenHidden(dir, { stdout, stderr }) {
  assert.ok(!stdout.includes(token), stdout);
  assert.ok(!stderr.includes(token), stderr);
  assert.ok(!(read(dir, 'vercel-calls') ?? '').includes(token));
  const smoked = smoke(dir);
  if (smoked) assert.equal(smoked.token, null);
}

const comment = commit => [
  `Preview de Vercel del commit ${commit}: ${url}`, '',
  `- [Portada](${url}/)`, `- [HTML](${url}/html/)`, `- [React](${url}/react/)`,
  `- [Next.js](${url}/next/)`, `- [Angular](${url}/angular/)`, `- [Vue](${url}/vue/)`, '',
  'La comprobación de humo pasó en las cinco demos.', '',
].join('\n');
const failure = (commit, reason) => `La preview de Vercel falló para el commit ${commit}.\n\n${reason}\n`;

test('pins the Vercel CLI and the head lookup when the test overrides are not set', () => {
  const script = readFileSync(new URL('scripts/vercel-deploy.sh', root), 'utf8');
  assert.ok(script.includes('vercel="${VERCEL_BIN:-npx --yes vercel@69.5.1}"'));
  assert.ok(script.includes('ls_remote="${LS_REMOTE_BIN:-git ls-remote}"'));
});

test('preview: uploads dist/site as Build Output, smoke-tests the URL and writes the PR comment',
  { timeout: 30000 }, () => withScratch(async dir => {
    const result = await run(dir, ['preview'], { COMMIT_SHA: newer, GITHUB_SHA: sha });
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(calls(dir), [preview]);
    assert.deepEqual(lsRemote(dir), []);
    assert.deepEqual(JSON.parse(read(dir, 'vercel-output')),
      { config: '{"version":3}\n', home: 'home', demo: 'html demo' });
    assert.deepEqual(smoke(dir), { args: [url], token: null });
    assert.equal(read(dir, 'github-output'), `url=${url}\n`);
    assert.equal(read(dir, 'dist/vercel-preview.md'), comment(newer));
    assertTokenHidden(dir, result);
  }));

test('preview: names GITHUB_SHA in the comment without COMMIT_SHA', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code } = await run(dir, ['preview'], { GITHUB_SHA: sha });
    assert.equal(code, 0);
    assert.equal(read(dir, 'dist/vercel-preview.md'), comment(sha));
  }));

test('preview: replaces a previous Build Output', { timeout: 30000 }, () => withScratch(async dir => {
  mkdirSync(join(dir, '.vercel/output/static'), { recursive: true });
  writeFileSync(join(dir, '.vercel/output/static/stale.html'), 'stale');
  const { code } = await run(dir, ['preview']);
  assert.equal(code, 0);
  assert.ok(!existsSync(join(dir, '.vercel/output/static/stale.html')));
}));

test('preview: on a failed smoke check writes a failure comment and no deployment URL',
  { timeout: 30000 }, () => withScratch(async dir => {
    const result = await run(dir, ['preview'], { SMOKE_EXIT: '3', COMMIT_SHA: newer });
    assert.equal(result.code, 3);
    assert.ok(result.stderr.endsWith(`La comprobación de humo falló en ${url}.\n`), result.stderr);
    assert.deepEqual(calls(dir), [preview]);
    assert.equal(read(dir, 'github-output'), '');
    assert.equal(read(dir, 'dist/vercel-preview.md'),
      failure(newer, `La comprobación de humo no pasó en ${url}.`));
    assertTokenHidden(dir, result);
  }));

test('preview: on a failed deploy writes a failure comment', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stderr } = await run(dir, ['preview'], { DEPLOY_EXIT: '5', COMMIT_SHA: newer });
    assert.equal(code, 5);
    assert.equal(stderr, 'Vercel no pudo crear el despliegue.\n');
    assert.equal(smoke(dir), null);
    assert.equal(read(dir, 'github-output'), '');
    assert.equal(read(dir, 'dist/vercel-preview.md'), failure(newer, 'Vercel no pudo crear el despliegue.'));
  }));

test('preview: fails and comments when the deploy prints no URL', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stderr } = await run(dir, ['preview'], { DEPLOY_NO_URL: '1', COMMIT_SHA: newer });
    assert.equal(code, 1);
    assert.equal(stderr, 'Vercel CLI progress on stderr\nVercel no devolvió la URL del despliegue.\n');
    assert.equal(smoke(dir), null);
    assert.equal(read(dir, 'github-output'), '');
    assert.equal(read(dir, 'dist/vercel-preview.md'),
      failure(newer, 'Vercel no devolvió la URL del despliegue.'));
  }));

test('production: checks main, deploys staged, smoke-tests, checks main again and promotes',
  { timeout: 30000 }, () => withScratch(async dir => {
    const result = await run(dir, ['production'], main);
    assert.equal(result.code, 0, result.stderr);
    assert.deepEqual(calls(dir), [staged, promote]);
    assert.deepEqual(lsRemote(dir), [headOfMain, headOfMain]);
    assert.deepEqual(smoke(dir), { args: [url], token: null });
    assert.deepEqual(JSON.parse(read(dir, 'vercel-output')),
      { config: '{"version":3}\n', home: 'home', demo: 'html demo' });
    assert.equal(read(dir, 'github-output'), `url=${url}\n`);
    assert.ok(!existsSync(join(dir, 'dist/vercel-preview.md')));
    assertTokenHidden(dir, result);
  }));

test('production: does not promote when the smoke check fails', { timeout: 30000 },
  () => withScratch(async dir => {
    const result = await run(dir, ['production'], { ...main, SMOKE_EXIT: '2' });
    assert.equal(result.code, 2);
    assert.ok(result.stderr.endsWith(`La comprobación de humo falló en ${url}. ` +
      'No se promueve: producción sigue con el despliegue anterior.\n'), result.stderr);
    assert.deepEqual(calls(dir), [staged]);
    assert.equal(read(dir, 'github-output'), '');
    assert.ok(!existsSync(join(dir, 'dist/vercel-preview.md')));
    assertTokenHidden(dir, result);
  }));

test('production: fails when the promotion fails', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stderr } = await run(dir, ['production'], { ...main, PROMOTE_EXIT: '4' });
  assert.equal(code, 4);
  assert.ok(stderr.endsWith(`Vercel no pudo promover ${url} a producción.\n`), stderr);
  assert.deepEqual(calls(dir), [staged, promote]);
  assert.equal(read(dir, 'github-output'), '');
}));

test('production: fails without smoke check when the deploy fails', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stderr } = await run(dir, ['production'], { ...main, DEPLOY_EXIT: '5' });
    assert.equal(code, 5);
    assert.equal(stderr, 'Vercel no pudo crear el despliegue.\n');
    assert.deepEqual(calls(dir), [staged]);
    assert.equal(smoke(dir), null);
    assert.ok(!existsSync(join(dir, 'dist/vercel-preview.md')));
  }));

test('production: refuses any ref other than exactly refs/heads/main', { timeout: 30000 },
  () => withScratch(async dir => {
    for (const ref of ['refs/heads/Main', 'refs/tags/main', 'refs/pull/1/merge', 'refs/heads/main2', '']) {
      const { code, stdout, stderr } = await run(dir, ['production'], { GITHUB_REF: ref, GITHUB_SHA: sha });
      assert.equal(code, 1, ref);
      assert.equal(stdout, '');
      assert.equal(stderr, `Producción solo se publica desde refs/heads/main y esta ejecución es de «${ref}».\n`);
    }
    assert.deepEqual(calls(dir), []);
    assert.deepEqual(lsRemote(dir), []);
    assert.ok(!existsSync(join(dir, '.vercel')));
  }));

test('production: needs GITHUB_SHA', { timeout: 30000 }, () => withScratch(async dir => {
  const { code, stdout, stderr } = await run(dir, ['production'], { GITHUB_REF: 'refs/heads/main', GITHUB_SHA: '' });
  assert.equal(code, 1);
  assert.equal(stdout, '');
  assert.equal(stderr, 'Falta GITHUB_SHA: no se puede comprobar que el commit sea la cabeza de main.\n');
  assert.deepEqual(calls(dir), []);
  assert.deepEqual(lsRemote(dir), []);
}));

test('production: skips the deploy when main already moved on', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stdout, stderr } = await run(dir, ['production'], { ...main, MAIN_HEADS: newer });
    assert.equal(code, 0);
    assert.equal(stdout, `::warning::main ya está en ${newer}: no se despliega ${sha}. ` +
      'La ejecución del commit más nuevo publica producción.\n');
    assert.equal(stderr, '');
    assert.deepEqual(calls(dir), []);
    assert.deepEqual(lsRemote(dir), [headOfMain]);
    assert.equal(smoke(dir), null);
    assert.equal(read(dir, 'github-output'), '');
    assert.ok(!existsSync(join(dir, '.vercel')));
  }));

test('production: does not promote when main moved on during the smoke check', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stdout } = await run(dir, ['production'], { ...main, MAIN_HEADS: `${sha},${newer}` });
    assert.equal(code, 0);
    assert.ok(stdout.endsWith(`::warning::main ya está en ${newer}: no se promueve ${url} (${sha}). ` +
      'La ejecución del commit más nuevo publica producción.\n'), stdout);
    assert.deepEqual(calls(dir), [staged]);
    assert.deepEqual(lsRemote(dir), [headOfMain, headOfMain]);
    assert.deepEqual(smoke(dir), { args: [url], token: null });
    assert.equal(read(dir, 'github-output'), '');
  }));

test('production: fails when the head of main cannot be read', { timeout: 30000 },
  () => withScratch(async dir => {
    for (const env of [{ LS_REMOTE_EXIT: '128' }, { MAIN_HEADS: '' }]) {
      const { code, stderr } = await run(dir, ['production'], { ...main, ...env });
      assert.equal(code, 1);
      assert.equal(stderr, 'No se pudo leer la cabeza de main con git ls-remote origin refs/heads/main.\n');
    }
    assert.deepEqual(calls(dir), []);
  }));

test('stops before deploying when dist/site cannot be copied', { timeout: 30000 },
  () => withScratch(async dir => {
    chmodSync(join(dir, 'dist/site/html/index.html'), 0o000);
    const { code, stderr } = await run(dir, ['preview'], { COMMIT_SHA: newer });
    assert.equal(code, 1);
    assert.ok(stderr.endsWith('No se pudo preparar la Build Output en .vercel/output.\n'), stderr);
    assert.deepEqual(calls(dir), []);
    assert.equal(smoke(dir), null);
    assert.equal(read(dir, 'dist/vercel-preview.md'), `La preview de Vercel falló para el commit ${newer}.\n\n` +
      'No se pudo preparar la Build Output en .vercel/output.\n');
  }));

test('fails with setup instructions when VERCEL_TOKEN is empty', { timeout: 30000 },
  () => withScratch(async dir => {
    const { code, stdout, stderr } = await run(dir, ['production'], { ...main, VERCEL_TOKEN: '' });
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

test('preview: includes a known URL when deployment exits unsuccessfully', { timeout: 30000 },
  () => withScratch(async dir => {
    writeFileSync(join(dir, 'vercel-stub.mjs'),
      `console.log(${JSON.stringify(url + '/')}); process.exitCode = 5;`);
    const result = await run(dir, ['preview'], { COMMIT_SHA: newer });
    assert.equal(result.code, 5);
    assert.equal(smoke(dir), null);
    assert.equal(read(dir, 'github-output'), '');
    assert.equal(read(dir, 'dist/vercel-preview.md'), `La preview de Vercel falló para el commit ${newer}.\n\n` +
      `Vercel no pudo crear el despliegue: ${url}\n`);
    assertTokenHidden(dir, result);
  }));
