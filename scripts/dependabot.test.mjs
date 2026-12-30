// Check the policy for Scrollframe release PRs. GitHub performs the actual updates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const config = parse(read('.github/dependabot.yml'));
const DIRECTORIES = ['/', '/demos/html', '/demos/react', '/demos/next', '/demos/angular', '/demos/vue',
  '/examples'];
const PACKAGES = ['@scrollframe/cli', '@scrollframe/core', '@scrollframe/element', '@scrollframe/react'];
const manifest = dir => JSON.parse(read(`${dir === '/' ? '' : dir.slice(1) + '/'}package.json`));
const direct = pkg => ({ ...pkg.dependencies, ...pkg.devDependencies });
// The same glob matching Dependabot applies to group patterns: only `*` is a wildcard.
const matches = (pattern, name) =>
  new RegExp(`^${pattern.split('*').map(part => part.replace(/[.+?^${}()|[\]\\/]/g, '\\$&')).join('.*')}$`)
    .test(name);

test('uses Dependabot configuration version 2 with a single npm entry', () => {
  assert.equal(config.version, 2);
  assert.equal(config.updates.length, 1);
  assert.equal(config.updates[0]['package-ecosystem'], 'npm');
});

const npm = config.updates[0];

test('checks the root, the five demos and the examples every day', () => {
  assert.deepEqual(npm.directories, DIRECTORIES);
  assert.equal(npm.directory, undefined);
  assert.equal(npm.schedule.interval, 'daily');
  // Only the release workflow should propose routine version upgrades.
  assert.equal(npm['open-pull-requests-limit'], 0);
});

test('only updates the four direct Scrollframe packages', () => {
  assert.deepEqual(npm.allow, PACKAGES.map(name => ({ 'dependency-name': name, 'dependency-type': 'direct' })));
  // Every Scrollframe dependency in the seven directories is covered, and nothing else is.
  const used = new Set(DIRECTORIES.flatMap(dir => Object.keys(direct(manifest(dir)))
    .filter(name => name.startsWith('@scrollframe/'))));
  assert.deepEqual([...used].sort(), PACKAGES);
});

test('keeps exact versions, as npm run use-scrollframe does', () => {
  assert.equal(npm['versioning-strategy'], 'increase');
  for (const dir of DIRECTORIES) {
    for (const [name, version] of Object.entries(direct(manifest(dir)))) {
      if (PACKAGES.includes(name)) assert.match(version, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, `${dir} ${name}`);
    }
  }
});

// The demos must share one version per package (scripts/npm-demos.test.mjs), so a release has to
// reach every directory in the same pull request instead of one pull request per demo.
test('groups each Scrollframe dependency across all directories that consume it', () => {
  const groups = Object.entries(npm.groups ?? {});
  assert.equal(groups.length, 1);
  const [, group] = groups[0];
  assert.equal(group['group-by'], 'dependency-name');
  assert.deepEqual(group.patterns, ['@scrollframe/*']);
  assert.equal(group['exclude-patterns'], undefined);
  assert.equal(group['dependency-type'], undefined);
  assert.equal(group['update-types'], undefined);
  for (const name of PACKAGES) assert.ok(group.patterns.some(pattern => matches(pattern, name)), name);
});

// One release pull request moves the examples together with the demos and the root CLI.
test('pins the examples to the same Scrollframe versions as the other directories', () => {
  const versions = {};
  for (const dir of DIRECTORIES) {
    for (const [name, version] of Object.entries(direct(manifest(dir)))) {
      if (!PACKAGES.includes(name)) continue;
      versions[name] ??= version;
      assert.equal(version, versions[name], `${dir} ${name}`);
    }
  }
  assert.deepEqual(Object.keys(direct(manifest('/examples'))).filter(name => PACKAGES.includes(name)).sort(),
    ['@scrollframe/cli', '@scrollframe/core', '@scrollframe/element']);
});

test('never runs package scripts, opens pull requests against another branch or uses registries', () => {
  assert.equal(npm['insecure-external-code-execution'], undefined);
  assert.equal(npm['target-branch'], undefined);
  assert.equal(npm.registries, undefined);
  assert.equal(config.registries, undefined);
});
