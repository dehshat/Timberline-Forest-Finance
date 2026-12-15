// Each chart is a small connected graph drawn by one continuous stroke.
// A sky chart stores only its layout, reflection and taps. Hints are calculated
// against the remaining edges, so every valid solution is accepted.
const patterns = [
  // Butterfly
  [[[200,157],[92,78],[63,207],[308,78],[337,207]], 'ABC A DE A'],
  // High pass
  [[[51,224],[135,79],[211,224],[280,76],[351,224]], 'ABC D E C A'],
  // Kite with a tail
  [[[206,171],[86,146],[165,61],[301,89],[328,211],[94,250]], 'ABCD A E D B F'],
  // House
  [[[96,236],[96,129],[200,56],[304,129],[304,236]], 'ABC D E A D B E'],
  // Compass
  [[[196,155],[119,65],[280,65],[351,153],[285,245],[119,245],[48,153]], 'ABC A DE A FG A'],
  // Twin sails
  [[[65,230],[94,78],[192,162],[311,69],[347,222],[195,255]], 'ABC D E C A F E'],
  // Crown
  [[[55,91],[123,178],[200,66],[281,178],[345,91],[340,243],[64,243]], 'ABC D E F D B G A'],
  // Hourglass
  [[[191,71],[314,108],[200,165],[332,246],[76,246],[68,106]], 'ABC D E C F A C'],
  // The high bridge
  [[[45,163],[118,73],[150,221],[254,221],[280,73],[355,163],[200,143]], 'ABC A G E F D E B G D C G'],
  // Dragon
  [[[58,152],[128,64],[200,125],[270,66],[346,148],[283,254],[125,255],[202,200]], 'ABC D E F C G A C H F G'],
];

export const chartCount = patterns.length;
export const label = i => String.fromCharCode(65 + i);
const edge = (a,b) => a < b ? a*10+b : b*10+a;

export function chart(shape, mirror = 0) {
  const [points,trace] = patterns[shape];
  const steps = [...trace.replaceAll(' ','')].map(c=>c.charCodeAt(0)-65);
  const links = steps.slice(1).map((b,i)=>[steps[i],b]);
  const stars = points.map(([x,y])=>[mirror & 1 ? 400-x : x, mirror & 2 ? 310-y : y]);
  return {stars,links};
}

export function unused(links, path) {
  const used = new Set(path.slice(1).map((b,i)=>edge(path[i],b)));
  return links.filter(([a,b])=>!used.has(edge(a,b)));
}

function adjacent(links, at) {
  return links.filter(pair=>pair.includes(at)).map(([a,b])=>a===at ? b : a);
}
export const available = run => adjacent(unused(chart(run.shape).links,run.path),run.path.at(-1));
export const complete = run => run.path.length === chart(run.shape).links.length+1;

export function tapStar(run, target) {
  if (!available(run).includes(target)) return false;
  run.path.push(target);
  return true;
}

export function undoStar(run) {
  if (run.path.length===1) return false;
  run.path.pop();
  return true;
}

// Euler's criterion. A move can finish if all unused edges are reachable
// and the new endpoint can start an Euler trail through those edges.
function possible(links,start) {
  if (!links.length) return true;
  const degrees = new Map();
  for (const v of links.flat()) degrees.set(v,(degrees.get(v)||0)+1);
  const odd = [...degrees.keys()].filter(i=>degrees.get(i)%2);
  if (odd.length && !(odd.length===2 && odd.includes(start))) return false;
  const reachable=new Set([start]);
  for (const i of reachable) for (const j of adjacent(links,i)) reachable.add(j);
  return [...degrees.keys()].every(i=>reachable.has(i));
}

export function hint(run) {
  if (complete(run)) return null;
  const {links}=chart(run.shape);
  const path=run.path.slice();
  while (path.length) {
    const moves = adjacent(unused(links,path),path.at(-1));
    const next = moves.find(v=>possible(unused(links,[...path,v]),v));
    if (next!==undefined) return {back:run.path.length-path.length, next};
    path.pop();
  }
  return null;
}

export function restoreChart(data) {
  if (!Number.isInteger(data?.shape) || !patterns[data.shape]) return null;
  const run={shape:data.shape, mirror:Number.isInteger(data.mirror) ? data.mirror&3 : 0, path:[0]};
  if (Array.isArray(data.path) && data.path[0]===0) {
    for (const v of data.path.slice(1, 18)) if (!tapStar(run,v)) break;
  }
  return run;
}
