// Pip in the real app with the real model behind it. Needs the terminal engine (tools/ai/host.cpp) and the model file:
// PIP_ENGINE=/path/pip-host PIP_MODEL=/path/model.gguf node --test tests/ai/
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { openHost } from '../../tools/ai/host.mjs';
import { start } from '../e2e/server.mjs';
let app, h; before(async () => { app = await start(); h = openHost(process.env.PIP_ENGINE, process.env.PIP_MODEL); await h.up; }); after(async () => { h.close(); await app.stop(); });
async function open(query = '') {
  const p = await app.page({ home: true, query, init: `window.TimberlinePip={state:{state:'ready',name:'Qwen3.5 0.8B',licence:'Apache-2.0',think:true},run:o=>pipRun(o)}` }); await p.exposeFunction('pipRun', o => h.run(o)); await p.waitForFunction(() => window.tl?.booted);
  await p.evaluate(async () => { const { forTheme } = await import('./js/engine/blueprint.js'), T = tl; T.do('settings', { currency: 'INR', budget: 3000000 }); const g = T.do('createGoal', { name: 'Japan trip', target: 15000000, saved: 4500000, by: `${Number(T.view.today.slice(0, 4)) + 1}-06-20`, world: forTheme('japan', 'Japan trip', 7) }); T.do('record', { kind: 'SPEND', amount: 80000, cat: 'Food' }); T.prefs.ready = true; T.prefs.focus = g.id; T.save(); }); await p.reload(); await p.waitForFunction(() => window.tl?.booted); return p;
}
const ask = async (p, t) => { const n = await p.locator('.pipt .sy:not(.mine)').count(); await p.fill('#ms', t); await p.click('dialog [data-a=send]'); await p.waitForFunction(() => tl.prefs.pip.memory.at(-1)?.who === 'pip'); await p.waitForFunction(() => !document.querySelector('.pipt p.mut')); return p.evaluate(() => tl.prefs.pip.memory.at(-1)); };
test('a question about a goal, then a change that waits for a yes', { timeout: 100000 }, async () => {
  const p = await open(process.env.SHOT ? '' : '&flat'); await p.click('[data-a=pip]'); const a = await ask(p, 'How much more do I need?'); assert.equal(a.tool, 'get_goal_progress'); assert.match(a.text, /30% there, with ₹1,05,000 still to save/);
  const before = await p.evaluate(() => JSON.stringify(tl.view.goals[0].world)), b = await ask(p, 'Can you add a waterfall near the bridge?'); assert.equal(b.edit.object.asset, 'waterfall'); assert.equal(await p.evaluate(() => JSON.stringify(tl.view.goals[0].world)), before, 'nothing changes until it is accepted');
  if (process.env.SHOT) await p.screenshot({ path: '/tmp/pip.png' }); await p.click('[data-e$=":yes"]'); await p.waitForFunction(() => tl.view.goals[0].world.objects.some(o => o.asset === 'waterfall')); assert.equal(await p.evaluate(() => tl.view.entries), 2, 'talking records no money'); assert.deepEqual(p.problems, []);
});
test('a wish becomes a world the model designed', { timeout: 100000 }, async () => {
  const p = await open('&flat'), g = await p.evaluate(async () => { const g = tl.do('createGoal', { name: 'My own bakery', target: 50000000 }); const w = await import('./js/home/worlds.js'); await w.construct({ goal: g.id, wish: 'my own bakery with a cat and a garden' }); return tl.goal(g.id).world; }); assert.equal(g.theme, 'business'); assert.ok(g.wildlife.includes('cat')); assert.ok(g.buildings.length >= 4);
});
