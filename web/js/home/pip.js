// Talking with Pip. The model decides what was asked, the app works it out, and the person accepts anything that changes something.

import { app, fmt } from './state.js';
import { $, attempt, closeSheet, err, esc, icon, item, on, pipFace, radio, sheet, toast, toggle, chips } from './kit.js';
import { createBrain } from '../ai/brain.js';
import { host, modelState } from '../ai/host.js';
import { useTool } from '../ai/tools.js';
import { applyEdit } from '../engine/blueprint.js';
import * as money from './money.js';
import { shareText } from '../native.js';

let state = { state: 'none' }, busy = false; const group = { talk: [], see: { progress: true, chat: false } }; // talks about a shared world are kept apart, and only until the app closes
const WHY = { none: 'This version of Timberline doesn\'t include Pip\'s language model, so Pip can\'t chat. The sums below still work.', small: 'This phone has too little memory for Pip\'s language model, so Pip can\'t chat here. The sums below still work.', broken: 'Pip\'s language model didn\'t open. Closing and opening Timberline may fix it. The sums below still work.' };
const canThink = () => state.state === 'cold' || state.state === 'ready';
export async function start() { state = modelState(); if (canThink()) app.brain = createBrain(host, { think: state.think !== false, info: { name: state.name, licence: state.licence } }); }

const together = () => app.prefs.side === 'together' && !!app.net?.world;
// Whole units read better in a sentence. The exact figures stay on the screens they come from.
const round = m => fmt(Math.round(m / 100) * 100);
function context() {
  const id = app.prefs.focus, isle = app.isleInfo(id), here = { run: (c, a) => app.core.run(c, a), view: app.view, fmt: round, bp: id === 'inside' ? null : isle?.bp, place: id === 'home' ? 'at home' : `in ${isle?.name || 'this world'}` };
  if (!together()) return { ...here, focus: app.goal(id) || app.focusGoal, personal: app.prefs.pip.personal, before: app.prefs.pip.memory.slice(-4) };
  // In a shared world Pip gets nothing from the person's own records, and only what they switched on from the group.
  const w = app.net.world, S = group.see, shown = w.members.filter(m => m.percent != null); return { view: null, run: null, fmt: round, focus: null, bp: isle?.bp, place: `in ${w.name}`, personal: false, group: { name: w.name, members: w.members.length, readiness: w.readiness, ...(S.progress ? { shown: shown.map(m => ({ name: m.name, percent: Math.floor(m.percent) })), hidden: w.members.length - shown.length, lastWeek: app.lastWeek(w) } : {}) }, before: [...(S.chat ? w.messages.filter(m => !m.hidden).slice(-4).map(m => ({ who: 'them', text: `${w.members.find(x => x.id === m.by)?.name || 'Someone'}: ${m.text}` })) : []), ...group.talk.slice(-4)] };
}
const list = () => (together() ? group.talk : app.prefs.pip.memory);
function keep(m) { const l = list(); l.push(m); if (l.length > 40) l.splice(0, l.length - 40); if (!together()) app.save(); return m; }

const ROWS = m => (m.rows?.length ? `<dl class="facts">${m.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : '');
function bubble(m, i) {
  if (m.who === 'you') return `<div class="sy mine"><p>${esc(m.text)}</p></div>`;
  return `<div class="sy"><p>${esc(m.text)}</p>${ROWS(m)}${m.general ? '<small>From Pip\'s general knowledge, which can be wrong or out of date.</small>' : ''}<div class="ln">${m.edit ? (m.done ? `<small>${esc(m.done)}</small>` : `<button class="btn alt" data-e="${i}:see">See it</button><button class="btn" data-e="${i}:yes">${together() ? 'Suggest it' : 'Build it'}</button>`) : m.action ? `<button class="btn alt" data-g="${i}">${esc(m.action.label)}</button>` : ''}<button class="tiny" data-r="${i}" aria-label="Report this answer">${icon('flag')}</button></div></div>`;
}
const START = () => (together() ? ['How are we doing?', 'Add a campfire near the river', 'Ideas for our first day'] : app.prefs.pip.personal ? ['How much more do I need?', 'Where does my money go?', 'Add a waterfall'] : ['Add a waterfall', 'What should I pack for a trek?']);
export function open(ask = '') {
  const w = app.world; if (w && w.mode !== 'walk') w.pip.set('wave', 1.5); if (!canThink()) return sums(); app.brain.warm?.(undefined).catch(() => {}); const two = together(), mem = list();
  sheet('Pip', `<div class="pipt" id="tk"></div><div class="rail" id="st">${START().map(t => `<button data-q="${esc(t)}">${esc(t)}</button>`).join('')}</div>${two ? `<details class="see"><summary>What Pip can see here</summary>${toggle('progress', 'Progress people share', group.see.progress)}${toggle('chat', 'The last few messages', group.see.chat)}<p class="mut sm">Your own goals and spending are never used in a shared world.</p></details>` : ''}${err}<div class="wish pipin"><textarea id="ms" rows="1" maxlength="400" aria-label="Ask Pip" placeholder="Ask Pip"></textarea><button class="fab" data-a="send" aria-label="Send">${icon('go')}</button></div><p class="mut sm">Pip runs on this phone and can be wrong. Figures come from your records.</p>`, r => {
    const draw = now => { const t = $('#tk', r); if (!t) return; t.innerHTML = (mem.length ? mem.map(bubble).join('') : `<div class="sy"><p>${two ? 'Ask me about this world, or tell me what to change in it.' : 'Hello. Ask me about a goal, a price or your month, or tell me what to build.'}</p></div>`) + (now ? `<div class="sy"><p class="mut">${now}</p></div>` : ''); r.scrollTop = 1e6; $('[data-a=send]', r).innerHTML = icon(busy ? 'close' : 'go'); $('[data-a=send]', r)?.setAttribute('aria-label', busy ? 'Stop' : 'Send'); };
    const send = async t => {
      if (busy) { app.brain.cancel(); return; } t = t.trim(); if (!t) return; busy = true; $('#ms', r).value = ''; const ctx = context(); keep({ who: 'you', text: t }); w?.pip.set('think', 30); w?.rest(true); draw(state.state === 'cold' ? 'Waking up. The first answer takes a little longer.' : 'Reading that');
      try { const a = await app.brain.reply(t, ctx, { onStage: s => draw({ reading: 'Reading that', sums: 'Working it out', drawing: 'Looking at the island', writing: 'Finding the words' }[s]) }); state = modelState(); keep({ who: 'pip', text: a.plain, rows: a.rows, action: a.action, edit: a.edit, title: a.title, isle: app.prefs.focus, general: a.general, by: a.by, tool: a.tool }); w?.pip.set('happy', 2); if (a.now && a.action) { busy = false; w?.rest(false); draw(); setTimeout(() => go(a.action), 900); return; } }
      catch (e) { if (e.code !== 'stopped') { console.error('pip', e.message); keep({ who: 'pip', text: { long: 'That was too long for me. Try a shorter one.', memory: 'There wasn\'t enough memory for that. Close another app and try again.' }[e.code] || 'Something went wrong while I was thinking. Try again.' }); } else keep({ who: 'pip', text: 'Stopped.' }); w?.pip.set('idle', 1); }
      busy = false; w?.rest(false); draw();
    };
    draw(); on(r, { send: () => send($('#ms', r).value) }); $('#ms', r).addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(e.target.value); } }); r.addEventListener('change', e => { const k = e.target.dataset.t; if (k in group.see) group.see[k] = e.target.checked; });
    r.addEventListener('click', e => { const b = e.target.closest('[data-q],[data-e],[data-g],[data-r]'); if (!b) return; if (b.dataset.q) return send(b.dataset.q); if (b.dataset.g) return go(mem[b.dataset.g].action); if (b.dataset.r) return report(mem, Number(b.dataset.r)); const [i, k] = b.dataset.e.split(':'); k === 'see' ? see(mem[i]) : build(mem[i]).then(() => draw()); });
    if (ask) send(ask);
  }, { onClose: () => { if (busy) app.brain.cancel(); w?.rest(false); w?.pip.set('idle', 1); } });
}
/* ---------- what an answer can lead to: always a screen where the person decides ---------- */
const GO = { wish: a => app.go('wish', { text: a || '' }), goal: id => { closeSheet(); app.go('goal', id); money.goalSheet(id); }, month: () => money.monthSheet(), budget: () => money.budgetSheet(), log: () => money.entrySheet('SPEND'), wants: () => money.wantsSheet(), review: () => money.reviewSheet(), read: () => money.readSheet(), group: () => app.go('group'), think: a => money.checkSheet(`${a.name} ${a.amount / 100}`) };
function go(a) { if (a.go === 'wish') closeSheet(); GO[a.go]?.(a.arg); }
async function build(m) {
  const isle = app.isleInfo(m.isle); if (!isle) return; const out = applyEdit(isle.bp, m.edit); if (out.error) { m.done = out.error; return; }
  if (isle.zone === 'together') { const s = await app.go('propose', { id: m.isle, edit: m.edit, text: m.title }); m.done = s ? 'Suggested to the group.' : 'Not sent.'; return; }
  app.setWorld(m.isle, out.blueprint); m.done = 'Built. Arrange can move it or take it away.'; app.save(); if (m.edit.op === 'light') app.world?.light(m.edit.style); app.world?.pip.set('celebrate', 3);
}
function see(m) {
  const w = app.world, isle = app.isleInfo(m.isle); if (!w || !isle) return toast('The 3D view is off'); const out = applyEdit(isle.bp, m.edit); if (out.error) return toast(out.error); closeSheet(); w.sync(app.isles().map(i => (i.id === m.isle ? { ...i, bp: out.blueprint } : i))); if (m.edit.op === 'light') w.light(m.edit.style); w.setMode('orbit'); w.view('wide');
  const back = () => { w.sync(app.isles()); w.light(isle.bp.lighting.style); import('./worlds.js').then(x => x.clear()); app.draw(); }; import('./worlds.js').then(x => x.scene(`<div class="hd"><button class="rb" data-a="x" aria-label="Back">${icon('back')}</button><h2>A preview</h2></div><div class="pan"><p class="lead">${esc(m.title)}</p><div class="btns"><button class="btn alt" data-a="x">Not now</button><button class="btn" data-a="ok">${isle.zone === 'together' ? 'Suggest it' : 'Build it'}</button></div></div>`, r => on(r, { x: () => { back(); open(); }, ok: async () => { back(); await build(m); app.draw(); open(); } })));
}
function report(mem, i) {
  const m = mem[i], q = [...mem].slice(0, i).reverse().find(x => x.who === 'you'); sheet('Report this answer', `<div class="note">${esc(m.text)}</div>${chips('why', [['wrong', 'It\'s wrong'], ['harmful', 'Harmful or rude'], ['odd', 'Makes no sense']], 'wrong')}<p class="mut">${app.net?.user ? 'Sending shares this one answer and your question with the people who run Timberline. Nothing else goes with it.' : 'This opens your phone\'s share screen with this one answer and your question, so you choose where it goes.'}</p>${err}<div class="btns"><button class="btn alt" data-a="hide">Just hide it</button><button class="btn" data-a="ok">Send report</button></div>`, r => { const hide = () => { mem.splice(i, 1); app.save(); }; on(r, { hide: () => { hide(); open(); }, ok: () => attempt(r, async () => { const why = radio(r, 'why'), text = `Pip (${state.name || 'model'}), ${why}. Question: ${q?.text || ''} Answer: ${m.text}`; if (app.net?.user) await app.net.call('report', { kind: 'ai', reason: text.slice(0, 500) }); else await shareText(text); hide(); toast('Thank you. It\'s hidden now'); open(); }) }); });
}
/* ---------- without the model: the same sums, as buttons, and no pretending ---------- */
function sums() {
  const ctx = context(), T = together() ? [['get_expedition_progress', 'people', 'How the group is doing']] : [['get_goal_progress', 'flag', 'How far along a goal is'], ['calculate_required_savings', 'down', 'What to save each week'], ['get_category_breakdown', 'swap', 'Where the money goes'], ['get_spending_summary', 'money', 'This month so far']];
  sheet('Pip', `<div class="pipcard">${pipFace}<p>${WHY[state.state] || WHY.none}</p></div><div>${T.map(([k, i, l]) => item(k, i, l)).join('')}${together() ? '' : item('buy', 'tag', 'What a purchase would mean')}</div><div id="ans"></div>`, r => on(r, { buy: () => money.checkSheet(), ...Object.fromEntries(T.map(([k, , l]) => [k, () => { const a = useTool(k, l, ctx); $('#ans', r).innerHTML = `<div class="note"><b>${esc(l)}</b><br>${esc(a.plain)}${ROWS(a)}</div>`; $('#ans', r).scrollIntoView({ block: 'nearest' }); }])) }));
}
