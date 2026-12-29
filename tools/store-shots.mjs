// Retakes the Play Store images from the running app with made-up data: npm run store:shots [name]
// Writes store/screenshots/*.png (1080x1920, captioned) and store/graphics/feature-graphic-1024x500.png.
// "pip" needs the real model (PIP_ENGINE and PIP_MODEL, see docs/AI_MODEL_SETUP.md) and "together" a local server (NET_KEY, see
// docs/MULTIPLAYER_SETUP.md). Both are skipped when those aren't set, never faked.
import { fileURLToPath } from 'node:url';
import { start } from '../tests/e2e/server.mjs';

const OUT = fileURLToPath(new URL('../store/', import.meta.url)), only = process.argv[2], phone = { viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5 };
const CAPS = {
  '01-world': ['Your goal is a place', 'Every real saving builds a little more of it.'], '02-worlds': ['Safari, bakery, study abroad', 'Say what you want and it gets its own world.'],
  '03-pip': ['Ask Pip, even offline', 'A small language model that runs on your phone.'], '04-together': ['Save for a trip together', 'Two to eight people build one world.'],
  '05-check': ['Check a price before you pay', 'See what it does to your goal.'], '06-review': ['Paste a bank message', 'Nothing is recorded until you say so.'],
  '07-month': ['Know your month', 'What came in, what went out, what is left.'], '08-night': ['Finished goals stay lit', 'Come back to them whenever you like.'],
};
// Runs in the page: three goals, two months of entries.
const sample = async () => {
  const { forTheme } = await import('/js/engine/blueprint.js'), T = tl, day = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10), next = Number(day(0).slice(0, 4)) + 1; T.do('settings', { currency: 'INR', budget: 3500000 });
  const goal = (name, target, saved, theme, by) => T.do('createGoal', { name, target, saved, by, world: forTheme(theme, name, 7) }).id;
  window.ids = { japan: goal('Kyoto in spring', 25000000, 17000000, 'japan', `${next}-10-20`), safari: goal('Kenya safari', 30000000, 27500000, 'savanna', `${next}-08-01`), bali: goal('Bali with Mum', 12000000, 11000000, 'bali', null) }; T.do('record', { kind: 'SAVE', amount: 1000000, goal: ids.bali });
  const cats = ['Food', 'Transit', 'Food', 'Shopping', 'Fun', 'Food', 'Health']; for (let i = 26; i >= 0; i--) T.do('record', { kind: 'SPEND', amount: (28000 + (i * 9700) % 61000), cat: cats[i % 7], day: day(i) }); T.do('record', { kind: 'INCOME', amount: 8500000, day: day(24) });
  T.prefs.ready = true; T.prefs.name = 'Asha'; T.prefs.focus = ids.japan; T.prefs.quality = 'high'; T.save(); return ids;
};
const app = await start();
async function open(extra = {}, who = sample) { const p = await app.page({ home: true, view: phone, ...extra }); p.setDefaultTimeout(25000); if (extra.expose) for (const [k, f] of Object.entries(extra.expose)) await p.exposeFunction(k, f); p.ids = await p.evaluate(who); await p.reload(); await p.waitForFunction(() => window.tl?.booted); return p; }
const look = async (p, id, style = 0, n = 40) => { await p.evaluate(([id, s, n]) => { tl.go('goal', id); if (s) tl.world.light(s); tl.world.step(n); }, [id, style, n]); await p.waitForTimeout(500); };
const snap = async (p, n) => {
  await p.evaluate(() => { document.querySelectorAll('.toast').forEach(t => t.remove()); document.activeElement?.blur(); }); await p.waitForTimeout(600); const img = (await p.screenshot()).toString('base64'), f = await p.context().newPage(); await f.goto(p.url().replace(/index.*/, 'css/home.css')); await f.setContent('<link rel="stylesheet" href="/css/home.css"><body></body>'); await f.waitForTimeout(200);
  await f.evaluate(([img, a, b]) => { document.body.innerHTML = `<div style="position:fixed;inset:0;z-index:99;background:#17302b;color:#fffdf6;font-family:Barlow;text-align:center;overflow:hidden"><h1 style="font-size:31px;line-height:1.1;margin:34px 18px 8px;color:inherit">${a}</h1><p style="font-size:18px;margin:0;color:#c9d6cf">${b}</p><img style="display:block;width:356px;margin:26px auto 0;border-radius:30px;border:6px solid #0d1f1b" src="data:image/png;base64,${img}"></div>`; return Promise.all([document.fonts.load('700 31px Barlow'), document.fonts.load('400 18px Barlow'), document.querySelector('img').decode()]).then(() => 1); }, [img, ...CAPS[n]]);
  await f.waitForTimeout(200); await f.screenshot({ path: `${OUT}screenshots/${n}.png` }); await f.close(); console.log(n);
};
const jobs = {
  async worlds() { const p = await open(); await look(p, p.ids.japan); await snap(p, '01-world'); await look(p, p.ids.safari); await snap(p, '02-worlds'); await look(p, p.ids.bali, 'moonlit'); await snap(p, '08-night'); },
  async sheets() {
    const p = await open(); await look(p, p.ids.japan, 0, 5); await p.evaluate(() => import('/js/home/money.js').then(m => m.checkSheet('Sony headphones M.R.P ₹9,999 now ₹4,999. Only 2 left!'))); await p.click('dialog [data-a=ok]').catch(() => {}); await p.waitForFunction(() => /Words doing the selling/.test(document.body.innerText)); await snap(p, '05-check'); await p.keyboard.press('Escape');
    await p.evaluate(async () => { tl.do('ingest', { text: 'Rs 1,250.00 debited from a/c XX1234 to VPA greenmart@okaxis on 28-12-26. UPI Ref 632187654321. Not you? Call 1800111222', source: 'PASTE' }); (await import('/js/home/money.js')).reviewSheet(); }); await snap(p, '06-review'); await p.keyboard.press('Escape');
    await p.evaluate(async () => (await import('/js/home/money.js')).monthSheet()); await snap(p, '07-month');
  },
  async pip() {
    if (!process.env.PIP_ENGINE) return console.log('03-pip skipped: no model'); const { openHost } = await import('./ai/host.mjs'), h = openHost(process.env.PIP_ENGINE, process.env.PIP_MODEL); await h.up;
    const p = await open({ expose: { pipRun: o => h.run(o) }, init: `window.TimberlinePip={state:{state:'ready',name:'Qwen3.5 0.8B',licence:'Apache-2.0',think:true},run:o=>pipRun(o)}` }); await look(p, p.ids.japan, 0, 5); await p.click('[data-a=pip]');
    for (const q of ['How much more do I need?', 'Can you add a waterfall near the bridge?']) { await p.fill('#ms', q); await p.click('dialog [data-a=send]'); await p.waitForFunction(() => tl.prefs.pip.memory.at(-1)?.who === 'pip' && !document.querySelector('.pipt p.mut')); } await snap(p, '03-pip'); h.close();
  },
  async together() {
    if (!process.env.NET_KEY) return console.log('04-together skipped: no server'); const { codeFor } = await import('../tests/backend/mail.mjs'), run = Date.now().toString(36), init = `window.TIMBERLINE_NET=${JSON.stringify({ url: process.env.NET_URL || 'http://127.0.0.1:54321', key: process.env.NET_KEY })}`;
    const join = async name => { const p = await open({ init, keep: true }), email = `${name.toLowerCase()}-${run}@example.com`; await p.evaluate(n => { tl.prefs.name = n; }, name); await p.click('#sides [data-side=together]'); await p.fill('#nm', name); await p.fill('#em', email); await p.fill('#pw', 'correct horse 9'); await p.click('dialog [data-a=go]'); await p.fill('dialog #cd', await codeFor(email)); await p.click('dialog [data-a=go]'); await p.click('dialog [data-a=y]'); console.log(name, 'in'); return p; };
    const a = await join('Asha'), b = await join('Ben'), id = await a.evaluate(async () => { const { forTheme } = await import('/js/engine/blueprint.js'); return tl.net.call('create_world', { name: 'Goa in December', destination: 'Goa', blueprint: forTheme('bali', 'Goa', 4), target: 5000000, consent: true }); }), inv = await a.evaluate(id => tl.net.call('create_invitation', { world: id }), id);
    await b.evaluate(s => tl.net.call('join_world', { secret: s, target: 4000000, consent: true }), inv.token); for (const [p, n] of [[a, 3600000], [b, 2400000]]) await p.evaluate(async ([id, n]) => { await tl.net.refresh(); await tl.go('shared', id); await tl.net.call('contribute', { world: id, items: [{ id: crypto.randomUUID(), amount: n, day: tl.view.today }] }); await tl.net.refresh(); }, [id, n]);
    for (const p of [a, b]) await p.waitForFunction(() => tl.net.here.length === 1); await b.evaluate(() => { tl.world.setMode('walk'); tl.world.stick(0, -1); tl.world.step(20, 0.05); tl.world.stick(0, 0); }); await a.evaluate(() => { tl.world.step(40); }); await a.waitForTimeout(1500); await snap(a, '04-together');
  },
  async feature() {
    const p = await open({ view: { viewport: { width: 1024, height: 500 }, deviceScaleFactor: 1 } }); await look(p, p.ids.japan); await p.addStyleTag({ content: 'body>*:not(.fg):not(#world):not(#view){}.fg{position:fixed;inset:0;padding:120px 56px;background:linear-gradient(90deg,#17302b,#17302b 21%,#17302bb0 38%,#17302b00 60%);z-index:99;color:#fffdf6;font:700 66px/1 Barlow}.fg p{font:600 25px/1.3 Barlow;margin:14px 0 0;max-width:350px;color:inherit}' });
    await p.evaluate(() => { const cv = document.querySelector('canvas'), d = document.createElement('div'); d.className = 'fg'; d.innerHTML = 'Timberline<p>Save for something real and watch the place you want take shape.</p>'; document.body.append(d); let e = cv; for (; e !== document.body; e = e.parentElement) for (const s of e.parentElement.children) if (s !== e && s !== d && !['STYLE', 'SCRIPT', 'LINK'].includes(s.tagName)) s.style.visibility = 'hidden'; Object.assign(cv.style, { position: 'fixed', left: '200px', top: 0 }); tl.world.step(2); }); await p.waitForTimeout(500); await p.screenshot({ path: `${OUT}graphics/feature-graphic-1024x500.png` }); console.log('feature');
  },
};
for (const k of only ? [only] : Object.keys(jobs)) await jobs[k]();
await app.stop();
