import { spawn } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const host = '127.0.0.1';
const ports = { html: '8080', react: '5173', next: '3000', angular: '4200', vue: '5174' };
const [mode, selected] = process.argv.slice(2);
const preview = mode === 'preview';

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (process.platform === 'win32') fail('Usá WSL para levantar los servidores.');
if ((!preview && mode !== 'dev') || process.argv.length > 4 ||
    (selected !== undefined && (preview || !Object.hasOwn(ports, selected)))) {
  fail('Uso: node scripts/serve.mjs dev [html|react|next|angular|vue] o preview');
}
for (const marker of ['.playground', '.ready']) {
  if (!lstatSync('dist/shared/' + marker, { throwIfNoEntry: false })?.isFile()) {
    fail('Ejecutá npm run setup antes de arrancar.');
  }
}

function command(demo) {
  const root = 'dist/shared/' + demo;
  const port = ports[demo];
  if (demo === 'html' || (preview && demo !== 'next')) {
    const dir = { html: root, angular: root + '/dist/angular/browser' }[demo] ?? root + '/dist';
    if (!existsSync(dir + '/index.html')) fail('Falta ' + dir + '/index.html. Revisá setup y build.');
    return ['python3', '-m', 'http.server', port, '--bind', host, '--directory', dir];
  }
  if (preview && !existsSync(root + '/.next/BUILD_ID')) fail('Ejecutá npm run build antes de preview.');
  const script = preview || demo === 'angular' ? 'start' : 'dev';
  const args = ['npm', 'run', script, '--prefix', root, '--', demo === 'next' ? '--hostname' : '--host', host, '--port', port];
  if (demo === 'react' || demo === 'vue') args.push('--strictPort');
  return args;
}

// Validate every output before starting the first server.
const commands = (selected ? [selected] : Object.keys(ports)).map(command);
const children = new Set();
let stopping = false;
function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (code) console.error('Un servidor se detuvo. Cerrando los demás.');
  // Each npm process owns a separate POSIX group, including its framework children.
  for (const child of children) {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch (error) {
      // A group may already be exiting when several servers stop together.
      if (error.code !== 'ESRCH') child.kill('SIGTERM');
    }
  }
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0));
for (const [bin, ...args] of commands) {
  const child = spawn(bin, args, { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  if (child.pid) children.add(child);
  child.once('error', error => {
    console.error(error.message);
    stop(1);
  });
  child.once('exit', code => {
    // The npm wrapper may exit before its server. Signal its group first.
    stop(code || 1);
    children.delete(child);
  });
}
