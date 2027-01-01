// Behavior of scripts/restore-site.py through its public CLI, offline: a real git repository in a
// scratch directory holds the merge on main, a stub gh on PATH answers the GitHub API from a JSON
// file (and records every call), and python3 builds the artifact zips. Every failure must exit 1
// with an empty stdout and without dist/site, so the workflow falls back to a full build.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = new URL('restore-site.py', import.meta.url).pathname;
const token = 'ghs_secret-token-never-printed-7Qz';
const owner = 'owner';
const repoName = 'play';
const fullName = `${owner}/${repoName}`;
const repoId = 99;
const api = `repos/${fullName}`;
const humanJob = 'Install, build and smoke-test the five demos and the examples';
const botJob = 'Build and smoke-test the candidate';
const pages = ['index.html', 'html/index.html', 'react/index.html', 'next/index.html', 'angular/index.html',
  'vue/index.html', 'sequence/manifest.json', 'examples/house/index.html', 'examples/beer/index.html'];

// Answers `gh api <endpoint>` from routes in $GH_FAKE. A route is {json}, {file} (raw bytes),
// {exit} or {seq: [route, ...]} (call N answers the Nth, the last one afterwards).
const ghStub = `#!/usr/bin/env node
const fs = require('fs');
const cfg = JSON.parse(fs.readFileSync(process.env.GH_FAKE, 'utf8'));
const args = process.argv.slice(2);
fs.appendFileSync(cfg.log, JSON.stringify(args) + '\\n');
if (process.env.GH_TOKEN !== cfg.token) { process.stderr.write('no token'); process.exit(4); }
if (args[0] !== 'api' || args.length !== 2) { process.stderr.write('unexpected call'); process.exit(2); }
let route = cfg.routes[args[1]];
if (!route) { process.stderr.write('HTTP 404'); process.exit(1); }
if (route.seq) {
  const counter = cfg.log + '.' + Buffer.from(args[1]).toString('hex').slice(0, 200);
  const n = fs.existsSync(counter) ? Number(fs.readFileSync(counter, 'utf8')) : 0;
  fs.writeFileSync(counter, String(n + 1));
  route = route.seq[Math.min(n, route.seq.length - 1)];
}
if (route.exit) process.exit(route.exit);
process.stdout.write(route.file ? fs.readFileSync(route.file) : JSON.stringify(route.json));
`;

const zipMaker = `
import json, sys, zipfile
spec = json.load(sys.stdin)
with zipfile.ZipFile(spec['out'], 'w') as z:
    for e in spec['entries']:
        info = zipfile.ZipInfo(e['name'], date_time=(2024, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = e.get('mode', 0o100644) << 16
        info.compress_type = zipfile.ZIP_DEFLATED
        z.writestr(info, e.get('data', 'page ' + e['name']))
`;

const dirs = [];
test.after(() => { for (const dir of dirs) rmSync(dir, { recursive: true, force: true }); });

// main: base commit, then a --no-ff merge of a feature branch made on base (same tree as its head).
// workflow edits a producer workflow in the feature; diverge adds a commit to main before merging.
function repository({ workflow = false, diverge = false, fastForward = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'restore-site-'));
  dirs.push(dir);
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8',
    env: { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' } }).trim();
  git('init', '-q', '-b', 'main');
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('config', 'commit.gpgsign', 'false');
  mkdirSync(join(dir, '.github/workflows'), { recursive: true });
  mkdirSync(join(dir, 'scripts'));
  writeFileSync(join(dir, '.github/workflows/ci.yml'), 'name: CI\n');
  writeFileSync(join(dir, '.github/workflows/scrollframe-update.yml'), 'name: Scrollframe update\n');
  writeFileSync(join(dir, 'scripts/home.mjs'), "export const products = ['house', 'beer'];\n");
  writeFileSync(join(dir, 'README.md'), 'base\n');
  git('add', '-A');
  git('commit', '-q', '-m', 'base');
  git('switch', '-q', '-c', 'feature');
  writeFileSync(join(dir, 'README.md'), 'feature\n');
  if (workflow) writeFileSync(join(dir, '.github/workflows/ci.yml'), 'name: CI\non: push\n');
  git('commit', '-q', '-am', 'feature');
  const head = git('rev-parse', 'HEAD');
  git('switch', '-q', 'main');
  if (diverge) {
    writeFileSync(join(dir, 'other.txt'), 'main moved\n');
    git('add', '-A');
    git('commit', '-q', '-m', 'main moved');
  }
  const base = git('rev-parse', 'HEAD');
  git('merge', '-q', fastForward ? '--ff-only' : '--no-ff', '-m', 'Merge feature', 'feature');
  const merge = git('rev-parse', 'HEAD');
  return { dir, base, head, merge, tree: git('rev-parse', 'HEAD^{tree}') };
}

function makeZip(path, entries) {
  execFileSync('python3', ['-c', zipMaker], { input: JSON.stringify({ out: path, entries }) });
  return path;
}

const sha256 = path => createHash('sha256').update(readFileSync(path)).digest('hex');

// A consistent owner (kind 'owner') or updater (kind 'bot') scenario; tests break one fact.
function scenario(kind = 'owner', repoOptions) {
  const r = repository(repoOptions);
  const bot = kind === 'bot';
  const runId = bot ? 4242 : 555;
  const ref = bot ? `bot/scrollframe-update-${runId}` : 'feat/showcase';
  const repo = { id: repoId, full_name: fullName };
  const pr = {
    number: 7, state: 'closed', merged: true, merged_at: '2025-01-01T00:00:00Z', merge_commit_sha: r.merge,
    user: bot ? { login: 'github-actions[bot]', id: 41898282, type: 'Bot' } : { login: owner, id: 1, type: 'User' },
    head: { sha: r.head, ref, repo: { ...repo } },
    base: { sha: r.base, ref: 'main', repo: { ...repo, owner: { login: owner, id: 1, type: 'User' } } },
  };
  const run = {
    id: runId, run_attempt: 1, status: 'completed', conclusion: 'success',
    path: bot ? '.github/workflows/scrollframe-update.yml' : '.github/workflows/ci.yml',
    event: bot ? 'schedule' : 'pull_request', head_sha: bot ? r.base : r.head, head_branch: bot ? 'main' : ref,
    repository: { ...repo }, head_repository: { ...repo }, pull_requests: [],
  };
  const job = {
    name: bot ? botJob : humanJob, status: 'completed', conclusion: 'success', run_id: runId, run_attempt: 1,
    head_sha: run.head_sha,
    steps: [{ name: 'Set up job', status: 'completed', conclusion: 'success' },
      { name: 'Upload verified site', status: 'completed', conclusion: 'success' }],
  };
  const name = `site-${r.tree}-${r.base}-${r.head}-${runId}-1`;
  const zip = makeZip(join(r.dir, '..', `${r.dir.split('/').pop()}.zip`), pages.map(name => ({ name })));
  dirs.push(zip);
  const artifact = {
    id: 777, name, size_in_bytes: readFileSync(zip).length, expired: false, digest: `sha256:${sha256(zip)}`,
    workflow_run: { id: runId, repository_id: repoId, head_repository_id: repoId, head_branch: run.head_branch,
      head_sha: run.head_sha },
  };
  const routes = {
    [`${api}/commits/${r.merge}/pulls`]: { json: [{ ...pr, merged: undefined }] },
    [`${api}/pulls/7`]: { json: pr },
    [`${api}/actions/runs/${runId}/attempts/1/jobs?per_page=100`]: { json: { total_count: 1, jobs: [job] } },
    [`${api}/actions/runs/${runId}/artifacts?name=${name}&per_page=100`]:
      { json: { total_count: 1, artifacts: [artifact] } },
    [`${api}/actions/artifacts/777/zip`]: { file: zip },
  };
  if (bot) routes[`${api}/actions/runs/${runId}`] = { json: run };
  else routes[`${api}/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${r.head}&status=success&per_page=100`] =
    { json: { total_count: 1, workflow_runs: [run] } };
  const env = { GITHUB_SHA: r.merge, GITHUB_REF: 'refs/heads/main', GITHUB_REPOSITORY: fullName,
    GITHUB_REPOSITORY_ID: String(repoId), GITHUB_EVENT_NAME: bot ? 'workflow_dispatch' : 'push', GH_TOKEN: token,
    RESTORE_SITE_POLL_SECONDS: '0' };
  return { ...r, pr, run, job, artifact, name, zip, routes, env, runId };
}

function restore(s) {
  const bin = join(s.dir, '..', `${s.dir.split('/').pop()}-bin`);
  dirs.push(bin);
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'gh'), ghStub);
  chmodSync(join(bin, 'gh'), 0o755);
  const fake = join(bin, 'fake.json');
  const log = join(bin, 'calls');
  writeFileSync(fake, JSON.stringify({ routes: s.routes, log, token }));
  const env = { PATH: `${bin}:${process.env.PATH}`, HOME: process.env.HOME, GH_FAKE: fake,
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
  for (const [key, value] of Object.entries(s.env)) if (value !== undefined) env[key] = value;
  const result = spawnSync('python3', [script], { cwd: s.dir, env, encoding: 'utf8', timeout: 60_000 });
  const calls = existsSync(log) ? readFileSync(log, 'utf8').split('\n').filter(Boolean).map(JSON.parse) : [];
  return { ...result, calls };
}

function assertVerified(s, result) {
  assert.equal(result.stderr.includes(token) || result.stdout.includes(token), false);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, 'verified\n');
  for (const page of pages) assert.equal(readFileSync(join(s.dir, 'dist/site', page), 'utf8'), 'page ' + page);
  assert.deepEqual(readdirSync(join(s.dir, 'dist')), ['site']);
  for (const [cmd, endpoint] of result.calls) {
    assert.equal(cmd, 'api');
    assert.ok(endpoint.startsWith(`${api}/`), endpoint);
  }
  assert.ok(result.calls.some(([, endpoint]) => endpoint === `${api}/actions/artifacts/777/zip`));
}

function assertFallback(s, result) {
  assert.equal(result.stderr.includes(token) || result.stdout.includes(token), false);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^Sin sitio reutilizable: /);
  assert.doesNotMatch(result.stderr, /error inesperado/);
  assert.equal(existsSync(join(s.dir, 'dist/site')), false);
  assert.deepEqual(existsSync(join(s.dir, 'dist')) ? readdirSync(join(s.dir, 'dist')) : [], []);
}

test('restores the site verified by the CI run of the owner pull request', () => {
  const s = scenario('owner');
  assertVerified(s, restore(s));
});

test('restores the site verified by the updater run of the bot pull request', () => {
  const s = scenario('bot');
  assertVerified(s, restore(s));
});

test('waits briefly for the updater run that dispatched this CI run to finish', () => {
  const s = scenario('bot');
  s.routes[`${api}/actions/runs/${s.runId}`] = { seq: [
    { json: { ...s.run, status: 'in_progress', conclusion: null } }, { json: s.run }] };
  assertVerified(s, restore(s));
});

test('falls back when the updater run does not finish in time', () => {
  const s = scenario('bot');
  s.routes[`${api}/actions/runs/${s.runId}`] = { json: { ...s.run, status: 'in_progress', conclusion: null } };
  s.env.RESTORE_SITE_WAIT_SECONDS = '0';
  assertFallback(s, restore(s));
});

test('keeps an existing dist/site and falls back', () => {
  const s = scenario('owner');
  mkdirSync(join(s.dir, 'dist/site'), { recursive: true });
  writeFileSync(join(s.dir, 'dist/site/keep'), 'old');
  const result = restore(s);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(readFileSync(join(s.dir, 'dist/site/keep'), 'utf8'), 'old');
  assert.deepEqual(readdirSync(join(s.dir, 'dist')), ['site']);
  assert.equal(result.calls.length, 0);
});

test('keeps an existing empty dist after a rejected artifact', () => {
  const s = scenario('owner');
  s.artifact.digest = 'sha256:' + '0'.repeat(64);
  mkdirSync(join(s.dir, 'dist'));
  assertFallback(s, restore(s));
  assert.equal(existsSync(join(s.dir, 'dist')), true);
});

test('rejects extra arguments', () => {
  const s = scenario('owner');
  const result = spawnSync('python3', [script, 'extra'], { cwd: s.dir, env: { ...process.env, ...s.env },
    encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
});

// Each case breaks one fact of a consistent scenario; none may restore the site.
const zipCase = entries => s => {
  makeZip(s.zip, entries);
  s.artifact.size_in_bytes = readFileSync(s.zip).length;
  s.artifact.digest = `sha256:${sha256(s.zip)}`;
};
const base = pages.map(name => ({ name }));
const forgeries = {
  owner: {
    'environment: pull_request event': s => { s.env.GITHUB_EVENT_NAME = 'pull_request'; },
    'environment: another ref': s => { s.env.GITHUB_REF = 'refs/heads/Main'; },
    'environment: another commit': s => { s.env.GITHUB_SHA = s.head; },
    'environment: no token': s => { s.env.GH_TOKEN = undefined; },
    'environment: repository id mismatch': s => { s.env.GITHUB_REPOSITORY_ID = '100'; },
    'environment: malformed repository': s => { s.env.GITHUB_REPOSITORY = '../x/y'; },
    'git: producer workflow changed': { repo: { workflow: true } },
    'git: merge tree differs from the head': { repo: { diverge: true } },
    'git: HEAD is not a merge': { repo: { fastForward: true } },
    'pr: gh fails': s => { s.routes[`${api}/commits/${s.merge}/pulls`] = { exit: 1 }; },
    'pr: none matches the merge': s => { s.routes[`${api}/commits/${s.merge}/pulls`].json[0].merge_commit_sha = s.head; },
    'pr: two match the merge': s => {
      const list = s.routes[`${api}/commits/${s.merge}/pulls`].json; list.push({ ...list[0], number: 8 });
    },
    'pr: not merged': s => { s.pr.merged = false; },
    'pr: another merge commit in detail': s => { s.pr.merge_commit_sha = s.base; },
    'pr: base sha moved': s => { s.pr.base.sha = s.head; },
    'pr: head sha differs': s => { s.pr.head.sha = s.base; },
    'pr: base ref not main': s => { s.pr.base.ref = 'develop'; },
    'pr: from a fork': s => { s.pr.head.repo = { id: 1234, full_name: 'evil/play' }; },
    'pr: third-party author': s => { s.pr.user = { login: 'mallory', id: 66, type: 'User' }; },
    'pr: owner is an organization': s => { s.pr.base.repo.owner.type = 'Organization'; },
    'pr: author id is not the owner': s => { s.pr.user.id = 2; },
    'run: none': s => {
      s.routes[`${api}/actions/workflows/ci.yml/runs?event=pull_request&head_sha=${s.head}&status=success&per_page=100`]
        .json.workflow_runs = [];
    },
    'run: second attempt': s => { s.run.run_attempt = 2; },
    'run: failed': s => { s.run.conclusion = 'failure'; },
    'run: other head sha': s => { s.run.head_sha = s.base; },
    'run: other branch': s => { s.run.head_branch = 'other'; },
    'run: other workflow path': s => { s.run.path = '.github/workflows/evil.yml'; },
    'run: push event': s => { s.run.event = 'push'; },
    'run: fork head repository': s => { s.run.head_repository = { id: 1234, full_name: 'evil/play' }; },
    'job: wrong name': s => { s.job.name = 'Something else'; },
    'job: duplicated': s => { s.routes[`${api}/actions/runs/${s.runId}/attempts/1/jobs?per_page=100`].json.jobs.push(s.job); },
    'job: not successful': s => { s.job.conclusion = 'skipped'; },
    'job: upload step missing': s => { s.job.steps = s.job.steps.slice(0, 1); },
    'job: upload step failed': s => { s.job.steps[1].conclusion = 'failure'; },
    'artifact: none': s => {
      s.routes[`${api}/actions/runs/${s.runId}/artifacts?name=${s.name}&per_page=100`].json =
        { total_count: 0, artifacts: [] };
    },
    'artifact: two': s => {
      const list = s.routes[`${api}/actions/runs/${s.runId}/artifacts?name=${s.name}&per_page=100`].json;
      list.artifacts.push({ ...s.artifact, id: 778 }); list.total_count = 2;
    },
    'artifact: other name': s => { s.artifact.name = s.name + 'x'; },
    'artifact: expired': s => { s.artifact.expired = true; },
    'artifact: from another run': s => { s.artifact.workflow_run.id = 1; },
    'artifact: no digest': s => { delete s.artifact.digest; },
    'artifact: digest mismatch': s => { s.artifact.digest = 'sha256:' + '0'.repeat(64); },
    'artifact: not a zip': s => {
      writeFileSync(s.zip, 'not a zip');
      s.artifact.digest = `sha256:${sha256(s.zip)}`; s.artifact.size_in_bytes = 9;
    },
    'zip: path traversal': zipCase([...base, { name: '../escape.html' }]),
    'zip: absolute path': zipCase([...base, { name: '/tmp/abs.html' }]),
    'zip: backslash path': zipCase([...base, { name: 'a\\..\\b.html' }]),
    'zip: symlink': zipCase([...base, { name: 'link', mode: 0o120777, data: '/etc/passwd' }]),
    'zip: duplicate entry': zipCase([...base, { name: 'index.html' }]),
    'zip: case-insensitive duplicate': zipCase([...base, { name: 'INDEX.html' }]),
    'zip: file and directory clash': zipCase([...base, { name: 'index.html/x' }]),
    'zip: missing expected page': zipCase(base.filter(e => e.name !== 'examples/beer/index.html')),
    'zip: expected page is a directory': zipCase([...base.filter(e => e.name !== 'vue/index.html'),
      { name: 'vue/index.html/', mode: 0o040755, data: '' }]),
    'zip: fifo entry': zipCase([...base, { name: 'fifo', mode: 0o010644 }]),
  },
  bot: {
    'pr: branch is not a proposal': s => { s.pr.head.ref = 'bot/scrollframe-update'; },
    'pr: proposal from another author': s => { s.pr.user = { login: 'mallory', id: 66, type: 'User' }; },
    'pr: bot login that is not a bot': s => { s.pr.user.type = 'User'; },
    'run: proposal run id differs': s => { s.pr.head.ref = 'bot/scrollframe-update-4243'; },
    'run: other workflow': s => { s.run.path = '.github/workflows/ci.yml'; },
    'run: push event': s => { s.run.event = 'push'; },
    'run: not on main base': s => { s.run.head_sha = s.head; s.job.head_sha = s.head; },
    'run: not on main branch': s => { s.run.head_branch = 'feature'; },
    'run: second attempt': s => { s.run.run_attempt = 2; },
    'run: failed': s => { s.run.conclusion = 'failure'; },
    'run: other repository': s => { s.run.repository = { id: 5, full_name: 'evil/play' }; },
    'job: human job name': s => { s.job.name = humanJob; },
    'job: upload step missing': s => { s.job.steps = []; },
  },
};

for (const [kind, cases] of Object.entries(forgeries)) {
  for (const [label, breakIt] of Object.entries(cases)) {
    test(`falls back (${kind}) on ${label}`, () => {
      const s = scenario(kind, typeof breakIt === 'object' ? breakIt.repo : undefined);
      if (typeof breakIt === 'function') breakIt(s);
      assertFallback(s, restore(s));
    });
  }
}
