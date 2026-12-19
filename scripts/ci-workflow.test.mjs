// Structural check of the GitHub Actions workflow: on every pull request it installs, builds
// and tests the five demos with the stable npm versions pinned in the lockfiles, then runs the
// browser smoke check against npm run preview.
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
  const expected = ['npm ci --ignore-scripts', 'npm test', 'npm run frames', 'npm run setup',
    'npm run build', 'npx playwright install --with-deps chromium',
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
});

test('reads repository contents only', () => {
  assert.deepEqual(workflow.permissions, { contents: 'read' });
});

test('pins every action to a full commit SHA', () => {
  const actions = steps.filter(step => step.uses).map(step => step.uses);
  assert.ok(actions.length > 0);
  for (const action of actions) assert.match(action, /^[\w-]+\/[\w-]+@[0-9a-f]{40}$/, action);
});

test('cancels superseded pull request runs and gives every push and manual run its own group', () => {
  const { group, 'cancel-in-progress': cancel } = workflow.concurrency;
  assert.equal(group,
    "ci-${{ github.event_name }}-${{ github.event_name == 'pull_request' && github.ref || github.sha }}");
  assert.equal(cancel, true);
});
