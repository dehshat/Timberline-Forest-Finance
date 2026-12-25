// Icons, bottom sheets and toasts.

const I = {
  valley: '<path d="M3 19 9.5 7l4 7 2-3L21 19Z"/><path d="m8 10 1.5 1.5L11 10"/>', money: '<rect x="4" y="3.5" width="16" height="17" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
  goals: '<path d="M8 21h8M10 21l1-9h2l1 9M8 12h8"/><path d="M12 9c-2-1.2-2-3.2 0-6 2 2.8 2 4.8 0 6Z"/>', journal: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3Z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>',
  learn: '<path d="M6 21V4"/><path d="M6 5h12l-3 4 3 4H6"/>', minus: '<path d="M5 12h14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="m5 12.5 4.5 4.500L19 7.5"/>', seed: '<path d="M12 21v-9"/><path d="M12 13C7 13 5 10 5 6c5 0 7 3 7 7ZM12 11c0-3.5 2-6 7-6 0 4-2 6-7 6Z"/>',
  map: '<path d="M12 21s6-5.7 6-11a6 6 0 1 0-12 0c0 5.3 6 11 6 11Z"/><circle cx="12" cy="10" r="2.2"/>', pen: '<path d="M4 20l1-4L16.5 4.500a2 2 0 0 1 3 3L8 19Z"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  flame: '<path d="M12 21c-4 0-6-2.5-6-5.5 0-4 4-5.5 4.5-11.5 4 2.5 7.5 6.5 7.5 11 0 3.5-2 6-6 6Z"/>', wait: '<circle cx="12" cy="12" r="8"/><path d="M12 7.500V12l3 2"/>', go: '<path d="m9 5 7 7-7 7"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6Z"/>', compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>', laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M3 19h18"/>',
  tag: '<path d="M4 12.500V5h7.500L20 13.500 13.500 20Z"/><circle cx="8" cy="9" r="1.200"/>', coins: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.700 3.100 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3.100 3 7 3s7-1.300 7-3v-5"/>', stone: '<path d="M6 20 7.500 7 11 4h4l2.500 4L19 20Z"/><path d="M10.500 11h4M10 15h5"/>',
  walk: '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><circle cx="12" cy="15" r="5"/><path d="M12 13v4"/>', cart: '<path d="M3 5h3l2.500 10h9L20 8H7"/><circle cx="9.500" cy="19" r="1.600"/><circle cx="16.500" cy="19" r="1.600"/>', radio: '<path d="M12 13v8M8.500 9.500a4.500 4.500 0 0 1 7 0M5.500 7a8.500 8.500 0 0 1 13 0"/><circle cx="12" cy="12" r="1.300"/>', lantern: '<path d="M8 9h8l-1 9H9ZM9 6h6M12 3v3M10 21h4"/>', camp: '<path d="M12 5 3 20h18ZM12 12l-4 8M12 12l4 8"/>',
};
export const icon = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

let open = null;
// A modal bottom sheet. bind(root, close) wires its controls.
export function sheet(title, body, bind, { locked = false, onClose } = {}) {
  closeSheet();
  const d = document.createElement('dialog'); d.className = 'sheet'; d.setAttribute('aria-labelledby', 'sheetT');
  d.innerHTML = `<div class="sheet-in"><header><h2 id="sheetT">${title}</h2>${locked ? '' : `<button class="ib" data-x aria-label="Close">${icon('close')}</button>`}</header>${body}</div>`;
  document.body.append(d); d.showModal(); open = { d, onClose, locked };
  d.addEventListener('cancel', e => { e.preventDefault(); if (!locked) closeSheet(); });
  d.addEventListener('click', e => { if (!locked && (e.target === d || e.target.closest('[data-x]'))) closeSheet(); });
  bind?.(d, closeSheet);
  return d;
}
export function closeSheet() { if (!open) return false; const o = open; open = null; o.d.close(); o.d.remove(); o.onClose?.(); return true; }
export const sheetOpen = () => !!open;
export const sheetLocked = () => !!open?.locked;

let tT;
export function toast(msg, undo) {
  const t = $('#toast'); clearTimeout(tT); t.innerHTML = ''; t.append(msg);
  if (undo) { const b = document.createElement('button'); b.textContent = 'Undo'; b.onclick = () => { t.hidden = true; undo(); }; t.append(b); }
  t.hidden = false; tT = setTimeout(() => { t.hidden = true; }, undo ? 6000 : 3200);
}
