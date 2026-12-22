// Efeitos sonoros sintetizados com Web Audio (nenhum arquivo de áudio de terceiros).
let ac: AudioContext | null = null;
let master: GainNode;
let noiseBuf: AudioBuffer | null = null;
const last: Record<string, number> = {};

export function audioUnlock() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || (window as any).webkitAudioContext)();
      master = ac.createGain();
      master.gain.value = 0.45;
      master.connect(ac.destination);
    } catch (e) { ac = null; }
  } else if (ac.state === 'suspended') ac.resume();
}

function tone(f: number, d: number, type: OscillatorType = 'square', v = 0.1, slide = 0, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(master);
  o.start(t); o.stop(t + d + 0.02);
}

function noiseBuffer(a: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}
/** Contexto compartilhado com a trilha (null até o primeiro toque/tecla). */
export const audioGraph = () => (ac ? { ac, master, noise: noiseBuffer(ac) } : null);
// aba em segundo plano: silencia tudo
document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

function noise(d: number, v = 0.3, freq = 1000, delay = 0) {
  if (!ac) return;
  const t = ac.currentTime + delay;
  const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac);
  const f = ac.createBiquadFilter(); f.type = 'lowpass';
  f.frequency.setValueAtTime(freq, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(60, freq * 0.2), t + d);
  const g = ac.createGain();
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f).connect(g).connect(master);
  s.start(t); s.stop(t + d + 0.05);
}

function th(k: string, ms: number) {
  const n = performance.now();
  if (last[k] && n - last[k] < ms) return false;
  last[k] = n; return true;
}

export const sfx = {
  shot() { if (th('shot', 45)) { tone(900, 0.06, 'square', 0.04, -500); noise(0.04, 0.06, 4000); } },
  eshot() { if (th('eshot', 70)) tone(480, 0.08, 'square', 0.025, -250); },
  flame() { if (th('flame', 90)) noise(0.18, 0.08, 1800); },
  rocket() { if (th('rk', 80)) { noise(0.25, 0.07, 2500); tone(300, 0.2, 'sawtooth', 0.025, 200); } },
  laser() { if (th('lz', 50)) tone(1600, 0.05, 'sine', 0.035, -800); },
  boom(big = false) { if (th('boom', 50)) { noise(big ? 0.9 : 0.5, big ? 0.45 : 0.28, big ? 900 : 1400); tone(90, big ? 0.6 : 0.3, 'sine', 0.22, -50); } },
  knife() { tone(1200, 0.05, 'triangle', 0.06, -900); },
  jump() { tone(300, 0.08, 'square', 0.025, 300); },
  pickup() { tone(880, 0.06, 'square', 0.04); tone(1320, 0.08, 'square', 0.04, 0, 0.06); },
  crate() { tone(523, 0.07, 'square', 0.05); tone(659, 0.07, 'square', 0.05, 0, 0.07); tone(784, 0.12, 'square', 0.05, 0, 0.14); },
  fuse() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.09, 'square', 0.05, 0, i * 0.06)); },
  hostage() { tone(660, 0.1, 'triangle', 0.08); tone(880, 0.15, 'triangle', 0.08, 0, 0.1); },
  hurt() { tone(220, 0.25, 'sawtooth', 0.08, -150); },
  die() { tone(400, 0.5, 'sawtooth', 0.09, -350); },
  alert() { if (th('alert', 150)) tone(1000, 0.05, 'square', 0.025); },
  grenade() { tone(200, 0.1, 'triangle', 0.05, 100); },
  tink() { if (th('tink', 60)) tone(2200, 0.04, 'square', 0.025); },
  coin() { tone(988, 0.08, 'square', 0.05); tone(1318, 0.2, 'square', 0.05, 0, 0.08); },
  thunder() { noise(1.4, 0.3, 400); },
  panic() { [880, 660, 880, 660].forEach((f, i) => tone(f, 0.08, 'square', 0.05, 0, i * 0.09)); },
  alarm() { [0, 0.3, 0.6].forEach((d) => tone(700, 0.2, 'sawtooth', 0.05, -200, d)); },
  select() { tone(660, 0.05, 'square', 0.04); },
  tick() { tone(1200, 0.03, 'square', 0.03); },
  win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, 0.15, 'square', 0.06, 0, i * 0.12)); },
};
