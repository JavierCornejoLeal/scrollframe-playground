import { spawn } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const host = '127.0.0.1';
const ports = { html: '8080', react: '5173', next: '3000', angular: '4200', vue: '5174' };
const home = 'dist/shared/home';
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

// The home page links the five demos, so it only starts with all of them.
function homeCommand() {
  if (!existsSync(home + '/index.html')) fail('Falta ' + home + '/index.html. Revisá setup y build.');
  return ['python3', '-m', 'http.server', '8000', '--bind', host, '--directory', home];
}

// Check static entry points and the Next.js preview build before starting servers.
const commands = selected ? [command(selected)] : [homeCommand(), ...Object.keys(ports).map(command)];
// A detached npm wrapper can exit before the server in its process group.
const groups = new Set();
let stopping = false;
let watchdog;

function signalGroups(signal) {
  for (const pid of groups) {
    try {
      process.kill(-pid, signal);
    } catch (error) {
      // macOS may report EPERM while the last process is exiting. Keep
      // tracking that group until it disappears or the deadline expires.
      if (error.code === 'EPERM' && signal !== 'SIGKILL') continue;
      if (error.code !== 'ESRCH') {
        console.error(error.message);
        process.exitCode ||= 1;
      }
      groups.delete(pid);
    }
  }
}

function forceStop() {
  clearInterval(watchdog);
  signalGroups('SIGKILL');
  groups.clear();
}

function stop(code) {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  if (code) console.error('Un servidor se detuvo. Cerrando los demás.');
  signalGroups('SIGTERM');
  const deadline = performance.now() + 2000;
  watchdog = setInterval(() => {
    signalGroups(0);
    if (!groups.size) clearInterval(watchdog);
    else if (performance.now() >= deadline) forceStop();
  }, 50);
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(signal, () => stopping ? forceStop() : stop(0));
}
for (const [bin, ...args] of commands) {
  const child = spawn(bin, args, { detached: true, stdio: ['ignore', 'inherit', 'inherit'] });
  if (child.pid) groups.add(child.pid);
  child.once('error', error => {
    console.error(error.message);
    stop(1);
  });
  child.once('exit', code => stop(code || 1));
}
