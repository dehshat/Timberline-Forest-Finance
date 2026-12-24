import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { start, walkUntil } from './server.mjs';
let app; before(async () => { app = await start(); }); after(() => app?.stop());

test('first run: setup, then a tour that cannot be skipped and resumes after a restart', async () => {
  const p = await app.page();
  await p.click('text=Set my goal'); await p.click('#a'); assert.match(await p.textContent('#ge'), /name/);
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
  await p.waitForSelector('text=Four beacons'); await p.click('#tb'); await p.waitForSelector('text=Three places to wander'); await p.click('#tb'); await p.waitForSelector("text=A day's work"); await p.click('text=Start');
  await p.waitForSelector('#tabs'); const S = await p.evaluate(() => JSON.parse(localStorage['timberline.v7']));
  assert.equal(S.tour, -1); assert.equal(S.trees.length, 1); assert.equal(S.companion, 'pika'); assert.equal(S.currency, 'USD');
  await p.reload(); await p.waitForSelector('.steps'); assert.equal(await p.locator('.tourcard').count(), 0);
  assert.deepEqual(p.problems, []);
});
test('a v6 save is carried over and only asks for what is missing', async () => {
  const v6 = { version: 6, onboarded: true, createdAt: Date.now() - 9e8, activeGoalId: 'g', goals: [{ id: 'g', name: 'Old trip', targetAmount: 1000, savedAmount: 300, createdAt: Date.now() - 9e8 }], transactions: [{ id: 'a', goalId: 'g', type: 'deposit', amount: 300, addedToGoal: true, timestamp: Date.now() - 8e8, date: new Date(Date.now() - 8e8).toISOString().slice(0, 10) }], expeditions: {}, companion: { id: 'reed' }, camp: { tier: 2 }, settings: { currency: 'INR' } };
  const p = await app.page({ raw: ['timberline.v6.state', JSON.stringify(v6)] });
  await p.waitForSelector('text=Your monthly spending'); await p.fill('#ba', '900'); await p.click('#a'); await p.click('#a');
  await p.waitForSelector('text=Walk to the light'); assert.match(await p.textContent('#goalbar'), /Old trip.*300/s); assert.deepEqual(p.problems, []);
});
test('unreadable data asks before replacing anything', async () => {
  const p = await app.page({ raw: ['timberline.v7', '{broken'] });
  await p.waitForSelector("text=Your saved data can't be read"); await p.keyboard.press('Escape'); assert.ok(await p.isVisible('text=Import a backup'));
  assert.equal(await p.evaluate(() => localStorage['timberline.v7']), '{broken'); await p.click('#bs'); await p.waitForSelector('text=Set my goal');
});
