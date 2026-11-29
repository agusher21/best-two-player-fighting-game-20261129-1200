// Ember & Tide: Shrine Clash — all sound, synthesized with WebAudio.
// No audio files: every effect is an oscillator or filtered noise burst.
// Audio only starts after a first key or click (browsers demand a gesture).

let ctx = null;
let master = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
}

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain).connect(master);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq, filterType) {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType || 'bandpass';
  filter.frequency.value = filterFreq || 1200;
  filter.Q.value = 0.8;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter).connect(gain).connect(master);
  src.start(t);
}

export function playJab() { noise(0.08, 0.35, 900); tone(180, 0.08, 'square', 0.12, 90); }
export function playHeavy() { noise(0.16, 0.5, 500); tone(120, 0.18, 'square', 0.22, 45); }
export function playBlock() { tone(1400, 0.07, 'triangle', 0.25, 900); noise(0.05, 0.2, 3200, 'highpass'); }
export function playWhoosh() { noise(0.14, 0.22, 1800, 'highpass'); }
export function playJump() { tone(300, 0.12, 'sine', 0.12, 520); }
export function playHit() { noise(0.1, 0.55, 700); tone(95, 0.12, 'sawtooth', 0.3, 50); }
export function playSpecialCast() { tone(220, 0.35, 'sawtooth', 0.2, 880); noise(0.3, 0.25, 2400, 'highpass'); }
export function playSpecialHit() { noise(0.3, 0.6, 400, 'lowpass'); tone(70, 0.35, 'sawtooth', 0.35, 30); }
export function playKO() {
  noise(0.7, 0.7, 300, 'lowpass');
  tone(60, 0.7, 'sine', 0.5, 28);
  tone(880, 0.25, 'triangle', 0.15, 440);
}
export function playBell() { tone(1244, 0.9, 'sine', 0.3); tone(1866, 0.7, 'sine', 0.15); }
export function playRoundWin() {
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.25), i * 110));
}
export function playSelect() { tone(660, 0.08, 'triangle', 0.2, 990); }

// A quiet pentatonic pluck loop: two bars, low in the mix, started once.
const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25];
const MELODY = [0, -1, 2, -1, 4, 3, 2, -1, 0, -1, 5, 4, 3, 2, 1, -1];
export function startMusic() {
  if (!ctx || musicTimer) return;
  musicTimer = setInterval(() => {
    if (muted || !ctx) return;
    const note = MELODY[musicStep % MELODY.length];
    musicStep++;
    if (note >= 0) {
      tone(SCALE[note], 0.5, 'triangle', 0.07);
      if (musicStep % 8 === 1) tone(SCALE[0] / 2, 0.9, 'sine', 0.12);
    }
  }, 260);
}
export function stopMusic() {
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
