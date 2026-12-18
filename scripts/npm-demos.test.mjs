import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const demos = ['html', 'react', 'next', 'angular', 'vue'];
const readDemo = (demo, name) => JSON.parse(readFileSync(new URL(`../demos/${demo}/${name}`, import.meta.url), 'utf8'));

// npm run use-scrollframe moves every demo together, so each runtime package has one version everywhere.
test('the demos share one exact version per Scrollframe runtime package', () => {
  const versions = {};
  for (const demo of demos) {
    for (const [dep, version] of Object.entries(readDemo(demo, 'package.json').dependencies)) {
      if (!dep.startsWith('@scrollframe/')) continue;
      assert.match(version, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/, `${demo} ${dep}`);
      versions[dep] ??= version;
      assert.equal(version, versions[dep], `${demo} ${dep}`);
    }
  }
  assert.deepEqual(Object.keys(versions).sort(), ['@scrollframe/core', '@scrollframe/element', '@scrollframe/react']);
});

for (const demo of demos) {
  test(`${demo} locks its Scrollframe runtime to public npm releases`, () => {
    const read = name => readDemo(demo, name);
    const pkg = read('package.json');
    const { packages } = read('package-lock.json');
    assert.equal(pkg.private, true);
    // A project named like one of its dependencies makes npm fail with ENOSELF.
    assert.equal(pkg.name, `scrollframe-demo-${demo}`);
    assert.equal(read('package-lock.json').name, pkg.name);
    assert.equal(packages[''].name, pkg.name);
    assert.deepEqual(packages[''].dependencies, pkg.dependencies);
    const adapter = ['react', 'next'].includes(demo) ? 'react' : 'element';
    for (const name of ['core', adapter]) {
      const dep = `@scrollframe/${name}`;
      const entry = packages[`node_modules/${dep}`];
      assert.equal(entry.version, pkg.dependencies[dep]);
      assert.equal(entry.resolved, `https://registry.npmjs.org/${dep}/-/${name}-${entry.version}.tgz`);
      assert.match(entry.integrity, /^sha512-/);
    }
    for (const [path, entry] of Object.entries(packages)) {
      if (path) assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\//, path);
    }
  });
}
