// Asks the OSV database about every library the app ships. Needs a network. Usage:
//   cd android && ./gradlew -q :app:dependencies --configuration standardReleaseRuntimeClasspath > /tmp/deps.txt && cd .. && node tools/deps.mjs /tmp/deps.txt
import { readFileSync } from 'node:fs';
const seen = new Map(); for (const l of readFileSync(process.argv[2], 'utf8').split('\n')) { const m = l.match(/[+\\]--- ([\w.-]+):([\w.-]+)(?::([\w.+-]+))?(?: -> ([\w.+-]+))?/); if (m) seen.set(`${m[1]}:${m[2]}`, m[4] || m[3]); }
if (!seen.size) { console.error('No libraries found in that file.'); process.exit(1); }
const list = [...seen].map(([name, version]) => ({ package: { ecosystem: 'Maven', name }, version })); list.push({ package: { ecosystem: 'npm', name: 'three' }, version: '0.178.0' }, { package: { ecosystem: 'PyPI', name: 'llama-cpp-python' }, version: '0.3.38' });
const r = await fetch('https://api.osv.dev/v1/querybatch', { method: 'POST', body: JSON.stringify({ queries: list }) }); if (!r.ok) throw new Error(`OSV answered ${r.status}`);
const bad = (await r.json()).results.flatMap((x, i) => (x.vulns || []).map(v => `${list[i].package.name} ${list[i].version}: ${v.id}`));
console.log(`${list.length} libraries checked, ${bad.length} known problems`); if (bad.length) { console.log(bad.join('\n')); process.exit(1); }
