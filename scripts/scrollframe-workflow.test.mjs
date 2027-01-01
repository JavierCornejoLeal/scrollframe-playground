// .github/workflows/scrollframe-update.yml and scripts/scrollframe-pr.sh. The script runs in a
// scratch git repository with a bare origin and a stub gh (GH_BIN) that records its arguments and
// answers from gh-responses.json, so no test touches the GitHub API.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const workflow = parse(read('.github/workflows/scrollframe-update.yml'));
const ci = parse(read('.github/workflows/ci.yml'));
const { update, propose, candidate, merge } = workflow.jobs;
const runs = job => job.steps.filter(step => step.run).map(step => step.run.trim());
const pairs = ['', 'demos/angular/', 'demos/html/', 'demos/next/', 'demos/react/', 'demos/vue/', 'examples/']
  .flatMap(dir => [`${dir}package.json`, `${dir}package-lock.json`]);
// @scrollframe/cli 0.10.0 alone: the root and examples pairs only.
const cli = ['package-lock.json', 'package.json', 'examples/package-lock.json', 'examples/package.json'];

test('runs daily and by hand only, one run at a time, from main only', () => {
  assert.deepEqual(Object.keys(workflow.on).sort(), ['schedule', 'workflow_dispatch']);
  assert.equal(workflow.on.schedule.length, 1);
  assert.deepEqual(workflow.concurrency, { group: 'scrollframe-update', 'cancel-in-progress': false });
  assert.equal(update.if, "github.ref == 'refs/heads/main'");
  assert.deepEqual(propose.needs, ['update']);
  assert.equal(propose.if, "needs.update.outputs.changed == 'true'");
  assert.deepEqual(candidate.needs, ['update', 'propose']);
  assert.deepEqual(merge.needs, ['update', 'propose', 'candidate']);
});

test('grants each job only what it needs and reads no secret', () => {
  assert.deepEqual(workflow.permissions, {});
  assert.deepEqual(update.permissions, { contents: 'read' });
  assert.deepEqual(propose.permissions, { contents: 'write', 'pull-requests': 'write' });
  assert.deepEqual(candidate.permissions, { contents: 'read' });
  assert.deepEqual(merge.permissions, { contents: 'write', 'pull-requests': 'write', actions: 'write', checks: 'write' });
  assert.doesNotMatch(JSON.stringify(workflow), /secrets\./);
  for (const job of [update, candidate]) assert.doesNotMatch(JSON.stringify(job), /token/i);
});

test('runs npm and new dependency code only without persisted credentials or a write token', () => {
  for (const job of [update, candidate, merge]) {
    for (const checkout of job.steps.filter(step => step.uses?.startsWith('actions/checkout@'))) {
      assert.equal(checkout.with['persist-credentials'], false);
    }
  }
  assert.deepEqual(runs(update).filter(run => !run.startsWith('npm install -g npm@12.2.0')),
    ['scripts/scrollframe-pr.sh update']);
  assert.equal(update.steps.find(step => step.with?.['node-version']).with['node-version'], 24);
  // The write jobs run only the script from the trusted base commit: no npm, no new code.
  assert.deepEqual(runs(propose), ['scripts/scrollframe-pr.sh propose']);
  assert.deepEqual(runs(merge), ['scripts/scrollframe-pr.sh merge']);
  assert.equal(propose.steps[0].with.ref, '${{ needs.update.outputs.base }}');
  assert.equal(merge.steps[0].with.ref, '${{ needs.update.outputs.base }}');
  assert.deepEqual(merge.steps[1].with, { ref: '${{ needs.propose.outputs.sha }}', path: 'candidate',
    'fetch-depth': 2, 'persist-credentials': false });
  assert.equal(candidate.steps[0].with.ref, '${{ needs.propose.outputs.sha }}');
});

test('tests the exact candidate like ci.yml: build, media cache, smoke and navigation', () => {
  // ci.yml may skip its steps on main when it reuses a verified site; the candidate never does.
  const guard = "steps.reuse.outputs.hit != 'true'";
  const strip = steps => steps.filter(step => !step.uses?.startsWith('actions/checkout@')
    && !['source', 'reuse'].includes(step.id)).map(({ if: condition, ...step }) => {
    const own = condition === guard ? undefined : condition?.replace(guard + ' && ', '');
    return own ? { ...step, if: own } : step;
  });
  assert.doesNotMatch(JSON.stringify(candidate), /steps\.reuse/);
  assert.deepEqual(strip(candidate.steps), strip(ci.jobs.demos.steps));
  for (const run of ['scripts/ci-prepare.sh start', 'npm run frames', 'npm run media --prefix examples',
    'scripts/ci-prepare.sh wait', 'scripts/ci-smoke.sh']) assert.ok(runs(candidate).includes(run), run);
  assert.ok(candidate.steps.some(step => step.id === 'sequence-media'));
  assert.ok(candidate.steps.some(step => step.id === 'examples-media'));
  assert.ok(candidate['timeout-minutes'] >= 50);
});

test('passes the run outputs to the script and pins every action like ci.yml', () => {
  assert.deepEqual(propose.steps.at(-1).env, { GH_TOKEN: '${{ github.token }}', BASE: '${{ needs.update.outputs.base }}' });
  assert.deepEqual(merge.steps.at(-1).env, { GH_TOKEN: '${{ github.token }}', BASE: '${{ needs.update.outputs.base }}',
    PROPOSAL: '${{ needs.propose.outputs.branch }}', PR: '${{ needs.propose.outputs.pr }}', SHA: '${{ needs.propose.outputs.sha }}' });
  const pinned = new Set(Object.values(ci.jobs).flatMap(job => job.steps).map(step => step.uses).filter(Boolean));
  for (const job of Object.values(workflow.jobs)) {
    for (const { uses } of job.steps.filter(step => step.uses)) {
      assert.match(uses, /@[0-9a-f]{40}$/, uses);
      if (!uses.includes('/upload-artifact@') && !uses.includes('/download-artifact@')) assert.ok(pinned.has(uses), uses);
    }
  }
});

// Scratch repository: the seven pairs committed on main, a bare origin and the stubs. The update
// stub rewrites UPDATE_FILES (creating them if needed) and makes UPDATE_EXEC executable.
function scratch(t) {
  const dir = mkdtempSync(join(tmpdir(), 'scrollframe-pr-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) => execFileSync('git', ['-C', dir, ...args], { encoding: 'utf8' }).trim();
  execFileSync('git', ['init', '-q', '-b', 'main', dir]);
  execFileSync('git', ['init', '-q', '--bare', join(dir, '.origin')]);
  for (const file of pairs) {
    mkdirSync(join(dir, file, '..'), { recursive: true });
    writeFileSync(join(dir, file), '{"version":"0.9.0"}\n');
  }
  mkdirSync(join(dir, 'scripts'), { recursive: true });
  cpSync(new URL('scrollframe-pr.sh', import.meta.url), join(dir, 'scripts/scrollframe-pr.sh'));
  writeFileSync(join(dir, 'scripts/scrollframe-update.mjs'), `import { chmodSync, writeFileSync } from 'node:fs';
for (const file of JSON.parse(process.env.UPDATE_FILES ?? '[]')) writeFileSync(file, '{"version":"0.10.0"}\\n');
for (const file of JSON.parse(process.env.UPDATE_EXEC ?? '[]')) chmodSync(file, 0o755);
console.error('progress on stderr'); process.stdout.write(process.env.UPDATE_STDOUT);`);
  writeFileSync(join(dir, '.gitignore'), 'dist/\n.origin/\ngh-*\n');
  // A matching answer may run a git command first, to move the bot branch mid-run.
  writeFileSync(join(dir, 'gh-stub.mjs'), `import { appendFileSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const args = process.argv.slice(2);
appendFileSync('gh-calls', JSON.stringify(args) + '\\n');
const hit = JSON.parse(readFileSync('gh-responses.json', 'utf8')).find(([re]) => new RegExp(re).test(args.join(' ')));
if (hit?.[3]) execFileSync('git', hit[3]);
// Model GitHub applying the destination rule at PUT, after the PR lookup.
if (args.includes('PUT') && process.env.RETARGET_AT_PUT) {
  const rule = JSON.parse(JSON.parse(readFileSync('gh-responses.json', 'utf8')).find(([re]) => re === 'rulesets/30796980')[1]);
  const dest = process.env.RETARGET_AT_PUT;
  if (args.includes('merge_method=merge') && rule.rules.some(r => r.type === 'required_linear_history') &&
      rule.conditions.ref_name.include.includes('~ALL') && !rule.conditions.ref_name.exclude.includes(dest)) process.exit(1);
  execFileSync('git', ['push', '-q', 'origin', process.env.SHA + ':' + dest]);
}
const afterMerge = readFileSync('gh-calls', 'utf8').includes('"/merge"') || readFileSync('gh-calls', 'utf8').includes('/7/merge');
if (afterMerge && args[1]?.endsWith('/git/ref/heads/main')) process.stdout.write('merged-sha');
else if (hit) process.stdout.write(hit[1]);
process.exit(hit?.[2] ?? 0);`);
  git('add', '.');
  git('config', 'user.name', 'test');
  git('config', 'user.email', 'test@example.org');
  git('commit', '-qm', 'base');
  git('remote', 'add', 'origin', join(dir, '.origin'));
  git('push', '-q', 'origin', 'main');
  const remote = ref => spawnSync('git', ['--git-dir', join(dir, '.origin'), 'rev-parse', '--verify', '-q', ref],
    { encoding: 'utf8' }).stdout.trim();
  return { dir, git, remote, base: git('rev-parse', 'HEAD') };
}

function run(dir, command, env = {}, responses = []) {
  writeFileSync(join(dir, 'gh-responses.json'), JSON.stringify(responses));
  writeFileSync(join(dir, 'gh-output'), '');
  rmSync(join(dir, 'gh-calls'), { force: true });
  const result = spawnSync(join(dir, 'scripts/scrollframe-pr.sh'), [command].flat(), { cwd: dir, encoding: 'utf8',
    env: { ...process.env, GITHUB_RUN_ID: '123', GITHUB_OUTPUT: join(dir, 'gh-output'), GITHUB_REPOSITORY: 'owner/repo',
      GH_BIN: `node ${join(dir, 'gh-stub.mjs')}`, ...env } });
  const calls = existsSync(join(dir, 'gh-calls'))
    ? readFileSync(join(dir, 'gh-calls'), 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line).join(' ')) : [];
  return { ...result, output: readFileSync(join(dir, 'gh-output'), 'utf8'), calls };
}
const updated = (files, exec = []) => ({ UPDATE_STDOUT: 'updated', UPDATE_FILES: JSON.stringify(files),
  UPDATE_EXEC: JSON.stringify(exec) });

test('update reports unchanged without a patch and fails on any other answer or edit', t => {
  const { dir, git, base } = scratch(t);
  const ok = run(dir, 'update', { UPDATE_STDOUT: 'unchanged' });
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.output, `changed=false\nbase=${base}\n`);
  assert.equal(existsSync(join(dir, 'dist/scrollframe-update.patch')), false);
  for (const env of [{ UPDATE_STDOUT: 'updated\nmore' }, { UPDATE_STDOUT: '' },
    { UPDATE_STDOUT: 'unchanged', UPDATE_FILES: JSON.stringify(cli) }]) {
    const failed = run(dir, 'update', env);
    assert.equal(failed.status, 1, JSON.stringify(env));
    assert.equal(failed.output, '');
    git('checkout', '-q', '--', '.');
  }
});

test('update accepts any nonempty set of complete pairs and rejects the rest', t => {
  const { dir, git, base } = scratch(t);
  for (const [name, env, error] of [
    ['none', updated([]), /no cambia ningún archivo/],
    ['unpaired', updated(['package.json', 'examples/package.json', 'examples/package-lock.json']), /package\.json sin package-lock\.json/],
    ['out of scope', updated([...cli, 'demos/other/package.json']), /otros cambios/],
    ['tracked out of scope', updated([...cli, 'scripts/scrollframe-update.mjs']), /scripts\/scrollframe-update\.mjs, fuera de/],
    ['executable', updated(cli, ['package.json']), /no es la edición de un archivo normal: :100644 100755/],
  ]) {
    mkdirSync(join(dir, 'demos/other'), { recursive: true });
    const failed = run(dir, 'update', env);
    assert.equal(failed.status, 1, name);
    assert.match(failed.stderr, error, name);
    assert.equal(failed.output, '');
    assert.equal(existsSync(join(dir, 'dist/scrollframe-update.patch')), false);
    rmSync(join(dir, 'demos/other'), { recursive: true });
    git('checkout', '-q', '--', '.');
  }
  for (const files of [cli, pairs]) {
    const ok = run(dir, 'update', updated(files));
    assert.equal(ok.status, 0, ok.stderr);
    assert.equal(ok.output, `changed=true\nbase=${base}\n`);
    assert.deepEqual(git('diff', '--name-only').split('\n').sort(), [...files].sort());
    assert.equal(readFileSync(join(dir, 'dist/scrollframe-update.patch'), 'utf8').includes('demos/vue/package.json'),
      files === pairs);
    git('checkout', '-q', '--', '.');
  }
});

// The patch left in dist and main back at base, as the propose job sees it.
function prepared(t, files = cli) {
  const repo = scratch(t);
  assert.equal(run(repo.dir, 'update', updated(files)).status, 0);
  repo.git('checkout', '-q', '--', '.');
  return repo;
}
const ref = 'refs/heads/bot/scrollframe-update-123';
const pushBase = repo => repo.git('push', '-q', 'origin', `${repo.base}:${ref}`);

test('propose commits the CLI-only patch on base, creates the bot branch and opens one pull request', t => {
  const { dir, git, remote, base } = prepared(t);
  const result = run(dir, 'propose', { BASE: base }, [['-X POST repos/owner/repo/pulls ', '7\n']]);
  assert.equal(result.status, 0, result.stderr);
  const sha = git('rev-parse', 'HEAD');
  assert.equal(result.output, `branch=bot/scrollframe-update-123\npr=7\nsha=${sha}\n`);
  assert.equal(remote(ref), sha);
  assert.equal(git('rev-list', '--parents', '-n', '1', sha), `${sha} ${base}`);
  assert.deepEqual(git('diff', '--name-only', base, sha).split('\n').sort(), [...cli].sort());
  assert.match(result.calls[0], /^api -X POST repos\/owner\/repo\/pulls -f title=chore: update Scrollframe -f head=bot\/scrollframe-update-123 -f base=main /);
});

test('propose rejects missing identifiers and occupied single-use refs without opening a PR', t => {
  const c = prepared(t);
  pushBase(c);
  for (const id of ['', '../main', '123']) {
    const r = run(c.dir, 'propose', { BASE: c.base, GITHUB_RUN_ID: id });
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, id === '123' ? 'Rama de propuesta ocupada.\n' : 'Identificador de ejecución inválido.\n');
    assert.equal(r.output, '');
    assert.deepEqual(r.calls, []);
    assert.equal(c.remote(ref), c.base);
    assert.equal(c.git('rev-parse', 'HEAD'), c.base);
  }
});

test('propose refuses an out-of-scope, unpaired or mode-changing patch before any request', t => {
  const repo = prepared(t);
  const patch = join(repo.dir, 'dist/scrollframe-update.patch');
  const good = readFileSync(patch, 'utf8');
  writeFileSync(join(repo.dir, 'package.json'), '{}\n');
  chmodSync(join(repo.dir, 'package.json'), 0o755);
  const mode = execFileSync('git', ['-C', repo.dir, 'diff', '--binary'], { encoding: 'utf8' });
  repo.git('checkout', '-q', '--', '.');
  for (const text of [good.replace(/examples\/package\.json/g, 'examples/other.json'),
    good.replace(/examples\/package-lock\.json/g, 'examples/package-lock.jsonx'), mode]) {
    writeFileSync(patch, text);
    const result = run(repo.dir, 'propose', { BASE: repo.base });
    assert.equal(result.status, 1, result.stderr);
    assert.equal(repo.git('status', '--porcelain'), '');
    assert.deepEqual(result.calls, []);
  }
  assert.equal(run(repo.dir, 'propose', { BASE: '0'.repeat(40) }).status, 1);
  assert.equal(repo.remote(ref), '');
});

// A candidate commit in a scratch repository: CLI-only by default, or a merge or an executable file.
function candidateCommit(t, { files = cli, exec = false, parents = 1 } = {}) {
  const repo = scratch(t);
  for (const file of files) writeFileSync(join(repo.dir, file), '{"version":"0.10.0"}\n');
  if (exec) chmodSync(join(repo.dir, 'package.json'), 0o755);
  repo.git('add', '.');
  const tree = repo.git('write-tree');
  const extra = parents === 2 ? ['-p', repo.git('commit-tree', repo.git('rev-parse', 'HEAD^{tree}'), '-p', repo.base, '-m', 'side')] : [];
  const sha = repo.git('commit-tree', tree, '-p', repo.base, ...extra, '-m', 'candidate');
  repo.git('push', '-q', 'origin', `${sha}:${ref}`);
  return { ...repo, sha };
}
const immutable = {
  id: 30811985, updated_at: '2026-12-29T17:04:57.866Z', target: 'branch', enforcement: 'active',
  conditions: { ref_name: { include: ['refs/heads/bot/scrollframe-update-*'], exclude: [] } },
  rules: [{ type: 'update' }],
};
const guard = {
  id: 30796980, updated_at: '2026-12-29T17:05:17.786Z', target: 'branch', enforcement: 'active',
  conditions: { ref_name: { include: ['~ALL'], exclude: ['refs/heads/main', 'refs/heads/bot/scrollframe-update-*'] } },
  rules: [{ type: 'required_linear_history' }],
};
const answers = ({ sha, base }, overrides = {}, main = base) => [
  ['^api repos/owner/repo/pulls/7 ', Object.values({ state: 'open', merged: 'false', head: sha,
    ref: 'bot/scrollframe-update-123', repo: 'owner/repo', base: 'main', user: 'github-actions[bot]', ...overrides }).join('\t') + '\n'],
  ['^api repos/owner/repo/git/ref/heads/main ', `${main}\n`],
  [`^api repos/owner/repo/commits/${sha} `, base],
  ['rules/branches/main', 'true'],
  ['-X PUT repos/owner/repo/pulls/7/merge', 'merged-sha'],
  ['commits/merged-sha ', base + ' ' + sha],
  ['rulesets/30796980', JSON.stringify(guard)],
  ['rulesets/30811985', JSON.stringify(immutable)],
  ['merge_commit_sha', 'merged-sha'],
];
const merging = c => ({ PROPOSAL: 'bot/scrollframe-update-123', PR: '7', SHA: c.sha, BASE: c.base, CANDIDATE: c.dir });
const dispatch = 'workflow run ci.yml --repo owner/repo --ref main';

test('merge merges the tested CLI-only head on the unchanged base and starts CI on main', t => {
  const c = candidateCommit(t);
  const result = run(c.dir, 'merge', merging(c), answers(c));
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.calls.some(call => call.includes('check-runs') && call.includes(ci.jobs.demos.name)));
  assert.ok(result.calls.some(call => call.includes('-X PUT') && call.includes('sha=' + c.sha) && call.includes('merge_method=merge')));
  assert.equal(c.remote('refs/heads/main'), c.base, 'no direct push');
  assert.equal(result.calls.at(-1), dispatch);
});

test('merge refuses a moved head or base, another author or branch, two parents or an invalid change', t => {
  const plain = candidateCommit(t);
  for (const [name, c, overrides, main, error] of [
    ['head', plain, { head: 'd'.repeat(40) }, undefined, /cambió desde la prueba/],
    ['closed', plain, { state: 'closed' }, undefined, /cambió desde la prueba/],
    ['author', plain, { user: 'someone' }, undefined, /cambió desde la prueba/],
    ['branch', plain, { ref: 'other' }, undefined, /cambió desde la prueba/],
    ['fork', plain, { repo: 'fork/repo' }, undefined, /cambió desde la prueba/],
    ['target', plain, { base: 'dev' }, undefined, /cambió desde la prueba/],
    ['main', plain, {}, 'e'.repeat(40), /main ya no está/],
    ['parents', candidateCommit(t, { parents: 2 }), {}, undefined, /exactamente un padre/],
    ['unpaired', candidateCommit(t, { files: ['package.json'] }), {}, undefined, /sin package-lock\.json/],
    ['executable', candidateCommit(t, { exec: true }), {}, undefined, /archivo normal/],
  ]) {
    const result = run(c.dir, 'merge', merging(c), answers(c, overrides, main));
    assert.equal(result.status, 1, name);
    assert.match(result.stderr, error, name);
    assert.ok(!result.calls.some(call => call.includes('PUT') || call.includes('workflow')), name);
  }
});

test('merge retries only after proving the tested parent and live main', t => {
  const c = candidateCommit(t);
  const data = answers(c, { state: 'closed', merged: 'true' }, 'merged-sha');
  data.unshift(data.pop());
  const retry = run(c.dir, 'merge', merging(c), data);
  assert.equal(retry.status, 0, retry.stderr);
  assert.equal(retry.calls.at(-1), dispatch);
  for (const [value, code] of [['', 1], ['', 0], ['wrong parent', 0]]) {
    const bad = run(c.dir, 'merge', merging(c), [...data.slice(0, 3), ['commits/', value, code]]);
    assert.equal(bad.status, 1);
    assert.ok(!bad.calls.includes(dispatch));
  }
});

test('retarget at PUT cannot merge into a different branch or dispatch deployment', t => {
  const c = candidateCommit(t);
  const dest = 'refs/heads/feature/other';
  c.git('push', '-q', 'origin', `${c.base}:${dest}`);
  const r = run(c.dir, 'merge', { ...merging(c), RETARGET_AT_PUT: dest }, answers(c));
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr, 'GitHub rechazó la integración de la propuesta.\n');
  assert.equal(r.calls.filter(call => call.includes('-X PUT')).length, 1);
  assert.ok(!r.calls.includes(dispatch));
  assert.equal(c.remote(dest), c.base);
  assert.equal(c.remote('refs/heads/main'), c.base);
  assert.equal(c.remote(ref), c.sha);
});

test('merge requires immutable proposals and an exact run match before authorizing a merge', t => {
  const c = candidateCommit(t);
  for (const [proposal, change] of [['bot/scrollframe-update-124', {}], ['bot/scrollframe-update-123', { rules: [] }],
    ['bot/scrollframe-update-123', { enforcement: 'disabled' }]]) {
    const data = answers(c);
    data.unshift(['rulesets/30811985', JSON.stringify({ ...immutable, ...change })]);
    const r = run(c.dir, 'merge', { ...merging(c), PROPOSAL: proposal }, data);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, proposal.endsWith('124') ? 'Rama de propuesta inesperada.\n' : 'No se pudo garantizar el destino de la integración.\n');
    assert.ok(!r.calls.some(call => /check-runs|-X PUT|workflow run/.test(call)));
    assert.equal(c.remote(ref), c.sha);
    assert.equal(c.remote('refs/heads/main'), c.base);
  }
});

test('merge requires the audited linear-history rule on every other branch before posting success', t => {
  const c = candidateCommit(t);
  for (const change of [null, { enforcement: 'disabled' }, { updated_at: '2026-12-29T13:33:21Z' },
    { conditions: { ref_name: { include: ['~ALL'], exclude: ['refs/heads/main', 'refs/heads/dev'] } } },
    { rules: [] }, { bypass_actors: [{ actor_type: 'Integration', actor_id: 15368, bypass_mode: 'always' }] }]) {
    const data = answers(c);
    data.unshift(['rulesets/30796980', change ? JSON.stringify({ ...guard, ...change }) : '', change ? 0 : 1]);
    const r = run(c.dir, 'merge', merging(c), data);
    assert.equal(r.status, 1);
    assert.equal(r.stdout, '');
    assert.equal(r.stderr, 'No se pudo garantizar el destino de la integración.\n');
    assert.ok(!r.calls.some(call => /check-runs|-X PUT|workflow run/.test(call)));
    assert.equal(c.remote('refs/heads/main'), c.base);
    assert.equal(c.remote(ref), c.sha);
  }
});

for (const reason of ['closed PR', 'new PR head', 'outdated base']) {
  test('GitHub rejects merge after preflight: ' + reason, t => {
    const c = candidateCommit(t);
    const data = answers(c);
    data[4] = ['-X PUT', '', 1];
    const raced = run(c.dir, 'merge', merging(c), data);
    assert.equal(raced.status, 1);
    assert.ok(raced.calls.some(call => call.includes('-X PUT') && call.includes('sha=' + c.sha)));
    assert.equal(c.remote('refs/heads/main'), c.base);
    assert.ok(!raced.calls.includes(dispatch));
  });
}

test('no integration without strict main protection or dispatch on unexpected merge parents', t => {
  const c = candidateCommit(t);
  for (const [pos, value] of [[3, 'false'], [5, 'wrong']]) {
    const data = answers(c);
    data[pos][1] = value;
    const r = run(c.dir, 'merge', merging(c), data);
    assert.equal(r.status, 1);
    if (pos === 3) assert.ok(!r.calls.some(call => call.includes('-X PUT')));
    assert.ok(!r.calls.includes(dispatch));
  }
});

test('an orphaned proposal is left untouched and retried on a fresh branch', t => {
  const c = prepared(t);
  pushBase(c);
  const retry = run(c.dir, 'propose', { BASE: c.base, GITHUB_RUN_ID: '124' }, [['-X POST', '8']]);
  assert.equal(retry.status, 0, retry.stderr);
  assert.equal(c.remote(ref), c.base);
  assert.equal(c.remote(ref.replace('123', '124')), c.git('rev-parse', 'HEAD'));
  assert.match(retry.output, /branch=bot\/scrollframe-update-124/);
});

test('rejects extra arguments before any GitHub call', t => {
  const c = candidateCommit(t);
  const result = run(c.dir, ['merge', '--dry-run'], merging(c), answers(c));
  assert.equal(result.status, 1);
  assert.deepEqual(result.calls, []);
  assert.equal(c.remote('refs/heads/main'), c.base);
});

test('failed PR creation cleans up only its own branch and permits a retry', t => {
  const c = prepared(t);
  const failed = run(c.dir, 'propose', { BASE: c.base }, [['-X POST', '', 1], ['state=open', '0']]);
  assert.equal(failed.status, 1);
  assert.equal(c.remote(ref), '');
  c.git('checkout', '-q', c.base);
  const next = run(c.dir, 'propose', { BASE: c.base }, [['-X POST', '8']]);
  assert.equal(next.status, 0, next.stderr);
  assert.equal(c.remote(ref), c.git('rev-parse', 'HEAD'));
});
