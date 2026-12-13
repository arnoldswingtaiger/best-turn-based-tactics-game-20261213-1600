// Synthesised WebAudio sound effects — no assets. The context is created on
// the first user gesture; every cue is a short oscillator/noise envelope.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const g = ac.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.07, 'triangle', 0.06),
  step: () => noise(0.05, 0.03, 0, 700),
  sword: () => { noise(0.14, 0.12, 0, 3200); tone(220, 0.12, 'sawtooth', 0.05, 90); },
  bow: () => { tone(900, 0.16, 'sine', 0.07, 240); noise(0.08, 0.05, 0, 2400); },
  magic: () => { tone(520, 0.3, 'sine', 0.1, 1180); tone(780, 0.3, 'triangle', 0.06, 1560, 0.05); },
  fireball: () => { noise(0.5, 0.2, 0, 500); tone(140, 0.45, 'sawtooth', 0.1, 45); },
  heal: () => { tone(523, 0.22, 'sine', 0.09); tone(659, 0.22, 'sine', 0.09, null, 0.12); tone(784, 0.34, 'sine', 0.09, null, 0.24); },
  hit: () => { noise(0.1, 0.14, 0, 900); tone(160, 0.12, 'square', 0.06, 80); },
  death: () => tone(320, 0.5, 'triangle', 0.12, 60),
  turn: () => tone(440, 0.1, 'triangle', 0.07),
  enemyTurn: () => tone(196, 0.16, 'triangle', 0.08, 147),
  victory: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.11, null, i * 0.16)),
  defeat: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.11, null, i * 0.2)),
  denied: () => tone(180, 0.12, 'square', 0.05),
};
