// Conditions examples/test/pages.mjs waits for instead of fixed delays. settled and atEnd run in the
// page through page.waitForFunction, so each one is self-contained and reads only page globals.

// The sequence has its canvas and shows the progress of the current scroll position, close to `g`.
// Scrollframe eases --sf-progress towards the scroll and writes the exact value once it arrives, so
// the captions, whose opacity follows that variable, are final from then on.
export function settled(g) {
  const s = document.querySelector('scroll-sequence');
  if (!s?.querySelector('canvas')) return false;
  const { top, height } = s.getBoundingClientRect();
  const room = height - innerHeight;
  const scrolled = room <= 0 ? (top <= 0 ? 1 : 0) : Math.min(1, Math.max(0, -top / room));
  const shown = parseFloat(getComputedStyle(s).getPropertyValue('--sf-progress'));
  return Math.abs(shown - scrolled) < 1e-4 && Math.abs(shown - g) < .003;
}

// The page is scrolled to the bottom and the sequence above it settled on its last frame.
export function atEnd() {
  const s = document.querySelector('scroll-sequence');
  if (scrollY + innerHeight < document.documentElement.scrollHeight - 1) return false;
  const { top, height } = s.getBoundingClientRect();
  const room = height - innerHeight;
  const scrolled = room <= 0 ? (top <= 0 ? 1 : 0) : Math.min(1, Math.max(0, -top / room));
  const shown = parseFloat(getComputedStyle(s).getPropertyValue('--sf-progress'));
  return scrolled === 1 && Math.abs(shown - 1) < 1e-4;
}

// Screenshots help to look at a local run; GitHub Actions sets CI and keeps none of them.
export function screenshots(env = process.env) {
  return !['true', '1'].includes(String(env.CI ?? '').toLowerCase());
}

// Follows the requests of the page. The returned function waits until all of them have ended, so a
// frame that fails late is already among the errors.
export function inflight(page) {
  const pending = new Set();
  let idle = () => {};
  const end = request => { if (pending.delete(request) && !pending.size) idle(); };
  page.on('request', request => pending.add(request));
  page.on('requestfinished', end);
  page.on('requestfailed', end);
  return (timeout = 15000) => new Promise((resolve, reject) => {
    if (!pending.size) return resolve();
    const timer = setTimeout(() => reject(new Error(pending.size + ' requests still running')), timeout);
    idle = () => { clearTimeout(timer); resolve(); };
  });
}
