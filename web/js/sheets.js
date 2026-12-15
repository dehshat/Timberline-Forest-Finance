// Every bottom sheet in the app. Screens call these; main.js passes in navigation handlers.

import { pockets } from './garden.js';
import { play } from './sound.js';
import { app, updateEntry, removeEntry, restoreEntry, setBudgetGoal, setCurrency, commit, saveNow, parseMoneyInput, setState } from './app.js';
import { sheet, confirmSheet, toast, closeAll, $, $$, bar } from './ui.js';
import { esc, toINR, fromINR, PRESETS, SYM, RATE, hhmm, dstr, dlong, pct, plural, clamp, addDays, sod } from './util.js';
import { ICON, CHIP_CATS, COLOR, LEVELS, MILESTONES, ZONES, COVERS } from './catalog.js';
import { SPX, artSVG } from './species.js';
import { PATCHES } from './patches.js';
import { parseEntry, parseBankText } from './parse.js';
import { bindPrivacy, privacyControls, exportBackup, importBackup } from './screens/privacy.js';
import { setReminder, canRemind, appVersion } from './native.js';
import { REMINDER, foundLine, scoutLine, COVER_NAMES } from './dispatch.js';
import { healthWord } from './model.js';
import { pine } from './art.js';
import { stamp } from './screens/common.js';

let H = {};
export function initSheets(handlers) { H = handlers; }

const STATUS = { res: 'In the valley', gone: 'Moved off', locked: 'Not seen yet' };
const zoneName = id => ZONES.find(z => z.id === id)?.name || '';
const fmt = v => app.fmt(v);
const num = v => {
  const r = Math.round(v * 100) / 100;
  return String(Number.isInteger(r) ? r : r.toFixed(2));
};

/* ---------- quick log ---------- */
const BANK_HINT = /(debited|credited|a\/c|acct|upi|txn|vpa|spent|paid to|sent to|card ending|avl bal)/i;

export function readLogInput(text, force, S) {
  const v = String(text || '').trim();
  if (!v) return null;
  const bank = (v.length > 28 || BANK_HINT.test(v)) ? parseBankText(v) : null;
  if (bank) {
    if (bank.type === 'income' && !force) return { valid: false, income: true, amount: bank.amount, currency: bank.currency };
    const category = force || bank.category, type = category === 'Savings' ? 'saving' : 'expense';
    return { valid: true, inr: toINR(bank.amount, bank.currency), category, type, note: bank.merchant, bank: true };
  }
  const p = parseEntry(v, force, S.goal.name);
  return { ...p, inr: toINR(p.amount, S.currency) };
}

function pocketField(S,id) {
  if(!pockets(S).length) return '';
  const opts=pockets(S).map(p=>`<option value="${p.id}" ${id===p.id?'selected':''}>${esc(p.name)}</option>`).join('');
  return `<label class="pgField" hidden><span>Pocket Garden · optional</span><select data-pocket><option value="">Unassigned savings</option>${opts}</select></label>`;
}
export function openLog({ text = '', cat = null, source = 'text', pocket=null } = {}) {
  const S = app.S, cur = S.currency;
  let force = cat, parsed = null;
  const chips = CHIP_CATS.map(c => `<button class="chip" data-c="${c}" style="--c:${COLOR[c]}" aria-pressed="false"><span class="ci">${ICON[c]}</span>${c}</button>`).join('');
  const presets = PRESETS[cur].map(v => `<button data-p="${v}">${SYM[cur]}${v.toLocaleString(cur === 'INR' ? 'en-IN' : 'en-US')}</button>`).join('');
  sheet(`<h2>${cat === 'Savings' ? 'Add savings' : 'Log an entry'}</h2>
<div class="qrow"><input class="qin" id="qin" type="text" enterkeyhint="done" autocomplete="off" maxlength="400" placeholder="${cat === 'Savings' ? '500 saved' : '240 coffee'}" aria-label="Amount and note" autofocus value="${esc(text)}"><button class="btn pri" id="qgo" disabled>Log</button></div>
<div class="prev" id="qprev" aria-live="polite"></div>
${pocketField(S,pocket)}
<div class="fl">Category</div>
<div class="chips">${chips}</div>
<div class="amts">${presets}</div>
<p class="hint">Write it like a note: "240 coffee", "1.2k groceries" or "500 saved". A pasted bank SMS works too.</p>`, api => {
    const inp = $('#qin', api.el), go = $('#qgo', api.el), prev = $('#qprev', api.el);
    function update() {
      parsed = readLogInput(inp.value, force, S);
      const shown = parsed?.valid ? parsed.category : force;
      const field=$('.pgField',api.el);
      if(field) field.hidden=shown!=='Savings';
      $$('.chip', api.el).forEach(b => { const on = b.dataset.c === shown; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(b.dataset.c === force)); });
      go.disabled = !parsed?.valid;
      if (!inp.value.trim()) prev.innerHTML = '<span>Type an amount and what it was for.</span>';
      else if (parsed?.income) prev.innerHTML = '<span>That looks like money coming in. Timberline tracks spending and savings, so pick a category to log it anyway.</span>';
      else if (!parsed?.valid) prev.innerHTML = '<span>Add an amount, like 240.</span>';
      else prev.innerHTML = `<span class="p mono">${fmt(parsed.inr)}</span><span class="p ${parsed.type === 'saving' ? 't-sv' : 't-ex'}">${ICON[parsed.category]}${parsed.type === 'saving' ? 'Savings' : esc(parsed.category)}</span><span class="p">${esc(parsed.note)}</span>`;
    }
    function doLog() {
      if (!parsed?.valid || api.closed || S!==app.S) return;
      const e = { pocket:$('[data-pocket]',api.el)?.value, amount: parsed.inr, type: parsed.type, category: parsed.category, note: parsed.note };
      api.close();
      H.logged?.(e, parsed.bank ? 'shared' : source);
    }
    inp.addEventListener('input', update);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); doLog(); } });
    go.onclick = doLog;
    $$('.chip', api.el).forEach(b => b.onclick = () => { force = force === b.dataset.c ? null : b.dataset.c; update(); inp.focus({ preventScroll: true }); });
    $$('[data-p]', api.el).forEach(b => b.onclick = () => {
      const v = b.dataset.p, s = inp.value;
      inp.value = /\d/.test(s) ? s.replace(/\d[\d,]*(?:\.\d+)?\s*(k\b)?/i, v + ' ') .replace(/\s+/g, ' ') : `${v} ${s}`.trim() + ' ';
      update(); inp.focus({ preventScroll: true });
    });
    update();
  }, { label: 'Log an entry' });
}

/* ---------- edit an entry ---------- */
export function openEntry(id) {
  const S = app.S, t = S.txns.find(x => x.id === id);
  if (!t) return;
  const cur = S.currency;
  let cat = t.category;
  const chips = CHIP_CATS.map(c => `<button class="chip${c === cat ? ' on' : ''}" data-c="${c}" style="--c:${COLOR[c]}" aria-pressed="${c === cat}"><span class="ci">${ICON[c]}</span>${c}</button>`).join('');
  sheet(`<h2>${esc(t.note)}</h2><p class="sd">${dlong(t.ts)} at ${hhmm(t.ts)}${t.source === 'shared' ? ', from a shared message' : t.source === 'radio' ? ', logged on the radio' : ''}</p>
<label class="fld"><span>Amount (${SYM[cur]})</span><input id="eAmt" inputmode="decimal" value="${num(fromINR(t.amount, cur))}"></label>
<label class="fld"><span>Note</span><input id="eNote" maxlength="40" value="${esc(t.note)}"></label>
${pocketField(S,t.pocket)}
<div class="fl">Category</div><div class="chips">${chips}</div>
<div class="g2"><button class="btn dg" id="eDel">${ICON.trash}Delete</button><button class="btn pri" id="eSave">Save changes</button></div>`, api => {
    const field=$('.pgField',api.el);
    if(field) field.hidden=cat!=='Savings';
    $$('.chip', api.el).forEach(b => b.onclick = () => { cat = b.dataset.c; if(field) field.hidden=cat!=='Savings'; $$('.chip', api.el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
    $('#eSave', api.el).onclick = () => {
      const field = $('#eAmt', api.el);
      // Reassigning a deposit must not round-trip it through a display currency.
      const amount = field.value === field.defaultValue ? t.amount : parseMoneyInput(field.value, cur);
      if (!(amount > 0)) { toast('Enter an amount above zero.'); return; }
      const note = $('#eNote', api.el).value.trim().slice(0, 40) || cat;
      const pocket = $('[data-pocket]',api.el)?.value;
      api.close();
      updateEntry(id, { amount, note, category: cat, pocket });
      toast('Entry updated.');
    };
    $('#eDel', api.el).onclick = () => {
      api.close();
      const gone = removeEntry(id);
      if (gone) toast('Entry deleted.', 'Undo', () => restoreEntry(gone));
    };
  }, { label: 'Edit entry' });
}

/* ---------- settings ---------- */
export function openSettings() {
  const S = app.S, cur = S.currency, rem = S.settings.reminder;
  const money = v => num(fromINR(v, cur));
  const remOk = !S.demo && canRemind();
  let cleanup;
  sheet(`<h2>Settings</h2>
<div class="sh3" style="margin-top:16px">Budget and goal</div>
<label class="fld"><span>Monthly budget (${SYM[cur]})</span><input id="sBudget" inputmode="decimal" value="${money(S.budget)}"></label>
<label class="fld"><span>Savings goal name</span><input id="sGoal" maxlength="28" value="${esc(S.goal.name)}"></label>
<label class="fld"><span>Goal amount (${SYM[cur]})</span><input id="sTarget" inputmode="decimal" value="${money(S.goal.target)}"></label>
<label class="fld"><span>Saved before you started (${SYM[cur]})</span><input id="sSaved" inputmode="decimal" value="${money(S.reserveBase || 0)}"></label>
<button class="btn pri wide" id="sSave" style="margin-top:14px">Save budget and goal</button>
<p class="fine">Changing these never removes trees you have already grown.</p>
<div class="hr"></div>
<div class="sh3">Currency</div>
<div class="seg3" style="margin-top:10px">${['INR', 'USD', 'EUR'].map(c => `<button data-cur="${c}" class="${c === cur ? 'on' : ''}" aria-pressed="${c === cur}">${SYM[c]} ${c}</button>`).join('')}</div>
<p class="fine">Entries are kept in rupees and shown at a fixed rate: $1 is ₹${RATE.USD}, €1 is ₹${RATE.EUR}.</p>
<div class="hr"></div>
<div class="sh3">Sky</div>
<div class="seg" style="margin-top:10px">${[['live', 'Follows the clock'], ['dusk', 'Always dusk']].map(([k, n]) => `<button data-sky="${k}" class="${S.settings.sky === k ? 'on' : ''}" aria-pressed="${S.settings.sky === k}">${n}</button>`).join('')}</div>
<div class="hr"></div>
<button class="toggle" role="switch" id="sRem" aria-checked="${!!rem.on && remOk}" ${remOk ? '' : 'disabled'}><span>Evening check-in<br><span class="small">${remOk ? 'One quiet notification a day' : 'Available in the Android app'}</span></span><span class="sw2"></span></button>
${remOk ? `<label class="fld"><span>Time</span><input id="sTime" type="time" value="${esc(rem.time)}"></label>` : ''}
<button class="toggle" role="switch" id="sSound" aria-checked="${!!S.settings.sound}"><span>Sound effects</span><span class="sw2"></span></button>
<button class="toggle" role="switch" id="sHap"  aria-checked="${!!S.settings.haptics}"><span>Vibrate on taps</span><span class="sw2"></span></button>
<div class="hr"></div>
${S.demo ? '<p class="fine">Demo entries are temporary. Return to your forest to manage backups.</p>' : `${privacyControls()}<div class="sh3">Encrypted backup</div>
<p class="fine">Your ledger lives only on this phone. Export a file to keep a copy or to move to a new phone.</p>
<div class="g2"><button class="btn gh" id="sExp">${ICON.download}Export</button><button class="btn gh" id="sImp">${ICON.upload}Import</button></div>`}
<div class="hr"></div>
<div class="sh3">Demo valleys</div>
<p class="fine">Explore with sample entries. Changes in a demo disappear when you leave it. Your personal ledger stays separate.</p>
<div class="g2" style="grid-template-columns:repeat(3,minmax(0,1fr))"><button class="btn gh" data-demo="demo">Growing</button><button class="btn gh" data-demo="thriving">Thriving</button><button class="btn gh" data-demo="hazy">Hazy</button></div>
${S.demo ? `<button class="btn gh wide" id="sSkip" style="margin-top:8px">${ICON.sun}Skip ahead one day</button><p class="fine">Moves the demo forward a day: overnight growth, the daily report and any wildlife moving in or out.</p>` : ''}
<div class="hr"></div>
<div class="sh3">Privacy</div>
<p class="fine">Timberline has no account, no analytics and no network access. Your entries, the forest and the Lookout's language model all stay on this phone.</p>
<div class="kv"><span>Version</span><b>${esc(appVersion() === 'web' ? '2.5.0 (web)' : appVersion())}</b><span>Fonts</span><b>Barlow and Space Mono, SIL Open Font License</b></div>
<button ${S.demo?"hidden":""} class="btn dg wide" id="sErase" style="margin-top:20px">${ICON.trash}Erase all data</button>`, api => {
    const el = api.el;
    cleanup=bindPrivacy(el);
    $('#sSave', el).onclick = () => {
      const budget = parseMoneyInput($('#sBudget', el).value, cur), goalTarget = parseMoneyInput($('#sTarget', el).value, cur);
      const saved = parseMoneyInput($('#sSaved', el).value || '0', cur);
      if (!(budget > 0) || !(goalTarget > 0)) { toast('Budget and goal need amounts above zero.'); return; }
      setBudgetGoal({ budget, goalName: $('#sGoal', el).value.trim(), goalTarget, saved: isFinite(saved) ? saved : 0 });
      api.close();
      if (!app.unsaved) toast(S.demo?'Demo updated.':'Budget and goal saved.');
    };
    $$('[data-cur]', el).forEach(b => b.onclick = () => { setCurrency(b.dataset.cur); api.close(); openSettings(); });
    $$('[data-sky]', el).forEach(b => b.onclick = () => {
      S.settings.sky = b.dataset.sky;
      $$('[data-sky]', el).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
      commit({ silent: true });
    });
    const remBtn = $('#sRem', el), time = $('#sTime', el);
    const syncRem = () => setReminder(S.settings.reminder.on, S.settings.reminder.time, REMINDER.title, REMINDER.body);
    if (remOk) {
      remBtn.onclick = () => {
        S.settings.reminder.on = !S.settings.reminder.on;
        remBtn.setAttribute('aria-checked', String(S.settings.reminder.on));
        saveNow(); syncRem();
        toast(S.settings.reminder.on ? `Check-in set for ${S.settings.reminder.time}.` : 'Evening check-in off.');
      };
      time.onchange = () => { S.settings.reminder.time = time.value || '20:30'; saveNow(); syncRem(); };
    }
    $('#sSound', el).onclick = e => {
      S.settings.sound = !S.settings.sound;
      e.currentTarget.setAttribute('aria-checked', String(S.settings.sound));
      saveNow();
      play('path', S.settings.sound);
    };
    $('#sHap', el).onclick = e => {
      S.settings.haptics = !S.settings.haptics;
      e.currentTarget.setAttribute('aria-checked', String(S.settings.haptics));
      saveNow();
    };
    if (!S.demo) {
      $('#sExp',el).onclick=exportBackup;
      $('#sImp',el).onclick=importBackup;
    }
    $$('[data-demo]', el).forEach(b => b.onclick = () => {
      if (app.unsaved) return toast('Save your changes before trying the demo.');
      closeAll();
      H.demo?.(b.dataset.demo);
    });
    $('#sSkip', el)?.addEventListener('click', () => { closeAll(); H.skipDay?.(); });
    $('#sErase', el).onclick = () => confirmSheet('Erase everything?', 'This deletes your ledger, forest and journal from this phone. It cannot be undone.', 'Erase', () => { closeAll(); H.erase?.(); }, { danger: true });
  }, { label: 'Settings', onClose:()=>cleanup?.() });
}

/* ---------- species field note ---------- */
export function openSpecies(id) {
  const S = app.S, M = app.M, sp = SPX[id];
  if (!sp) return;
  const st = M.status[id], [p, label] = sp.prog(M);
  const count = S.sightings.filter(s => s.species === id && !s.scout).length;
  const known = st !== 'locked';
  const why = st === 'res' ? `It stays while you keep this up: <strong>${esc(sp.rule.toLowerCase())}</strong>.`
    : st === 'gone' ? `${esc(sp.gone)} To bring it back: <strong>${esc(sp.rule.toLowerCase())}</strong>.`
      : `Something has been moving around the ${esc(zoneName(sp.zone).toLowerCase())}. To draw it in: <strong>${esc(sp.rule.toLowerCase())}</strong>.`;
  sheet(`<div class="note-art ${st}">${artSVG(id)}</div>
<div class="nh"><div><h2>${esc(known ? sp.name : 'Unknown tracks')}</h2><div class="lt">${esc(known ? sp.latin : zoneName(sp.zone))}</div></div><span class="pill ${st}"><i></i>${STATUS[st]}</span></div>
<p class="why">${why}</p>
<div style="margin-top:12px">${bar(st === 'res' ? 1 : clamp(p), st === 'gone' ? 'ember' : 'sage')}<div class="row small"><span>${esc(label)}</span><span>${st === 'res' ? 'Holding' : pct(clamp(p))}</span></div></div>
${known ? `<div class="radio"><div class="s">Field note</div><p>${esc(sp.note)}</p></div>` : ''}
<div class="kv"><span>Lives in</span><b>${esc(zoneName(sp.zone))}</b><span>Sightings</span><b>${count}</b><span>First seen</span><b>${S.seen[id] ? dlong(S.seen[id]) : 'Not yet'}</b></div>
${st === 'res' ? `<button class="btn pri wide" id="spShow" style="margin-top:16px">${ICON.binoc}Show me on the map</button>` : ''}`, api => {
    $('#spShow', api.el)?.addEventListener('click', () => { closeAll(); H.showOnMap?.(sp.home.x, id); });
  }, { label: known ? sp.name : 'Unknown tracks' });
}

/* ---------- levels ---------- */
const UNLOCK_X = { burn: 600, lantern: 600, meadow: 180, markers: 700, cabin: 250, bridge: 816, aspens: 495, dock: 1100, lanterns: 700, spring: 1268, fireflies: 650, hut: 1392 };
export function openLevels() {
  const M = app.M, fmtU = fmt(M.treeUnit);
  sheet(`<h2>Forest levels</h2><p class="sd">${plural(M.trees, 'tree')} in the valley. Each level opens something new on the map.</p>
<div class="ways" style="margin-top:12px"><span><b>+1</b> each day under the line</span><span><b>+1</b> seed per ${fmtU} saved</span><span><b>+3</b> seeds per directive</span></div><p class="fine">The nursery grows one seed per day. ${plural(M.queued, 'seed')} waiting.</p>
${LEVELS.map(L => {
    const got = M.trees >= L.at, cur = M.level.n === L.n;
    return `<button class="unlock${got ? '' : ' no'}" data-x="${UNLOCK_X[L.id]}" style="width:100%;text-align:left${cur ? ';border-color:var(--gold)' : ''}" ${got ? '' : 'disabled'}><span class="ui">${got ? ICON.check : ICON.lock}</span><span><b>Level ${L.n}: ${esc(L.name)}</b><span>${got ? esc(L.desc) : `At ${L.at} trees, ${L.at - M.trees} to go`}</span></span></button>`;
  }).join('')}`, api => {
    $$('[data-x]', api.el).forEach(b => b.onclick = () => { closeAll(); H.showOnMap?.(+b.dataset.x); });
  }, { label: 'Forest levels' });
}

/* ---------- health ---------- */
export function openHealth() {
  const S = app.S, M = app.M;
  const recentClaims = S.claims.filter(c => c.ts >= addDays(M.t0, -6)).length;
  const rows = [
    ['7-day spending', `${pct(M.ratio7)} of your daily line`, Math.round(45 * clamp((1.5 - M.ratio7) / 0.9)), 45],
    ['Days under the line', `${plural(M.streak, 'day')} in a row`, Math.round(20 * Math.min(M.streak, 7) / 7), 20],
    ['Save rate', `${pct(M.saveRate)} of money moved this week`, Math.round(22 * clamp(M.saveRate / 0.3)), 22],
    ['Goal progress', `${pct(M.reservePct)} of ${S.goal.name}`, Math.round(8 * clamp(M.reservePct)), 8],
    ['Directives', `${plural(recentClaims, 'directive')} this week`, Math.min(9, recentClaims * 3), 9],
    ['Impulse buys', M.impulses ? `${plural(M.impulses, 'late order or big buy', 'late orders or big buys')} in 5 days` : 'None in 5 days', -Math.min(12, M.impulses * 3), 0],
  ];
  sheet(`<h2>Forest health ${M.health}%</h2><p class="sd">${esc(healthWord(M.health))}. Health sets the haze over the valley, and wildlife won't stay below 25%.</p>
<div class="hrows">${rows.map(([k, d, v, max]) => `<div class="hrow"><div><b>${esc(k)}</b><span>${esc(d)}</span></div><span class="mono ${v < 0 ? 'neg' : ''}">${v > 0 ? '+' : ''}${v}${max ? `<small>/${max}</small>` : ''}</span></div>`).join('')}</div>
<p class="fine">Every forest starts at 12. Trees never burn down; haze lifts as soon as the week recovers.</p>`, null, { label: 'Forest health' });
}

/* ---------- morning report ---------- */
export function openReport(rep, onClose) {
  const title = rep.title || 'Morning report';
  sheet(`<h2>${esc(title)}</h2>
<div class="radio"><div class="s">${stamp(app.now())}</div><p>${esc(rep.line)}</p></div>
<div class="rep"><div class="rows">${rep.rows.map(r => `<div class="r ${r.tone}"><span>${esc(r.k)}</span><b>${esc(r.text)}</b></div>`).join('')}</div></div>
<button class="btn pri wide" id="repGo" style="margin-top:18px">Open the valley</button>`, api => {
    $('#repGo', api.el).onclick = api.close;
  }, { label: title, onClose });
}

/* ---------- level up ---------- */
function heroSVG() {
  let p = '';
  for (let i = 0; i < 16; i++) { const x = 8 + i * 26 + (i % 3) * 5, h = 34 + ((i * 37) % 30); p += pine(x, 150, h, h * 0.34); }
  return `<svg viewBox="0 0 400 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path fill="#36505f" d="M0 96L60 70L120 88L190 52L250 84L320 62L400 90V150H0Z"/><path fill="#16291f" d="${p}"/><path fill="#0c1814" d="M0 140L200 132L400 142V150H0Z"/></svg>`;
}
export function openLevelUp(n, onClose) {
  const L = LEVELS.find(x => x.n === n);
  if (!L) { onClose?.(); return; }
  sheet(`<div class="hero">${heroSVG()}<span class="big">${n}</span></div>
<h2>Level ${n}: ${esc(L.name)}</h2><p class="sd">${esc(L.desc)}</p>
${L.line ? `<div class="radio"><div class="s">${stamp(app.now())}</div><p>${esc(L.line)}</p></div>` : ''}
<button class="btn pri wide" id="luGo" style="margin-top:18px">${ICON.binoc}See it on the map</button>`, api => {
    $('#luGo', api.el).onclick = () => { api.close(); H.showOnMap?.(UNLOCK_X[L.id]); };
  }, { label: `Level ${n}`, onClose });
}

/* ---------- sightings ---------- */
export function openSighting(res, onClose) {
  const sp = res.species, sg = res.sighting;
  const cv = COVERS.find(c => c.id === sg.cover);
  const coverName = COVER_NAMES[cv?.kind] || 'brush', zn = zoneName(sg.zone);
  const line = sg.scout ? scoutLine(sp) : foundLine(sp, coverName, zn, res.count);
  sheet(`<div class="note-art${sg.scout ? ' gone' : ''}">${artSVG(sp.id)}</div>
<div class="nh"><div><h2>${esc(sp.name)}</h2><div class="lt">${esc(sp.latin)}</div></div><span class="pill ${sg.scout ? 'gone' : 'res'}"><i></i>${sg.scout ? 'Scout' : 'Sighted'}</span></div>
<div class="radio"><div class="s">${stamp(sg.ts)}</div><p>${esc(line)}</p></div>
<p class="sd" style="margin-top:12px">${esc(sp.note)}</p>
<div class="g2"><button class="btn gh" id="sgJ">${ICON.guide}Open journal</button><button class="btn pri" id="sgOk">Back to the valley</button></div>`, api => {
    $('#sgOk', api.el).onclick = api.close;
    $('#sgJ', api.el).onclick = () => { api.close(); H.journal?.(); };
  }, { label: `${sp.name} sighted`, onClose });
}

/* ---------- patches ---------- */
export function openPatch(id, onClose) {
  const p = PATCHES.find(x => x.id === id), got = app.S.patches[id];
  if (!p) return;
  sheet(`<div class="patch${got ? '' : ' no'}" style="--pc:${p.color};margin-top:8px"><span class="pb" style="width:110px;height:110px">${ICON[p.icon] || ICON.pine}</span></div>
<h2 style="margin-top:16px;text-align:center;padding:0">${esc(p.name)}</h2><p class="sd" style="text-align:center">${esc(p.desc)}</p>
<p class="fine" style="text-align:center">${got ? `Earned ${dlong(got)}` : 'Not earned yet'}</p>`, null, { label: p.name, onClose });
}

/* ---------- the on-device model ---------- */
export function openAiInfo(info) {
  sheet(`<h2>The Lookout runs on this phone</h2>
<p class="sd">A small language model reads what you type and works out what you're asking. Every number in a reply is worked out from your own ledger, on the phone.</p>
<div class="kv"><span>Model</span><b>Intent classifier, ${info.intents} intents</b><span>Size</span><b>${info.kb} KB</b><span>Network</span><b>None. Works in airplane mode.</b><span>Languages</span><b>English, plus some Hinglish</b></div>
<p class="fine">Echo Trail uses a second, tiny model. It learns which routes you choose, then weighs possible visitors using that history and recent habits. It combines written scenes on this phone.</p>
<div class="fl">Try asking</div>
<div class="sugg" style="flex-wrap:wrap">${info.examples.map(x => `<button type="button" data-ask="${esc(x)}">${esc(x)}</button>`).join('')}</div>`, api => {
    $$('[data-ask]', api.el).forEach(b => b.onclick = () => { api.close(); H.ask?.(b.dataset.ask); });
  }, { label: 'About the Lookout' });
}

/* ---------- replace whole state (import) ---------- */
export function replaceState(s) {
  setState(s);
  commit({ silent: true });
}
export { sod };
