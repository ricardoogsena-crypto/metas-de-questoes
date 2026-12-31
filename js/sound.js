// Sintetizador leve de feedback sonoro via Web Audio API (zero arquivos externos, 100% offline)

let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, startOffset = 0, type = 'sine', volume = 0.08) {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playClickSound(enabled) {
  if (!enabled) return;
  playTone(540, 0.09, 0, 'triangle', 0.06);
  playTone(760, 0.08, 0.04, 'sine', 0.05);
}

export function playBlockSound(enabled) {
  if (!enabled) return;
  playTone(523.25, 0.14, 0, 'sine', 0.075);     // C5
  playTone(659.25, 0.16, 0.08, 'sine', 0.08);   // E5
  playTone(783.99, 0.22, 0.16, 'triangle', 0.07); // G5
}

export function playGoalFanfare(enabled) {
  if (!enabled) return;
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((n, i) => {
    playTone(n, 0.26, i * 0.085, i === 3 ? 'triangle' : 'sine', 0.085);
  });
}
