// EMBERBANNER audio: tiny WebAudio synth — plucked strings, drum, chimes. No files.
let ctx = null, master = null, musicTimer = null, muted = false;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startMusic();
  } catch (e) { /* silent */ }
}
export function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.5; return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, freq) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}

export const sfx = {
  select: () => tone(660, 0.08, 'triangle', 0.12),
  move: () => { noise(0.12, 0.08, 500); },
  hit: () => { noise(0.16, 0.25, 1800); tone(160, 0.16, 'square', 0.10, 70); },
  miss: () => noise(0.18, 0.10, 3200),
  crit: () => { tone(880, 0.22, 'sawtooth', 0.12, 220); noise(0.2, 0.2, 2400); },
  heal: () => { tone(523, 0.3, 'sine', 0.14); setTimeout(() => tone(784, 0.4, 'sine', 0.12), 110); },
  banner: () => { tone(392, 0.35, 'triangle', 0.16); setTimeout(() => tone(587, 0.45, 'triangle', 0.16), 130); },
  level: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.14), i * 95)),
  coin: () => { tone(988, 0.1, 'square', 0.06); setTimeout(() => tone(1319, 0.18, 'square', 0.06), 70); },
  fall: () => tone(220, 0.5, 'triangle', 0.16, 55),
  turn: () => tone(440, 0.1, 'triangle', 0.08),
};

// slow modal pluck loop (D dorian), quiet under the battle
const SCALE = [293.66, 329.63, 349.23, 440, 523.25, 587.33, 659.25, 698.46];
let step = 0;
function startMusic() {
  if (musicTimer) return;
  const tick = () => {
    if (!muted && ctx) {
      const seq = [0, 2, 4, 3, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 3, 2];
      tone(SCALE[seq[step % seq.length]], 1.1, 'triangle', 0.045);
      if (step % 4 === 0) tone(146.83, 1.6, 'sine', 0.07);
      if (step % 8 === 4) noise(0.25, 0.03, 300);
      step++;
    }
    musicTimer = setTimeout(tick, 620);
  };
  tick();
}
