// Bottom sheets: logging, goals, the wait list, wildlife, settings.

import { app } from './app.js';
import { $, $$, icon, sheet, closeSheet, toast } from './ui.js';
import { CATS, COMPANIONS, CURRENCY, GOAL_IDEAS, SPECIES, WAITS } from './rules.js';
import { activeGoal, fmt, goalPlan, savedFor } from './money.js';
import { addEntry, addWant, backup, erase, newGoal, restore } from './store.js';
import { afterLog, checkin } from './voice.js';
import { resident } from './game.js';
import { PULLS } from './wide.js';
import { guessCat } from './parse.js';
import { appVersion, canRemind, openTextFile, saveTextFile, setReminder } from './native.js';
import { handOver, mirrored } from './mirror.js';
import { portraits } from './world/portrait.js';
import { configure, play } from './sound.js';
import { addDays, cap1, dayOf, daysBetween, esc, isDay, longDay, round2 } from './util.js';

const MAX = 1e9;
const amount = v => { const n = round2(Number(String(v).replace(/[,\s]/g, ''))); return n > 0 && n < MAX ? n : 0; };
const amtField = (id, v, label) => `<label class="lab" for="${id}">${label}</label><div class="amt"><span class="n">${CURRENCY[app.S.currency].sym}</span><input id="${id}" inputmode="decimal" autocomplete="off" maxlength="12" placeholder="0" value="${v || ''}"></div>`;
const chips = (o, sel, k) => `<div class="chips" data-chips="${k}">${o.map(([v, l, x = '']) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === sel}">${x}${esc(l)}</button>`).join('')}</div>`;
const pickChip = (d, k, f) => d.addEventListener('click', e => { const b = e.target.closest(`[data-chips="${k}"] button`); if (!b) return; $$(`[data-chips="${k}"] button`, d).forEach(x => x.setAttribute('aria-pressed', x === b)); f(b.dataset.v); });

/* ---------- log and edit ---------- */
export function logSheet({ type = 'spend', edit = null, preset = {} } = {}) {
  if (handOver(edit ? 'history' : type === 'save' ? 'save' : 'log')) return;
  const S = app.S, today = dayOf(), g = activeGoal(S), c = S.currency;
  const st = { type: edit?.type || type, cat: edit?.cat || preset.cat || 'Food', touched: !!(edit || preset.cat), day: edit?.day || today };
  let draftA = edit?.amount || preset.amount || '', draftN = edit?.note || preset.note || '';
  sheet(edit ? 'Edit entry' : 'Log', '<div id="lb"></div>', d => {
    const b = $('#lb', d);
    const draw = () => {
      const save = st.type === 'save', goal = edit?.goalId ? S.goals.find(x => x.id === edit.goalId) : g;
      b.innerHTML = `${edit ? '' : `<div class="seg"><button data-t="spend" aria-pressed="${!save}">Spent</button><button data-t="save" aria-pressed="${save}">Saved</button></div>`}
        ${amtField('la', draftA, save ? `Saved for ${esc(goal?.name || 'your goal')}` : 'How much?')}
        ${save && !edit ? `<div class="chips" style="margin-top:12px">${CURRENCY[c].quick.map(q => `<button data-q="${q}">${fmt(q, c)}</button>`).join('')}</div><p class="note">Move the money in your bank or savings account as well. Timberline only keeps the record.</p>` : ''}
        ${save ? '' : `<div class="f"><span class="lab">Category</span>${chips(Object.keys(CATS).map(k => [k, k, `<i class="dotc" style="background:${CATS[k].color}"></i>`]), st.cat, 'cat')}</div>`}
        <div class="f"><label for="ln">Note (optional)</label><input class="in" id="ln" maxlength="40" autocomplete="off" value="${esc(draftN)}" placeholder="${save ? 'Salary day' : 'Coffee, bus fare'}"></div>
        <div class="f"><span class="lab">Day</span><div class="btns">${chips([[today, 'Today'], [addDays(today, -1), 'Yesterday']], st.day, 'day')}<input class="in" style="flex:1;min-width:0" type="date" id="ld" max="${today}" value="${st.day}" aria-label="Pick a date"></div></div>
        <p class="err" id="le" role="alert"></p>
        <button class="btn" id="lgo">${edit ? 'Save changes' : save ? 'Log saving' : 'Log spending'}</button>
        ${edit ? '<button class="btn warn" id="ldel">Delete entry</button>' : save || S.checkins[today] || S.entries.some(e => e.day === today) ? '' : '<button class="btn alt" id="lnone" style="margin-top:10px">Nothing spent today</button>'}`;
      $('#la', d).oninput = e => { draftA = e.target.value; };
      $('#ln', d).oninput = e => { draftN = e.target.value; if (st.type === 'spend' && !st.touched) { const k = guessCat(draftN); if (k !== 'Other') { st.cat = k; $$('[data-chips=cat] button', d).forEach(x => x.setAttribute('aria-pressed', x.dataset.v === k)); } } };
      $('#ld', d).onchange = e => { if (isDay(e.target.value) && e.target.value <= today) { st.day = e.target.value; $$('[data-chips=day] button', d).forEach(x => x.setAttribute('aria-pressed', x.dataset.v === st.day)); } };
      $$('[data-t]', d).forEach(x => { x.onclick = () => { st.type = x.dataset.t; draw(); $('#la', d).focus(); }; });
      $$('[data-q]', d).forEach(x => { x.onclick = () => { draftA = x.dataset.q; $('#la', d).value = draftA; }; });
      $('#lgo', d).onclick = submit;
      if ($('#lnone', d)) $('#lnone', d).onclick = () => { S.checkins[today] = 1; closeSheet(); play('log'); app.commit(); app.say(checkin()); app.logged?.(); };
      if ($('#ldel', d)) $('#ldel', d).onclick = () => { const i = S.entries.indexOf(edit); S.entries.splice(i, 1); closeSheet(); app.commit(); toast('Entry deleted.', () => { S.entries.splice(i, 0, edit); app.commit(); }); };
    };
    const submit = () => {
      const a = amount($('#la', d).value);
      if (!a) { $('#le', d).textContent = 'Enter an amount above zero.'; $('#la', d).focus(); return; }
      if (st.type === 'save' && !edit && !g) { $('#le', d).textContent = 'Set a goal first, on the Goals tab.'; return; }
      let e = edit;
      if (edit) Object.assign(edit, { amount: a, note: draftN.trim().slice(0, 40), day: st.day, ...(edit.type === 'spend' ? { cat: st.cat } : {}) });
      else e = addEntry(S, { type: st.type, amount: a, cat: st.cat, note: cap1(draftN.trim()), day: st.day });
      closeSheet(); play(st.type === 'save' ? 'save' : 'log'); app.commit();
      if (edit) toast('Changes saved.'); else { app.say(afterLog(S, e)); if (app.tab !== 'valley') toast(st.type === 'save' ? 'Saving logged.' : 'Spending logged.'); app.logged?.(); }
    };
    d.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); submit(); } });
    pickChip(d, 'cat', v => { st.cat = v; st.touched = true; }); pickChip(d, 'day', v => { st.day = v; $('#ld', d).value = v; });
    draw(); $('#la', d).focus();
  });
}

/* ---------- goals ---------- */
// The goal form is shared by first run and the goal sheet. read() returns the values, or null after showing an error.
export function goalForm(root, g, cur) {
  const C = CURRENCY[cur], t0 = dayOf();
  let idea = GOAL_IDEAS[0];
  root.innerHTML = `${g ? '' : `<div class="chips">${GOAL_IDEAS.map((x, i) => `<button type="button" data-i="${i}">${icon(x.icon)}${x.name}</button>`).join('')}</div>`}
    <div class="f"><label for="gn">What are you saving for?</label><input class="in" id="gn" maxlength="32" autocomplete="off" value="${esc(g?.name || '')}" placeholder="Emergency fund"></div>
    <div class="btns"><div class="f" style="flex:1;min-width:0"><label for="gt">Target (${C.sym})</label><input class="in n" id="gt" inputmode="decimal" maxlength="12" autocomplete="off" value="${g?.target || ''}" placeholder="${C.goal}"></div>
    <div class="f" style="flex:1;min-width:0"><label for="gb">Saved so far (${C.sym})</label><input class="in n" id="gb" inputmode="decimal" maxlength="12" autocomplete="off" value="${g ? savedFor(app.S, g) || '' : ''}" placeholder="0"></div></div>
    <div class="f"><label for="gd">Target date</label><input class="in" id="gd" type="date" min="${addDays(t0, 7)}" value="${g?.by || (g ? '' : addDays(t0, 180))}"></div>
    <p class="note" id="gw" hidden></p><p class="err" id="ge" role="alert"></p>`;
  const v = () => ({ name: $('#gn', root).value.trim(), target: amount($('#gt', root).value), saved: amount($('#gb', root).value), by: isDay($('#gd', root).value) ? $('#gd', root).value : null });
  const calc = () => { const x = v(), w = $('#gw', root), n = x.by ? daysBetween(t0, x.by) : 0; w.hidden = !(x.target > x.saved && n > 0); if (!w.hidden) w.innerHTML = `That's <b class="n">${fmt((x.target - x.saved) / n * Math.min(7, n), cur)}</b> a week until ${longDay(x.by)}.`; };
  root.oninput = calc;
  $$('[data-i]', root).forEach(b => { b.onclick = () => { idea = GOAL_IDEAS[b.dataset.i]; $('#gn', root).value = idea.name; $('#gt', root).value = Math.round(C.goal * idea.k); $('#gd', root).value = addDays(t0, idea.days); $$('[data-i]', root).forEach(x => x.setAttribute('aria-pressed', x === b)); calc(); }; });
  calc();
  return { read() {
    const x = v(), err = !x.name ? 'Give the goal a name.' : !x.target ? 'Enter a target above zero.' : x.saved >= x.target && !g ? 'You already have that much. Set a higher target.' : x.by && x.by <= t0 && x.by !== g?.by ? 'Pick a date after today.' : '';
    $('#ge', root).textContent = err; return err ? null : x;
  } };
}
export function goalSheet(g = null) {
  if (handOver(g ? 'goal/' + g.id : 'wish')) return;
  const S = app.S;
  sheet(g ? 'Edit goal' : 'New goal', `<div id="gf"></div><button class="btn" id="go">${g ? 'Save changes' : 'Set goal'}</button>${g && S.goals.length > 1 ? '<button class="btn warn" id="gx">Delete goal</button>' : ''}`, d => {
    const f = goalForm($('#gf', d), g, S.currency);
    $('#go', d).onclick = () => {
      const x = f.read(); if (!x) return;
      if (g) { g.name = x.name; g.target = x.target; g.by = x.by; g.base = round2((g.base || 0) + x.saved - savedFor(S, g)); }
      else { const n = newGoal({ name: x.name, target: x.target, by: x.by, base: x.saved }); S.goals.push(n); S.goalId = n.id; }
      closeSheet(); app.commit(); toast(g ? 'Goal updated.' : 'Goal set. The beacons are for this one now.');
    };
    if ($('#gx', d)) $('#gx', d).onclick = () => confirmSheet('Delete this goal?', `${esc(g.name)} and its saving entries will be removed. Trees stay.`, 'Delete goal', () => { S.goals = S.goals.filter(x => x !== g); S.entries = S.entries.filter(e => e.goalId !== g.id); if (S.goalId === g.id) S.goalId = S.goals.at(-1).id; app.commit(); toast('Goal deleted.'); });
  });
}
export function confirmSheet(title, text, yes, f) {
  sheet(title, `<p>${text}</p><div class="btns" style="margin-top:20px"><button class="btn alt" data-x>Cancel</button><button class="btn dark" id="cy">${yes}</button></div>`, d => { $('#cy', d).onclick = () => { closeSheet(); f(); }; });
}
export function goalDone(g) {
  const S = app.S, p = goalPlan(S, g), n = Math.max(1, daysBetween(dayOf(g.createdAt), dayOf()));
  sheet('Goal funded', `<img class="campimg" src="${portraits(['beaconLit']).beaconLit}" alt="The summit beacon, lit"><p>${esc(g.name)} is paid for: <b class="n">${fmt(p.saved, S.currency)}</b> in ${n} ${n === 1 ? 'day' : 'days'}. A flag with its colours stands on the summit now.</p><button class="btn" id="gn2" style="margin-top:18px">Set the next goal</button><button class="btn alt" data-x style="margin-top:10px">Later</button>`, d => { $('#gn2', d).onclick = () => goalSheet(); });
}

/* ---------- wait list ---------- */
export function wantSheet() {
  if (handOver('want')) return;
  let days = 3, pull = null;
  sheet('Wait on something', `<p class="mut">Park it here before you buy it. When the wait is over, decide whether you still want it.</p>
    <div class="f"><label for="wn">What is it?</label><input class="in" id="wn" maxlength="40" autocomplete="off" placeholder="Headphones"></div><div class="f">${amtField('wa', '', 'Price')}</div>
    <div class="f"><span class="lab">Wait</span>${chips(WAITS.map(n => [String(n), n === 1 ? '1 day' : n + ' days']), '3', 'w')}</div><div class="f"><span class="lab">What's pulling you? <span class="mut" style="font-weight:400">If you know</span></span>${chips(Object.entries(PULLS).map(([k, p]) => [k, p.label]), null, 'p')}</div><p class="err" id="we" role="alert"></p><button class="btn" id="wo">Start waiting</button>`, d => {
    pickChip(d, 'w', v => { days = Number(v); }); pickChip(d, 'p', v => { pull = v; });
    $('#wo', d).onclick = () => { const a = amount($('#wa', d).value), n = $('#wn', d).value.trim(); if (!n || !a) { $('#we', d).textContent = 'Add a name and a price.'; return; } addWant(app.S, { name: n, amount: a, days, pull }); closeSheet(); play('log'); app.commit(); toast('Waiting. There is a lantern for it at camp.'); };
  });
}
export function decideSheet(w) {
  if (handOver('want')) return;
  const S = app.S, g = activeGoal(S), ready = w.until <= dayOf(), can = g && !g.doneAt;
  sheet(esc(w.name), `<p><b class="n">${fmt(w.amount, S.currency)}</b>. ${ready ? 'The wait is over. Still want it?' : `Waiting until ${longDay(w.until)}. You can decide sooner.`}</p>${PULLS[w.pull] ? `<p class="note"><b>${PULLS[w.pull].label}.</b> ${PULLS[w.pull].why}</p>` : ''}
    ${can ? `<label class="chk" style="margin-top:12px"><input type="checkbox" id="wk">Put the ${fmt(w.amount, S.currency)} toward ${esc(g.name)}</label><p class="mut sm">Tick this only if you'll move the money too.</p>` : ''}
    <button class="btn" id="wp" style="margin-top:16px">Let it go</button><button class="btn alt" id="wb" style="margin-top:10px">I bought it, log the spend</button>`, d => {
    const end = s => { w.state = s; w.doneDay = dayOf(); };
    $('#wp', d).onclick = () => { const put = $('#wk', d)?.checked; end('passed'); if (put) addEntry(S, { type: 'save', amount: w.amount, note: 'Skipped: ' + w.name }); closeSheet(); play(put ? 'save' : 'log'); app.commit(); app.release(w); };
    $('#wb', d).onclick = () => { end('bought'); const e = addEntry(S, { type: 'spend', amount: w.amount, cat: guessCat(w.name) === 'Other' ? 'Shopping' : guessCat(w.name), note: w.name }); closeSheet(); play('log'); app.commit(); app.say(afterLog(S, e)); toast('Logged as spending.'); };
  });
}

/* ---------- wildlife ---------- */
export function speciesSheet(id, fresh = false) {
  const S = app.S, s = SPECIES.find(x => x.id === id), seen = S.sightings[id], here = resident(S, s);
  sheet(seen || here ? s.name : 'Not back yet', `<div class="campimg" style="overflow:hidden"><img style="width:100%;height:100%;object-fit:contain;${seen || here ? '' : 'filter:brightness(0) opacity(.3)'}" src="${portraits([id])[id]}" alt=""></div>
    ${fresh ? `<p style="margin-bottom:8px"><b>First sighting, ${longDay(dayOf())}.</b></p>` : ''}<p>${seen ? s.fact : here ? 'It has moved in. Walk up to it in the valley to record it.' : `Comes back when the valley has ${s.trees} trees${s.region ? ' and the cloud is off ' + ['', 'Mirror Lake', 'the High Ridge', 'the Summit'][s.region] : ''}. You have ${S.trees.length}.`}</p>
    ${seen ? `<p class="mut sm" style="margin-top:8px">First seen ${longDay(seen.first)}. Recorded on ${seen.n} ${seen.n === 1 ? 'day' : 'days'}.</p>` : ''}
    ${here && !seen ? '<button class="btn" id="sg" style="margin-top:16px">Take me there</button>' : ''}`, d => { if ($('#sg', d)) $('#sg', d).onclick = () => { closeSheet(); app.show('valley'); app.world?.take(id); }; });
}

/* ---------- settings ---------- */
export function budgetSheet() {
  if (handOver('budget')) return;
  const S = app.S;
  sheet('Monthly spending', `<p class="mut">What you can spend in a month after rent, bills and savings. The daily line comes from this.</p><div class="f">${amtField('ba', S.budget || '', 'Per month')}</div><p class="err" id="be" role="alert"></p><button class="btn" id="bo">Save</button>`, d => { $('#bo', d).onclick = () => { const a = amount($('#ba', d).value); if (!a) { $('#be', d).textContent = 'Enter an amount above zero.'; return; } S.budget = a; closeSheet(); app.commit(); toast('Budget saved.'); }; });
}
// Optional. Lets a price show as hours of work.
export function paySheet(done) {
  const S = app.S; sheet('Prices in hours of work', `<p class="mut">Add what you take home in a month and a price check will show the hours it took. It stays on this phone.</p><div class="f">${amtField('pa', S.settings.pay || '', 'Take-home pay per month')}</div><button class="btn" id="po" style="margin-top:18px">Save</button>${S.settings.pay ? '<button class="btn warn" id="px">Stop showing hours</button>' : ''}`, d => {
    const end = v => { S.settings.pay = v; closeSheet(); app.commit(); done?.(); }; $('#po', d).onclick = () => end(amount($('#pa', d).value)); if ($('#px', d)) $('#px', d).onclick = () => end(0);
  });
}
export function petPicker(sel) {
  const im = portraits(Object.keys(COMPANIONS));
  return `<div class="pets">${Object.entries(COMPANIONS).map(([k, c]) => `<button type="button" data-pet="${k}" aria-pressed="${k === sel}">${im[k] ? `<img src="${im[k]}" alt="">` : ''}${c.name}<small>${c.kind}</small></button>`).join('')}</div>`;
}
export function petSheet() {
  sheet('Trail companion', `<p class="mut">Company only. They all walk the same trail.</p>${petPicker(app.S.companion)}`, d => { $$('[data-pet]', d).forEach(b => { b.onclick = () => { app.S.companion = b.dataset.pet; closeSheet(); app.commit(); }; }); });
}
export function settingsSheet() {
  const S = app.S, T = S.settings, sw = (k, l, x = '') => `<button class="row" role="switch" aria-checked="${!!T[k]}" data-s="${k}"><span class="g">${l}${x ? `<br><span class="mut sm">${x}</span>` : ''}</span><i class="sw"></i></button>`;
  const nav = (id, l, v = '') => `<button class="row" id="${id}"><span class="g">${l}</span><span class="mut">${v}</span>${icon('go', 'mut')}</button>`;
  sheet('Settings', `<div class="list">
    ${nav('sb', 'Monthly spending', `<span class="n">${fmt(S.budget, S.currency)}</span>`)}${nav('sw', 'Prices in hours of work', T.pay ? 'On' : 'Off')}${nav('sp', 'Trail companion', COMPANIONS[S.companion].name)}
    <div class="row"><label class="g" for="sc">Currency<br><span class="mut sm">Changes the symbol. Amounts aren't converted.</span></label><select class="in" id="sc" style="width:auto">${Object.keys(CURRENCY).map(k => `<option ${k === S.currency ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
    ${canRemind() ? `${sw('reminder', 'Evening reminder', 'One notification. It never shows amounts.')}<div class="row"><label class="g" for="st">Reminder time</label><input class="in" style="width:auto" type="time" id="st" value="${T.remindAt}"></div>` : ''}
    ${sw('sound', 'Sound')}${sw('haptics', 'Vibration')}${sw('calm', 'Calm mode', 'Less motion and lower battery use')}
    <div class="row"><label class="g" for="sq">Valley detail</label><select class="in" id="sq" style="width:auto">${[['auto', 'Automatic'], ['high', 'High'], ['low', 'Low']].map(([v, l]) => `<option value="${v}" ${v === T.detail ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="row"><label class="g" for="sk">Walk stick</label><select class="in" id="sk" style="width:auto">${[['left', 'Left side'], ['right', 'Right side']].map(([v, l]) => `<option value="${v}" ${v === T.stick ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    ${nav('sr', 'Replay the tour')}${nav('se', 'Export a backup')}${nav('si', 'Import a backup')}${nav('sx', 'Erase everything')}</div>
    <p class="note">Everything stays on this phone. The valley never uses the internet. No ads and no tracking. Version ${esc(appVersion())}.</p>`, d => {
    const remind = () => setReminder(T.reminder, T.remindAt, 'Evening check-in', "Log today's spending before you turn in.");
    $$('[data-s]', d).forEach(b => { b.onclick = () => { const k = b.dataset.s; T[k] = !T[k]; b.setAttribute('aria-checked', T[k]); configure(T); if (k === 'reminder') remind(); app.commit(); }; });
    if ($('#st', d)) $('#st', d).onchange = e => { if (/^\d\d:\d\d$/.test(e.target.value)) { T.remindAt = e.target.value; if (T.reminder) remind(); app.commit(); } };
    $('#sc', d).onchange = e => { S.currency = e.target.value; app.commit(); settingsSheet(); }; $('#sk', d).onchange = e => { T.stick = e.target.value; app.commit(); }; $('#sq', d).onchange = e => { T.detail = e.target.value; app.commit(); };
    $('#sb', d).onclick = budgetSheet; $('#sw', d).onclick = () => paySheet(); $('#sp', d).onclick = petSheet; $('#sr', d).onclick = () => { closeSheet(); app.replay(); };
    $('#se', d).onclick = async () => { try { await saveTextFile(`timberline-${dayOf()}.json`, backup(S)); toast('Backup saved.'); } catch (e) { if (e.message !== 'cancelled') toast("The backup couldn't be saved. Try another folder."); } };
    if (mirrored()) for (const k of ['sb', 'se', 'si', 'sx']) $('#' + k, d).hidden = true; if (mirrored()) $('#sc', d).closest('.row').hidden = true;
    $('#si', d).onclick = importFlow;
    $('#sx', d).onclick = () => confirmSheet('Erase everything?', 'Your ledger, goals and valley will be removed from this phone. This cannot be undone. Export a backup first if you might want them.', 'Erase', () => { erase(); setReminder(false, T.remindAt, '', ''); location.reload(); });
  });
}
export async function importFlow() {
  if (handOver('settings')) return;
  let n; try { n = restore(await openTextFile()); } catch (e) { if (e.message !== 'cancelled') toast("That file couldn't be opened."); return; }
  if (!n) { toast("That isn't a Timberline backup."); return; }
  const go = () => { app.replaceState(n); toast('Backup restored.'); };
  if (app.S?.entries.length) confirmSheet('Replace what is here?', `The backup has ${n.entries.length} entries and ${n.trees.length} trees. It replaces everything in the app now.`, 'Replace', go); else { closeSheet(); go(); }
}
