// Talks to the terminal build of the engine (host.cpp), with the same start and cancel shape the phone has.
import { spawn } from 'node:child_process';
export function openHost(bin, model, threads = 4) {
  const p = spawn(bin, [model, String(threads)], { stdio: ['pipe', 'pipe', 'inherit'] }), queue = []; let buf = Buffer.alloc(0), ready; const up = new Promise((f, no) => { ready = f; p.on('exit', c => no(new Error(`engine closed ${c}`))); });
  p.stdout.on('data', d => { buf = Buffer.concat([buf, d]); for (;;) { const i = buf.indexOf(10); if (i < 0) return; const line = buf.subarray(0, i).toString();
    if (line[0] === '+') { const n = Number(line.slice(1)); if (buf.length < i + 1 + n) return; const job = queue[0]; job.text += buf.subarray(i + 1, i + 1 + n).toString(); job.onText?.(job.text); buf = buf.subarray(i + 1 + n); continue; }
    buf = buf.subarray(i + 1); if (line[0] === '=') { const [end, prompt, reused, made, read, write, kept] = line.slice(1).split(' '), j = queue.shift(); j.done({ end, text: j.text, prompt: +prompt, reused: +reused, made: +made, read: +read, write: +write, kept: +kept }); } else if (line.startsWith('ready')) ready({ ms: Number(line.split(' ')[1]), name: line.split(' ').slice(2).join(' ') }); } });
  const run = ({ head, tail, grammar = '', max = 120, onText }) => new Promise(done => { queue.push({ text: '', onText, done }); const [h, t, g] = [head, tail, grammar].map(s => Buffer.from(s)); p.stdin.write(Buffer.concat([Buffer.from(`${h.length} ${t.length} ${g.length} ${max}\n`), h, t, g])); });
  return { up, run, cancel() {}, pid: p.pid, close: () => p.stdin.end() };
}
