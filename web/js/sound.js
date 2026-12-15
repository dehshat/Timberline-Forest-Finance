// Short, locally synthesized calls. One shared context, unlocked by a gesture.
let ctx;
const calls = {
  marten: [440, 659, 880], pika: [659, 784, 659], kingfisher: [988, 1319, 1175],
  leaf0: [392, 523, 659], leaf1: [330, 440, 554], leaf2: [440, 587, 740], blossom: [392, 494, 587, 784, 988, 1175, 1568],
  plant: [330,494,659], water: [494,740,988], nectar: [392,523,659,784,1047,1319],
  unpack: [392,494,587,784,988], place: [523,784], rustle: [587,494,392], knock: [294,349,440],
  castOff: [294,440,587,740], buoy: [659,988], tide: [494,370], beacon: [392,523,659,784,1047], postcard: [880,659,784,1175],
  switchTrack: [349, 523], whistle: [523, 659, 523, 784], ticket: [587, 740, 880, 1175],
  flip: [587], match: [784, 988], hatch: [523, 659, 784, 988, 1319],
  note0: [392], note1: [440], note2: [523], note3: [587], note4: [659],
  constellation: [523, 659, 784, 988, 1175, 1568], watch: [659, 988, 1319],
  travel: [294, 440, 587], stamp: [1047, 784, 1319], letter: [659, 784, 988, 1319],
  light: [392, 494, 587, 784, 988, 1175, 1568],
  pet: [784, 988], feed: [392, 523, 587], play: [523, 784, 1047, 784], rest: [440, 330, 294],
  find: [659, 880, 1109, 1319], evolve: [330, 440, 494, 659, 784, 988, 1175, 1319],
  log: [330, 440], save: [523, 659, 784], grow: [392, 494, 587, 784],
  meet: [587, 740, 880, 1175], path: [494, 659], wary: [392, 330],
};
export function play(call, enabled) {
  synth(calls[call], enabled, call);
}

export function lullaby(notes, enabled) {
  synth([392, ...notes, 523], enabled, 'song');
}

function synth(tones, enabled, call) {
  const song = call === 'song';
  if (!enabled || document.hidden || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    if (ctx.state === 'closed') return;
    tones.forEach((hz, i) => {
      const start = ctx.currentTime + 0.015 + i * (song ? 0.34 : 0.09);
      const tone = ctx.createOscillator(), gain = ctx.createGain();
      tone.type = call === 'log' ? 'triangle' : 'sine';
      tone.frequency.setValueAtTime(hz * 0.96, start);
      tone.frequency.exponentialRampToValueAtTime(hz, start + 0.04);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.065, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + (song ? 1.05 : 0.35));
      tone.connect(gain).connect(ctx.destination);
      tone.start(start);
      tone.stop(start + (song ? 1.06 : 0.36));
    });
  } catch { /* Audio is optional on older WebViews. */ }
}
