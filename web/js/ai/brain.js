// Puts one question through the on-device model. The model decides which tool fits, what to change and what a world should
// hold, and it does the open conversation. Every sentence with a figure in it is written by tools.js.

import { BUILD_KINDS } from '../engine/spec.js';
import { GROUP, HELP, PUBLIC, SAY_GRAMMAR, SAY_HEAD, SOLO, buildGrammar, buildHead, buildTail, catAsk, clean, designAsk, editAsk, helpAsk, pickGrammar, pickHead, pickTail, placeAsk, readDesign, readEdit, sayTail, toolOf } from './prompt.js';
import { readWish } from '../engine/blueprint.js';
import { useTool } from './tools.js';

const DID = /\bI(?:'ve| have|'ll| will| can)? (?:just |already |now )?(?:book|booked|pay|paid|transfer|transferred|move|moved|record|recorded|buy|bought|send|sent|deduct|save|saved|set aside)\b/i;
// Open talk may not state prices or invent large numbers. Returns the reply if it can be shown, or null.
export function trusted(reply, question) {
  const t = clean(reply, 420).replace(/^["']|["']$/g, '').replace(/\p{Extended_Pictographic}|\uFE0F/gu, '').replace(/\s+/g, ' ').trim(), nums = x => (String(x).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(n => Number(n.replace(/,/g, ''))); if (t.length < 2 || !/[a-z]/i.test(t)) return null;
  const known = nums(question); if (nums(t).some(n => n > 31 && !known.includes(n)) || /[₹$£€]|\b(rs|rupees?|dollars?|euros?|pounds?|yen|lakhs?|crores?|thousand|million)\b/i.test(t) || DID.test(t)) return null;
  // Finish on a whole sentence when the length limit cut one short.
  if (/[.!?…]$/.test(t)) return t; const end = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? ')); return end > 20 ? t.slice(0, end + 1) : t.length < 200 ? `${t}.` : null;
}
const isTrip = t => /\b(trip|travel|visa|flight|fly|hotel|season|weather|visit|pack|itinerary|safari|days? (in|of)|best (time|month))\b/i.test(t);
const HELLO = /^\s*(hi|hey|hello|good (morning|evening|afternoon)|namaste|yo)\b.{0,16}$/i;

export function createBrain(host, { think = true, info } = {}) {
  let turn = 0; const ask = async (o, id) => { const r = await host.run(o); if (id !== turn || r.end === 'stopped') throw Object.assign(new Error('stopped'), { code: 'stopped' }); if (r.end.startsWith('error')) throw Object.assign(new Error(r.end), { code: r.end.slice(6) }); return r; };
  const me = {
    ready: true, info, cancel() { turn++; host.cancel?.(); }, forget() { turn++; host.cancel?.(); },
    // Reads the fixed instructions in ahead of time, so the first question isn't slow.
    async warm(tools = SOLO) { const id = turn; for (const head of [pickHead(tools), SAY_HEAD]) await ask({ head, tail: '', max: 0 }, id); },
    // Two choices, both from fixed lists. A place the person's own words already settle isn't put to the model.
    async blueprint(wish) { const id = ++turn, w = readWish(wish), theme = w.matched ? w.blueprint.theme : (await ask(placeAsk(wish, think), id)).text.trim(), d = designAsk(theme, wish, think); return readDesign(theme, (await ask(d, id)).text, d.mentioned); },
    // ctx is what tools.js needs, plus { personal, before }. onStage is told what is really going on.
    async reply(text, ctx, { onStage = () => {} } = {}) {
      const id = ++turn, q = clean(text), tools = ctx.group ? GROUP : ctx.personal === false ? PUBLIC : SOLO, goals = ctx.group || ctx.personal === false ? [] : ctx.view.goals.map(g => g.name); onStage('reading');
      const p = await ask({ head: pickHead(tools), tail: pickTail({ text: q, goals }, think), grammar: pickGrammar(tools, q), max: 10 }, id), tool = HELLO.test(q) ? 'talk' : toolOf(p.text.trim()) || 'talk'; let args = {};
      if (tool === 'calculate_cutback') { onStage('sums'); args.category = (await ask(catAsk(q, think), id)).text.trim(); }
      if (tool === 'propose_world_modification') {
        onStage('drawing'); const e = editAsk(q, think); args = e ? readEdit((await ask(e, id)).text) : { change: null };
        if (args.change === 'custom') { args.spec = JSON.parse((await ask({ head: buildHead, tail: buildTail(args.what, q, think), grammar: buildGrammar(args.what), max: 160 }, id)).text); if (!BUILD_KINDS[args.what]) args.change = null; }
        if (args.change === 'swap' && args.what === args.other) args.change = null;
      }
      if (tool !== 'talk') { onStage('sums'); return { ...useTool(tool, q, ctx, args), by: 'app' }; }
      if (!HELLO.test(q) && /\b(how|where|what|which|can|does|why|is|are|do)\b/i.test(q) && !isTrip(q)) { const page = (await ask(helpAsk(q, think), id)).text.trim(); if (HELP[page]) return { tool, plain: HELP[page][1], rows: [], action: null, by: 'app', help: page }; }
      onStage('writing'); const trip = isTrip(q), r = await ask({ head: SAY_HEAD, tail: sayTail({ text: q, note: trip ? 'Give general knowledge, without prices or live facts.' : '', before: (ctx.before || []).slice(-4) }, think), grammar: SAY_GRAMMAR, max: 90 }, id), said = trusted(r.text, q);
      return { tool, plain: said || 'I\'m not sure about that one. I can help with your goals, your spending, a price you\'re looking at, or changing this island.', rows: [], action: null, by: said ? 'pip' : 'app', general: trip && !!said };
    },
  };
  return me;
}
