// node tools/ai/bench.mjs <engine> <model.gguf> [threads] [tuned|held]: how often a model picks the right tool with the right values, how fast, and in how much memory.
import { readFileSync } from 'node:fs';
import { GROUP, SOLO, catAsk, editAsk, goalIn, numbersIn, pickGrammar, pickHead, pickTail, readEdit, toolOf } from '../../web/js/ai/prompt.js';
import { periodIn } from '../../web/js/ai/tools.js';
import { openHost } from './host.mjs';
import { GOALS, HELD_OUT, QUESTIONS } from './questions.mjs';
const [bin, model, threads = 4, set = 'tuned'] = process.argv.slice(2), think = /qwen/i.test(model), h = openHost(bin, model, threads), up = await h.up, LIST = set === 'held' ? HELD_OUT : QUESTIONS;
const mem = () => { const s = readFileSync(`/proc/${h.pid}/status`, 'utf8'); return Object.fromEntries(['VmHWM', 'RssAnon', 'RssFile'].map(k => [k, Math.round(Number(s.match(new RegExp(`${k}:\\s+(\\d+)`))[1]) / 1024)])); };
let tool = 0, full = 0, same = 0, twice = 0, kept = 0; const ms = [], misses = []; const warm = await h.run({ head: pickHead(SOLO), tail: '', max: 0 });
for (const [i, { q, o, side }] of LIST.entries()) {
  const group = side === 'group', tools = group ? GROUP : SOLO, goals = group ? [] : GOALS, t0 = Date.now(), r = await h.run({ head: pickHead(tools), tail: pickTail({ text: q, goals }, think), grammar: pickGrammar(tools, q), max: 10 }), out = { tool: toolOf(r.text) }, n = numbersIn(q);
  if (out.tool === 'calculate_cutback') Object.assign(out, { category: (await h.run(catAsk(q, think))).text, percent: n.percents[0] }); if (out.tool === 'propose_world_modification') { const e = editAsk(q, think); if (e) Object.assign(out, readEdit((await h.run(e)).text)); }; Object.assign(out, { amount: n.amounts[0], month: n.months[0], period: periodIn(q), goal: goalIn(q, goals) });
  ms.push(Date.now() - t0); kept = Math.max(kept, r.kept); const good = Object.entries(o).every(([k, v]) => k === 'topic' || out[k] === v); tool += out.tool === o.tool; full += good; if (!good) misses.push(`  ${q}\n      ${JSON.stringify(out)}`);
  if (i % 6 === 0) { twice++; same += (await h.run({ head: pickHead(tools), tail: pickTail({ text: q, goals }, think), grammar: pickGrammar(tools, q), max: 10 })).text === r.text; }
}
ms.sort((a, b) => a - b); const free = await h.run({ head: '<|im_start|>system\nYou are Pip.<|im_end|>\n', tail: `<|im_start|>user\nTell me about red pandas in a paragraph.<|im_end|>\n<|im_start|>assistant\n${think ? '<think>\n\n</think>\n\n' : ''}`, max: 60 });
console.log(JSON.stringify({ model: up.name, file: model.split('/').pop(), set, threads: +threads, startMs: up.ms, rightTool: `${tool}/${LIST.length}`, rightEverything: `${full}/${LIST.length}`, sameAnswerTwice: `${same}/${twice}`, promptTokens: warm.prompt, readTokensPerSecond: Math.round(warm.prompt / warm.read * 1000), writeTokensPerSecond: Math.round(free.made / free.write * 1000), medianMs: ms[ms.length >> 1], slowestMs: ms.at(-1), keptStateMB: Math.round(kept / 1e6), memoryMB: mem() })); console.log(misses.join('\n')); h.close();
