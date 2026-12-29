// Serves web/ on a free port and opens pages at the 390x844 baseline. Any request that leaves the server fails the test.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

// require() also finds a globally installed Playwright.
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = fileURLToPath(new URL('../../web/', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

export async function start() {
  const server = createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(new URL(req.url, 'http://local').pathname)).replace(/^[/\\]+/, ''), file = join(ROOT, rel || 'index.html');
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try { res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(await readFile(file)); } catch { res.writeHead(404).end(); }
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  let open = null;
  return {
    // One page at a time. Software-rendered 3D in a forgotten page starves the next test.
    async page({ seed, init, raw, view, home, query = '', keep } = {}) {
      if (!keep) await open?.close(); const ctx = open = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, ...view });
      const p = await ctx.newPage(); p.setDefaultTimeout(process.env.E2E_SLOW ? 90000 : 20000); p.problems = [];
      p.on('pageerror', e => p.problems.push(e.message)); p.on('console', m => { if (m.type() === 'error') p.problems.push(m.text()); });
      p.on('request', r => { if (!r.url().startsWith('http://127.0.0.1') && !/^(data|blob):/.test(r.url())) p.problems.push('outside request: ' + r.url()); });
      if (init) await p.addInitScript(init);
      if (raw) await p.addInitScript(([k, v]) => { if (!sessionStorage.done) { sessionStorage.done = 1; localStorage.setItem(k, v); } }, raw);
      await p.goto(`${base}/${home ? 'index' : 'valley'}.html?debug${query}`); await p.waitForFunction(h => window.tl && (!h || window.tl.booted), home);
      if (seed) { await p.evaluate(seed); }
      return p;
    },
    async stop() { await browser.close(); await new Promise(r => server.close(r)); },
  };
}
// A set-up state with 30% saved, some history and tour finished. Runs in the page.
export const seeded = async () => {
  const st = await import('/js/store.js'), u = await import('/js/util.js'), S = st.fresh(Date.now() - 12 * 864e5);
  const g = st.newGoal({ name: 'Laptop', target: 10000, by: u.addDays(u.dayOf(), 90), base: 3000, createdAt: Date.now() - 12 * 864e5 });
  Object.assign(S, { goals: [g], goalId: g.id, budget: 3000, setup: true, tour: -1 });
  for (let i = 5; i > 0; i--) st.addEntry(S, { type: 'spend', amount: 20 + i, cat: 'Food', note: 'Lunch', day: u.addDays(u.dayOf(), -i) });
  S.trees = tl.world ? tl.world.scatter(8).map(t => ({ ...t, day: S.startDay })) : [];
  // The story is already told here, so it doesn't step in front of what's being tested.
  S.seen.wide = S.seen.six = true; S.story.n = 12; tl.replaceState(S);
};
// Runs the valley's clock forward without waiting for frames.
export const walk = (p, n = 60) => p.evaluate(k => tl.world.debug.step(k, 0.05), n);
export async function walkUntil(p, sel) { for (let i = 0; i < 30; i++) { if (await p.locator(sel).count()) return; await walk(p, 30); } throw new Error(`never saw ${sel}: ${await p.evaluate(() => { const a = document.querySelector('#act'), { x, z } = tl.world.debug.pos; return JSON.stringify({ x, z, hidden: a.hidden, says: a.textContent, trees: tl.S.trees.slice(-3), steps: document.querySelector('#panel')?.innerText }); })}`); }

// Plays whatever lesson is open to its end, inside the page: finds slider targets and picks answers at random.
export const autoplay = async () => {
  const wait = ms => new Promise(r => setTimeout(r, ms)), el = document.querySelector('#lesson'), seen = [];
  for (let i = 0; i < 400 && !el.hidden; i++) {
    const r = el.querySelector('#lr'), all = [...el.querySelectorAll('.ls-panel button')], on = all.filter(b => !b.disabled && !b.matches('.ls-split button')); seen.push(el.querySelector('#lp').innerText);
    const box = el.querySelector('#lp'); if (box.scrollWidth > box.clientWidth + 1) throw new Error('sideways overflow: ' + box.innerText.slice(0, 80));
    if (r && !on.length) { for (let v = Number(r.min); v <= Number(r.max); v += Number(r.step)) { r.value = v; r.dispatchEvent(new Event('input')); if (!el.querySelector('[data-o]').disabled) break; } continue; }
    if (!on.length) { await wait(20); continue; }
    on[Math.floor(Math.random() * on.length)].click(); await wait(2);
  }
  if (!el.hidden) throw new Error('lesson never ended: ' + seen.at(-1)); return seen;
};
