// The small formats Together sends. Pure, so they can be tested without a network.

export const topic = id => 'world:' + id;
const ACTS = ['', 'sit', 'wave', 'cheer'];

// One movement message is about 20 characters: place to the nearest 5 cm, facing, and what the person is doing.
export function packMove(m, mode) { const r = v => Math.round(v * 20); return [r(m.x), r(m.z), Math.round((((m.r % 6.2832) + 6.2832) % 6.2832) * 40), Math.max(0, ACTS.indexOf(m.act || '')), mode === 'walk' ? 1 : 0].join(','); }
export function unpackMove(s) { if (typeof s !== 'string' || !/^-?\d{1,3},-?\d{1,3},\d{1,3},[0-3],[01]$/.test(s)) return null; const [x, z, r, a] = s.split(',').map(Number); return Math.hypot(x, z) > 600 ? null : { x: x / 20, z: z / 20, r: r / 40, act: ACTS[a] || null }; }

const EVIDENCE = { MANUAL: 'SELF_REPORTED', SMS: 'SMS_SUPPORTED', PASTE: 'DOCUMENT_SUPPORTED', SCREENSHOT: 'DOCUMENT_SUPPORTED', STATEMENT: 'DOCUMENT_SUPPORTED' };
// What a shared world gets told about one goal: an id, an amount, a day and how it was recorded. No notes, shops or accounts.
// An entry taken back after it was sent is followed by its opposite, never by silence.
export function savings(entries, goal, known) {
  const out = [];
  for (const e of [...entries].reverse()) {
    let n = 0; if (e.kind === 'SAVE' && e.goal === goal) n = e.amount; else if (e.kind === 'WITHDRAW' && e.goal === goal) n = -e.amount; else if (e.kind === 'MOVE') n = e.to === goal ? e.amount : e.goal === goal ? -e.amount : 0; if (!n) continue;
    const id = `${e.id}.${e.at}`, item = { id, amount: n, day: e.day, evidence: ['SELF_REPORTED', 'DOCUMENT_SUPPORTED', 'SMS_SUPPORTED'].includes(e.evidence) ? e.evidence : EVIDENCE[e.source] || 'SELF_REPORTED' };
    if (!e.reversed) { if (!known.has(id)) out.push(item); } else if (known.has(id) && !known.has(id + '~')) out.push({ ...item, id: id + '~', amount: -n });
  }
  return out;
}
