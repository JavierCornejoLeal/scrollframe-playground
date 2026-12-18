import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// These fixtures use POSIX shell commands. On Windows run the suite in WSL.
const test = process.platform === 'win32' ? nodeTest.skip : nodeTest;

// Fixture versions differ from the real demos and from each other to prove each file is read.
const demos = [['html', 'element', '1.0.1'], ['react', 'react', '1.0.2'], ['next', 'react', '1.0.3'],
  ['angular', 'element', '1.0.4'], ['vue', 'element', '1.0.5']];
const manifest = (demo, core, adapter, version) => JSON.stringify({ name: `scrollframe-demo-${demo}`, private: true,
  dependencies: { '@scrollframe/core': core, [`@scrollframe/${adapter}`]: version, 'left-pad': '^1.3.0' } }, null, 2) + '\n';

// Fake npm: logs its arguments, answers `npm view` from registry.json, rewrites the lockfile on `install`
// like npm does and then fails `install` for $FAIL_PREFIX, so a restore has a modified lockfile to undo.
const fakeNpm = `#!/usr/bin/env node
const { appendFileSync, readFileSync, writeFileSync } = require('node:fs');
const args = process.argv.slice(2);
appendFileSync('calls', args.join(' ') + '\\n');
if (args[0] === 'view') {
  const version = JSON.parse(readFileSync('registry.json', 'utf8'))[args[1]];
  if (version) {
    console.log(JSON.stringify([version], null, 2));
  } else {
    console.error('npm error code E404');
    console.log(JSON.stringify({ error: { code: 'E404', summary: 'No match found' } }));
    process.exit(1);
  }
}
if (args[0] === 'install') {
  const prefix = args[args.indexOf('--prefix') + 1];
  writeFileSync(prefix + '/package-lock.json', 'lock with ' + args.filter(a => a.startsWith('@scrollframe/')).join(' ') + '\\n');
  if (prefix === process.env.FAIL_PREFIX) process.exit(7);
}
`;

function fixture(t, registry) {
  const cwd = mkdtempSync(join(tmpdir(), 'use-scrollframe-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content = '', mode = 0o644) => {
    const path = join(cwd, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, { mode });
  };
  for (const file of ['package.json', 'scripts/use-scrollframe.mjs', 'scripts/local.mjs', 'scripts/home.mjs', 'home']) {
    cpSync(new URL('../' + file, import.meta.url), join(cwd, file), { recursive: true });
  }
  for (const [demo, adapter, version] of demos) {
    write(`demos/${demo}/package.json`, manifest(demo, '1.0.0', adapter, version));
    write(`demos/${demo}/package-lock.json`, `lock of ${demo}\n`);
  }
  write('registry.json', JSON.stringify(registry));
  write('scripts/prepare-demo.mjs', `import { appendFileSync, mkdirSync } from 'node:fs';
    appendFileSync('calls', 'prepare ' + process.argv.slice(2).join(' ') + '\\n');
    mkdirSync('dist/shared', { recursive: true });`);
  write('bin/npm', fakeNpm, 0o755);
  const run = (args, env = {}) => {
    const script = JSON.parse(readFileSync(join(cwd, 'package.json'))).scripts['use-scrollframe'].split(' ');
    assert.equal(script.shift(), 'node');
    const base = { ...process.env, PATH: `${cwd}/bin:${process.env.PATH}` };
    delete base.SEQUENCE;
    delete base.FAIL_PREFIX;
    const { status, stdout, stderr } = spawnSync(process.execPath, [...script, ...args],
      { cwd, encoding: 'utf8', env: { ...base, ...env } });
    return { status, stdout, stderr };
  };
  const read = file => readFileSync(join(cwd, file), 'utf8');
  const calls = () => existsSync(join(cwd, 'calls')) ? read('calls') : '';
  const snapshot = () => demos.flatMap(([demo]) => ['package.json', 'package-lock.json'].map(f => read(`demos/${demo}/${f}`)));
  return { cwd, run, write, read, calls, snapshot };
}

const all = version => ({ [`@scrollframe/core@${version}`]: version, [`@scrollframe/element@${version}`]: version,
  [`@scrollframe/react@${version}`]: version });
const views = version => ['core', 'element', 'react'].map(p => `view @scrollframe/${p}@${version} version --json\n`).join('');
const installs = (core, element, react) => demos.map(([demo, adapter]) =>
  `install --package-lock-only --ignore-scripts --save-exact --no-audit --no-fund --prefix demos/${demo} `
  + `@scrollframe/core@${core} @scrollframe/${adapter}@${adapter === 'react' ? react : element}\n`).join('');
const summary = (core, element, react) => demos.map(([demo, adapter, old]) =>
  `${demo}: @scrollframe/core 1.0.0 -> ${core}, @scrollframe/${adapter} ${old} -> ${adapter === 'react' ? react : element}\n`).join('');
const usage = 'Uso: npm run use-scrollframe <versión|latest>, por ejemplo 0.6.0, 0.6.0-rc.1 o latest.\n';
const noSequence = 'Falta la secuencia: ejecutá npm run frames y luego npm run setup.\nSiguiente paso: npm run dev\n';

for (const [name, args, stderr] of [
  ['sin argumentos', [], usage],
  ['con dos argumentos', ['0.6.0', 'latest'], usage],
  ['con prefijo v', ['v0.6.0'], 'Versión no válida: v0.6.0.\n' + usage],
  ['con versión incompleta', ['0.6'], 'Versión no válida: 0.6.\n' + usage],
  ['con una etiqueta distinta de latest', ['next'], 'Versión no válida: next.\n' + usage],
]) {
  test(`rechaza la llamada ${name} sin cambiar nada`, t => {
    const { run, calls, snapshot } = fixture(t, all('0.6.0'));
    const before = snapshot();
    assert.deepEqual(run(args), { status: 1, stdout: '', stderr });
    assert.equal(calls(), '');
    assert.deepEqual(snapshot(), before);
  });
}

test('si falta una versión en npm no cambia nada', t => {
  const registry = all('0.6.0');
  delete registry['@scrollframe/react@0.6.0'];
  const { run, calls, snapshot } = fixture(t, registry);
  const before = snapshot();
  assert.deepEqual(run(['0.6.0']), { status: 1, stdout: '',
    stderr: 'No existe @scrollframe/react@0.6.0 en npm.\nNo se cambió nada.\n' });
  assert.equal(calls(), views('0.6.0'));
  assert.deepEqual(snapshot(), before);
});

test('fija la versión exacta en cada demo, refresca su lockfile e indica los siguientes pasos', t => {
  const { cwd, run, read, calls } = fixture(t, all('0.6.0-rc.1'));
  assert.deepEqual(run(['0.6.0-rc.1']), { status: 0, stderr: '',
    stdout: summary('0.6.0-rc.1', '0.6.0-rc.1', '0.6.0-rc.1') + noSequence });
  assert.equal(calls(), views('0.6.0-rc.1') + installs('0.6.0-rc.1', '0.6.0-rc.1', '0.6.0-rc.1'));
  for (const [demo, adapter] of demos) {
    assert.equal(read(`demos/${demo}/package.json`), manifest(demo, '0.6.0-rc.1', adapter, '0.6.0-rc.1'));
    assert.equal(read(`demos/${demo}/package-lock.json`),
      `lock with @scrollframe/core@0.6.0-rc.1 @scrollframe/${adapter}@0.6.0-rc.1\n`);
    assert.deepEqual(readdirSync(join(cwd, `demos/${demo}`)).sort(), ['package-lock.json', 'package.json'], demo);
  }
});

test('latest resuelve la versión de cada paquete por separado', t => {
  const { run, read, calls } = fixture(t, { '@scrollframe/core@latest': '0.7.0',
    '@scrollframe/element@latest': '0.6.1', '@scrollframe/react@latest': '0.6.2' });
  assert.deepEqual(run(['latest']), { status: 0, stderr: '', stdout: summary('0.7.0', '0.6.1', '0.6.2') + noSequence });
  assert.equal(calls(), views('latest') + installs('0.7.0', '0.6.1', '0.6.2'));
  for (const [demo, adapter] of demos) {
    assert.equal(read(`demos/${demo}/package.json`), manifest(demo, '0.7.0', adapter, adapter === 'react' ? '0.6.2' : '0.6.1'));
  }
});

test('con dist/sequence reconstruye dist/shared y la portada muestra la nueva versión', t => {
  const { cwd, run, write, read, calls } = fixture(t, all('0.6.0'));
  write('dist/sequence/manifest.json', '{}');
  write('dist/shared/.playground');
  write('dist/shared/stale', 'old');
  assert.deepEqual(run(['0.6.0']), { status: 0, stderr: '', stdout: summary('0.6.0', '0.6.0', '0.6.0')
    + 'Reconstruyendo dist/shared con dist/sequence...\nSiguiente paso: npm run dev\n' });
  assert.equal(calls(), views('0.6.0') + installs('0.6.0', '0.6.0', '0.6.0')
    + 'ci --prefix demos/html --ignore-scripts\nprepare all dist/sequence\n'
    + ['react', 'vue', 'angular', 'next'].map(d => `ci --prefix dist/shared/${d} --ignore-scripts\n`).join(''));
  assert.equal(existsSync(join(cwd, 'dist/shared/stale')), false);
  assert.ok(existsSync(join(cwd, 'dist/shared/.ready')));
  const home = read('dist/shared/home/index.html');
  for (const [demo, adapter] of demos) assert.ok(home.includes(`data-demo="${demo}">@scrollframe/${adapter} 0.6.0<`), demo);
});

test('rechaza un dist/shared sin la marca de setup sin cambiar nada', t => {
  const { run, write, read, calls, snapshot } = fixture(t, all('0.6.0'));
  write('dist/sequence/manifest.json', '{}');
  write('dist/shared/keep', 'original');
  const before = snapshot();
  assert.deepEqual(run(['0.6.0']), { status: 1, stdout: '',
    stderr: 'No se reconoce dist/shared como salida de setup. Apartá la carpeta y volvé a intentarlo.\n' });
  assert.equal(calls(), '');
  assert.deepEqual(snapshot(), before);
  assert.equal(read('dist/shared/keep'), 'original');
});

test('si npm falla en una demo, restaura todas y no deja versiones mezcladas', t => {
  const { cwd, run, calls, snapshot } = fixture(t, all('0.6.0'));
  const before = snapshot();
  assert.deepEqual(run(['0.6.0'], { FAIL_PREFIX: 'demos/next' }), { status: 7, stdout: '',
    stderr: 'npm falló en demos/next; se restauraron los package.json y package-lock.json de todas las demos. '
      + 'No se cambió nada.\n' });
  assert.equal(calls(), views('0.6.0') + installs('0.6.0', '0.6.0', '0.6.0').split('\n').slice(0, 3).join('\n') + '\n');
  assert.deepEqual(snapshot(), before);
  for (const [demo] of demos) {
    assert.deepEqual(readdirSync(join(cwd, `demos/${demo}`)).sort(), ['package-lock.json', 'package.json'], demo);
  }
});
