// The radio tab: the Lookout's dispatches and a chat that runs entirely on the phone.

import { app, addEntry, removeEntry, restoreEntry, saveNow } from '../app.js';
import { $, $$, toast } from '../ui.js';
import { parseBankText } from '../parse.js';
import { esc, uid, sod, dayLabel, toINR } from '../util.js';
import { ICON } from '../catalog.js';
import { respond, suggestions } from '../ai/engine.js';
import { haptic } from '../native.js';
import { txRow, catBars, stamp } from './common.js';

let H = {}, busy = false, typing = false;
const MAX_CHAT = 120;

export function initRadio(handlers) {
  H = handlers;
  const el = $('#radio');
  el.innerHTML = `
<div class="ph"><div><h1>Radio</h1><p class="freq">CH-04, the Lookout</p></div><button class="ondev" id="aiInfo">${ICON.lock}On this phone</button></div>
<div class="msgs" id="msgs" aria-live="polite"></div>
<div class="chatspace"></div>
<form class="composer" id="composer" autocomplete="off">
  <div class="sugg" id="sugg"></div>
  <div class="inrow"><input id="ask" type="text" enterkeyhint="send" maxlength="200" placeholder="Ask, or log 240 coffee" aria-label="Message the Lookout"><button class="btn pri" type="submit" aria-label="Send">${ICON.send}</button></div>
</form>`;
  $('#aiInfo').onclick = () => H.aiInfo?.();
  $('#composer').addEventListener('submit', e => { e.preventDefault(); send($('#ask').value); });
  // Typing hides the tab bar and lowers the composer. Keep the chat pinned to its latest message.
  const setTyping = on => {
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 80;
    document.body.classList.toggle('typing', on);
    if (atEnd) requestAnimationFrame(() => window.scrollTo(0, document.documentElement.scrollHeight));
  };
  $('#ask').addEventListener('focus', () => setTyping(true));
  $('#ask').addEventListener('blur', () => setTimeout(() => setTyping(false), 120));
  $('#sugg').addEventListener('click', e => { const b = e.target.closest('button'); if (b) send(b.textContent); });
  $('#msgs').addEventListener('click', onAction);
}

export function prefillRadio(text) { const a = $('#ask'); if (a) { a.value = text; a.focus(); } }

/* ---------- rendering ---------- */
export function renderRadio({ scroll = false } = {}) {
  const S = app.S, M = app.M;
  if (!S || !M) return;
  const items = [
    ...S.dispatches.map(d => ({ ...d, role: 'disp' })),
    ...S.chat,
  ].sort((a, b) => a.t - b.t);
  let html = '', day = null;
  for (const it of items) {
    const d = sod(it.t);
    if (d !== day) { day = d; html += `<div class="daysep">${esc(dayLabel(it.t, M.now))}</div>`; }
    html += msgHTML(it);
  }
  if (typing) html += `<div class="msg lk typing" aria-label="The Lookout is typing"><i></i><i></i><i></i></div>`;
  $('#msgs').innerHTML = html || '<p class="empty">Radio is quiet.</p>';
  $('#sugg').innerHTML = suggestions(ctx()).map(s => `<button type="button">${esc(s)}</button>`).join('');
  if (scroll) scrollBottom();
}

function msgHTML(it) {
  if (it.role === 'you') return `<div class="msg you">${esc(it.text)}</div>`;
  const disp = it.role === 'disp';
  return `<div class="msg lk${disp ? ' disp' : ''}" data-id="${esc(it.id)}"><span class="st">${stamp(it.t)}</span>${esc(it.text)}${it.card ? cardHTML(it.card) : ''}${!it.done && it.acts?.length ? `<div class="acts">${it.acts.map((a, i) => `<button class="btn sm ${i === 0 ? 'pri' : 'gh'}" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>` : ''}</div>`;
}

function cardHTML(c) {
  const fmt = v => app.fmt(v);
  if (c.type === 'cats') return `<div class="card">${catBars(c.cats, c.total, fmt)}</div>`;
  if (c.type === 'entries') return `<div class="card">${c.items.length ? c.items.map(t => txRow(t, fmt, app.now(), 'day')).join('') : '<p class="empty">No entries.</p>'}</div>`;
  if (c.type === 'log') {
    const e = c.entry;
    return `<div class="card"><div class="kv" style="margin-top:0"><span>Amount</span><b class="mono">${fmt(e.amount)}</b><span>${e.type === 'saving' ? 'Goes to' : 'Category'}</span><b>${esc(e.type === 'saving' ? app.S.goal.name : e.category)}</b><span>Note</span><b>${esc(e.note)}</b></div></div>`;
  }
  if (c.type === 'stats') return `<div class="card"><div class="kv" style="margin-top:0">${c.rows.map(([k, v]) => `<span>${esc(k)}</span><b class="mono">${esc(v)}</b>`).join('')}</div></div>`;
  return '';
}

function scrollBottom() {
  requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'auto' }));
}

const ctx = () => ({ S: app.S, M: app.M, now: app.now(), fmt: v => app.fmt(v) });

/* ---------- sending ---------- */
export function send(raw) {
  const text = String(raw || '').trim().slice(0, 200);
  if (!text || busy) return;
  const S = app.S;
  $('#ask').value = '';
  const sensitive=/\b(debited|credited|a\/c|upi|txn|vpa|avl bal|neft|imps|otp)\b/i.test(text) && /\d/.test(text);
  pushChat({ id: uid(), t: app.now(), role: 'you', text:sensitive?'[Private message hidden]':text });
  busy = true; typing = true;
  renderRadio({ scroll: true });
  let reply;
  try {
    if (sensitive && /\botp\b/i.test(text)) {
      reply={text:'Keep verification codes private. Enter just the amount and merchant.'};
    } else if (sensitive) {
      const bank=parseBankText(text);
      if (!bank) reply={text:'Enter just the amount and merchant to log this payment.'};
      else if (bank.type==='income') reply={text:'That looks like income. Only expenses and savings go on this ledger.'};
      else {
        const entry={amount:toINR(bank.amount,bank.currency),type:bank.type,category:bank.category,note:bank.merchant};
        reply={text:'Log '+app.fmt(entry.amount)+' under '+entry.category+'?',card:{type:'log',entry},
          acts:[{label:'Log it',act:'log',arg:entry}]};
      }
    } else reply=respond(text,ctx());
  } catch (e) { console.error(e); reply = { text: 'Static on the line. Try asking that another way.' }; }
  const delay = Math.min(900, 280 + reply.text.length * 6);
  setTimeout(() => {
    typing = false; busy = false;
    if (S!==app.S) return;
    pushChat({ id: uid(), t: app.now(), role: 'lk', text: reply.text, card: reply.card, acts: reply.acts });
    saveNow();
    if (S.settings.haptics) haptic('light');
    renderRadio({ scroll: true });
  }, delay);
}

function pushChat(m) {
  const S = app.S;
  S.chat.push(m);
  if (S.chat.length > MAX_CHAT) S.chat.splice(0, S.chat.length - MAX_CHAT);
}

function onAction(e) {
  const tx = e.target.closest('[data-tx]');
  if (tx) { H.entry?.(tx.dataset.tx); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const msgEl = b.closest('[data-id]'), m = app.S.chat.find(x => x.id === msgEl?.dataset.id);
  const a = m?.acts?.[+b.dataset.act];
  if (!a) return;
  if (a.act === 'log') {
    m.done = true;
    if (H.logged) H.logged(a.arg, 'radio'); else addEntry(a.arg, 'radio');
    renderRadio({ scroll: true });
    return;
  }
  if (a.act === 'remove') {
    m.done = true;
    const t = removeEntry(a.arg);
    if (t) {
      pushChat({ id: uid(), t: app.now(), role: 'lk', text: `Took ${app.fmt(t.amount)} for ${t.note} off the ledger.` });
      toast('Entry deleted.', 'Undo', () => restoreEntry(t));
    }
    saveNow();
    renderRadio({ scroll: true });
    return;
  }
  if (a.act === 'dismiss') { m.done = true; saveNow(); renderRadio(); return; }
  if (a.act === 'ask') { send(a.arg); return; }
  if (a.act === 'edit') { m.done = true; saveNow(); H.log?.({ text: a.arg }); renderRadio(); return; }
  if (a.act === 'tab') return H.tab?.(a.arg);
  H[a.act]?.(a.arg);
}

export const radioHasInput = () => !!$('#ask')?.value;
export const radioMsgs = () => $$('#msgs .msg').length;
