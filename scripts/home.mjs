import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const demos = ['html', 'react', 'next', 'angular', 'vue'];
const packages = ['@scrollframe/react', '@scrollframe/element'];

// The Scrollframe integration package and exact version a demo declares.
function scrollframePackage(demo) {
  const file = `demos/${demo}/package.json`;
  const dependencies = JSON.parse(readFileSync(file, 'utf8')).dependencies ?? {};
  const name = packages.find(name => Object.hasOwn(dependencies, name));
  if (!name) throw new Error(`Falta ${packages.join(' o ')} en ${file}.`);
  return `${name} ${dependencies[name]}`;
}

// Writes home/ to output, filling each card with the package its demo uses. With site, each
// card links to its demo's subpath in dist/site instead of its dev port.
export function writeHome(output, { site = false } = {}) {
  const labels = Object.fromEntries(demos.map(demo => [demo, scrollframePackage(demo)]));
  const filled = new Set();
  let source = readFileSync('home/index.html', 'utf8');
  // Never pick up the parent repository when building an exported copy.
  const git = spawnSync('git', ['--git-dir=.git', 'rev-parse', '--verify', 'HEAD'], { encoding: 'utf8' });
  const commit = git.stdout?.trim();
  if (git.status === 0 && /^[0-9a-f]{40}$/.test(commit)) {
    source = source.replace('<code>unavailable</code>', `<code>${commit}</code>`);
  }
  const html = source.replace(
    /(<span class="package" data-demo="(\w+)">)[^<]*(<\/span>)/g,
    (match, open, demo, close) => {
      if (!Object.hasOwn(labels, demo)) return match;
      filled.add(demo);
      return open + labels[demo] + close;
    });
  const linked = new Set();
  const page = !site ? html : html.replace(/(<a class="card" href=")[^"]*(">[^]*?data-demo="(\w+)")/g,
    (match, open, rest, demo) => {
      linked.add(demo);
      return open + '/' + demo + '/' + rest;
    });
  const missing = demos.find(demo => !filled.has(demo) || (site && !linked.has(demo)));
  if (missing) throw new Error(`Falta la tarjeta de ${missing} en home/index.html.`);
  mkdirSync(output);
  cpSync('home/icons', output + '/icons', { recursive: true });
  writeFileSync(output + '/index.html', page, { flag: 'wx' });
}
