// The one door to the money engine. On Android the engine runs in Kotlin and stores rows in an encrypted database.
// In a browser the same engine runs from its JavaScript build and the rows sit in local storage.
// Either way a command is stored completely before it counts, or it is taken back.

import { dayOf } from '../util.js';

export const KEY = 'timberline.core.v1';
export class CoreError extends Error { constructor(code, message) { super(message || 'That didn\'t work.'); this.code = code; } }

async function webHost(store) {
  const { createEngine } = await import('./engine.mjs'); const raw = store.getItem(KEY); let rows = [];
  if (raw) { try { rows = JSON.parse(raw); if (!Array.isArray(rows)) throw 0; } catch (e) { throw new CoreError('unreadable', 'Your saved records can\'t be read.'); } }
  const map = new Map(rows.map(r => [`${r.t}/${r.id}`, r])), engine = createEngine(JSON.stringify(rows));
  return json => {
    const out = JSON.parse(engine.call(json)); if (!out.ok || !out.changes?.length) return out; const old = out.changes.map(c => [`${c.t}/${c.id}`, map.get(`${c.t}/${c.id}`)]);
    for (const c of out.changes) { const k = `${c.t}/${c.id}`; if (c.v === null) map.delete(k); else map.set(k, c); }
    try { store.setItem(KEY, JSON.stringify([...map.values()])); } catch (e) { for (const [k, v] of old) if (v) map.set(k, v); else map.delete(k); engine.rollback(); return { ok: false, error: 'storage', message: 'There\'s no room left to save that. Nothing was changed.' }; }
    return out;
  };
}
export async function openCore({ native = globalThis.TimberlineNative, store = globalThis.localStorage, clock = () => Date.now() } = {}) {
  let call; if (native?.core) { const s = JSON.parse(native.coreOpen()); if (!s.ok) throw new CoreError(s.error, s.message); call = json => JSON.parse(native.core(json)); } else call = await webHost(store);
  return { run(cmd, args = {}) { const now = clock(), o = call(JSON.stringify({ ...args, cmd, now, today: dayOf(now) })); if (!o.ok) throw new CoreError(o.error, o.message); return o.result; } };
}
