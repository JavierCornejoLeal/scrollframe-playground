// Structural check of the GitHub Actions workflow: on every pull request it installs, builds
// and tests the five demos with the stable npm versions pinned in the lockfiles, then runs the
// browser smoke check against npm run preview.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8');
const runs = [...workflow.matchAll(/^\s*(?:- )?run: (.+)$/gm)].map(match => match[1].trim());
const position = command => runs.findIndex(run => run.startsWith(command));

test('runs on every pull request and on main', () => {
  assert.match(workflow, /^on:\n(?:.*\n)*?\s+pull_request:/m);
  assert.match(workflow, /push:\n\s+branches: \[main\]/);
});

test('installs, generates, prepares, builds and tests in order', () => {
  const steps = ['npm ci --ignore-scripts', 'npm test', 'npm run frames', 'npm run setup',
    'npm run build', 'npx playwright install --with-deps chromium',
    'node --test scripts/smoke.spec.mjs', 'scripts/ci-smoke.sh'];
  const positions = steps.map(position);
  steps.forEach((step, index) => assert.notEqual(positions[index], -1, `missing step: ${step}`));
  assert.deepEqual([...positions].sort((a, b) => a - b), positions);
});

test('uses the stable npm versions pinned in the lockfiles', () => {
  assert.doesNotMatch(workflow, /use-scrollframe|npm install(?! -g npm@)|npm i /);
  assert.match(workflow, /node-version: 24/);
  assert.match(workflow, /npm install -g npm@12\.2\.0/);
});

test('reads repository contents only', () => {
  assert.match(workflow, /^permissions:\n\s+contents: read$/m);
});

test('cancels superseded pull request runs but verifies every push to main', () => {
  assert.match(workflow, /cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}/);
});
