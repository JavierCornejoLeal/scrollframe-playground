import { spawn } from 'node:child_process';
import { existsSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const host = '127.0.0.1';
const ports = { html: '8080', react: '5173', next: '3000', angular: '4200', vue: '5174' };
const home = 'dist/shared/home';
const site = 'dist/site';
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
  if (demo === 'html') {
    if (!existsSync(root + '/index.html')) fail('Falta ' + root + '/index.html. Revisá setup y build.');
    return ['python3', '-m', 'http.server', port, '--bind', host, '--directory', root];
  }
  const script = demo === 'angular' ? 'start' : 'dev';
  const args = ['npm', 'run', script, '--prefix', root, '--', demo === 'next' ? '--hostname' : '--host', host, '--port', port];
  if (demo === 'react' || demo === 'vue') args.push('--strictPort');
  return args;
}

// The home page links the five demos, so it only starts with all of them.
function homeCommand() {
  if (!existsSync(home + '/index.html')) fail('Falta ' + home + '/index.html. Revisá setup y build.');
  return ['python3', '-m', 'http.server', '8000', '--bind', host, '--directory', home];
}

// npm run build assembles the whole site with each demo under its subpath, like the deployment.
function siteCommand() {
  if (!existsSync(site + '/index.html')) fail('Falta ' + site + '/index.html. Ejecutá npm run build antes de preview.');
  // Reuse connections: with HTTP/1.0, one connection per frame, WebKit sometimes never gets the next page under load.
  return ['python3', '-m', 'http.server', '8000', '--bind', host, '--directory', site, '--protocol', 'HTTP/1.1'];
}

// The home page also links the five product pages, served at /examples/ on port 4192.
const examples = ['npm', 'run', 'dev', '--prefix', 'examples'];
// Check static entry points before starting servers.
const commands = preview ? [siteCommand()]
  : selected ? [command(selected)] : [homeCommand(), ...Object.keys(ports).map(command), examples];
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
