import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { autoplay, seeded, start, walk, walkUntil } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());

test('first run: setup, then a tour that cannot be skipped and resumes after a restart', async () => {
  const p = await app.page();
  await p.click('text=Start'); await p.click('[data-l="0"]'); assert.match(await p.textContent('#oq'), /only a fact/); await p.click('[data-l="1"]'); await p.waitForSelector('text=A made-up old price');
  await p.click('#a'); await p.click('#a'); assert.match(await p.textContent('#ge'), /name/);
  await p.click('[data-c="USD"]'); await p.fill('#gn', 'Bike'); await p.fill('#gt', '800'); await p.click('#a');
  await p.click('#a'); assert.match(await p.textContent('#be'), /above zero/);
  await p.fill('#ba', '600'); assert.match(await p.textContent('#bn'), /\$\d/); await p.click('#a');
  await p.click('[data-pet="pika"]'); await p.click('text=Go to camp');
  await p.waitForSelector('text=Walk to the light');
  assert.equal(await p.locator('#tabs').isVisible(), false); assert.equal(await p.locator('text=/skip/i').count(), 0);
  await p.click('#tb'); await walkUntil(p, 'text=Log your day');
  await p.reload(); await p.waitForSelector('text=Log your day');
  await p.click('#tb'); await p.click('#sheetT + button'); assert.ok(await p.isVisible('text=Log your day'), 'closing the sheet does not pass the step');
  await p.click('#tb'); await p.click('text=Nothing spent today');
  await p.waitForSelector('text=Plant your seed'); await p.click('#tb'); await walkUntil(p, '#act:not([hidden]):not([disabled])'); await p.click('#act');
  // The rest of the first day comes with the story.
  const tell = async () => { await p.waitForSelector('#lesson .speaker, #lesson[data-topic=story] .line'); for (let i = 0; i < 6 && await p.isVisible('#lesson'); i++) await p.click('#lp [data-o]'); await walk(p, 400); };
  await tell(); await p.waitForSelector('#tabs'); let S = await p.evaluate(() => JSON.parse(localStorage['timberline.v7']));
  assert.equal(S.tour, -1); assert.equal(S.companion, 'pika'); assert.equal(S.currency, 'USD'); assert.ok(S.wide.tricks.oldprice); assert.equal(S.story.n, 1);
  for (let i = 0; i < 4 && await p.locator('#next[data-k=plant]').count(); i++) { await p.click('#next'); await walkUntil(p, '#act:has-text("Plant"):not([disabled])'); await p.evaluate(() => document.querySelector('#act').click()); await walk(p, 20); }
  await p.click('#next[data-k=silas]'); await walkUntil(p, '#act:has-text("Hear him out")'); await p.click('#act'); await p.waitForSelector('#lesson:not([hidden])'); await p.evaluate(autoplay); await tell();
  await p.click('#next[data-k=check]'); await p.click('text=Show me one first'); await p.click('text="Done"'); await tell(); await p.waitForSelector('#next[data-k=learn]');
  await p.reload(); await p.waitForSelector('#next[data-k=learn]'); assert.equal(await p.locator('.tourcard').count(), 0); S = await p.evaluate(() => JSON.parse(localStorage['timberline.v7'])); assert.equal(S.story.n, 3);
  assert.deepEqual(p.problems, []);
});
test('a v6 save is carried over and only asks for what is missing', async () => {
  const v6 = { version: 6, onboarded: true, createdAt: Date.now() - 9e8, activeGoalId: 'g', goals: [{ id: 'g', name: 'Old trip', targetAmount: 1000, savedAmount: 300, createdAt: Date.now() - 9e8 }], transactions: [{ id: 'a', goalId: 'g', type: 'deposit', amount: 300, addedToGoal: true, timestamp: Date.now() - 8e8, date: new Date(Date.now() - 8e8).toISOString().slice(0, 10) }], expeditions: {}, companion: { id: 'reed' }, camp: { tier: 2 }, settings: { currency: 'INR' } };
  const p = await app.page({ raw: ['timberline.v6.state', JSON.stringify(v6)] });
  await p.waitForSelector('text=Your monthly spending'); await p.fill('#ba', '900'); await p.click('#a'); await p.click('#a');
  await p.waitForSelector('text=Walk to the light'); assert.match(await p.textContent('#goalbar'), /Old trip.*300/s); assert.deepEqual(p.problems, []);
});
test('someone who knew the last version is told once what changed', async () => {
  const p = await app.page({ seed: seeded }); await p.evaluate(() => { const o = JSON.parse(localStorage['timberline.v7']); for (const k of ['story', 'checks', 'silas']) delete o[k]; delete o.seen.six; o.checkins[o.startDay] = 1; o.errands = 3; localStorage['timberline.v7'] = JSON.stringify(o); });
  await p.reload(); await p.waitForSelector("text=What's new"); await p.click('#bg'); await p.waitForSelector('#next'); const S = await p.evaluate(() => JSON.parse(localStorage['timberline.v7'])); assert.equal(S.story.n, 2); assert.equal(S.trees.length, 8);
  await p.reload(); await p.waitForSelector('#next'); assert.equal(await p.locator('dialog').count(), 0); assert.deepEqual(p.problems, []);
});
test('unreadable data asks before replacing anything', async () => {
  const p = await app.page({ raw: ['timberline.v7', '{broken'] });
  await p.waitForSelector("text=Your saved data can't be read"); await p.keyboard.press('Escape'); assert.ok(await p.isVisible('text=Import a backup'));
  assert.equal(await p.evaluate(() => localStorage['timberline.v7']), '{broken'); await p.click('#bs'); await p.waitForSelector('text=Start');
});
