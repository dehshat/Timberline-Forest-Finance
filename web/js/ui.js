// Small UI primitives: bottom sheets, toasts and confirmations.

import { esc } from './util.js';
import { ICON } from './catalog.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- sheets ---------- */
const stack = [];
export const sheetCount = () => stack.length;

export function sheet(html, onMount, { cls = '', label = 'Dialog', onClose } = {}) {
  const w = document.createElement('div');
  w.className = 'sw ' + cls;
  w.innerHTML = `<div class="scrim"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab" aria-hidden="true"><i></i></div><button class="x" aria-label="Close">${ICON.close}</button><div class="sc"></div></div>`;
  $('.sc', w).innerHTML = html;
  ($('#sheets') || document.body).append(w);
  const el = $('.sheet', w), prevFocus = document.activeElement;
  const api = { w, el, closed: false, close, refresh: null };
  function close() {
    if (api.closed) return;
    api.closed = true;
    w.classList.remove('open');
    el.style.transform = '';
    setTimeout(() => w.remove(), 340);
    const i = stack.indexOf(api);
    if (i >= 0) stack.splice(i, 1);
    if (!stack.length) document.body.classList.remove('lock');
    try { prevFocus?.focus?.({ preventScroll: true }); } catch (e) { /* ignore */ }
    onClose?.();
  }
  $('.scrim', w).addEventListener('click', close);
  $('.x', w).addEventListener('click', close);
  // drag the handle down to dismiss
  const g = $('.grab', w);
  let y0 = null, dy = 0;
  g.addEventListener('pointerdown', e => { y0 = e.clientY; dy = 0; g.setPointerCapture(e.pointerId); el.style.transition = 'none'; });
  g.addEventListener('pointermove', e => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); el.style.transform = `translate(-50%,${dy}px)`; });
  const end = () => { if (y0 == null) return; y0 = null; el.style.transition = ''; if (dy > 90) close(); else el.style.transform = ''; };
  g.addEventListener('pointerup', end);
  g.addEventListener('pointercancel', end);
  stack.push(api);
  document.body.classList.add('lock');
  onMount?.(api);
  requestAnimationFrame(() => requestAnimationFrame(() => {
    w.classList.add('open');
    const f = $('[autofocus]', el) || $('h2', el);
    if (f) { if (!f.hasAttribute('tabindex') && f.tagName === 'H2') f.setAttribute('tabindex', '-1'); f.focus({ preventScroll: true }); }
  }));
  return api;
}
export function closeTop() { const s = stack[stack.length - 1]; if (s) { s.close(); return true; } return false; }
export function closeAll() { [...stack].forEach(s => s.close()); }
export function refreshSheets() { stack.forEach(s => s.refresh?.()); }
addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) closeTop(); });

export function confirmSheet(title, body, ok, fn, { danger = false } = {}) {
  sheet(`<h2>${esc(title)}</h2><p class="sd">${esc(body)}</p><div class="g2"><button class="btn gh" data-c="no">Cancel</button><button class="btn ${danger ? 'dg' : 'pri'}" data-c="yes">${esc(ok)}</button></div>`, api => {
    $('[data-c="no"]', api.el).onclick = api.close;
    $('[data-c="yes"]', api.el).onclick = () => { api.close(); fn(); };
  }, { label: title });
}

/* ---------- toast ---------- */
let toastT = null, toastFn = null;
export function toast(msg, label, fn, ms = 4200) {
  const t = $('#toast');
  if (!t) return;
  $('#toastMsg').textContent = msg;
  const b = $('#toastBtn');
  b.textContent = label || '';
  toastFn = fn || null;
  t.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('show'), ms);
}
export function initToast() {
  $('#toastBtn')?.addEventListener('click', () => {
    const f = toastFn;
    $('#toast').classList.remove('show');
    toastFn = null;
    f?.();
  });
}

/* ---------- small builders ---------- */
export const bar = (p, cls = '') => `<div class="bar ${cls}"><i style="width:${(Math.max(0, Math.min(1, p)) * 100).toFixed(1)}%"></i></div>`;
export const icon = (k, cls = 'ico') => `<span class="${cls}" aria-hidden="true">${ICON[k] || ICON.Other}</span>`;
