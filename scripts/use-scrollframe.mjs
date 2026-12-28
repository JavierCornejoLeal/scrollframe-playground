import { spawnSync } from 'node:child_process';
import { lstatSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Moves the five demos to another published Scrollframe release. POSIX only, like the other scripts.
process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const demos = ['html', 'react', 'next', 'angular', 'vue'];
const adapters = ['@scrollframe/react', '@scrollframe/element'];
const semver = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(-[0-9A-Za-z-]+(\.[0-9A-Za-z-]+)*)?$/;
const usage = 'Uso: npm run use-scrollframe <versión|latest>, por ejemplo 0.6.0, 0.6.0-rc.1 o latest.';
const stat = path => lstatSync(path, { throwIfNoEntry: false });

function fail(message, status = 1) {
  console.error(message);
  process.exit(status);
}

const args = process.argv.slice(2);
if (args.length !== 1) fail(usage);
const target = args[0];
if (target !== 'latest' && !semver.test(target)) fail(`Versión no válida: ${target}.\n${usage}`);

// The runtime packages each demo already uses: core plus its adapter. @scrollframe/cli is versioned apart.
const plans = demos.map(demo => {
  const dir = `demos/${demo}`;
  const manifest = readFileSync(dir + '/package.json', 'utf8');
  const lock = readFileSync(dir + '/package-lock.json', 'utf8');
  const pkg = JSON.parse(manifest);
  const dependencies = pkg.dependencies ?? {};
  if (!Object.hasOwn(dependencies, '@scrollframe/core')) fail(`Falta @scrollframe/core en ${dir}/package.json.`);
  const adapter = adapters.find(name => Object.hasOwn(dependencies, name));
  if (!adapter) fail(`Falta ${adapters.join(' o ')} en ${dir}/package.json.`);
  return { demo, dir, manifest, lock, pkg, names: ['@scrollframe/core', adapter] };
});

// Rebuild only from the default sequence, and never clean a dist/shared that setup did not create.
const rebuild = Boolean(stat('dist/sequence/manifest.json'));
if (rebuild) {
  if (stat('dist')?.isSymbolicLink() || stat('dist/shared')?.isSymbolicLink()) {
    fail('No se admiten enlaces simbólicos en dist o dist/shared.');
  }
  if (stat('dist/shared') && !stat('dist/shared/.playground')?.isFile()) {
    fail('No se reconoce dist/shared como salida de setup. Apartá la carpeta y volvé a intentarlo.');
  }
}

// Resolve every package on npm before writing anything.
const resolved = {};
const missing = [];
for (const name of [...new Set(plans.flatMap(plan => plan.names))]) {
  const spec = `${name}@${target}`;
  const result = spawnSync('npm', ['view', spec, 'version', '--json'], { encoding: 'utf8' });
  if (result.error) fail(result.error.message);
  let output;
  try {
    output = JSON.parse(result.stdout || 'null');
  } catch {
    output = null;
  }
  const versions = [output].flat();
  if (result.status === 0 && versions.length === 1 && semver.test(versions[0])
    && (target === 'latest' || versions[0] === target)) {
    resolved[name] = versions[0];
  } else if (output?.error?.code === 'E404' || result.status === 0) {
    missing.push(`No existe ${spec} en npm.`);
  } else {
    fail(`No se pudo consultar ${spec} en npm.\n${result.stderr.trim()}\nNo se cambió nada.`);
  }
}
if (missing.length) fail(missing.join('\n') + '\nNo se cambió nada.');

// Write through a temporary file and rename it, so an interrupted write never leaves a truncated file.
function writeAtomic(path, content) {
  const temporary = `${path}.${process.pid}.tmp`;
  try {
    writeFileSync(temporary, content);
    renameSync(temporary, path);
  } finally {
    rmSync(temporary, { force: true });
  }
}

// All demos move together: on any failure, every demo touched so far returns to its original bytes.
const touched = [];
function rollback(message, status) {
  for (const { dir, manifest, lock } of touched) {
    writeAtomic(dir + '/package.json', manifest);
    writeAtomic(dir + '/package-lock.json', lock);
  }
  fail(`${message}; se restauraron los package.json y package-lock.json de todas las demos. No se cambió nada.`, status);
}

const summary = [];
for (const plan of plans) {
  const { demo, dir, pkg, names } = plan;
  summary.push(`${demo}: ${names.map(name => `${name} ${pkg.dependencies[name]} -> ${resolved[name]}`).join(', ')}`);
  for (const name of names) pkg.dependencies[name] = resolved[name];
  touched.push(plan);
  try {
    writeAtomic(dir + '/package.json', JSON.stringify(pkg, null, 2) + '\n');
  } catch (error) {
    console.error(error.message);
    rollback(`No se pudo escribir ${dir}/package.json`, 1);
  }
  const result = spawnSync('npm', ['install', '--package-lock-only', '--ignore-scripts', '--save-exact', '--no-audit',
    '--no-fund', '--prefix', dir, ...names.map(name => `${name}@${resolved[name]}`)], { stdio: 'inherit' });
  if (result.error || result.status !== 0) {
    if (result.error) console.error(result.error.message);
    rollback(`npm falló en ${dir}`, result.status || 1);
  }
}
console.log(summary.join('\n'));

// Leave it ready to test: the home page reads the versions when setup regenerates dist/shared.
if (rebuild) {
  console.log('Reconstruyendo dist/shared con dist/sequence...');
  const env = { ...process.env };
  delete env.SEQUENCE;
  for (const action of ['clean', 'setup']) {
    const result = spawnSync(process.execPath, ['scripts/local.mjs', action], {
      stdio: 'inherit', env: { ...env, PLAYGROUND_DEMO_REFRESH: '1' },
    });
    if (result.error || result.status !== 0) {
      if (result.error) console.error(result.error.message);
      fail('No se pudo reconstruir dist/shared; las demos ya usan la nueva versión. '
        + 'Revisá el error y ejecutá npm run clean y npm run setup.', result.status || 1);
    }
  }
} else {
  console.log('Falta la secuencia: ejecutá npm run frames y luego npm run setup.');
}
console.log('Siguiente paso: npm run dev');
