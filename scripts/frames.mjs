// Generate the local sequence with the pinned @scrollframe/cli into the ignored
// dist/sequence. The CLI writes to a fresh scratch folder inside dist/ and the result is moved
// into place only when it contains manifest.json, so a failure never leaves partial output and
// an existing dist/sequence is never touched. npm run setup uses it by default.
// The input is hero.mp4 when it exists (full video, kept out of Git); otherwise the versioned
// short sample media/sample.mp4, so a fresh clone works without extra steps.
import { spawn } from 'node:child_process';
import { lstatSync, mkdirSync, mkdtempSync, renameSync, rmSync, rmdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const output = 'dist/sequence';
const cli = 'node_modules/.bin/scrollframe';
const stat = path => lstatSync(path, { throwIfNoEntry: false });

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

if (process.argv.length > 2) fail('No se admiten argumentos adicionales.');
if (stat('dist')?.isSymbolicLink()) fail('No se admiten enlaces simbólicos en dist.');
if (stat(output)) fail('Ya existe dist/sequence. Apartala o borrala antes de generar otra secuencia.');
const video = ['hero.mp4', 'media/sample.mp4'].find(path => stat(path)?.isFile());
if (!video) fail('Falta el vídeo: copiá hero.mp4 a la raíz o restaurá media/sample.mp4.');
if (!stat(cli)) fail('Falta @scrollframe/cli. Ejecutá npm ci --ignore-scripts en la raíz.');

mkdirSync('dist', { recursive: true });
const scratch = mkdtempSync('dist/.frames-');
const out = scratch + '/sequence';
const discard = () => rmSync(scratch, { recursive: true, force: true });

// Without a terminal on stdin the CLI only extracts frames: it never asks, installs or scaffolds.
if (video !== 'hero.mp4') console.log(`Usando el vídeo de ejemplo ${video}.`);
const child = spawn(cli, [video, '--out', out, '--base-url', '/sequence'],
  { stdio: ['ignore', 'inherit', 'inherit'] });
// Forward every stop signal: kill or a supervisor may signal only this process. A terminal
// Ctrl+C also reaches the CLI through the process group; a repeated SIGINT is harmless.
// Then wait for the CLI and discard the scratch folder.
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => child.kill(signal));

const code = await new Promise(resolve => {
  child.on('error', error => { console.error(error.message); resolve(1); });
  child.on('close', status => resolve(status ?? 1));
});

if (code !== 0) {
  discard();
  fail('No se generó dist/sequence.', code);
}
if (!stat(out + '/manifest.json')?.isFile()) {
  discard();
  fail('La CLI no generó manifest.json. No se generó dist/sequence.');
}
if (stat(output)) {
  discard();
  fail('Apareció dist/sequence durante la generación; no se sobrescribe. No se generó dist/sequence.');
}
renameSync(out, output);
rmdirSync(scratch);
console.log('Secuencia generada en dist/sequence. Siguiente paso: npm run setup');
