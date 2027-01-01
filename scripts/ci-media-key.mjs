// CI only. Prints for GITHUB_OUTPUT one exact cache key per generated media, from the inputs that
// really produce its frames, so unrelated dependency updates (Playwright, fonts, Element) keep the
// cache and any change to what generates the frames drops it:
//   sequence  npm run frames: scripts/frames.mjs, the video it picks, @scrollframe/cli with its
//             transitive dependencies in package-lock.json, and FFmpeg.
//   examples  npm run media --prefix examples: examples/scripts/media.sh (clips, filters, options),
//             SKIP_LARGE, @scrollframe/cli with its transitive dependencies in
//             examples/package-lock.json, and FFmpeg.
// FFmpeg is resolved like the CLI and media.sh: FFMPEG_PATH, the bundled ffmpeg-static, then PATH;
// its full -version output (version, build configuration and libraries) enters the key.
// Bump a version prefix to drop frames cached with other settings.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { accessSync, constants, lstatSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { arch, platform } from 'node:os';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const stat = path => lstatSync(path, { throwIfNoEntry: false });
const sha256 = data => createHash('sha256').update(data).digest('hex');

function fail(message) {
  console.error(message);
  process.exit(1);
}

// The lockfile entries of the CLI and of everything it may load, resolved like Node does.
function cliPackages(lockfile) {
  const { packages } = JSON.parse(readFileSync(lockfile, 'utf8'));
  const locate = (from, name) => {
    for (let base = from; ; base = base.slice(0, base.lastIndexOf('/node_modules/'))) {
      if (packages[`${base}/node_modules/${name}`]) return `${base}/node_modules/${name}`;
      if (!base.includes('/node_modules/')) break;
    }
    return packages[`node_modules/${name}`] ? `node_modules/${name}` : undefined;
  };
  const found = new Map();
  const queue = ['node_modules/@scrollframe/cli'];
  while (queue.length) {
    const path = queue.shift();
    if (found.has(path)) continue;
    const entry = packages?.[path];
    if (!entry) fail(`Falta ${path} en ${lockfile}.`);
    found.set(path, [entry.version, entry.resolved, entry.integrity]);
    for (const [names, optional] of [[entry.dependencies, false], [entry.optionalDependencies, true]]) {
      for (const name of Object.keys(names ?? {})) {
        const dependency = locate(path, name);
        if (dependency) queue.push(dependency);
        else if (!optional) fail(`Falta node_modules/${name} en ${lockfile}.`);
      }
    }
  }
  return JSON.stringify([...found].sort(([a], [b]) => a.localeCompare(b)));
}

function ffmpegVersion(project) {
  let bundled;
  try {
    bundled = createRequire(`${process.cwd()}/${project}package.json`)('ffmpeg-static');
    accessSync(bundled, constants.X_OK);
  } catch {
    bundled = undefined;
  }
  const ffmpeg = process.env.FFMPEG_PATH || bundled || 'ffmpeg';
  try {
    return execFileSync(ffmpeg, ['-version'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    fail(`No se pudo ejecutar FFmpeg (${ffmpeg} -version).`);
  }
}

const file = path => [path, sha256(readFileSync(path))];
const key = (prefix, inputs) => `${prefix}-${platform()}-${arch()}-${sha256(JSON.stringify(inputs))}`;

if (process.argv.length > 2) fail('No se admiten argumentos adicionales.');
// The same video frames.mjs picks.
const video = ['hero.mp4', 'media/sample.mp4'].find(path => stat(path)?.isFile());
if (!video) fail('Falta el vídeo: media/sample.mp4.');
const sequence = key('sample-sequence-v1', [file('scripts/frames.mjs'), file(video),
  cliPackages('package-lock.json'), ffmpegVersion('')]);
const examples = key('examples-media-full-v2', [file('examples/scripts/media.sh'), process.env.SKIP_LARGE ?? '',
  cliPackages('examples/package-lock.json'), ffmpegVersion('examples/')]);
console.log(`sequence=${sequence}\nexamples=${examples}`);
