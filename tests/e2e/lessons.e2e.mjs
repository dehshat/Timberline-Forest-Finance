import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { autoplay, start, seeded, walk } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());
const S = p => p.evaluate(() => JSON.parse(localStorage['timberline.v7']));

test('the walk to the trading post opens the story, and finishing raises a flag', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-step=learn]');
  for (let i = 0; i < 20 && !(await p.isVisible('#lesson')); i++) await walk(p, 20);
  await p.waitForSelector('text=The pine that drops cones'); assert.equal(await p.locator('text=Compounding').count(), 0, 'no name before playing');
  await p.waitForSelector('.ls-cv canvas'); await p.click('text=Play'); for (let i = 0; i < 8; i++) await p.click('text=Plant the cones');
  await p.waitForSelector('.ls-name >> text=Compounding'); assert.match(await p.textContent('.ls-told'), /₹42,998/); await p.click('text=Continue');
  await p.click('text=Mine'); assert.ok(await p.isVisible('text=Not quite.')); await p.click('#lc'); await p.click('text=Raise the flag');
  assert.equal(await p.isVisible('#lesson'), false); assert.match(await p.textContent('[data-step=learn]'), /Done/); await p.waitForSelector('#radio'); assert.match(await p.textContent('#radio'), /Flag's up for compounding/i);
  const s = await S(p); assert.equal(Object.keys(s.learn.done).length, 1); await p.click('[data-tab=journal]'); await p.click('[data-n=compound]'); await p.waitForSelector('text=Play it again'); assert.deepEqual(p.problems, []);
});
test('leaving a lesson keeps it for later, and Android back closes it', async () => {
  const p = await app.page({ seed: seeded }); await p.click('[data-tab=journal]'); await p.click('#jl'); await p.waitForSelector('#lesson h1');
  assert.equal(await p.evaluate(() => TimberlineBridge.onBack()), true); assert.equal(await p.isVisible('#lesson'), false); assert.ok(await p.isVisible('#jl')); assert.deepEqual((await S(p)).learn.done, {});
});
test('news from the valley waits until the lesson is over', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(async () => { (await import('/js/lesson.js')).openLesson(); });
  await p.waitForTimeout(13000); assert.doesNotMatch(await p.textContent('#radio'), /back in the valley|moved in/); await p.click('#lx'); await p.waitForSelector('#radio:not([hidden]) >> text=/back in the valley|moved in/'); assert.deepEqual(p.problems, []);
});
test('the next day opens with a look back', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(async () => { const g = await import('/js/game.js'), u = await import('/js/util.js'); g.finishLesson(tl.S, 'compound', true, u.addDays(u.dayOf(), -1)); tl.commit(); tl.show('journal'); });
  await p.click('#jl'); await p.waitForSelector('text="The pine that drops cones" was about'); await p.click('#lp >> text=Compounding'); assert.ok(await p.isVisible('text=Yes.')); await p.click('#lc'); await p.waitForSelector('h1 >> text=The miller\'s promise'); assert.deepEqual(p.problems, []);
});
for (const [name, noGL] of [['with the 3D table', false], ['without WebGL', true]]) test(`all 42 lessons can be finished ${name}`, async () => {
  const p = await app.page({ seed: seeded, ...(noGL ? { init: () => { HTMLCanvasElement.prototype.getContext = () => null; } } : { view: { viewport: { width: 360, height: 640 } } }) });
  await p.evaluate(() => { tl.S.settings.calm = true; tl.S.settings.sound = false; tl.show('journal'); });
  const ids = await p.evaluate(async () => (await import('/js/lessons.js')).LESSONS.map(l => l.id));
  for (const id of ids) { await p.evaluate(async id => { await (await import('/js/lesson.js')).openLesson(id); }, id); const seen = await p.evaluate(autoplay); for (const t of seen) assert.doesNotMatch(t, /undefined|NaN|\[object/, id); }
  assert.equal(Object.keys((await S(p)).learn.done).length, 42);
  // three.js reports the missing context itself. Nothing else may go wrong.
  assert.deepEqual(p.problems.filter(x => !(noGL && x === 'THREE.WebGLRenderer: Error creating WebGL context.')), []);
});
