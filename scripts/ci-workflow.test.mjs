// Structural check of the GitHub Actions workflow: on every pull request it installs, builds
// and tests the five demos and the five examples with the stable npm versions pinned in the
// lockfiles, then runs the browser checks against npm run preview. Job deploy then uploads the same build to Vercel
// with scripts/vercel-deploy.sh: a preview per pull request, production from main.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse } from 'yaml';

const workflow = parse(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
const steps = workflow.jobs.demos.steps;
// Every validation step is skipped only when main reuses a verified site (site-reuse.test.mjs).
const validating = "steps.reuse.outputs.hit != 'true'";
const runs = steps.filter(step => step.run).map(step => step.run.trim());
const position = command => runs.findIndex(run => run.startsWith(command));

test('runs on every pull request, on pushes to main and by hand', () => {
  assert.deepEqual(Object.keys(workflow.on).sort(), ['pull_request', 'push', 'workflow_dispatch']);
  assert.deepEqual(workflow.on.push, { branches: ['main'] });
});

test('installs, generates, prepares, builds and tests in order', () => {
  // The browsers and the fixture checks run in the background from after the apt installs until
  // just before the site smoke checks; see scripts/ci-prepare.sh.
  const expected = ['sudo apt-get update && sudo apt-get install -y --no-install-recommends ffmpeg',
    'npm ci --ignore-scripts', 'npm ci --prefix examples --ignore-scripts', 'scripts/ci-prepare.sh start', 'npm test',
    'node scripts/ci-media-key.mjs >> "$GITHUB_OUTPUT"', 'npm run frames', 'npm run media --prefix examples',
    'npm run setup', 'npm run build', 'scripts/ci-prepare.sh wait', 'scripts/ci-smoke.sh'];
  const positions = expected.map(position);
  expected.forEach((step, index) => assert.notEqual(positions[index], -1, `missing step: ${step}`));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
});

test('uses the stable npm versions pinned in the lockfiles', () => {
  for (const run of runs) {
    assert.doesNotMatch(run, /use-scrollframe|npm (install|i)\b(?! -g npm@12\.2\.0$)/, run);
  }
  assert.equal(steps.find(step => step.with?.['node-version'])?.with['node-version'], 24);
  assert.ok(runs.includes('npm install -g npm@12.2.0'));
  const setup = steps.find(step => step.with?.['node-version']);
  assert.equal(setup.with['cache-dependency-path'].trim().split('\n').join(' '),
    'package-lock.json demos/*/package-lock.json examples/package-lock.json');
});

// Generating the media takes minutes, so the frames are cached under an exact key of their real
// inputs (no restore-keys) and saved right after generating; the pages are always rebuilt.
for (const [name, id, path, command, output] of [
  ['sample sequence', 'sequence-media', 'dist/sequence', 'npm run frames', 'sequence'],
  ['example frames', 'examples-media', 'examples/public', 'npm run media --prefix examples', 'examples'],
]) {
  test(`caches the ${name} by its generating inputs and only generates them on a miss`, () => {
    const key = `\${{ steps.media-keys.outputs.${output} }}`;
    const miss = `steps.${id}.outputs.cache-hit != 'true'`;
    const index = match => steps.findIndex(match);
    const keys = index(step => step.id === 'media-keys');
    const restore = index(step => step.id === id);
    const generate = index(step => step.run?.trim() === command);
    const save = index(step => step.uses?.startsWith('actions/cache/save@') && step.with?.path === path);
    const ffmpeg = index(step => step.run?.includes('install -y --no-install-recommends ffmpeg'));
    const install = index(step => step.run?.trim() === 'npm ci --prefix examples --ignore-scripts');
    const setup = index(step => step.run?.trim() === 'npm run setup');
    const order = [ffmpeg, install, keys, restore, generate, save, setup];
    assert.ok(order.every(position => position !== -1), JSON.stringify(order));
    assert.deepEqual([...order].sort((a, b) => a - b), order);
    assert.equal(steps[keys].run.trim(), 'node scripts/ci-media-key.mjs >> "$GITHUB_OUTPUT"');
    assert.match(steps[restore].uses, /^actions\/cache\/restore@/);
    assert.deepEqual(steps[restore].with, { path, key });
    assert.equal(steps[generate].env, undefined);
    assert.equal(steps[generate].if, `${validating} && ${miss}`);
    assert.equal(steps[save].if, `${validating} && ${miss}`);
    assert.deepEqual(steps[save].with, { path, key });
    assert.ok(!JSON.stringify(workflow).includes('SKIP_LARGE'));
    assert.ok(!JSON.stringify(workflow).includes('restore-keys'));
  });
}

test('setup reuses the examples tooling installed before generating their frames', () => {
  const setup = steps.find(step => step.run?.trim() === 'npm run setup');
  assert.deepEqual(setup.env, { PLAYGROUND_EXAMPLES_INSTALLED: '1' });
  assert.equal(runs.filter(run => run === 'npm ci --prefix examples --ignore-scripts').length, 1);
  assert.equal(steps.find(step => step.run?.trim() === 'npm run build').if, validating);
});

// A copy of the repository inputs of both keys, with a stub FFmpeg that prints FFMPEG_VERSION.
function keyFixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'ci-media-key-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content) => {
    mkdirSync(join(cwd, file, '..'), { recursive: true });
    writeFileSync(join(cwd, file), content);
  };
  for (const file of ['scripts/ci-media-key.mjs', 'scripts/frames.mjs', 'package-lock.json', 'media/sample.mp4',
    'examples/scripts/media.sh', 'examples/package-lock.json']) {
    cpSync(new URL('../' + file, import.meta.url), join(cwd, file));
  }
  write('bin/ffmpeg', '#!/bin/sh\necho "ffmpeg version $FFMPEG_VERSION"\n');
  chmodSync(join(cwd, 'bin/ffmpeg'), 0o755);
  const keys = (env = {}) => {
    const base = { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}`, FFMPEG_VERSION: '6.1.1' };
    delete base.FFMPEG_PATH;
    delete base.SKIP_LARGE;
    const { status, stdout, stderr } = spawnSync(process.execPath, ['scripts/ci-media-key.mjs'],
      { cwd, encoding: 'utf8', env: { ...base, ...env } });
    assert.equal(stderr, '');
    assert.equal(status, 0);
    return Object.fromEntries(stdout.trim().split('\n').map(line => line.split('=')));
  };
  const lock = (file, edit) => {
    const data = JSON.parse(readFileSync(join(cwd, file), 'utf8'));
    edit(data.packages);
    writeFileSync(join(cwd, file), JSON.stringify(data));
  };
  return { cwd, write, keys, lock };
}

test('prints one exact key per media, named by the media and its quality', t => {
  const { keys } = keyFixture(t);
  const first = keys();
  assert.deepEqual(Object.keys(first), ['sequence', 'examples']);
  assert.match(first.sequence, /^sample-sequence-v1-[a-z0-9]+-[a-z0-9]+-[0-9a-f]{64}$/);
  assert.match(first.examples, /^examples-media-full-v2-[a-z0-9]+-[a-z0-9]+-[0-9a-f]{64}$/);
  assert.deepEqual(keys(), first);
});

test('changes only the key of the media whose generating inputs changed', t => {
  const { cwd, write, keys, lock } = keyFixture(t);
  let previous = keys();
  const expect = (change, changed) => {
    const next = keys(change.env);
    for (const media of ['sequence', 'examples']) {
      assert.equal(next[media] !== previous[media], changed.includes(media), `${change.name}: ${media}`);
    }
    previous = next;
  };
  const bump = (file, path) => lock(file, packages => { packages[path].integrity += 'x'; });
  write('media/sample.mp4', 'other video');
  expect({ name: 'sample' }, ['sequence']);
  write('hero.mp4', 'full video');
  expect({ name: 'hero.mp4 takes over' }, ['sequence']);
  rmSync(join(cwd, 'hero.mp4'));
  keys();
  previous = keys();
  write('scripts/frames.mjs', 'changed');
  expect({ name: 'frames.mjs' }, ['sequence']);
  bump('package-lock.json', 'node_modules/@scrollframe/cli');
  expect({ name: 'root CLI' }, ['sequence']);
  bump('package-lock.json', 'node_modules/@img/sharp-libvips-linux-x64');
  expect({ name: 'root transitive optional' }, ['sequence']);
  write('examples/scripts/media.sh', 'changed');
  expect({ name: 'media.sh' }, ['examples']);
  bump('examples/package-lock.json', 'node_modules/@scrollframe/core');
  expect({ name: 'examples transitive' }, ['examples']);
  expect({ name: 'ffmpeg', env: { FFMPEG_VERSION: '7.0' } }, ['sequence', 'examples']);
  previous = keys();
  expect({ name: 'SKIP_LARGE', env: { SKIP_LARGE: '1' } }, ['examples']);
  previous = keys();
  // Unrelated dependency churn keeps both keys.
  bump('package-lock.json', 'node_modules/playwright');
  bump('package-lock.json', 'node_modules/yaml');
  bump('examples/package-lock.json', 'node_modules/playwright');
  bump('examples/package-lock.json', 'node_modules/@scrollframe/element');
  bump('examples/package-lock.json', 'node_modules/@fontsource/alfa-slab-one');
  write('examples/scripts/build.mjs', 'pages only');
  expect({ name: 'unrelated' }, []);
});

test('fails without FFmpeg or with a lockfile missing a dependency of the CLI', t => {
  const { cwd, lock } = keyFixture(t);
  const run = env => spawnSync(process.execPath, ['scripts/ci-media-key.mjs'], { cwd, encoding: 'utf8',
    env: { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}`, FFMPEG_VERSION: '6.1.1', ...env } });
  const noFfmpeg = run({ FFMPEG_PATH: join(cwd, 'missing') });
  assert.equal(noFfmpeg.status, 1);
  assert.equal(noFfmpeg.stdout, '');
  assert.match(noFfmpeg.stderr, /FFmpeg/);
  lock('package-lock.json', packages => { delete packages['node_modules/sharp']; });
  const broken = run({});
  assert.equal(broken.status, 1);
  assert.equal(broken.stdout, '');
  assert.equal(broken.stderr, 'Falta node_modules/sharp en package-lock.json.\n');
  const extra = spawnSync(process.execPath, ['scripts/ci-media-key.mjs', 'x'], { cwd, encoding: 'utf8' });
  assert.equal(extra.status, 1);
  assert.equal(extra.stderr, 'No se admiten argumentos adicionales.\n');
});

// scripts/ci-prepare.sh in a scratch copy with stub npx and node that record their arguments.
function prepareFixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'ci-prepare-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, 'scripts'));
  mkdirSync(join(cwd, 'bin'));
  cpSync(new URL('ci-prepare.sh', import.meta.url), join(cwd, 'scripts/ci-prepare.sh'));
  for (const tool of ['npx', 'node']) {
    const upper = tool.toUpperCase();
    writeFileSync(join(cwd, 'bin', tool), `#!/bin/sh\necho "${tool} $*" >> calls\n`
      + `[ -n "\${${upper}_WAIT:-}" ] && while [ ! -e "\${${upper}_WAIT}" ]; do sleep 0.05; done\n`
      + `echo "${tool} output"\nexit "\${${upper}_EXIT:-0}"\n`);
    chmodSync(join(cwd, 'bin', tool), 0o755);
  }
  const env = extra => ({ ...process.env, PATH: `${cwd}/bin:${process.env.PATH}`, ...extra });
  const run = (args, extra = {}) => spawnSync(join(cwd, 'scripts/ci-prepare.sh'), args,
    { cwd, encoding: 'utf8', env: env(extra) });
  const calls = () => existsSync(join(cwd, 'calls')) ? readFileSync(join(cwd, 'calls'), 'utf8') : '';
  return { cwd, run, calls };
}

const lane = 'npx playwright install --with-deps chromium firefox webkit\nnode --test scripts/smoke.spec.mjs\n';

test('ci-prepare installs the three browsers, then checks the fixtures, in the background', t => {
  const { cwd, run, calls } = prepareFixture(t);
  const started = Date.now();
  const start = run(['start'], { NPX_WAIT: join(cwd, 'go') });
  assert.deepEqual([start.status, start.stdout, start.stderr], [0, '', '']);
  assert.ok(Date.now() - started < 5000, 'start returns without waiting for the lane');
  assert.doesNotMatch(calls(), /node/);
  writeFileSync(join(cwd, 'go'), '');
  const done = run(['wait']);
  assert.equal(done.stderr, '');
  assert.equal(done.stdout, 'npx output\nnode output\n');
  assert.equal(done.status, 0);
  assert.equal(calls(), lane);
});

for (const [tool, expected] of [['npx', 'npx playwright install --with-deps chromium firefox webkit\n'], ['node', lane]]) {
  test(`ci-prepare wait fails with the status of a failing ${tool}`, t => {
    const { run, calls } = prepareFixture(t);
    assert.equal(run(['start'], { [tool.toUpperCase() + '_EXIT']: '7' }).status, 0);
    const done = run(['wait']);
    assert.equal(done.status, 7);
    assert.equal(done.stderr, 'Fallaron los navegadores o los fixtures del smoke check (estado 7).\n');
    assert.equal(calls(), expected);
  });
}

test('ci-prepare wait gives up on a stuck lane and shows its log', t => {
  const { cwd, run } = prepareFixture(t);
  mkdirSync(join(cwd, 'dist/ci-prepare'), { recursive: true });
  writeFileSync(join(cwd, 'dist/ci-prepare/browsers.pid'), process.pid + '\n');
  writeFileSync(join(cwd, 'dist/ci-prepare/browsers.log'), 'stuck\n');
  const { status, stdout, stderr } = run(['wait'], { CI_PREPARE_TIMEOUT: '1' });
  assert.deepEqual([status, stdout, stderr],
    [1, 'stuck\n', 'Los navegadores y los fixtures del smoke check no terminaron en 1 segundos.\n']);
});

test('keeps the background log and never fails main for the optional cache', () => {
  assert.equal(steps.at(-1).if, 'failure()');
  assert.equal(steps.at(-1).with.path.trim(), 'dist/preview.log\ndist/ci-prepare/browsers.log');
  assert.equal(workflow.jobs['media-cache']['continue-on-error'], true);
});

test('ci-prepare refuses a second start, a wait without start and unknown arguments', t => {
  const { cwd, run } = prepareFixture(t);
  const usage = 'Uso: scripts/ci-prepare.sh <start|wait>\n';
  assert.deepEqual([run(['wait']).status, run(['wait']).stderr], [1, 'No se inició scripts/ci-prepare.sh start.\n']);
  for (const args of [[], ['start', 'x'], ['other']]) assert.deepEqual([run(args).status, run(args).stderr], [2, usage]);
  assert.equal(run(['start']).status, 0);
  assert.deepEqual([run(['start']).status, run(['start']).stderr], [1, 'Ya existe dist/ci-prepare.\n']);
  assert.equal(run(['wait']).status, 0);
  assert.ok(existsSync(join(cwd, 'dist/ci-prepare/browsers.log')));
});

test('ci-prepare wait fails when the lane died without a status', t => {
  const { cwd, run } = prepareFixture(t);
  mkdirSync(join(cwd, 'dist/ci-prepare'), { recursive: true });
  // A finished process id: the lane is gone and never wrote its status.
  const gone = spawnSync('sh', ['-c', 'echo $$'], { encoding: 'utf8' }).stdout.trim();
  writeFileSync(join(cwd, 'dist/ci-prepare/browsers.pid'), gone + '\n');
  writeFileSync(join(cwd, 'dist/ci-prepare/browsers.log'), 'partial\n');
  const done = run(['wait']);
  assert.equal(done.status, 1);
  assert.equal(done.stdout, 'partial\n');
  assert.equal(done.stderr, 'Los navegadores y los fixtures del smoke check terminaron sin estado.\n');
});

test('builds the site with its public address for link previews', () => {
  const build = steps.find(step => step.run?.trim() === 'npm run build');
  assert.deepEqual(build.env, { SITE_URL: 'https://scrollframe-playground.vercel.app' });
});

// examples/test/pages.mjs opens Chromium, Firefox and WebKit with the Playwright of examples/.
test('installs the three browsers for the Playwright version both lockfiles pin', () => {
  const lock = path => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), 'utf8'))
    .packages['node_modules/playwright'].version;
  assert.equal(lock('examples/package-lock.json'), lock('package-lock.json'));
  assert.ok(readFileSync(new URL('ci-prepare.sh', import.meta.url), 'utf8')
    .includes('npx playwright install --with-deps chromium firefox webkit'));
});

test('reads repository contents only', () => {
  assert.deepEqual(workflow.permissions, { contents: 'read' });
});

test('pins every action to a full commit SHA', () => {
  const actions = Object.values(workflow.jobs).flatMap(job => job.steps)
    .filter(step => step.uses).map(step => step.uses);
  assert.ok(actions.length > 0);
  for (const action of actions) assert.match(action, /^[\w-]+\/[\w-]+(\/[\w-]+)?@[0-9a-f]{40}$/, action);
});

test('cancels superseded pull request runs only and gives every push and manual run its own group', () => {
  const { group, 'cancel-in-progress': cancel } = workflow.concurrency;
  assert.equal(group,
    "ci-${{ github.event_name }}-${{ github.event_name == 'pull_request' && github.ref || github.sha }}");
  // Two manual runs on the same commit share a group: cancelling would stop a production deploy.
  assert.equal(cancel, "${{ github.event_name == 'pull_request' }}");
});

const deploy = workflow.jobs.deploy;
const production = "github.ref == 'refs/heads/main' && github.event_name != 'pull_request'";

test('hands the smoke-tested site from demos to deploy as an artifact', () => {
  const upload = steps.findIndex(step => step.uses?.startsWith('actions/upload-artifact@')
    && step.name === 'Upload verified site');
  assert.ok(upload > steps.findIndex(step => step.run === 'scripts/ci-smoke.sh'));
  assert.equal(steps[upload].with.path, 'dist/site');
  assert.equal(steps[upload].if, undefined);
  const download = deploy.steps.find(step => step.uses?.startsWith('actions/download-artifact@'));
  assert.deepEqual(download.with, { name: '${{ needs.demos.outputs.site }}', path: 'dist/site' });
});

test('deploys after demos and skips pull requests from forks and from Dependabot', () => {
  assert.equal(deploy.needs, 'demos');
  assert.equal(deploy.if, "github.event_name != 'pull_request' || " +
    '(github.event.pull_request.head.repo.full_name == github.repository && ' +
    "github.event.pull_request.user.login != 'dependabot[bot]' && " +
    "github.event.pull_request.user.login != 'github-actions[bot]')");
  assert.equal(runsFor(deploy.if, { event: 'pull_request', author: 'github-actions[bot]' }), false);
});

// Evaluates the job condition for one event, with the subset of GitHub expressions it uses.
function runsFor(condition, { event, author = 'JavierCornejoLeal', fork = false }) {
  const context = {
    'github.event_name': event,
    'github.repository': 'JavierCornejoLeal/scrollframe-playground',
    'github.event.pull_request.head.repo.full_name':
      fork ? 'someone/scrollframe-playground' : 'JavierCornejoLeal/scrollframe-playground',
    'github.event.pull_request.user.login': author,
  };
  const value = token => {
    if (/^'[^']*'$/.test(token)) return token.slice(1, -1);
    assert.ok(Object.hasOwn(context, token), `unknown context: ${token}`);
    return context[token];
  };
  return condition.replace(/[()]/g, '').split(' || ').some(term =>
    term.split(' && ').every(comparison => {
      const [left, operator, right] = comparison.split(' ');
      assert.ok(['==', '!='].includes(operator));
      return (value(left) === value(right)) === (operator === '==');
    }));
}

test('deploys pushes, manual runs and same-repository human pull requests as before', () => {
  assert.equal(runsFor(deploy.if, { event: 'push' }), true);
  assert.equal(runsFor(deploy.if, { event: 'workflow_dispatch' }), true);
  assert.equal(runsFor(deploy.if, { event: 'pull_request' }), true);
  assert.equal(runsFor(deploy.if, { event: 'pull_request', fork: true }), false);
});

test('builds and smoke-tests Dependabot pull requests without the Vercel secrets', () => {
  assert.equal(runsFor(deploy.if, { event: 'pull_request', author: 'dependabot[bot]' }), false);
  assert.equal(runsFor(deploy.if, { event: 'pull_request', author: 'dependabot[bot]', fork: true }), false);
  // Only the deploy job reads VERCEL_TOKEN; the demos job runs for every pull request.
  assert.equal(workflow.jobs.demos.if, undefined);
  assert.ok(!JSON.stringify(workflow.jobs.demos).includes('secrets.'));
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['demos', 'deploy', 'media-cache']);
  assert.ok(!JSON.stringify(workflow.jobs['media-cache']).includes('secrets.'));
});

test('grants pull request comments to the deploy job only', () => {
  assert.deepEqual(deploy.permissions, { contents: 'read', 'pull-requests': 'write' });
  assert.deepEqual(workflow.jobs.demos.permissions,
    { contents: 'read', actions: 'read', 'pull-requests': 'read' });
  assert.equal(workflow.jobs['media-cache'].permissions, undefined);
});

test('deploys main to production and everything else to a preview environment', () => {
  assert.deepEqual(deploy.environment, {
    name: `\${{ ${production} && 'production' || 'preview' }}`,
    url: '${{ steps.deploy.outputs.url }}',
  });
  const step = deploy.steps.find(step => step.id === 'deploy');
  assert.equal(step.run, 'scripts/vercel-deploy.sh "$MODE"');
  assert.deepEqual(step.env, {
    MODE: `\${{ ${production} && 'production' || 'preview' }}`,
    VERCEL_TOKEN: '${{ secrets.VERCEL_TOKEN }}',
    VERCEL_ORG_ID: '${{ vars.VERCEL_ORG_ID }}',
    VERCEL_PROJECT_ID: '${{ vars.VERCEL_PROJECT_ID }}',
    COMMIT_SHA: '${{ github.event.pull_request.head.sha || github.sha }}',
  });
});

test('keeps the checkout credentials so the script can read the head of main', () => {
  const checkout = deploy.steps.find(step => step.uses?.startsWith('actions/checkout@'));
  assert.ok(checkout);
  assert.notEqual(checkout.with?.['persist-credentials'], false);
  assert.notEqual(String(checkout.with?.['persist-credentials']), 'false');
});

test('never runs or cancels two production deploys at once', () => {
  assert.deepEqual(deploy.concurrency, {
    group: `\${{ ${production} && 'vercel-production' || format('vercel-preview-{0}', github.ref) }}`,
    'cancel-in-progress': false,
  });
});

test('smoke-tests the deployment in Chromium with the pinned dependencies', () => {
  const deployRuns = deploy.steps.filter(step => step.run).map(step => step.run.trim());
  const order = ['npm ci --ignore-scripts', 'npx playwright install --with-deps chromium',
    'scripts/vercel-deploy.sh "$MODE"'].map(command => deployRuns.indexOf(command));
  assert.ok(order.every(index => index !== -1), deployRuns.join('\n'));
  assert.deepEqual([...order].sort((a, b) => a - b), order);
  const script = readFileSync(new URL('vercel-deploy.sh', import.meta.url), 'utf8');
  assert.ok(script.includes('npx --yes vercel@69.5.1'));
});

test('comments the preview result on same-repository pull requests, also when it failed', () => {
  const comment = deploy.steps.find(step => step.run?.includes('gh pr comment'));
  assert.equal(comment.if,
    "always() && github.event_name == 'pull_request' && hashFiles('dist/vercel-preview.md') != ''");
  assert.equal(comment.run.trim(), 'gh pr comment "$PR" --repo "$GITHUB_REPOSITORY" ' +
    '--edit-last --create-if-none --body-file dist/vercel-preview.md');
  assert.deepEqual(comment.env, { GH_TOKEN: '${{ github.token }}', PR: '${{ github.event.pull_request.number }}' });
});
