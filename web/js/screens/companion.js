import { app, setState, saveNow } from '../app.js';
import { goFerry, nameSheet, wishButton, openWishes } from './wishes.js';
import { STARTERS, friendName, rename, SKILLS, POWERS, REQUIREMENTS, FINDS, CARE, todayCare, stage, look, wear, welcome, formName, evolution, evolve, bond, greeting, reaction, interact, searchPlan, search, starMessage } from '../companion.js';
import { portrait } from '../trail-art.js';
import { openDream, dreamButton } from './dream.js';
import { cabinButton, openCabin } from './cabin.js';
import { campsite } from '../camp-art.js';
import { ICON } from '../catalog.js';
import { $, $$, sheet, bar } from '../ui.js';
import { play } from '../sound.js';
import { esc, dlong, plural, cap1, sod } from '../util.js';

const glyphs = {
  pet: ICON.Health, feed: ICON.Savings, rest: ICON.moon,
  play: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 11Q11 10 11 3M13 21Q13 13 21 13"/></svg>',
  marten: ICON.paw, pika: ICON.Savings, kingfisher: ICON.binoc,
};
const findIcons = ['sun','Savings','spark','bell','Other','paw','haze','flag','lock','spark','haze','moon'];

export function campButton(t, m) {
  const next = evolution(t, m), { trust, mood } = bond(m, t.id);
  return `<button class="campBtn${next?.ready ? ' canEvolve' : ''}" data-act="companion">
    ${portrait(t.id, null, look(t))}
    <span><strong>${formName(t)}</strong>
      <span class="campStat">${ICON.Health} ${trust}% bond · ${cap1(mood)}</span></span>
    <span class="campCta">${next?.ready ? 'Evolve' : 'Camp'}${ICON.chev}</span>
  </button>`;
}

function nextPanel(t, m) {
  const next = evolution(t, m);
  if (!next) return `<div class="nextForm"><span class="trailLabel">Tonight’s stars</span><p>${starMessage(t, m)}</p></div>`;
  if (next.ready) return `<button class="btn wide pri" data-evolve>${ICON.spark}Evolve into ${next.name}</button>`;
  const amount = stage(t) > 1 ? ` ${Math.floor(m.reservePct * 100)}% saved so far.` : '';
  return `<div class="nextForm"><div class="nextTitle"><b>Next · ${next.name}</b><span>${stage(t)} / 5</span></div>
    ${bar(next.progress, 'sage')}
    <p>${next.hint}${amount}</p></div>`;
}

function memories(t) {
  const f = t.friend, n = stage(t);
  const line = POWERS.map((power, i) => {
    const got = i < n;
    return `<li class="${got ? 'known' : ''}">${got ? portrait(t.id, null, i + 1) : ICON.lock}
      <div><b>${formName(t, i + 1)}</b><span>${got ? (i === 0 ? 'First day' : dlong(f.forms[i-1])) : REQUIREMENTS[i]} · ${power}</span>
      ${got ? `<p>${SKILLS[t.id].scenes[i].replaceAll(STARTERS[t.id].name,friendName(t))}</p>` : ''}</div></li>`;
  }).join('');
  return `<details class="trailMore" data-memories><summary>Memories &amp; evolutions · ${n} of 5</summary>
    <p>${f.first ? `First camp on ${dlong(f.first)}. You’ve spent ${plural(f.days,'day')} together.` : 'Spend time together to make your first camp memory.'}</p>
    <p>${STARTERS[t.id].skill} Visit the forest or log an entry for a day to count. Days can be spread out. Each different activity adds 2 bond points for today. Each day together adds one lasting point, up to 10. Bond tops out at 100. Every evolution you choose stays with you.</p>
    <ol class="formList">${line}</ol></details>
    <details class="trailMore" data-keepsakes><summary>Keepsakes · ${f.finds.length} of ${FINDS.length}</summary>
    <p>Find these together on daily searches. The latest find appears in your next chapter.</p>
    <div class="findGrid">${FINDS.map(([name, story], i) => f.finds.includes(i) ?
      `<div>${ICON[findIcons[i]]}<b>${name}</b><p>${story}</p></div>` :
      `<div class="missing">${ICON.lock}Undiscovered</div>`).join('')}</div></details>`;
}

function searchPanel(t, m) {
  const plan = searchPlan(t, m);
  if (!plan) return `<p class="searchDone">${ICON.check}Searches complete. A new clue arrives tomorrow.</p>`;
  return `<button class="btn wide huntBtn" data-hunt>${glyphs[t.id]} ${SKILLS[t.id].ability} <small>${plan.remaining} left</small></button>`;
}

function carePanel(t, m) {
  const done = todayCare(t.friend, m.t0);
  return `<div class="careRow">${CARE.map(k => `<button data-care="${k}" aria-label="${cap1(k)}${done.includes(k) ? ', done today' : ''}">
      ${glyphs[k]}${cap1(k)}${done.includes(k) ? `<i>${ICON.check}</i>` : ''}</button>`).join('')}</div>
    ${cabinButton(app.S,m)}
    ${searchPanel(t,m)}
    ${nextPanel(t,m)}
    ${dreamButton(t, m, true)}
    ${memories(t)}`;
}

function looksPanel(t) {
  const current = look(t), max = stage(t);
  const cards = POWERS.map((_, i) => {
    const n = i + 1, name = formName(t, n);
    if (n > max) return `<span role="img" aria-label="${name} locked">${ICON.lock}</span>`;
    return `<button data-look="${n}" aria-pressed="${n === current}" aria-label="Wear ${name}">
      ${portrait(t.id, null, n)}${n === current ? ICON.check : ''}</button>`;
  }).join('');
  return `<section class="closet"><div class="trailLabel">Choose a look · ${max} of 5</div>
    <div class="lookRow">${cards}</div>
    <p role="status"><b>${formName(t, current)}</b> · ${current === max ? 'Newest look' : 'Favourite look'}</p>
    <p>All ${formName(t)} abilities stay active. Choose the newest look to follow future evolutions.</p>
    </section>`;
}

function huntPanel(t, m) {
  const { sites, intro } = SKILLS[t.id];
  const plan = searchPlan(t, m);
  return `<div class="miniQuest"><div class="trailLabel">Where should we look?</div>
    <p>“${intro} ${sites[plan.site][1]}”</p>
    ${sites.map(([site], i) => `<button class="btn gh wide" data-site="${i}">${site}${ICON.chev}</button>`).join('')}
    <span role="status" class="huntTip">Follow the clue. You can try again.</span></div>`;
}

export function openCompanion() {
  const S = app.S, t = S.trail;
  if (!t) return;
  const a = {...STARTERS[t.id],get name(){return friendName(t);}}, skill = SKILLS[t.id];
  let removeListener, day = app.M.t0;
  sheet('', api => {
    const root = $('.sc', api.el);
    const action = (sound, update) => {
      setState(S);
      saveNow();
      app.emit('render');
      play(sound, S.settings.sound);
      update();
    };
    function display(mode = 'home', info = null) {
      const m = app.M, n = stage(t), {trust, mood} = bond(m, t.id);
      const reveal = mode === 'reveal', home = mode === 'home', closet = mode === 'looks';
      const appearance = reveal ? n : look(t);
      const gift = home && !info?.care ? welcome(t, m) : null;
      let content;
      if (home) {
        const care = info?.care;
        const line = care ? reaction(t, care, !info.fresh) : greeting(t, m, gift);
        content = `<div class="campSay" role="status">“${esc(line)}”</div>${carePanel(t, m)}`;
      } else if (closet) {
        content = looksPanel(t);
      } else if (reveal) {
        content = `<div class="miniQuest celebration"><div class="trailLabel">Evolution · ${n} of 5</div>
          <p>${skill.scenes[n - 1].replaceAll(STARTERS[t.id].name,a.name)}</p><b>${POWERS[n - 1]}</b></div>`;
      } else if (mode === 'hunt') {
        content = huntPanel(t, m);
      } else {
        const [name, desc] = FINDS[info.item];
        content = `<div class="miniQuest celebration"><div class="trailLabel">${info.fresh ? 'New keepsake' : 'Familiar treasure'}</div>
          <h3>${ICON[findIcons[info.item]]}${name}</h3><p>${a.name} ${skill.verb} the ${skill.sites[info.site][0].toLowerCase()}. ${desc}</p>
          <span>The latest find travels into your next chapter.</span></div>`;
      }
      const effect = reveal ? 'evolve' : mode === 'find' ? 'find' : info?.care || 'idle';
      root.innerHTML = `<div class="campStage" data-motion="${effect}">${campsite(t, appearance, gift?.key)}
        ${home && n > 1 ? `<button class="looksBtn" data-looks>${ICON.spark}Looks</button>` : ''}
        <span class="campStamp"><span>Ridge </span>camp · ${n}/5</span>
        ${home ? `<button class="pat" data-care="pet" aria-label="Pet ${a.name}"></button>` : ''}
        </div>
        <div class="campHeading"><div><h2 tabindex="-1">${formName(t)}</h2>
          <span>${appearance === n ? a.kind : formName(t, appearance).split(' ')[0] + ' look'} · ${cap1(mood)}</span>
          ${home?`<button class="nameBtn" data-rename>Rename ${ICON.chev}</button>`:''}</div>
          <div class="campMeter"><b>${ICON.Health}${trust}% bond</b>${bar(trust / 100, 'sage')}</div></div>
        ${content}
        ${home?wishButton(S):''}
        ${home ? '' : '<button class="btn wide pri" data-back>Back to camp</button>'}`;
      api.el.scrollTop = 0;
      const focus = closet ? $('[data-look][aria-pressed="true"]',root) : info?.care ? $(`.careRow [data-care="${info.care}"]`, root) : $('h2',root);
      focus?.focus({preventScroll:true});
    }
    root.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || api.closed || S !== app.S) return;
      const d = button.dataset, now = app.now();
      if (sod(now) !== day) { setState(S); app.emit('render'); return; }
      const m = { ...app.M, now };
      if (d.act === 'cabin') { api.close(); openCabin(); return; }
      if (d.act === 'ferry') { api.close(); goFerry(); return; }
      if (d.act === 'wish') { api.close(); openWishes(); return; }
      if (d.rename!=null) return nameSheet(t.id,t.friend.nickname,name=>{
        if (rename(t,name)) action(t.id,()=>display());
      });
      if (d.act === 'dream') { api.close(); openDream(); return; }
      if (d.back != null) display();
      if (d.looks != null) display('looks');
      if (d.look != null && wear(t, Number(d.look))) action(t.id, () => display('looks'));
      if (d.care) {
        const fresh = interact(t, m, d.care);
        action(d.care, () => display('home', {care: d.care, fresh}));
      }
      if (d.evolve != null && evolve(t,m)) action('evolve', () => display('reveal'));
      if (d.hunt != null && searchPlan(t,m)) {
        play(t.id,S.settings.sound);
        display('hunt');
      }
      if (d.site != null) {
        const site = Number(d.site), result = search(t, m, site);
        if (result) action('find', () => display('find', {...result,site}));
        else {
          button.disabled = true;
          $('.huntTip',root).textContent = `No luck at the ${skill.sites[site][0].toLowerCase()}. Try another spot.`;
          $$('[data-site]',root).find(b => !b.disabled)?.focus();
        }
      }
    });
    display();
    removeListener = app.on('render', () => {
      if (S === app.S && day !== app.M.t0) { day = app.M.t0; display(); }
    });
  }, {label: `Camp with ${a.name}`, cls: 'companionSheet', onClose: () => removeListener?.()});
}
