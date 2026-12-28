import nodeTest from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The fake CLI is a POSIX shell script. On Windows run the suite in WSL.
const test = process.platform === 'win32' ? nodeTest.skip : nodeTest;

// Fake scrollframe: records its arguments, stdin, FFMPEG_PATH and the state of --out,
// then writes a minimal sequence there unless FAKE_MODE asks for a failure.
const FAKE_CLI = `#!/bin/sh
out=""
prev=""
for arg in "$@"; do
  echo "$arg" >> calls
  [ "$prev" = "--out" ] && out="$arg"
  prev="$arg"
done
if [ -t 0 ]; then echo "stdin: tty" >> calls; elif read -r line; then echo "stdin: data" >> calls; else echo "stdin: empty" >> calls; fi
echo "ffmpeg: $FFMPEG_PATH" >> calls
if [ -d "$out" ] && [ -z "$(ls -A "$out")" ]; then echo "out: empty" >> calls; elif [ -e "$out" ]; then echo "out: busy" >> calls; else echo "out: missing" >> calls; fi
mkdir -p "$out/mobile"
case "$FAKE_MODE" in
  fail) echo "partial" > "$out/mobile/0000.webp"; echo "ffmpeg not found" >&2; exit 3 ;;
  nomanifest) echo "frame" > "$out/mobile/0000.webp"; exit 0 ;;
  slow) echo "frame" > "$out/mobile/0000.webp"; echo "started" >> calls
    exec "$NODE_BIN" -e "setTimeout(() => require('fs').writeFileSync(process.argv[1] + '/manifest.json', '{}'), 2000)" "$out" ;;
esac
echo '{"frameCount":1}' > "$out/manifest.json"
echo "frame" > "$out/mobile/0000.webp"
echo "Done: 1 frames"
`;

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'frames-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const write = (file, content = '') => {
    const path = join(cwd, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, { mode: 0o755 });
  };
  for (const file of ['package.json', 'scripts/frames.mjs']) cpSync(new URL('../' + file, import.meta.url), join(cwd, file));
  write('hero.mp4', 'video');
  write('node_modules/.bin/scrollframe', FAKE_CLI);
  const run = (env = {}, extra = []) => {
    const args = JSON.parse(readFileSync(join(cwd, 'package.json'))).scripts.frames.split(' ');
    assert.equal(args.shift(), 'node');
    const { status, stdout, stderr } = spawnSync(process.execPath, [...args, ...extra], {
      cwd, encoding: 'utf8', input: 'y\n', env: { ...process.env, FFMPEG_PATH: '', ...env } });
    return { status, stdout, stderr };
  };
  const calls = () => existsSync(join(cwd, 'calls')) ? readFileSync(join(cwd, 'calls'), 'utf8') : '';
  const dist = () => existsSync(join(cwd, 'dist')) ? readdirSync(join(cwd, 'dist')).sort() : [];
  return { cwd, run, write, calls, dist };
}

const DONE = 'Secuencia generada en dist/sequence. Siguiente paso: npm run setup\n';

// No fixed version here: a release PR only moves package.json and package-lock.json.
test('package.json fija una versión exacta de @scrollframe/cli, bloqueada igual, y define frames', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url)));
  assert.equal(pkg.scripts.frames, 'node scripts/frames.mjs');
  const version = pkg.devDependencies['@scrollframe/cli'];
  assert.match(version, /^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/);
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url)));
  assert.equal(lock.packages[''].devDependencies['@scrollframe/cli'], version);
  const cli = lock.packages['node_modules/@scrollframe/cli'];
  assert.equal(cli.version, version);
  assert.equal(cli.resolved, `https://registry.npmjs.org/@scrollframe/cli/-/cli-${version}.tgz`);
  assert.match(cli.integrity, /^sha512-/);
});

test('frames ejecuta la CLI sin terminal en una carpeta nueva y publica dist/sequence', t => {
  const { cwd, run, calls, dist } = fixture(t);
  const result = run({ FFMPEG_PATH: '/opt/ffmpeg' });
  assert.deepEqual(result, { status: 0, stdout: 'Done: 1 frames\n' + DONE, stderr: '' });
  const lines = calls().split('\n');
  assert.equal(lines[0], 'hero.mp4');
  assert.equal(lines[1], '--out');
  assert.match(lines[2], /^dist\/\.frames-[^/]+\/sequence$/);
  assert.deepEqual(lines.slice(3), ['--base-url', '/sequence', 'stdin: empty', 'ffmpeg: /opt/ffmpeg', 'out: missing', '']);
  assert.deepEqual(dist(), ['sequence']);
  assert.equal(readFileSync(join(cwd, 'dist/sequence/manifest.json'), 'utf8'), '{"frameCount":1}\n');
  assert.equal(readFileSync(join(cwd, 'dist/sequence/mobile/0000.webp'), 'utf8'), 'frame\n');
});

test('frames no sobrescribe una dist/sequence existente ni llama a la CLI', t => {
  const { cwd, run, write, calls, dist } = fixture(t);
  write('dist/sequence/keep', 'original');
  assert.deepEqual(run(), { status: 1, stdout: '',
    stderr: 'Ya existe dist/sequence. Apartala o borrala antes de generar otra secuencia.\n' });
  assert.equal(calls(), '');
  assert.deepEqual(dist(), ['sequence']);
  assert.deepEqual(readdirSync(join(cwd, 'dist/sequence')), ['keep']);
  assert.equal(readFileSync(join(cwd, 'dist/sequence/keep'), 'utf8'), 'original');
});

test('si la CLI falla no queda salida parcial y se conserva su código', t => {
  const { run, write, dist } = fixture(t);
  write('dist/npm/keep', 'original');
  assert.deepEqual(run({ FAKE_MODE: 'fail' }), { status: 3, stdout: '',
    stderr: 'ffmpeg not found\nNo se generó dist/sequence.\n' });
  assert.deepEqual(dist(), ['npm']);
});

test('si la CLI no deja manifest.json no se publica la carpeta', t => {
  const { run, dist } = fixture(t);
  assert.deepEqual(run({ FAKE_MODE: 'nomanifest' }), { status: 1, stdout: '',
    stderr: 'La CLI no generó manifest.json. No se generó dist/sequence.\n' });
  assert.deepEqual(dist(), []);
});

// The signal reaches only the frames process, as with kill or a supervisor. Left alone,
// the fake CLI would finish with a manifest, so an ignored signal would publish output.
for (const signal of ['SIGTERM', 'SIGINT']) {
  test(`si ${signal} interrumpe la generación no queda salida parcial`, { timeout: 10000 }, async t => {
    const { cwd, calls, dist } = fixture(t);
    const child = spawn(process.execPath, ['scripts/frames.mjs'], {
      cwd, env: { ...process.env, FAKE_MODE: 'slow', NODE_BIN: process.execPath } });
    t.after(() => child.kill('SIGKILL'));
    let stderr = '';
    child.stderr.on('data', chunk => stderr += chunk);
    const closed = new Promise(resolve => child.on('close', resolve));
    const deadline = Date.now() + 3000;
    while (!calls().includes('started')) {
      assert.ok(Date.now() < deadline, 'La CLI falsa no arrancó');
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    child.kill(signal);
    assert.equal(await closed, 1);
    assert.equal(stderr, 'No se generó dist/sequence.\n');
    assert.deepEqual(dist(), []);
  });
}

test('frames rechaza argumentos adicionales sin ejecutar la CLI', t => {
  const { run, calls, dist } = fixture(t);
  assert.deepEqual(run({}, ['--force']), { status: 1, stdout: '', stderr: 'No se admiten argumentos adicionales.\n' });
  assert.equal(calls(), '');
  assert.deepEqual(dist(), []);
});

test('sin hero.mp4 frames usa el vídeo de ejemplo media/sample.mp4', t => {
  const { cwd, run, write, calls, dist } = fixture(t);
  rmSync(join(cwd, 'hero.mp4'));
  write('media/sample.mp4', 'sample');
  assert.deepEqual(run(), { status: 0, stdout: 'Usando el vídeo de ejemplo media/sample.mp4.\nDone: 1 frames\n' + DONE, stderr: '' });
  assert.equal(calls().split('\n')[0], 'media/sample.mp4');
  assert.deepEqual(dist(), ['sequence']);
});

test('frames exige un vídeo y la CLI instalada', t => {
  const { cwd, run, calls, dist } = fixture(t);
  rmSync(join(cwd, 'hero.mp4'));
  assert.deepEqual(run(), { status: 1, stdout: '',
    stderr: 'Falta el vídeo: copiá hero.mp4 a la raíz o restaurá media/sample.mp4.\n' });
  writeFileSync(join(cwd, 'hero.mp4'), 'video');
  rmSync(join(cwd, 'node_modules'), { recursive: true });
  assert.deepEqual(run(), { status: 1, stdout: '',
    stderr: 'Falta @scrollframe/cli. Ejecutá npm ci --ignore-scripts en la raíz.\n' });
  assert.equal(calls(), '');
  assert.deepEqual(dist(), []);
});
