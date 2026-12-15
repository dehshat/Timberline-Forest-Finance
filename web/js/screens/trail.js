import { app, commit, saveNow } from '../app.js';
import { STARTERS, PATHS, bond, newTrail, discover, choosePath, nextTitle, trailHint } from '../ai/trail.js';
import { cabinButton } from './cabin.js';
import { campButton, openCompanion } from './companion.js';
import { look, evolution, friendName } from '../companion.js';
import { portrait } from '../trail-art.js';
import { play } from '../sound.js';
import { $, $$, sheet, bar } from '../ui.js';
import { esc, pct, plural, clamp } from '../util.js';
import { ICON } from '../catalog.js';

export function picker(first=false) {
  return `<div class="trailLabel">Echo Trail &nbsp; / &nbsp; Prologue</div>
  <h2>Who walks with you?</h2>
  <p class="trailIntro">${first ? 'Choose the habit that sounds like you. Your friend will grow with you.' : 'The lookout bell rings under the ash. Its clapper is missing. Pick the habit that sounds like you. One companion will stay for the whole journey.'}</p>
  <div class="partners">${Object.entries(STARTERS).map(([id, a]) => `<button data-starter="${id}" aria-pressed="false" style="--fur:${a.color}">
    ${portrait(id)}<span><strong>${a.name} <small>${a.kind}</small></strong><b>${a.habit}</b><span>${a.skill}</span></span>
    <i>${ICON.check}</i></button>`).join('')}</div>
  <button class="btn pri wide" data-join disabled>Choose your companion</button>`;
}

export function bindPicker(el, join, enabled = () => app.S?.settings.sound ?? true) {
  const go = $('[data-join]', el);
  for (const b of $$('[data-starter]', el)) b.onclick = () => {
    const id = b.dataset.starter;
    for (const x of $$('[data-starter]', el)) x.setAttribute('aria-pressed', String(x === b));
    play(id, enabled());
    go.disabled = false;
    go.textContent = 'Set out with ' + STARTERS[id].name;
    go.onclick = () => join(id);
  };
}

export function trailButton(S, m, withCamp=true) {
  const t = S.trail;
  if (!t) return `<button class="trailBtn" data-act="trail">${portrait('marten')}<span>
    <span class="trailLabel">Echo Trail · New journey</span><strong>Choose a companion</strong>
    <span>Your ledger and forest stay with you.</span></span>${ICON.chev}</button>`;
  const ready = m.chapters > t.count || t.pages[0]?.choice === null;
  const title = t.pages[0]?.choice === null ? 'A fork in the trail' : nextTitle(t);
  return `<div class="campCard">${withCamp?campButton(t, m):''}
    <button class="trailBtn${ready ? ' ready' : ''}" data-act="trail">${ICON.guide}
      <span><strong>${ready ? 'Continue' : 'Echo Trail'} · ${title}</strong><span>${trailHint(S, m)}</span></span>${ICON.chev}
    </button>${withCamp && (!S.view.guided || S.visitDays.length>=3 || t.cabin)?cabinButton(S,m):''}</div>`;
}

function camp(t) {
  if (!t.guests.length) return '';
  return `<details class="trailMore"><summary>Camp visitors · ${t.guests.length} of 12</summary>
    <p>These are the first friends you met of each kind. Pick one to stay on the ridge. Tap again to welcome the latest visitor.</p>
    <div class="campGrid">${t.guests.map((g, i) => `<button data-guest="${i}" aria-pressed="${t.camp === i}">
      ${portrait(null, g)}<b>${esc(g.name)}</b><small>${esc(g.kind)}</small></button>`).join('')}</div></details>`;
}

function entry(p) {
  return `<div class="trailGuest">${portrait(null, p)}<span><span class="trailLabel">${p.reunion ? 'Reunion' : 'New visitor'} · ${esc(p.kind)}</span><strong>${esc(p.name)}</strong></span></div>
    <p class="trailText">${esc(p.text)}</p>`;
}

export function openTrail(log) {
  const S = app.S;
  if (!S.trail) {
    sheet(picker(), api => bindPicker(api.el, id => {
      S.trail = newTrail(id);
      S.nurseryStart ??= app.now();
      commit({ silent: true });
      api.close();
      openTrail(log);
    }), { label: 'Choose a companion' });
    return;
  }
  const t = S.trail, a = {...STARTERS[t.id],name:friendName(t)};
  sheet('', api => {
    function paint(advance) {
      const m = app.M;
      if (advance && discover(t, m)) {
        saveNow();
        app.emit('render');
        play('meet', S.settings.sound);
      }
      const p = t.pages[0], fork = p?.choice === null, waiting = m.chapters - t.count;
      const { trust, mood } = bond(m, t.id);
      const line = mood === 'wary' ? 'The haze has made the trail hard to see. A day under your line helps rebuild trust.' :
        mood === 'close' ? 'You can read each other’s signals now. Watch for shortcuts.' : 'You are learning each other’s signals.';
      const next = `<div class="trailNext"><span class="trailLabel">Next · Chapter ${t.count + 1} / ${nextTitle(t)}</span>
        <p>${trailHint(S, m)}</p>
        ${waiting <= 0 && m.nextGoal ? `<p class="fine">Bonus chapter at ${pct(m.nextGoal)} · ${app.fmt(m.nextGoal * S.goal.target - m.reserve)} to go</p>${bar(clamp(m.reservePct / m.nextGoal), 'sage')}` : ''}
        ${waiting > 0 ? `<button class="btn pri wide" data-next>Follow the trail · ${plural(waiting, 'chapter')} ready</button>` :
          `<button class="btn gh wide" data-log>${S.txns.length ? 'Add savings' : 'Log an entry'}</button>`}</div>`;
      const inner = $('.sc', api.el);
      inner.innerHTML = `<div class="trailLabel">Echo Trail · ${p ? 'Ch. ' + p.n + ' · Case ' + Math.ceil(p.n / 4) + ' / ' + ((p.n - 1) % 4 + 1) + ' of 4' : 'Prologue'}</div>
        <h2 tabindex="-1">${esc(p?.title || 'The bell beneath the ash')}</h2>
        ${p ? entry(p) : `<p class="trailText">It’s just you and ${a.name} on the ridge. The tower bell has no clapper, but a note rolls up from the ground. ${a.name} ${a.action}. Something below answers.</p>`}
        ${fork ? `<div class="trailNext"><span class="trailLabel">Which way will you go?</span>
          <p>Your route changes who you’re likely to meet.</p>
          ${p.options.map(k => `<button class="btn gh wide" data-path="${k}">${PATHS[k]}${ICON.chev}</button>`).join('')}</div>` : next}
        <button class="bondRow" data-camp>${portrait(t.id, null, look(t))}<span><b>${a.name} · ${mood} · ${trust}% bond</b>${bar(trust / 100, 'sage')}</span><b>${evolution(t, m)?.ready ? 'Evolve' : 'Camp'}</b>${ICON.chev}</button>
        <p class="fine">${line} ${a.name} ${a.skill.charAt(0).toLowerCase() + a.skill.slice(1)} Deposits and days under budget help. Overspending weakens your bond for a while. ${a.name} always stays.</p>
        ${camp(t)}
        <details class="trailMore"><summary>How to unlock chapters</summary>
          <p>Each checkpoint opens one chapter. Your first entry, each day you save, each completed day under your line after logging starts, and each directive you claim all count.</p>
          <p>Cross 5%, 10%, 25%, 50%, 75% or 100% of your savings goal with deposits for bonus chapters. ${m.nextGoal ? 'Next mark at ' + pct(m.nextGoal) + ' of ' + esc(S.goal.name) + '.' : 'Daily checkpoints continue beyond the summit.'}</p>
          <p>Read chapters stay in your story if the ledger changes. The offline model learns from your route choices and varies encounters using recent habits.</p></details>
        ${p ? `<details class="trailMore"><summary>Trail journal · ${plural(t.count, 'encounter')}</summary><p>Last 40 encounters, newest first.</p>${t.pages.map(q => `<details><summary>${q.n}. ${esc(q.name)} · ${esc(q.title)}</summary>${entry(q)}<p>${PATHS[q.choice] || 'Route undecided'}</p></details>`).join('')}</details>` : ''}`;
      api.el.scrollTop = 0;
      $('h2', inner).focus({ preventScroll: true });
      for (const b of $$('[data-path]', inner)) b.onclick = () => {
        if (!choosePath(t, +b.dataset.path)) return;
        saveNow();
        app.emit('render');
        play('path', S.settings.sound);
        paint(false);
      };
      for (const b of $$('[data-guest]', inner)) b.onclick = () => {
        const i = Number(b.dataset.guest);
        t.camp = t.camp === i ? null : i;
        for (const x of $$('[data-guest]', inner)) x.setAttribute('aria-pressed', String(Number(x.dataset.guest) === t.camp));
        saveNow();
        app.emit('render');
        play('path', S.settings.sound);
      };
      $('[data-camp]', inner).onclick = () => { api.close(); openCompanion(); };
      const more = $('[data-next]', inner);
      if (more) more.onclick = () => paint(true);
      const add = $('[data-log]', inner);
      if (add) add.onclick = () => { api.close(); log(S.txns.length ? { cat: 'Savings' } : {}); };
    }
    paint(true);
  }, { label: 'Echo Trail', cls: 'trailSheet' });
}
