import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { autoplay, start, seeded, walk, walkUntil } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());
const S = p => p.evaluate(() => JSON.parse(localStorage['timberline.v7']));

test('the daily loop: log, lesson, plant, errand, then the day is done', async () => {
  const p = await app.page({ seed: seeded });
  await p.click('[data-step="log"]'); await p.click('#lgo'); assert.match(await p.textContent('#le'), /above zero/);
  await p.fill('#la', '45.50'); await p.fill('#ln', 'uber home'); assert.equal(await p.getAttribute('[data-chips=cat] [data-v=Transit]', 'aria-pressed'), 'true');
  await p.click('#lgo'); await p.waitForSelector('#radio'); assert.match(await p.textContent('#radio'), /CH-04 \/\/ \d\d:\d\d/);
  assert.equal((await S(p)).entries.at(-1).amount, 45.5);
  await p.click('[data-step=learn]'); for (let i = 0; i < 25 && !(await p.isVisible('#lesson')); i++) await walk(p, 20); await p.evaluate(autoplay); assert.match(await p.textContent('[data-step=learn]'), /Done/);
  for (let i = 0; i < 12 && !/All planted/.test(await p.textContent('[data-step="plant"]')); i++) { await p.click('[data-step="plant"]'); await walkUntil(p, '#act:has-text("Plant"):not([disabled])'); await p.evaluate(() => document.querySelector('#act').click()); await walk(p, 20); }
  assert.match(await p.textContent('[data-step="plant"]'), /All planted/);
  for (let i = 0; i < 3; i++) { await p.click('[data-step="errand"]'); for (let k = 0; k < 25; k++) { if (await p.evaluate(() => /Light the l|Pick|Straighten|Stamp/.test(document.querySelector('#act').textContent) && !document.querySelector('#act').hidden)) break; await walk(p, 20); } await p.evaluate(() => tl.world.act()); await walk(p, 15); }
  await p.waitForSelector("text=That's today done"); assert.equal((await S(p)).errands, 1);
  await p.click('text=Look around'); await p.waitForSelector('.steps'); assert.deepEqual(p.problems, []);
});
test('a ready beacon is walked to, lit, and opens the lake', async () => {
  const p = await app.page({ seed: seeded });
  await p.click('#call'); await walkUntil(p, '#act:has-text("Light the meadow beacon")'); await p.click('#act'); await walk(p, 200);
  const s = await S(p); assert.ok(s.goals[0].lit[0]); assert.equal(s.regions, 2); assert.equal(await p.locator('#call').count(), 0); assert.deepEqual(p.problems, []);
});
test('tapping Plant offers planting even with an animal in reach', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(() => { tl.world.debug.place(0, 24, 3); tl.world.take('hare'); }); await walkUntil(p, '#act:has-text("Record the")');
  await p.click('[data-step=plant]'); await walkUntil(p, '#act:has-text("Plant"):not([disabled])'); await p.evaluate(() => document.querySelector('#act').click()); await walk(p, 5); assert.equal((await S(p)).trees.length, 9);
});
test('leaving a lesson on a busy phone keeps the ranger at the trading post', async () => {
  const p = await app.page({ seed: seeded });
  // The lesson opens mid-stride. Frames can then carry a time from before the valley restarted, so make that gap a long one.
  const r = await p.evaluate(async () => {
    const { pos, step } = tl.world.debug, L = await import('/js/lesson.js'); tl.world.take('learn'); for (let i = 0; i < 400 && !L.lessonOpen(); i++) step(1);
    const a = [pos.x, pos.z], now = performance.now.bind(performance); performance.now = () => now() + 1500; L.closeLesson(); performance.now = now; await new Promise(f => setTimeout(f, 1500)); return Math.hypot(pos.x - a[0], pos.z - a[1]);
  });
  assert.ok(r < 2, `moved ${r}`);
});
test('drag walks, tap sends the ranger, and closed regions stop them', async () => {
  const p = await app.page({ seed: seeded }), pos = () => p.evaluate(() => ({ x: tl.world.debug.pos.x, z: tl.world.debug.pos.z }));
  const a = await pos(); await p.mouse.move(200, 420); await p.mouse.down(); await p.mouse.move(280, 420, { steps: 4 }); await walk(p, 20); assert.ok(await p.isVisible('#stick')); await p.mouse.up();
  const b = await pos(); assert.ok(b.x > a.x + 2, 'moved right'); assert.equal(await p.isVisible('#stick'), false);
  await p.evaluate(() => { tl.world.debug.place(8, -10); }); await p.keyboard.down('ArrowUp'); await walk(p, 120); await p.keyboard.up('ArrowUp'); assert.ok((await pos()).z > -18.5);
});
test('money: edit, delete, undo and budget', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=money]'); await p.click('[data-e] >> nth=0');
  await p.fill('#la', '99'); await p.click('text=Save changes'); await p.waitForSelector('#money >> text=₹99');
  await p.click('[data-e] >> nth=0'); await p.click('text=Delete entry'); assert.equal((await S(p)).entries.length, 4); await p.click('#toast button'); assert.equal((await S(p)).entries.length, 5);
  await p.click('text=Change budget'); await p.fill('#ba', '6000'); await p.click('#bo'); assert.equal((await S(p)).budget, 6000); assert.deepEqual(p.problems, []);
});
test('goals: save, wait list, second goal and finishing one', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=goals]');
  await p.click('#ga'); await p.fill('#wn', '<b>Shoes</b>'); await p.fill('#wa', '500'); await p.click('#wo'); await p.click('[data-w]'); assert.equal(await p.locator('dialog h2 b').count(), 0, 'names are escaped');
  await p.check('#wk'); await p.click('text=Let it go'); let s = await S(p); assert.equal(s.wants[0].state, 'passed'); assert.equal(s.entries.at(-1).type, 'save');
  await p.click('text=Log a saving'); await p.fill('#la', '6500'); await p.click('#lgo');
  await p.evaluate(() => { for (let i = 0; i < 4; i++) { tl.show('valley'); tl.light(i); tl.world.debug.step(260); } });
  await p.waitForSelector('text=Goal funded'); await p.click('text=Set the next goal'); await p.fill('#gn', 'Trip'); await p.fill('#gt', '900'); await p.click('#go');
  s = await S(p); assert.equal(s.goals.length, 2); assert.equal(s.regions, 4); assert.ok(s.goals[0].doneAt); assert.match(await p.textContent('#goalbar'), /Trip/); assert.deepEqual(p.problems, []);
});
test('journal, settings, and back handling', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=journal]'); await p.waitForSelector('.sp img'); assert.equal(await p.locator('.sp').count(), 10);
  await p.click('#js'); await p.click('[data-s=calm]'); assert.equal((await S(p)).settings.calm, true); await p.selectOption('#sc', 'EUR'); assert.equal((await S(p)).currency, 'EUR');
  assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), true); assert.equal(await p.locator('dialog').count(), 0);
  assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), true); assert.ok(await p.isVisible('.steps')); assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), false);
});
test('a shared bank message opens a filled log sheet', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(() => { window.TimberlineNative = { consumeSharedText: () => 'Rs.349.00 debited from a/c XX12 to Zomato on 02-06' }; TimberlineBridge.onShared(''); });
  await p.waitForSelector('#la'); assert.equal(await p.inputValue('#la'), '349'); assert.equal(await p.inputValue('#ln'), 'Zomato');
});
test('without WebGL the money side still works', async () => {
  const p = await app.page({ init: () => { HTMLCanvasElement.prototype.getContext = function () { return null; }; }, seed: seeded });
  await p.waitForSelector('text=/can\'t draw the 3D valley/'); await p.click('[data-tab=add]'); await p.fill('#la', '10'); await p.click('#lgo'); await p.click('[data-step=plant]'); assert.ok((await S(p)).trees.length > 0);
  await p.click('#call'); assert.equal((await S(p)).regions, 2); await p.click('[data-tab=journal]'); assert.equal(await p.locator('.sp').count(), 10);
});
