import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, seeded, walk, walkUntil } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());
const S = p => p.evaluate(() => JSON.parse(localStorage['timberline.v7']));
const where = p => p.evaluate(() => tl.world.where());
const stickAt = p => p.evaluate(() => { const b = document.querySelector('#stick').getBoundingClientRect(); return [b.left, b.top, b.width]; });

test('the stick stays in one place, walks, and leaves the other thumb free to look', async () => {
  const p = await app.page({ seed: seeded }), home = await stickAt(p), [cx, cy] = [home[0] + home[2] / 2, home[1] + home[2] / 2];
  const a = await where(p); await p.mouse.move(cx, cy); await p.mouse.down(); await p.mouse.move(cx, cy - 45, { steps: 3 }); await walk(p, 20); assert.deepEqual(await stickAt(p), home, 'moved while held'); await p.mouse.up();
  const b = await where(p); assert.ok(b.z < a.z - 2, `walked ${a.z} to ${b.z}`); await walk(p, 5);
  await p.mouse.move(150, 330); await p.mouse.down(); await p.mouse.move(290, 330, { steps: 5 }); await p.mouse.up(); const c = await where(p); assert.ok(Math.abs(c.yaw - b.yaw) > 0.4, 'the view turned'); await walk(p, 2); const d = await where(p); assert.ok(Math.hypot(d.x - c.x, d.z - c.z) < 0.2, 'looking does not walk'); assert.deepEqual(await stickAt(p), home);
  // Two thumbs at once.
  const r = await p.evaluate(([x, y]) => {
    const st = document.querySelector('#stick'), cv = document.querySelector('#valley canvas'), ev = (el, t, id, X, Y) => el.dispatchEvent(new PointerEvent(t, { pointerId: id, clientX: X, clientY: Y, bubbles: true, isPrimary: id === 5, pointerType: 'touch' })), a = tl.world.where();
    ev(st, 'pointerdown', 5, x, y); ev(st, 'pointermove', 5, x, y - 45); ev(cv, 'pointerdown', 6, 200, 300); for (let i = 1; i < 6; i++) { ev(cv, 'pointermove', 6, 200 - i * 12, 300); tl.world.debug.step(4, 0.05); }
    const b = tl.world.where(); ev(cv, 'pointerup', 6, 140, 300); ev(st, 'pointerup', 5, x, y - 45); const c = tl.world.where(); tl.world.debug.step(20, 0.05); const d = tl.world.where(); return { walked: Math.hypot(b.x - a.x, b.z - a.z), turned: Math.abs(b.yaw - a.yaw), after: Math.hypot(d.x - c.x, d.z - c.z) };
  }, [cx, cy]);
  assert.ok(r.walked > 1 && r.turned > 0.15, JSON.stringify(r)); assert.ok(r.after < 1.2, 'stops when let go'); assert.deepEqual(p.problems, []);
});
test('the stick keeps its place when the dock changes, and can move to the right side', async () => {
  const p = await app.page({ seed: seeded }), home = await stickAt(p);
  await p.click('[data-step=log]'); await p.click('text=Nothing spent today'); await p.waitForSelector('#radio'); assert.deepEqual(await stickAt(p), home);
  await p.evaluate(() => { tl.light(0); tl.world.debug.step(260); }); assert.deepEqual(await stickAt(p), home);
  await p.evaluate(() => { tl.S.settings.stick = 'right'; tl.commit(); }); const r = await stickAt(p); assert.ok(r[0] > 195); assert.equal(r[1], home[1]);
  const over = await p.evaluate(() => { const a = document.querySelector('#stick').getBoundingClientRect(), b = document.querySelector('#dock').getBoundingClientRect(); return a.bottom - b.top; }); assert.ok(over <= 0, 'clear of the dock');
});
test('map to the Fair: walk there, play an offer, light a lamp, see it on Goals', async () => {
  const p = await app.page({ seed: seeded }); await p.click('#compass'); await p.waitForSelector('.map'); await p.click('[data-go=fair]'); await walkUntil(p, '#act:has-text("Look at an offer")'); await p.waitForSelector('#where:has-text("The Fair")'); assert.ok((await S(p)).wide.visited.fair);
  await p.evaluate(() => document.querySelector('#act').click()); await p.waitForSelector('.offer'); assert.equal(await p.locator('text=A made-up old price').count(), 0, 'no name before playing');
  await p.click('[data-l="2"]'); assert.match(await p.textContent('#gsay'), /One more look/); await p.click('[data-l="1"]'); await p.waitForSelector('.ls-name >> text=A made-up old price'); await p.click('text=Yes, it has'); await p.click('text=Done for now');
  const s = await S(p); assert.deepEqual([s.wide.tricks.oldprice.n, s.wide.tricks.oldprice.ok, s.wide.tricks.oldprice.got], [1, false, 1]); assert.equal(s.entries.length, 5, 'the ledger is untouched'); assert.match(await p.textContent('#radio'), /1 of 30/);
  await p.click('[data-tab=goals]'); await p.waitForSelector('text=What usually sells to you'); await p.waitForSelector('text=a made-up old price'); assert.deepEqual(p.problems, []);
});
test('the harbour, the archive and a stone are reached from the map too', async () => {
  const p = await app.page({ seed: seeded });
  for (const [k, says] of [['harbour', 'counter'], ['archive', 'paper']]) { await p.click('#compass'); await p.click(`[data-go=${k}]`); await walk(p, 5); await p.waitForFunction(w => { tl.world.debug.step(10, 0.05); const q = tl.world.where(), a = document.querySelector('#act'); return !a.hidden && !!a.querySelector('small') && (w === 'harbour' ? q.z > 55 : q.x > 60); }, k); await p.evaluate(() => document.querySelector('#act').click()); await p.waitForSelector(`#lesson[data-topic=${k}]`, { state: 'visible' }); await p.click('#lx'); assert.equal(await p.isVisible('#lesson'), false, says); }
  await p.click('#compass'); await p.click('[data-go=stone]'); for (let i = 0; i < 60 && !(await p.isVisible('text=Added to your journal')); i++) { if (await p.evaluate(() => /Read the stone/.test(document.querySelector('#act').textContent) && !document.querySelector('#act').hidden)) await p.evaluate(() => tl.world.act()); else await walk(p, 20); }
  await p.waitForSelector('text=Added to your journal'); assert.equal(Object.keys((await S(p)).wide.stones).length, 1); assert.deepEqual(p.problems, []);
});
test('people coming from the smaller valley are told once', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(() => { const s = JSON.parse(localStorage['timberline.v7']); delete s.seen.wide; delete s.wide; localStorage['timberline.v7'] = JSON.stringify(s); }); await p.reload();
  await p.waitForSelector('text=The valley got bigger'); await p.click('#bg'); await walk(p, 600); assert.equal((await S(p)).seen.wide, true); assert.ok(await p.isVisible('.steps')); await p.reload(); await p.waitForSelector('.steps'); assert.equal(await p.locator('dialog').count(), 0); assert.deepEqual(p.problems, []);
});
// Plays one game to its last screen, picking at random, and closes it.
const playOut = async ([set, id]) => {
  await (await import('/js/games.js')).openGame(set, id); const el = document.querySelector('#lesson'), box = el.querySelector('#lp'), seen = [];
  for (let i = 0; i < 80; i++) {
    seen.push(el.innerText); if (box.scrollWidth > box.clientWidth + 1) throw new Error(id + ' overflows sideways'); for (const b of el.querySelectorAll('.offer')) if (b.scrollWidth > b.clientWidth + 1 || b.scrollHeight > b.clientHeight + 1) throw new Error(`${id} offer card overflows by ${b.scrollHeight - b.clientHeight}`);
    const on = [...el.querySelectorAll('.ls-panel button')].filter(b => !b.disabled), end = on.find(b => /^Done for now$|: all done$/.test(b.textContent)); if (end) { end.click(); return seen.join('\n'); }
    for (const r of el.querySelectorAll('input[type=range]')) { const n = Math.floor(Math.random() * ((r.max - r.min) / r.step + 1)); r.value = Number(r.min) + n * r.step; r.dispatchEvent(new Event('input')); }
    on[Math.floor(Math.random() * on.length)].click(); await new Promise(f => setTimeout(f, 2));
  }
  throw new Error(id + ' never ended');
};
for (const [name, noGL] of [['on a small phone', false], ['without WebGL', true]]) test(`all 70 games can be finished ${name}`, async () => {
  const p = await app.page({ seed: seeded, ...(noGL ? { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } } : { view: { viewport: { width: 360, height: 640 } } }) });
  await p.evaluate(() => { tl.S.settings.calm = true; tl.S.settings.sound = false; tl.show('journal'); });
  const all = await p.evaluate(async () => Object.entries((await import('/js/wide.js')).SETS).flatMap(([k, s]) => s.items.map(i => [k, i.id])));
  for (const x of all) assert.doesNotMatch(await p.evaluate(playOut, x), /undefined|NaN|Infinity|\[object/, x[1]);
  const w = (await S(p)).wide; assert.deepEqual([w.tricks, w.counters, w.papers].map(o => Object.keys(o).length), [30, 10, 30]);
  await p.click('[data-shelf=stones]'); assert.equal(await p.locator('.fact').count(), noGL ? 48 : 0);
  assert.deepEqual(p.problems.filter(x => !(noGL && x === 'THREE.WebGLRenderer: Error creating WebGL context.')), []);
});
