// Browser checks at the 390x844 baseline: first run, logging, the radio, tabs and the wildlife hunt.
// Run with `npm run e2e`. Needs Playwright's Chromium: `npx playwright install chromium`.

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = fileURLToPath(new URL('../../web/', import.meta.url));
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
};
const KEY = 'timberline.v2';

let server, browser, base;

before(async () => {
  server = createServer(async (req, res) => {
    const rel = normalize(decodeURIComponent(new URL(req.url, 'http://local').pathname)).replace(/^[/\\]+/, '');
    const file = join(ROOT, rel || 'index.html');
    if (!file.startsWith(ROOT)) { res.writeHead(403).end(); return; }
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(body);
    } catch { res.writeHead(404).end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/index.html`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  await new Promise(resolve => server ? server.close(resolve) : resolve());
});

// A fresh phone-sized page. `seed` is written to storage once, before the app boots.
async function open(seed) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  if (seed) {
    await ctx.addInitScript(([key, json]) => {
      if (sessionStorage.getItem('seeded')) return;
      localStorage.setItem(key, json);
      sessionStorage.setItem('seeded', '1');
    }, [KEY, JSON.stringify(seed)]);
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base);
  return { ctx, page, errors };
}

const stored = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)), KEY);
const visibleScreens = page => page.$$eval('.screen', els => els.filter(e => getComputedStyle(e).display !== 'none').map(e => e.id));

async function startOwnForest(page, budget = '30000') {
  await page.click('#obStart');
  await page.fill('#obBudget', budget);
  await page.fill('#obTarget', '50000');
  await page.click('#obGo');
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.includes('The burn'));
}

// The demo valley's state, with a hunt in progress: a bear hiding behind the meadow log (cover c2).
async function demoWithHunt() {
  const { ctx, page } = await open();
  await page.click('#obDemo');
  await page.waitForSelector('#repGo');
  await page.click('#repGo');
  await page.waitForFunction(key => !!localStorage.getItem(key), KEY);
  const S = await stored(page);
  await ctx.close();
  S.enc.active = { id: 'e2e-hunt', species: 'bear', scout: false, cover: 'c2', dir: 'w', zone: 'meadow', ts: Date.now() };
  return S;
}

test('first run: setup creates a forest that survives a reload', async () => {
  const { ctx, page, errors } = await open();
  await startOwnForest(page);
  assert.match(await page.textContent('#forestPanel'), /Safe to spend today/);
  const S = await stored(page);
  assert.equal(S.budget, 30000);
  assert.equal(S.goal.target, 50000);
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.includes('The burn'));
  assert.equal(await page.isHidden('#onboard'), true);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('first month: a mid-month start explains the smaller budget', async () => {
  const { ctx, page } = await open();
  await startOwnForest(page);
  const day = new Date().getDate();
  const month = await page.$$eval('#forestPanel .blk.gauge', els => els.at(-1).textContent.replace(/\s+/g, ' '));
  if (day > 1) {
    assert.match(month, /Counted from the \d+(st|nd|rd|th), when you started/);
    assert.match(month, /of your first month gone/);
  } else {
    assert.match(month, /of the month gone/);
  }
  await ctx.close();
});

test('logging, the radio and one screen per tab', async () => {
  const { ctx, page, errors } = await open();
  await startOwnForest(page);

  await page.click('#plusBtn');
  await page.fill('#qin', '240 coffee');
  await page.click('#qgo');
  await page.waitForFunction(() => document.querySelector('#toastMsg')?.textContent.startsWith('Logged'));
  const S = await stored(page);
  assert.equal(S.txns[0].amount, 240);
  assert.equal(S.txns[0].category, 'Food');

  await page.click('.tab[data-tab="radio"]');
  await page.fill('#ask', 'how am i doing this month');
  await page.press('#ask', 'Enter');
  await page.waitForFunction(() => {
    const msgs = [...document.querySelectorAll('#msgs .msg')];
    const asked = msgs.findIndex(m => m.classList.contains('you'));
    return asked >= 0 && msgs.slice(asked + 1).some(m => m.classList.contains('lk') && !m.classList.contains('typing'));
  });
  const reply = await page.$$eval('#msgs .msg.lk', els => els.at(-1).textContent);
  assert.doesNotMatch(reply, /!|undefined|NaN/);
  await page.evaluate(() => document.activeElement?.blur());
  await page.waitForFunction(() => !document.body.classList.contains('typing'));

  for (const tab of ['ledger', 'guide', 'radio', 'forest']) {
    await page.click(`.tab[data-tab="${tab}"]`);
    assert.deepEqual(await visibleScreens(page), [tab]);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('demo valley opens with a daily report titled for the time of day', async () => {
  const { ctx, page, errors } = await open();
  await page.click('#obDemo');
  await page.waitForSelector('#repGo');
  assert.match(await page.textContent('.sheet h2'), /^(Morning|Afternoon|Evening|Night) report$/);
  await page.click('#repGo');
  await page.waitForFunction(() => document.querySelector('#lvChip')?.textContent.trim().length > 0);
  const panel = await page.textContent('#forestPanel');
  assert.match(panel, /Weather flags go up at 50%/);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('hunt: the zone with fresh tracks stays in place and in view', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#trackChip:not([hidden])');
  const boxes = await page.$$eval('#zones button', els => els.map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.height)]; }));
  assert.equal(new Set(boxes.map(String)).size, 1, `zone buttons differ: ${JSON.stringify(boxes)}`);
  const marked = await page.$eval('#zones button[data-z="meadow"]', b => {
    const paw = b.querySelector('.paw');
    return { text: b.textContent.trim(), opacity: getComputedStyle(b).opacity, paw: paw && getComputedStyle(paw).display };
  });
  assert.deepEqual(marked, { text: 'Meadow', opacity: '1', paw: 'block' });
  await ctx.close();
});

test('hunt: tapping the ping follows the tracks instead of leaving the forest', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#ping.show');
  await page.click('#ping');
  assert.equal(await page.evaluate(() => document.body.dataset.tab), 'forest');
  await page.waitForFunction(() => document.querySelector('#trackChip')?.textContent.includes('fallen log'));
  await ctx.close();
});

test('hunt: keyboard users can find the animal', async () => {
  const { ctx, page, errors } = await open(await demoWithHunt());
  await page.waitForSelector('#trackChip:not([hidden])');
  await page.click('#trackChip');
  await page.waitForFunction(() => document.querySelector('#trackChip')?.textContent.includes('fallen log'));
  const cover = page.locator('#map .cover.rustle');
  assert.equal(await cover.getAttribute('role'), 'button');
  assert.match(await cover.getAttribute('aria-label'), /fallen log/);
  await page.click('#trackChip');
  assert.equal(await page.evaluate(() => document.activeElement?.dataset.cover), 'c2');
  await page.keyboard.press('Enter');
  await page.waitForSelector('[role="dialog"][aria-label="Black bear sighted"]');
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('residents open their guide entry from the keyboard', async () => {
  const { ctx, page } = await open(await demoWithHunt());
  await page.waitForSelector('#map .animal.on');
  await page.focus('#map .animal.on');
  const name = await page.evaluate(() => document.activeElement.getAttribute('aria-label'));
  await page.keyboard.press('Enter');
  await page.waitForSelector(`[role="dialog"] h2:text-is("${name}")`);
  await ctx.close();
});
