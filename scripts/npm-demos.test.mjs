import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

for (const demo of ['html', 'react', 'next', 'angular', 'vue']) {
  test(`${demo} locks its Scrollframe runtime to public npm releases`, () => {
    const read = name => JSON.parse(readFileSync(new URL(`../demos/${demo}/${name}`, import.meta.url), 'utf8'));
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
      assert.equal(entry.version, '0.5.0');
      assert.equal(pkg.dependencies[dep], entry.version);
      assert.equal(entry.resolved, `https://registry.npmjs.org/${dep}/-/${name}-${entry.version}.tgz`);
      assert.match(entry.integrity, /^sha512-/);
    }
    for (const [path, entry] of Object.entries(packages)) {
      if (path) assert.match(entry.resolved, /^https:\/\/registry\.npmjs\.org\//, path);
    }
  });
}
