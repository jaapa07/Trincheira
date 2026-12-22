import { audioGraph } from './sfx';

/**
 * Trilha original em chiptune: baixo, melodia, arpejo e bateria sintetizados na hora.
 * Cada compasso tem 16 passos; notas em número MIDI, 0 = pausa.
 */
interface Song { bpm: number; chords: number[][]; bass: number[]; lead: number[][]; kick: string; snare: string; hat: string; gain: number }
const Am = [57, 60, 64], F = [53, 57, 60], C = [55, 60, 64], G = [55, 59, 62], Dm = [57, 62, 65], E = [56, 59, 64], Bb = [58, 62, 65];
const _ = 0;

const SONGS: Record<string, Song> = {
  title: {
    bpm: 96, gain: 0.8, chords: [Am, F, C, G], bass: [0, _, _, _, _, _, 0, _, 7, _, _, _, 0, _, _, _],
    lead: [
      [76, _, _, _, 74, _, 72, _, 69, _, _, _, _, _, 71, _], [72, _, _, _, 69, _, _, _, 65, _, _, _, 67, _, 69, _],
      [67, _, _, _, 72, _, _, _, 76, _, _, _, 74, _, 72, _], [74, _, _, _, _, _, 71, _, 67, _, _, _, _, _, _, _],
    ],
    kick: 'x.......x.......', snare: '........x.......', hat: '..x...x...x...x.',
  },
  mission: {
    bpm: 148, gain: 1, chords: [Am, Am, F, G, Am, C, Dm, E], bass: [0, _, 0, 12, _, 0, _, 0, 0, _, 0, 12, _, 10, 12, 7],
    lead: [
      [69, _, _, 72, _, _, 76, _, 74, _, 72, _, 71, _, 72, _], [69, _, _, _, 64, _, 67, _, 69, _, _, _, _, _, _, _],
      [65, _, _, 69, _, _, 72, _, 77, _, 76, _, 72, _, 69, _], [71, _, _, _, 74, _, 79, _, 78, _, 74, _, 71, _, _, _],
      [81, _, _, 79, _, _, 76, _, 72, _, 74, _, 76, _, _, _], [79, _, 76, _, 72, _, 76, _, 79, _, _, _, 76, _, 74, _],
      [77, _, _, 74, _, _, 69, _, 74, _, 77, _, 81, _, 77, _], [76, _, _, _, 80, _, _, _, 83, _, 80, _, 76, _, 71, _],
    ],
    kick: 'x...x..xx...x...', snare: '....x.......x..x', hat: 'x.x.x.x.x.x.x.xx',
  },
  boss: {
    bpm: 168, gain: 1.05, chords: [Am, Bb, Am, E], bass: [0, 0, _, 0, 0, _, 0, 1, 0, 0, _, 0, 6, _, 5, 3],
    lead: [
      [69, _, 70, _, 69, _, 64, _, 69, _, 70, _, 73, _, 70, _], [74, _, _, 77, _, _, 74, _, 70, _, _, _, 65, _, 70, _],
      [81, _, 80, _, 81, _, 76, _, 72, _, 71, _, 72, _, 76, _], [80, _, _, 76, _, _, 71, _, 68, _, 71, _, 74, _, 77, _],
    ],
    kick: 'x.x.x.x.x.x.x.x.', snare: '....x.......x.xx', hat: 'xxxxxxxxxxxxxxxx',
  },
};

let cur: Song | null = null, name = '', step = 0, next = 0, bus: GainNode | null = null, muted = false, timer = 0;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

function voice(ac: AudioContext, t: number, f: number, d: number, type: OscillatorType, v: number, detune = 0) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = detune;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.setValueAtTime(v, t + d * 0.55); g.gain.exponentialRampToValueAtTime(0.0008, t + d);
  o.connect(g).connect(bus!); o.start(t); o.stop(t + d + 0.02);
}
function drum(ac: AudioContext, noise: AudioBuffer, t: number, kind: 'k' | 's' | 'h') {
  const g = ac.createGain(); g.connect(bus!);
  if (kind === 'k') {
    const o = ac.createOscillator(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.42, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16); o.connect(g); o.start(t); o.stop(t + 0.18); return;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), d = kind === 's' ? 0.13 : 0.035;
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = kind === 's' ? 1400 : 7000;
  g.gain.setValueAtTime(kind === 's' ? 0.17 : 0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f).connect(g); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.02);
}

function pump() {
  const a = audioGraph();
  if (!a || !cur || a.ac.state !== 'running') return;
  const { ac, master, noise } = a;
  if (!bus) { bus = ac.createGain(); bus.gain.value = muted ? 0 : 0.5; bus.connect(master); }
  if (next < ac.currentTime) next = ac.currentTime + 0.05; // aba voltou do segundo plano: não acumula notas
  const d = 60 / cur.bpm / 4;
  while (next < ac.currentTime + 0.22) {
    const s = step % 16, bar = Math.floor(step / 16), ch = cur.chords[bar % cur.chords.length], g = cur.gain, B = cur.bass[s];
    const root = ch === F ? 41 : ch === C ? 36 : ch === G ? 43 : ch === Dm ? 38 : ch === E ? 40 : ch === Bb ? 46 : 45;
    if (B || s === 0 || (cur.bass[s] === 0 && s % 2 === 0 && cur !== SONGS.title)) voice(ac, next, hz(root + B), d * 1.7, 'triangle', 0.24 * g);
    const l = cur.lead[bar % cur.lead.length][s];
    // a melodia descansa a cada quarta volta, deixando o arpejo sozinho
    if (l && Math.floor(bar / cur.lead.length) % 4 !== 3) { voice(ac, next, hz(l), d * 2.4, 'square', 0.055 * g); voice(ac, next, hz(l), d * 2.4, 'sawtooth', 0.022 * g, 9); }
    voice(ac, next, hz(ch[s % 3] + (s % 4 === 3 ? 12 : 0)), d * 0.9, 'square', 0.017 * g);
    if (cur.kick[s] === 'x') drum(ac, noise, next, 'k'); if (cur.snare[s] === 'x') drum(ac, noise, next, 's'); if (cur.hat[s] === 'x') drum(ac, noise, next, 'h');
    next += d; step++;
  }
}

export const music = {
  play(n: string) { if (n === name) return; name = n; cur = SONGS[n] ?? null; step = 0; next = 0; if (!timer) timer = window.setInterval(pump, 60); },
  stop() { cur = null; name = ''; },
  toggle() { muted = !muted; const a = audioGraph(); if (bus && a) bus.gain.setTargetAtTime(muted ? 0 : 0.5, a.ac.currentTime, 0.03); return muted; },
  /** Abaixa a música (pausa) sem reiniciar. */
  duck(on: boolean) { const a = audioGraph(); if (bus && a && !muted) bus.gain.setTargetAtTime(on ? 0.12 : 0.5, a.ac.currentTime, 0.05); },
};
