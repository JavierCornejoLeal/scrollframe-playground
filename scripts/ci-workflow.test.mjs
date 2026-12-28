// Structural check of the GitHub Actions workflow: on every pull request it installs, builds
// and tests the five demos and the three examples with the stable npm versions pinned in the
// lockfiles, then runs the browser checks against npm run preview. Job deploy then uploads the same build to Vercel
// with scripts/vercel-deploy.sh: a preview per pull request, production from main.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const workflow = parse(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
const steps = workflow.jobs.demos.steps;
const runs = steps.filter(step => step.run).map(step => step.run.trim());
const position = command => runs.findIndex(run => run.startsWith(command));

test('runs on every pull request, on pushes to main and by hand', () => {
  assert.deepEqual(Object.keys(workflow.on).sort(), ['pull_request', 'push', 'workflow_dispatch']);
  assert.deepEqual(workflow.on.push, { branches: ['main'] });
});

test('installs, generates, prepares, builds and tests in order', () => {
  const expected = ['npm ci --ignore-scripts', 'npm ci --prefix examples --ignore-scripts', 'npm test',
    'npm run frames', 'npm run media --prefix examples', 'npm run setup', 'npm run build',
    'npx playwright install --with-deps chromium firefox webkit',
    'node --test scripts/smoke.spec.mjs', 'scripts/ci-smoke.sh'];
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

// Generating the three examples takes minutes, so their frames are cached; the pages are always rebuilt.
test('caches the example frames by media.sh and the examples lockfile and only generates them on a miss', () => {
  // Full quality, 2560 px sets included: bump the version to drop frames cached with other settings.
  const key = "examples-media-full-v1-${{ hashFiles('examples/scripts/media.sh', 'examples/package-lock.json') }}";
  const miss = "steps.examples-media.outputs.cache-hit != 'true'";
  const index = match => steps.findIndex(match);
  const restore = index(step => step.uses?.startsWith('actions/cache/restore@'));
  const media = index(step => step.run?.trim() === 'npm run media --prefix examples');
  const save = index(step => step.uses?.startsWith('actions/cache/save@'));
  const install = index(step => step.run?.trim() === 'npm ci --prefix examples --ignore-scripts');
  const build = index(step => step.run?.trim() === 'npm run build');
  assert.deepEqual([install, restore, media, save, build].sort((a, b) => a - b), [install, restore, media, save, build]);
  assert.ok(install !== -1 && restore !== -1);
  assert.equal(steps[restore].id, 'examples-media');
  assert.deepEqual(steps[restore].with, { path: 'examples/public', key });
  assert.equal(steps[media].env, undefined);
  assert.ok(!JSON.stringify(workflow).includes('SKIP_LARGE'));
  assert.equal(steps[media].if, miss);
  assert.equal(steps[save].if, miss);
  assert.deepEqual(steps[save].with, { path: 'examples/public', key });
  assert.equal(steps[build].if, undefined);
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
  assert.ok(runs.includes('npx playwright install --with-deps chromium firefox webkit'));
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
    && step.with?.name === 'site');
  assert.ok(upload > steps.findIndex(step => step.run === 'scripts/ci-smoke.sh'));
  assert.equal(steps[upload].with.path, 'dist/site');
  assert.equal(steps[upload].if, undefined);
  const download = deploy.steps.find(step => step.uses?.startsWith('actions/download-artifact@'));
  assert.deepEqual(download.with, { name: 'site', path: 'dist/site' });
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
  assert.deepEqual(Object.keys(workflow.jobs).sort(), ['demos', 'deploy']);
});

test('grants pull request comments to the deploy job only', () => {
  assert.deepEqual(deploy.permissions, { contents: 'read', 'pull-requests': 'write' });
  assert.equal(workflow.jobs.demos.permissions, undefined);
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
