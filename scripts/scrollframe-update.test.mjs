import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const R = 'https://registry.npmjs.org/';
const dirs = ['.', 'examples', 'demos/html', 'demos/react', 'demos/next', 'demos/angular', 'demos/vue'];
const pins = { '.': ['cli'], examples: ['cli', 'core', 'element'], 'demos/react': ['core', 'react'],
  'demos/next': ['core', 'react'] };
const tarball = (name, v) => `${R}${name}/-/${name.split('/')[1]}-${v}.tgz`;
const entry = (name, v) => ({ version: v, resolved: tarball(name, v), integrity: `sha512-${Buffer.alloc(64, name + v).toString('base64')}`, license: 'MIT' });

// Fake npm: answers `view` from $FAKE_REGISTRY and rewrites manifest and lock on `install` like npm does.
const fakeNpm = `#!/usr/bin/env node
const fs = require('node:fs');
const args = process.argv.slice(2);
fs.appendFileSync(process.env.FAKE_LOG, process.cwd() + ' ' + args.join(' ') + '\\n');
const reg = JSON.parse(fs.readFileSync(process.env.FAKE_REGISTRY, 'utf8'));
const entry = ${entry.toString().replace('tarball(name, v)', 'reg[name].tarball ?? ' + JSON.stringify(R) + ' + name + "/-/" + name.split("/")[1] + "-" + v + ".tgz"')};
if (args[0] === 'view') {
  const at = args[1].lastIndexOf('@');
  const [name, v] = at > 0 ? [args[1].slice(0, at), args[1].slice(at + 1)] : [args[1]];
  const e = v && entry(name, v);
  console.log(JSON.stringify([v ? { version: v, 'dist.integrity': e.integrity, 'dist.tarball': e.resolved }
    : { 'dist-tags': { latest: reg[name].latest }, versions: reg[name].versions ?? [reg[name].latest] }]));
}
if (args[0] === 'install') {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(fs.readFileSync('package-lock.json', 'utf8'));
  for (const spec of args.filter(a => a.startsWith('@scrollframe/'))) {
    const at = spec.lastIndexOf('@'), name = spec.slice(0, at), v = spec.slice(at + 1);
    for (const deps of [pkg.dependencies, pkg.devDependencies, lock.packages[''].dependencies, lock.packages[''].devDependencies]) if (deps?.[name]) deps[name] = v;
    if (!process.env.FAKE_STALE) lock.packages['node_modules/' + name] = entry(name, v);
  }
  // Like npm, installing the CLI moves the Core it depends on when the project does not pin it.
  const core = '@scrollframe/core', root = lock.packages[''];
  if (args.some(a => a.startsWith('@scrollframe/cli@')) && !(root.dependencies ?? root.devDependencies)[core]) {
    lock.packages['node_modules/' + core] = { ...entry(core, process.env.FAKE_TRANSITIVE ?? reg[core].latest),
      ...(process.env.FAKE_INTEGRITY ? { integrity: process.env.FAKE_INTEGRITY } : {}) };
  }
  if (process.env.FAKE_TAMPER) lock.packages['node_modules/left-pad'].version = '9.9.9';
  fs.writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\\n');
  fs.writeFileSync('package-lock.json', JSON.stringify(lock, null, 2) + '\\n');
  if (process.env.FAKE_FAIL) process.exit(3);
}
`;

function fixture(t, layout = pins, version = '1.0.0') {
  const cwd = mkdtempSync(join(tmpdir(), 'scrollframe-update-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content, mode) => {
    mkdirSync(join(cwd, file, '..'), { recursive: true });
    writeFileSync(join(cwd, file), content, { mode });
  };
  cpSync(new URL('./scrollframe-update.mjs', import.meta.url), join(cwd, 'scripts/scrollframe-update.mjs'));
  for (const dir of dirs) {
    const names = (layout[dir] ?? ['core', 'element']).map(n => '@scrollframe/' + n);
    const deps = Object.fromEntries([...names.map(n => [n, version]), ['left-pad', '^1.3.0']].sort());
    const section = dir === '.' || dir === 'examples' ? 'devDependencies' : 'dependencies';
    const packages = { '': { name: dir, [section]: deps }, 'node_modules/left-pad': { version: '1.3.0' } };
    for (const n of names) packages['node_modules/' + n] = entry(n, version);
    // Every Scrollframe package depends on Core, so every lockfile has it, pinned or not.
    packages['node_modules/@scrollframe/core'] ??= entry('@scrollframe/core', version);
    write(`${dir}/package.json`, JSON.stringify({ name: dir, private: true, [section]: deps }, null, 2) + '\n');
    write(`${dir}/package-lock.json`, JSON.stringify({ name: dir, lockfileVersion: 3, requires: true, packages }, null, 2) + '\n');
  }
  write('bin/npm', fakeNpm, 0o755);
  const snapshot = () => dirs.flatMap(d => ['package.json', 'package-lock.json'].map(f => readFileSync(join(cwd, d, f), 'utf8')));
  const run = (registry, env = {}, path = `${join(cwd, 'bin')}:${process.env.PATH}`, args = []) => {
    write('registry.json', JSON.stringify(registry));
    write('calls', '');
    const r = spawnSync(process.execPath, ['scripts/scrollframe-update.mjs', ...args], { cwd, encoding: 'utf8',
      env: { ...process.env, PATH: path, FAKE_LOG: join(cwd, 'calls'), FAKE_REGISTRY: join(cwd, 'registry.json'), ...env } });
    return { ...r, calls: readFileSync(join(cwd, 'calls'), 'utf8').trim().split('\n').filter(Boolean) };
  };
  return { cwd, run, snapshot, json: file => JSON.parse(readFileSync(join(cwd, file), 'utf8')) };
}
const registry = (over = {}) => Object.fromEntries(['cli', 'core', 'element', 'react']
  .map(n => ['@scrollframe/' + n, { latest: '1.0.0', versions: ['0.9.0', '1.0.0'], ...over[n] }]));

test('prints unchanged and writes nothing when every pin is the latest stable', t => {
  const f = fixture(t);
  const before = f.snapshot();
  const r = f.run(registry());
  assert.equal(r.stderr, '');
  assert.deepEqual([r.status, r.stdout], [0, 'unchanged\n']);
  assert.deepEqual(f.snapshot(), before);
  assert.ok(r.calls.every(c => / view @scrollframe\/\w+ dist-tags versions --json /.test(c)), r.calls.join('\n'));
});

test('updates each package independently in all seven directories, pins and lock entries only', t => {
  const f = fixture(t);
  const r = f.run(registry({ core: { latest: '1.2.0', versions: ['1.0.0', '1.2.0-rc.1', '1.2.0'] },
    react: { latest: '1.0.1', versions: ['1.0.0', '1.0.1'] } }));
  assert.equal(r.stderr, '');
  assert.deepEqual([r.status, r.stdout], [0, 'updated\n']);
  for (const dir of dirs) {
    const pkg = f.json(`${dir}/package.json`), lock = f.json(`${dir}/package-lock.json`);
    const deps = pkg.dependencies ?? pkg.devDependencies;
    for (const name of Object.keys(deps).filter(n => n.startsWith('@scrollframe/'))) {
      const v = { '@scrollframe/core': '1.2.0', '@scrollframe/react': '1.0.1' }[name] ?? '1.0.0';
      assert.equal(deps[name], v, `${dir} ${name}`);
      assert.deepEqual(lock.packages['node_modules/' + name], entry(name, v));
    }
    assert.equal(deps['left-pad'], '^1.3.0');
  }
  const installs = r.calls.filter(c => c.includes(' install '));
  assert.equal(installs.length, 6, 'root only pins the unchanged cli');
  for (const c of installs) {
    for (const flag of ['--package-lock-only', '--ignore-scripts', '--save-exact', `--registry=${R}`, `--@scrollframe:registry=${R}`]) {
      assert.ok(c.split(' ').includes(flag), `${flag} in ${c}`);
    }
  }
});

const rejections = {
  'a release candidate as latest': { core: { latest: '1.1.0-rc.1', versions: ['1.0.0', '1.1.0-rc.1'] } },
  'a downgrade': { core: { latest: '0.9.0' } },
  'an injected dist-tag': { core: { latest: '1.1.0 --ignore-scripts=false', versions: ['1.1.0 --ignore-scripts=false'] } },
  'a latest tag behind a newer stable': { core: { latest: '1.1.0', versions: ['1.0.0', '1.1.0', '1.3.0'] } },
  'a latest tag missing from versions': { core: { latest: '1.1.0', versions: ['1.0.0'] } },
  'a tarball outside the official registry': { core: { latest: '1.1.0', versions: ['1.1.0'], tarball: 'https://evil.test/core.tgz' } },
};
for (const [label, over] of Object.entries(rejections)) {
  test(`fails closed on ${label}, leaving every file untouched`, t => {
    const f = fixture(t);
    const before = f.snapshot();
    const r = f.run(registry(over));
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /@scrollframe\/core/);
    assert.deepEqual(f.snapshot(), before);
  });
}

for (const [label, env] of [['a stale lock resolution', { FAKE_STALE: '1' }], ['an unrelated lock change', { FAKE_TAMPER: '1' }], ['a failing npm install', { FAKE_FAIL: '1' }]]) {
  test(`rolls back all directories on ${label}`, t => {
    const f = fixture(t);
    const before = f.snapshot();
    const r = f.run(registry({ element: { latest: '1.1.0', versions: ['1.1.0'] } }), env);
    assert.notEqual(r.status, 0);
    assert.equal(r.stdout, '');
    assert.match(r.stderr, /examples|demos/);
    assert.deepEqual(f.snapshot(), before);
  });
}

const both = { cli: { latest: '1.1.0', versions: ['1.0.0', '1.1.0'] }, core: { latest: '1.1.0', versions: ['1.0.0', '1.1.0'] } };
const core = '@scrollframe/core';

test('moves the Core that comes with the CLI when the project does not pin it', t => {
  const f = fixture(t);
  const r = f.run(registry(both));
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'updated\n', '']);
  assert.deepEqual(f.json('package.json').devDependencies, { '@scrollframe/cli': '1.1.0', 'left-pad': '^1.3.0' });
  const { packages } = f.json('package-lock.json');
  assert.deepEqual(packages['node_modules/@scrollframe/cli'], entry('@scrollframe/cli', '1.1.0'));
  assert.deepEqual(packages['node_modules/' + core], entry(core, '1.1.0'));
});

test('moves that Core also when every pinned Core is already the latest', t => {
  const f = fixture(t);
  for (const dir of dirs.slice(1)) {
    for (const file of ['package.json', 'package-lock.json']) {
      const json = f.json(`${dir}/${file}`);
      for (const at of [json, json.packages?.['']]) {
        for (const deps of [at?.dependencies, at?.devDependencies]) if (deps?.[core]) deps[core] = '1.1.0';
      }
      if (json.packages) json.packages['node_modules/' + core] = entry(core, '1.1.0');
      writeFileSync(join(f.cwd, dir, file), JSON.stringify(json, null, 2) + '\n');
    }
  }
  const r = f.run(registry(both));
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'updated\n', '']);
  assert.deepEqual(f.json('package-lock.json').packages['node_modules/' + core], entry(core, '1.1.0'));
});

for (const [label, env] of [['a version that is not the latest', { FAKE_TRANSITIVE: '1.0.1' }],
  ['another integrity', { FAKE_INTEGRITY: entry(core, '6.6.6').integrity }]]) {
  test(`rolls back when the Core that comes with the CLI has ${label}`, t => {
    const f = fixture(t);
    const before = f.snapshot();
    const r = f.run(registry(both), env);
    assert.deepEqual([r.status, r.stdout, r.stderr], [1, '',
      './package-lock.json: unexpected change in "node_modules/@scrollframe/core"\nRestored every package.json and package-lock.json.\n']);
    assert.deepEqual(f.snapshot(), before);
  });
}

for (const ahead of ['1.2.0', '1.2.0-rc.1']) {
  test(`never downgrades the Core that comes with the CLI from ${ahead}`, t => {
    const f = fixture(t), lock = f.json('package-lock.json');
    lock.packages['node_modules/' + core] = entry(core, ahead);
    writeFileSync(join(f.cwd, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');
    const before = f.snapshot();
    const r = f.run(registry(both));
    assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', './package-lock.json: @scrollframe/core would move from '
      + `${ahead} to 1.1.0\nRestored every package.json and package-lock.json.\n`]);
    assert.deepEqual(f.snapshot(), before);
  });
}

test('is unchanged when only an unpinned Core is behind, since there is no pin to install', t => {
  const f = fixture(t), lock = f.json('package-lock.json');
  lock.packages['node_modules/' + core] = entry(core, '0.9.0');
  writeFileSync(join(f.cwd, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');
  const before = f.snapshot();
  const r = f.run(registry());
  assert.deepEqual([r.status, r.stdout, r.stderr], [0, 'unchanged\n', '']);
  assert.ok(r.calls.every(c => !c.includes(' install ')));
  assert.deepEqual(f.snapshot(), before);
});

test('rejects unsupported arguments before calling npm or changing files', t => {
  const f = fixture(t);
  const before = f.snapshot();
  const r = f.run(registry({ cli: { latest: '1.1.0', versions: ['1.1.0'] } }), {}, undefined, ['--dry-run']);
  assert.deepEqual([r.status, r.stdout, r.stderr], [1, '', 'Usage: node scripts/scrollframe-update.mjs\nNothing was changed.\n']);
  assert.deepEqual(r.calls, []);
  assert.deepEqual(f.snapshot(), before);
});

test('rejects non-exact pins', t => {
  const f = fixture(t, pins, '^1.0.0');
  const before = f.snapshot();
  const r = f.run(registry());
  assert.notEqual(r.status, 0);
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /exact/);
  assert.deepEqual(f.snapshot(), before);
});

test('real npm: a scratch copy already on the published latest is unchanged', t => {
  const latest = JSON.parse(spawnSync('npm', ['view', '@scrollframe/core', 'dist-tags.latest', '--json', `--registry=${R}`],
    { encoding: 'utf8' }).stdout);
  const f = fixture(t, Object.fromEntries(dirs.map(d => [d, ['core']])), [latest].flat()[0]);
  const before = f.snapshot();
  const r = f.run({}, {}, process.env.PATH);
  assert.equal(r.stderr, '');
  assert.deepEqual([r.status, r.stdout], [0, 'unchanged\n']);
  assert.deepEqual(f.snapshot(), before);
});
