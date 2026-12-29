// Thin wrapper over the Android bridge (window.TimberlineNative) with browser fallbacks.
// The Android shell calls back into window.TimberlineBridge.

import { heard } from './ai/host.js';

const N = () => globalThis.TimberlineNative;
export const isAndroid = () => !!N();

let fileWaiter = null, textWaiter = null;
const handlers = { back: () => false, shared: () => {}, resume: () => {}, notice: () => {}, sms: () => {} };

globalThis.TimberlineBridge = {
  // Returns true when the web app handled the back press (closed a sheet or changed tab).
  onBack: () => { try { return !!handlers.back(); } catch (e) { return false; } },
  onFile: text => { const w = fileWaiter; fileWaiter = null; w?.resolve(text); },
  onFileError: msg => { const w = fileWaiter; fileWaiter = null; w?.reject(new Error(msg || 'cancelled')); },
  onShared: text => handlers.shared(text),
  onResume: () => handlers.resume(),
  onNotice: msg => handlers.notice(msg),
  onText: text => { const w = textWaiter; textWaiter = null; w?.(text); },
  onAi: (id, json) => heard(id, json),
  onSms: state => handlers.sms(JSON.parse(state)),
  setInsets: (top, bottom) => {
    const s = document.documentElement.style;
    s.setProperty('--nat-top', top + 'px');
    s.setProperty('--nat-bottom', bottom + 'px');
  },
};

export function onBack(fn) { handlers.back = fn; }
export function onShared(fn) { handlers.shared = fn; }
export function onResume(fn) { handlers.resume = fn; }
export function onNotice(fn) { handlers.notice = fn; }
export function onSms(fn) { handlers.sms = fn; }
// The words in one picture the person picks. Empty when they back out or nothing could be read.
export function readPicture() { return new Promise(done => { textWaiter?.(''); textWaiter = done; N().pickImage(); }); }
export const smsState = () => { try { return N()?.smsState ? JSON.parse(N().smsState()) : null; } catch (e) { return null; } };
export const setSms = on => N()?.setSms?.(on);
// Tells the Android shell the first screen is drawn, so it can drop the launch screen.
export function ready() { try { N()?.ready?.(); } catch (e) { /* optional */ } }

export function haptic(kind = 'light') {
  try {
    if (N()?.haptic) N().haptic(kind);
    else navigator.vibrate?.(kind === 'heavy' ? 18 : kind === 'success' ? [8, 40, 12] : 6);
  } catch (e) { /* optional */ }
}

export const canRemind = () => !!N()?.setReminder;
export function setReminder(on, time, title, body) {
  const [h, m] = String(time || '20:30').split(':').map(Number);
  try { return N()?.setReminder?.(!!on, h || 0, m || 0, title, body) ?? false; } catch (e) { return false; }
}

export function consumeSharedText() {
  try { return N()?.consumeSharedText?.() || ''; } catch (e) { return ''; }
}

// Only ever called from a tap on Paste.
export async function readClip() {
  try { if (N()?.readClipboard) return N().readClipboard() || ''; return (await navigator.clipboard.readText()) || ''; } catch (e) { return ''; }
}
// 'check' or 'log' when the app was opened from a shortcut or the widget, once.
export function consumeAction() { try { return N()?.consumeAction?.() || ''; } catch (e) { return ''; } }

export function exitApp() { try { N()?.exitApp?.(); } catch (e) { /* ignore */ } }
export function appVersion() { try { return N()?.appVersion?.() || 'web'; } catch (e) { return 'web'; } }

/* ---------- files ---------- */
export async function saveTextFile(filename, text, mime = 'application/json') {
  if (N()?.saveFile) {
    return new Promise((resolve, reject) => { fileWaiter = { resolve, reject }; N().saveFile(filename, text, mime); });
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
export async function openTextFile() {
  if (N()?.openFile) {
    return new Promise((resolve, reject) => { fileWaiter = { resolve, reject }; N().openFile('application/json'); });
  }
  return new Promise((resolve, reject) => {
    const inp = Object.assign(document.createElement('input'), { type: 'file', accept: '.json,application/json' });
    inp.onchange = () => {
      const f = inp.files?.[0];
      if (!f) { reject(new Error('cancelled')); return; }
      f.text().then(resolve, reject);
    };
    inp.click();
  });
}

/* ---------- sharing ---------- */
export async function shareImage(blob, text, filename = 'timberline.png') {
  if (N()?.shareImage) {
    const b64 = await blobToBase64(blob);
    N().shareImage(b64, text || '');
    return 'shared';
  }
  const file = new File([blob], filename, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'shared'; } catch (e) { if (e?.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'downloaded';
}
export async function shareText(text) {
  if (N()?.shareText) { N().shareText(text); return 'shared'; }
  if (navigator.share) { try { await navigator.share({ text }); return 'shared'; } catch (e) { return 'cancelled'; } }
  try { await navigator.clipboard.writeText(text); return 'copied'; } catch (e) { return 'failed'; }
}
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
