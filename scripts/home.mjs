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

// Writes home/ to output, filling each card with the package its demo uses.
export function writeHome(output) {
  const labels = Object.fromEntries(demos.map(demo => [demo, scrollframePackage(demo)]));
  const filled = new Set();
  const html = readFileSync('home/index.html', 'utf8').replace(
    /(<span class="package" data-demo="(\w+)">)[^<]*(<\/span>)/g,
    (match, open, demo, close) => {
      if (!Object.hasOwn(labels, demo)) return match;
      filled.add(demo);
      return open + labels[demo] + close;
    });
  const missing = demos.find(demo => !filled.has(demo));
  if (missing) throw new Error(`Falta la tarjeta de ${missing} en home/index.html.`);
  mkdirSync(output);
  cpSync('home/icons', output + '/icons', { recursive: true });
  writeFileSync(output + '/index.html', html, { flag: 'wx' });
}
