import { spawnSync } from 'node:child_process';
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

// Moves the known direct Scrollframe pins of all seven projects to their npm `latest` stable release.
// Prints exactly `unchanged` or `updated`; any doubt fails closed and restores every manifest and lockfile.
// Needs only Node and npm: no dependencies, no install scripts, no git.
process.on('uncaughtException', error => {
  console.error(`${error.message}\nNothing was changed.`);
  process.exit(1);
});
if (process.argv.length !== 2) throw new Error('Usage: node scripts/scrollframe-update.mjs');
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const REGISTRY = 'https://registry.npmjs.org/';
const DIRS = ['.', 'examples', 'demos/html', 'demos/react', 'demos/next', 'demos/angular', 'demos/vue'];
const KNOWN = ['@scrollframe/cli', '@scrollframe/core', '@scrollframe/element', '@scrollframe/react'];
const SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];
const STABLE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
const INTEGRITY = /^sha512-[A-Za-z0-9+/]{86}==$/;
const NPM_FLAGS = ['--json', `--registry=${REGISTRY}`, `--@scrollframe:registry=${REGISTRY}`];
const compare = (a, b) => {
  const [x, y] = [a, b].map(v => v.split('.').map(Number));
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
};
const tarball = (name, v) => `${REGISTRY}${name}/-/${name.split('/')[1]}-${v}.tgz`;
const lockKey = key => key.match(/(?:^|\/)node_modules\/(@scrollframe\/[^/]+)$/)?.[1];

function npm(args, cwd = '.') {
  const r = spawnSync('npm', args, { cwd, encoding: 'utf8', env: { ...process.env, npm_config_ignore_scripts: 'true' } });
  if (r.error || r.status !== 0) {
    throw new Error(`npm ${args.slice(0, 2).join(' ')} failed in ${cwd} (${r.error?.message ?? 'exit ' + r.status})\n`
      + (r.stderr ?? '').trim());
  }
  return r.stdout;
}

function view(spec, fields) {
  let out;
  try {
    out = [JSON.parse(npm(['view', spec, ...fields, ...NPM_FLAGS]))].flat();
  } catch (error) {
    throw new Error(`Cannot read ${spec} from npm: ${error.message}`);
  }
  if (out.length !== 1 || typeof out[0] !== 'object' || !out[0]) throw new Error(`Unexpected npm view output for ${spec}`);
  return out[0];
}

// Read and check every project before touching anything.
const projects = DIRS.map(dir => {
  const files = { manifest: `${dir}/package.json`, lock: `${dir}/package-lock.json` };
  const text = { manifest: readFileSync(files.manifest, 'utf8'), lock: readFileSync(files.lock, 'utf8') };
  const pkg = JSON.parse(text.manifest), lock = JSON.parse(text.lock);
  const pins = {};
  for (const section of SECTIONS) {
    for (const name of KNOWN.filter(n => Object.hasOwn(pkg[section] ?? {}, n))) {
      const v = pkg[section][name];
      if (!STABLE.test(v)) throw new Error(`${files.manifest}: ${name} must be an exact stable version, found ${v}`);
      if (lock.packages?.['']?.[section]?.[name] !== v || lock.packages[`node_modules/${name}`]?.version !== v) {
        throw new Error(`${files.lock}: ${name} does not match the ${v} pin in package.json`);
      }
      pins[name] = v;
    }
  }
  return { dir, files, text, pkg, lock, pins };
});

// Resolve each package independently: `latest` must be a listed stable release, the newest one, and no downgrade.
// A Core that only comes with another package (the CLI at the root) counts too: npm moves it along.
const targets = {};
const locked = (p, name) => p.lock.packages[`node_modules/${name}`]?.version;
for (const name of [...new Set(projects.flatMap(p => Object.keys(p.pins)))].sort()) {
  const info = view(name, ['dist-tags', 'versions']);
  const latest = info['dist-tags']?.latest;
  const versions = [info.versions].flat().filter(v => typeof v === 'string');
  if (typeof latest !== 'string' || !STABLE.test(latest)) throw new Error(`${name}: latest ${JSON.stringify(latest)} is not a stable release`);
  const newest = versions.filter(v => STABLE.test(v)).sort(compare).at(-1);
  if (!versions.includes(latest) || newest !== latest) throw new Error(`${name}: latest ${latest} is not the newest published stable (${newest})`);
  for (const p of projects) {
    if (p.pins[name] && compare(latest, p.pins[name]) < 0) throw new Error(`${name}: latest ${latest} would downgrade ${p.dir} from ${p.pins[name]}`);
  }
  if (projects.every(p => !locked(p, name) || locked(p, name) === latest)) continue;
  const dist = view(`${name}@${latest}`, ['version', 'dist.integrity', 'dist.tarball']);
  if (dist.version !== latest || dist['dist.tarball'] !== tarball(name, latest) || !INTEGRITY.test(dist['dist.integrity'] ?? '')) {
    throw new Error(`${name}@${latest}: unexpected registry metadata ${JSON.stringify(dist)}`);
  }
  targets[name] = { version: latest, resolved: dist['dist.tarball'], integrity: dist['dist.integrity'] };
}

// Only the moved pins may differ in package.json, and only their root entry and package entries in the lock.
function validate(p, updates) {
  const expected = structuredClone(p.pkg), root = structuredClone(p.lock.packages['']);
  for (const section of SECTIONS) {
    for (const name of Object.keys(updates)) {
      if (expected[section]?.[name]) expected[section][name] = updates[name].version;
      if (root[section]?.[name]) root[section][name] = updates[name].version;
    }
  }
  const pkg = JSON.parse(readFileSync(p.files.manifest, 'utf8')), lock = JSON.parse(readFileSync(p.files.lock, 'utf8'));
  if (!isDeepStrictEqual(pkg, expected)) throw new Error(`${p.files.manifest}: npm changed more than the Scrollframe pins`);
  const { packages: before, ...head } = p.lock, { packages: after, ...newHead } = lock;
  if (!isDeepStrictEqual(head, newHead) || !isDeepStrictEqual(Object.keys(before).sort(), Object.keys(after ?? {}).sort())) {
    throw new Error(`${p.files.lock}: npm added, removed or changed unrelated lock entries`);
  }
  for (const [key, old] of Object.entries(before)) {
    const name = lockKey(key), now = after[key];
    if (key === '' ? isDeepStrictEqual(now, root) : !updates[name] && isDeepStrictEqual(now, old)) continue;
    // An unpinned Scrollframe package may only move to its verified latest release.
    const target = updates[name] ?? (p.pins[name] ? undefined : targets[name]);
    if (target && (!STABLE.test(old.version) || compare(target.version, old.version) < 0)) {
      throw new Error(`${p.files.lock}: ${name} would move from ${old.version} to ${target.version}`);
    }
    const graph = e => ['dev', 'optional', 'devOptional', 'peer', 'link'].map(f => e[f]);
    if (key === '' || !target || now.version !== target.version || now.resolved !== target.resolved
      || now.integrity !== target.integrity || !isDeepStrictEqual(graph(now), graph(old))) {
      throw new Error(`${p.files.lock}: unexpected change in ${JSON.stringify(key)}`);
    }
  }
}

function writeAtomic(path, content) {
  const temporary = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, content);
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

let changed = false;
try {
  for (const p of projects) {
    const updates = Object.fromEntries(Object.keys(p.pins).filter(n => targets[n] && p.pins[n] !== targets[n].version)
      .map(n => [n, targets[n]]));
    if (!Object.keys(updates).length) continue;
    changed = true;
    npm(['install', '--package-lock-only', '--ignore-scripts', '--save-exact', '--no-audit', '--no-fund', ...NPM_FLAGS.slice(1),
      ...Object.entries(updates).map(([name, t]) => `${name}@${t.version}`)], p.dir);
    validate(p, updates);
  }
} catch (error) {
  for (const p of projects) {
    for (const kind of ['manifest', 'lock']) {
      if (readFileSync(p.files[kind], 'utf8') !== p.text[kind]) writeAtomic(p.files[kind], p.text[kind]);
    }
  }
  console.error(`${error.message}\nRestored every package.json and package-lock.json.`);
  process.exit(1);
}
console.log(changed ? 'updated' : 'unchanged');
