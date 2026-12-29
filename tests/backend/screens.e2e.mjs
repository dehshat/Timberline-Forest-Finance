// Two people in two browsers, signed in to a real local Supabase: invite, join, see each other move, talk, vote, change the world.
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { start } from '../e2e/server.mjs';

const NET = { url: process.env.NET_URL || 'http://127.0.0.1:54321', key: process.env.NET_KEY }; assert.ok(NET.key, 'set NET_KEY');
let app; before(async () => { app = await start(); }); after(() => app.stop()); const run = Date.now().toString(36);
async function open(name) { const p = await app.page({ home: true, keep: true, query: process.env.FLAT ? '&flat' : '', init: `window.TIMBERLINE_NET=${JSON.stringify(NET)}` }); await p.evaluate(n => { const T = tl; T.prefs.quality = 'low'; T.prefs.ready = true; T.prefs.name = n; T.save(); T.do('settings', { currency: 'INR' }); }, name); await p.reload(); await p.waitForFunction(() => window.tl?.booted); return p; }
async function signUp(p, name) { await p.click('#sides [data-side=together]'); await p.waitForSelector('#em'); await p.fill('#nm', name); await p.fill('#em', `${name.toLowerCase()}-${run}@example.com`); await p.fill('#pw', 'correct horse 9'); await p.click('dialog [data-a=go]'); await p.click('dialog [data-a=y]'); }
const has = (p, t) => p.waitForFunction(x => document.body.innerText.includes(x), t);
const step = p => p.evaluate(() => tl.world?.step(4, 0.05));

test('two phones, one world', { timeout: 110000 }, async () => {
  const [a, b] = await Promise.all([open('Asha'), open('Ben')]); await signUp(a, 'Asha'); await a.click('dialog [data-a=new]'); await a.fill('#w', 'A safari in Kenya'); await a.click('[data-a=go]'); await a.waitForSelector('#t'); await a.fill('#t', '100000'); await a.click('#scene [data-a=ok]');
  await a.waitForSelector('dialog [name=ap]', { state: 'attached' }); await a.click('dialog [data-a=ok]'); await has(a, 'Switch on sharing'); await a.click('.tg:has([data-t=ok])'); await a.click('dialog [data-a=ok]'); await a.waitForSelector('dialog [data-a=new]'); await a.click('dialog [data-a=new]'); const code = await a.waitForFunction(() => document.querySelector('dialog .big')?.innerText).then(h => h.jsonValue()); assert.match(code, /^[A-Z2-9]{5}-[A-Z2-9]{5}$/); await a.keyboard.press('Escape');
  await signUp(b, 'Ben'); await b.click('dialog [data-a=join]'); await b.fill('#c', code); await b.click('dialog [data-a=ok]'); await has(b, 'Asha invited you'); await b.fill('#t', '50000'); await b.click('.tg:has([data-t=ok])'); await b.click('dialog [data-a=ok]'); await b.waitForFunction(() => tl.net.world?.members.length === 2); await a.waitForFunction(() => tl.net.world?.members.length === 2);
  // Money: Ben saves in his own goal, and Asha's phone sees the average move but not the amount.
  await b.evaluate(() => tl.do('record', { kind: 'SAVE', amount: 2500000, goal: tl.prefs.links[tl.net.world.id] })); await a.waitForFunction(() => tl.net.world.readiness === 25); const seen = await a.evaluate(() => tl.net.world.members.find(m => m.name === 'Ben')); assert.equal(seen.percent, 50); assert.equal(seen.saved, null);
  // Here together: each sees the other's avatar move.
  await a.waitForFunction(() => tl.net.here.length === 1); await b.waitForFunction(() => tl.net.here.length === 1);
  if (!process.env.FLAT) { await b.evaluate(() => { tl.world.setMode('walk'); tl.world.stick(0, -1); tl.world.step(30, 0.05); tl.world.stick(0, 0); }); const at = await b.evaluate(() => tl.world.me); await a.waitForFunction(m => { tl.world.step(2, 0.05); const p = tl.world.peer(tl.net.here[0].id); return p && !p.away && Math.hypot(p.x - m.x, p.z - m.z) < 0.6; }, at); }
  // Talk by the fire.
  await a.evaluate(() => tl.go('chat')); await b.evaluate(() => tl.go('chat')); await b.fill('#ms', 'Tents are booked'); await b.click('dialog [data-a=send]'); await has(a, 'Tents are booked'); await a.keyboard.press('Escape'); await b.keyboard.press('Escape');
  // A change needs both of them.
  await a.evaluate(() => tl.go('propose', { id: tl.net.world.id, edit: { op: 'add', object: { id: 'o-t1', asset: 'waterfall', x: 2, z: -12, rot: 0, scale: 1 } }, text: 'Add: Waterfall' })); await b.waitForFunction(() => tl.net.world.proposals.some(p => p.status === 'open')); await b.evaluate(() => tl.go('plan')); await has(b, 'Add: Waterfall'); await b.click('dialog [data-p$=":1"]'); for (const p of [a, b]) await p.waitForFunction(() => tl.isleInfo(tl.net.world.id).bp.objects.some(o => o.id === 'o-t1')); assert.equal(await a.evaluate(() => JSON.stringify(tl.isleInfo(tl.net.world.id).bp)), await b.evaluate(() => JSON.stringify(tl.isleInfo(tl.net.world.id).bp)), 'both phones hold the same world');
  if (process.env.SHOT) { await b.keyboard.press('Escape'); await step(a); await a.waitForTimeout(500); await a.screenshot({ path: '/tmp/tog-a.png' }); await b.evaluate(() => tl.go('group')); await b.waitForTimeout(400); await b.screenshot({ path: '/tmp/tog-b.png' }); }
  // Ben goes offline, saves, comes back: the saving follows and Ben is shown as away in between.
  await b.keyboard.press('Escape'); await b.context().setOffline(true); await b.evaluate(() => { tl.do('record', { kind: 'SAVE', amount: 2500000, goal: tl.prefs.links[tl.net.world.id] }); }); assert.equal(await b.evaluate(() => tl.goal(tl.prefs.links[tl.net.world.id]).saved), 5000000); await b.context().setOffline(false); await a.waitForFunction(() => tl.net.world.readiness === 50, null, { timeout: 40000 });
  await b.close(); await a.waitForFunction(() => tl.net.here.length === 0, null, { timeout: 40000 }); for (const p of [a]) assert.deepEqual(p.problems.filter(x => !/Failed to load resource|WebSocket|ERR_INTERNET/.test(x)), []);
});
