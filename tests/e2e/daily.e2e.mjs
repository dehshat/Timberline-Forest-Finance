import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { autoplay, start, seeded, walk, walkUntil } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());
const S = p => p.evaluate(() => JSON.parse(localStorage['timberline.v7']));

const unlit = () => { tl.S.goals[0].base = 1000; tl.commit(); }; // below the first beacon, so the day starts with logging

test('the daily loop: one next step at a time, then the day is done', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(unlit); const next = k => p.waitForSelector(`#next[data-k=${k}]`);
  await next('log'); await p.click('#next'); await p.click('#lgo'); assert.match(await p.textContent('#le'), /above zero/);
  await p.fill('#la', '45.50'); await p.fill('#ln', 'uber home'); assert.equal(await p.getAttribute('[data-chips=cat] [data-v=Transit]', 'aria-pressed'), 'true');
  await p.click('#lgo'); await p.waitForSelector('#radio'); assert.match(await p.textContent('#radio'), /CH-04 \/\/ \d\d:\d\d/); assert.equal((await S(p)).entries.at(-1).amount, 45.5);
  await next('plant'); for (let i = 0; i < 12 && await p.locator('#next[data-k=plant]').count(); i++) { await p.click('#next'); await walkUntil(p, '#act:has-text("Plant"):not([disabled])'); await p.evaluate(() => document.querySelector('#act').click()); await walk(p, 20); }
  await next('silas'); await p.click('#next'); await walkUntil(p, '#act:has-text("Hear him out")'); await p.click('#act'); await p.waitForSelector('#lesson >> text=/Silas/'); await p.evaluate(autoplay); assert.equal((await S(p)).errands, 1); assert.equal((await S(p)).silas.done, true);
  await next('learn'); await p.click('#next'); for (let i = 0; i < 25 && !(await p.isVisible('#lesson')); i++) await walk(p, 20); await p.evaluate(autoplay);
  await p.waitForSelector("text=That's today done"); await p.click('text=Look around'); await p.waitForSelector("text=/Today's done/"); assert.deepEqual(p.problems, []);
});
test('checking a price: the tag turns over, tricks are marked, and leaving it sends up a lantern', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=check]'); await p.click('text=Show me one first'); await p.waitForSelector('.tag.flip'); assert.match(await p.textContent('#tb'), /\d+ days/); assert.equal(await p.locator('.mk').count(), 5);
  assert.deepEqual((await S(p)).checks, { n: 1, saw: {} }, 'an example is not a catch'); await p.click('text=Now check one of mine'); await p.click('#lp >> text="Check it"'); assert.match(await p.textContent('#oe'), /type a price/);
  await p.fill('#ot', '<b>Shoes</b> now ₹1,499, was ₹2,999. Only 2 left'); await p.click('#lp >> text="Check it"'); assert.equal(await p.locator('.said b').count(), 0, 'offers are escaped');
  const why = await p.textContent('#why'); await p.click('#wn'); assert.notEqual(await p.textContent('#why'), why); await p.click('.mk >> nth=0'); assert.equal(await p.textContent('#why'), why);
  await p.click('text=Leave it'); assert.equal(await p.isVisible('#lesson'), false); await walk(p, 200); await p.waitForSelector('#radio >> text=/lantern/i'); const s = await S(p); assert.equal(s.wants[0].state, 'passed'); assert.equal(s.wants[0].amount, 1499); assert.equal(s.wants[0].pull, 'sale'); assert.equal(s.checks.saw.lowstock, 1); assert.equal(s.entries.length, 5, 'nothing is logged');
  await p.click('[data-tab=journal]'); assert.match(await p.textContent('#journal'), /₹1,499 left behind/); assert.deepEqual(p.problems, []);
});
test('checking a price: waiting, buying, a scam, and hours of work', async () => {
  const p = await app.page({ seed: seeded }), check = async t => { await p.click('[data-tab=check]'); await p.fill('#ot', t); await p.click('#lp >> text="Check it"'); };
  await check('jacket 2200'); await p.click('#pull >> text=Long week'); await p.click('text=Show prices in hours of work'); await p.fill('#pa', '44000'); await p.click('#po'); assert.match(await p.textContent('.also'), /9 hours of work/);
  await p.click('text=Wait 3 days'); let s = await S(p); assert.equal(s.wants[0].state, 'waiting'); assert.equal(s.settings.pay, 44000);
  await check('Dinner 850'); await p.click("text=I'm buying it"); assert.equal(await p.inputValue('#la'), '850'); await p.click('#lgo'); s = await S(p); assert.equal(s.entries.at(-1).cat, 'Food'); assert.equal(s.entries.at(-1).note, 'Dinner');
  await check('Your account will be blocked. Update KYC now'); await p.waitForSelector('.tag.flip'); assert.match(await p.textContent('#tb'), /Don't pay/); assert.equal(await p.locator('text=Leave it').count(), 0); await p.click('text=Close it');
  await check('Free gift with every order. Hurry'); await p.click('text=Leave it'); assert.match(await p.textContent('#oe'), /price first/); await p.fill('#oa', '300'); await p.click('text=Leave it'); assert.equal((await S(p)).wants.at(-1).amount, 300); assert.deepEqual(p.problems, []);
});
test('a ready beacon is walked to, lit, and opens the lake', async () => {
  const p = await app.page({ seed: seeded });
  await p.click('#next[data-k=beacon]'); await walkUntil(p, '#act:has-text("Light the meadow beacon")'); await p.click('#act'); await walk(p, 200);
  const s = await S(p); assert.ok(s.goals[0].lit[0]); assert.equal(s.regions, 2); assert.equal(await p.locator('#next[data-k=beacon]').count(), 0); assert.deepEqual(p.problems, []);
});
test('tapping Plant offers planting even with an animal in reach', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(() => { tl.world.debug.place(0, 24, 3); tl.world.take('hare'); }); await walkUntil(p, '#act:has-text("Record the")');
  await p.evaluate(() => { tl.S.goals[0].base = 1000; tl.S.checkins[tl.S.seen.day] = 1; tl.commit(); }); await p.click('#next[data-k=plant]'); await walkUntil(p, '#act:has-text("Plant"):not([disabled])'); await p.evaluate(() => document.querySelector('#act').click()); await walk(p, 5); assert.equal((await S(p)).trees.length, 9);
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
test('a tap sends the ranger, and closed regions stop them', async () => {
  const p = await app.page({ seed: seeded }), pos = () => p.evaluate(() => ({ x: tl.world.debug.pos.x, z: tl.world.debug.pos.z }));
  const a = await pos(); await p.mouse.click(290, 440); await walk(p, 80); const b = await pos(); assert.ok(Math.hypot(b.x - a.x, b.z - a.z) > 1, 'walked to the tap');
  await p.evaluate(() => { tl.world.debug.place(8, -10); tl.world.debug.turn(0, 0); }); await p.keyboard.down('ArrowUp'); await walk(p, 120); await p.keyboard.up('ArrowUp'); assert.ok((await pos()).z > -20.5);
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
  await p.check('#wk'); await p.click('text=Let it go'); await walk(p, 200); let s = await S(p); assert.equal(s.wants[0].state, 'passed'); assert.equal(s.entries.at(-1).type, 'save');
  await p.click('[data-tab=goals]'); await p.click('text=Log a saving'); await p.fill('#la', '6500'); await p.click('#lgo');
  await p.evaluate(() => { for (let i = 0; i < 4; i++) { tl.show('valley'); tl.light(i); tl.world.debug.step(260); } });
  await p.waitForSelector('text=Goal funded'); await p.click('text=Set the next goal'); await p.fill('#gn', 'Trip'); await p.fill('#gt', '900'); await p.click('#go');
  s = await S(p); assert.equal(s.goals.length, 2); assert.equal(s.regions, 4); assert.ok(s.goals[0].doneAt); assert.match(await p.textContent('#goalbar'), /Trip/); assert.deepEqual(p.problems, []);
});
test('journal, settings, and back handling', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=journal]'); await p.waitForSelector('.sp img'); assert.equal(await p.locator('.sp').count(), 10);
  await p.click('#js'); await p.click('[data-s=calm]'); assert.equal((await S(p)).settings.calm, true); await p.selectOption('#sc', 'EUR'); assert.equal((await S(p)).currency, 'EUR');
  assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), true); assert.equal(await p.locator('dialog').count(), 0);
  assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), true); assert.ok(await p.isVisible('#next')); assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), false);
});
test('a shared bank message opens the log, and a shared offer opens the check', async () => {
  const p = await app.page({ seed: seeded }), share = t => p.evaluate(x => { let t = x; window.TimberlineNative = { consumeSharedText: () => { const y = t; t = ''; return y; } }; TimberlineBridge.onShared(''); }, t);
  await share('Rs.349.00 debited from a/c XX12 to Zomato on 02-06'); await p.waitForSelector('#la'); assert.equal(await p.inputValue('#la'), '349'); assert.equal(await p.inputValue('#ln'), 'Zomato');
  await share('Nike Air shoes ₹3,499 ₹6,999 50% off https://x.in/a'); await p.waitForSelector('.said'); assert.equal(await p.locator('dialog').count(), 0); assert.match(await p.textContent('#tn'), /Nike Air shoes/);
  // A second share while the first is still on screen takes its place.
  await p.evaluate(() => { let t = 'kettle 749'; window.TimberlineNative = { consumeSharedText: () => { const y = t; t = ''; return y; } }; TimberlineBridge.onResume(); }); await p.waitForSelector('#tn:has-text("Kettle")');
  await p.evaluate(() => TimberlineBridge.onBack()); for (const [a, q] of [['check', '#ot'], ['log', '#la']]) { await p.evaluate(k => { let t = k; window.TimberlineNative = { consumeAction: () => { const y = t; t = ''; return y; } }; TimberlineBridge.onResume(); }, a); await p.waitForSelector(q); await p.evaluate(() => TimberlineBridge.onBack()); } assert.deepEqual(p.problems, []);
});
test('without WebGL the money side still works', async () => {
  const p = await app.page({ init: () => { HTMLCanvasElement.prototype.getContext = function () { return null; }; }, seed: seeded });
  await p.waitForSelector('text=/can\'t draw the 3D valley/'); await p.click('#log'); await p.fill('#la', '10'); await p.click('#lgo');
  await p.click('#next[data-k=beacon]'); assert.equal((await S(p)).regions, 2); await p.click('#next[data-k=plant]'); assert.ok((await S(p)).trees.length > 0);
  await p.click('#next[data-k=silas]'); await p.evaluate(autoplay); assert.equal((await S(p)).errands, 1); await p.click('#next[data-k=learn]'); await p.evaluate(autoplay); await p.waitForSelector("text=That's today done");
  await p.click('[data-tab=check]'); await p.fill('#ot', '1499'); await p.click('#lp >> text="Check it"'); await p.click('text=Leave it'); assert.equal((await S(p)).wants.length, 1); await p.click('[data-tab=journal]'); assert.equal(await p.locator('.sp').count(), 10);
});
