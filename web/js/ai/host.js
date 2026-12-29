// Reaches the language model that ships inside the Android app. There is no other place to go: with no model in the
// build, Pip says so. Nothing is ever sent to a server instead.
const N = () => globalThis.TimberlineNative; const waiting = new Map(); let last = 0;
export function modelState() { const t = globalThis.TimberlinePip; if (t) return t.state; try { return N()?.aiState ? JSON.parse(N().aiState()) : { state: 'none' }; } catch (e) { return { state: 'none' }; } }
export function heard(id, json) { const f = waiting.get(Number(id)); waiting.delete(Number(id)); f?.(JSON.parse(json)); }
export const host = {
  run({ head, tail, grammar = '', max = 120 }) { const t = globalThis.TimberlinePip; if (t) return t.run({ head, tail, grammar, max }); return new Promise(done => { const id = ++last; waiting.set(id, done); N().aiAsk(id, head, tail, grammar, max); }); },
  cancel() { const t = globalThis.TimberlinePip; if (t) return t.cancel?.(); for (const f of waiting.values()) f({ end: 'stopped', text: '' }); waiting.clear(); N()?.aiCancel?.(last); },
};
