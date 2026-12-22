import Phaser from 'phaser';
import { Cv, S, bayer, hdSheet, hdSingle, noise, rgb } from './hd';
import { glyphRows } from './font';
import { rng } from '../util/rng';

type V = [number, number];
const glyph = (c: Cv, ch: string, x: number, y: number, col: string) =>
  glyphRows(ch).forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') c.rect(col, x + i, y + j, 1, 1, j < 2 ? 3 : 2); }));

const FIRE = ['#fffbe0', '#ffe878', '#ffb030', '#f06818', '#b82c14', '#5c1c1c'].map(rgb);
const SMOKE = ['#a89c98', '#847a7c', '#625a62', '#48424c'].map(rgb);

/** Bola de fogo por ruído: heat 1 = branco quente, 0 = apagado. */
function fireball(c: Cv, cx: number, cy: number, r: number, heat: number, seed: number, rise = 0, erode = 0) {
  for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
    const u = x / S - cx, v = y / S - cy + rise, d = Math.hypot(u, v * 1.08) / r;
    if (d > 1.5) continue;
    const n = noise(u / 4 + 50, v / 4 + 50 + rise * 0.15, seed) * 0.6 + noise(u / 1.8 + 50, v / 1.8 + 50, seed + 3) * 0.4;
    const e = d + (n - 0.5) * 0.85;
    if (e > 1 || n < erode) continue;
    // a parte de baixo guarda mais calor; o topo vira fumaça
    const q = (e * 1.15 + (1 - heat) * 1.5 - (v / r) * 0.22 + (0.5 - n) * 0.5) * 3.4 + (bayer(x, y) - 0.5) * 0.5;
    if (q < 5.4) c.put(x, y, FIRE[Math.max(0, Math.min(5, Math.floor(q)))]);
    else c.put(x, y, SMOKE[Math.max(0, Math.min(3, Math.floor((v / r) * 1.4 + 1.6 + (0.5 - n) * 2)))]);
  }
}

export function makeObjects(scene: Phaser.Scene) {
  // ------------------------------------------------------------ efeitos
  hdSheet(scene, 'boom', 48, 48, Array.from({ length: 12 }, (_, i) => 'b' + i), (c, _n, i) => {
    const t = i / 11, size = i === 0 ? 8 : Math.min(19, 10 + i * 2.6), heat = Math.max(0, 1.12 - t * 1.35);
    const er = i > 5 ? (i - 5) * 0.105 : 0, rise = i > 4 ? (i - 4) * 1.3 : 0;
    if (i > 0) { const r = rng(12); for (let k = 0; k < 5; k++) { const a = r() * 6.28, q = size * 0.6; fireball(c, 24 + Math.cos(a) * q, 27 + Math.sin(a) * q * 0.7, size * 0.52, heat * 0.92, 40 + k, rise, er); } }
    fireball(c, 24, 26, size * 0.86, heat, 7, rise, er);
  }, false);
  hdSheet(scene, 'flame', 16, 12, ['f0', 'f1', 'f2'], (c, _n, i) => fireball(c, 8, 6, 5.4, 0.9, 70 + i * 5), false);
  hdSheet(scene, 'fire', 10, 12, ['a', 'b', 'c', 'd'], (c, _n, i) => {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const u = (x / S - 5) / 5, v = 1 - y / c.h;
      const w = (1 - v) * 0.95 - 0.02 + (noise(x / 3 + i * 7, y / 4 + i * 3.1, 90) - 0.5) * 1.1;
      const e = w - Math.abs(u); if (e < 0) continue;
      c.put(x, y, FIRE[e > 0.75 ? 0 : e > 0.52 ? 1 : e > 0.3 ? 2 : e > 0.12 ? 3 : 4]);
    }
  }, false);
  hdSheet(scene, 'smoke', 14, 14, ['s0', 's1', 's2', 's3'], (c, _n, i) => {
    const r = 3 + i * 1.2;
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const u = x / S - 7, v = y / S - 7, n = noise(x / 5, y / 5, 60 + i);
      if (Math.hypot(u, v) / r + (n - 0.5) * 0.8 > 1 || n < i * 0.1) continue;
      c.put(x, y, SMOKE[Math.max(0, Math.min(3, Math.floor((v - u * 0.4) / r * 1.6 + 1.5)))], 0.9);
    }
  }, false);
  hdSheet(scene, 'dust', 12, 8, ['u0', 'u1', 'u2', 'u3'], (c, _n, i) => {
    const col = [rgb('#f4e6c4'), rgb('#d8c49c'), rgb('#b09a7c')];
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const u = (x / S - 6) / (2.5 + i * 1.2), v = (y / S - 6.4 + i * 0.7) / (1.5 + i * 0.55), n = noise(x / 3, y / 3, 80 + i);
      if (Math.hypot(u, v) + (n - 0.5) > 1 || n < i * 0.13) continue;
      c.put(x, y, col[v < -0.3 ? 0 : v < 0.35 ? 1 : 2], 0.92);
    }
  }, false);
  hdSheet(scene, 'muzzle', 16, 10, ['m0', 'm1'], (c, _n, i) => {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const u = x / S / (i ? 13 : 16), v = Math.abs(y / S - 5) / 5;
      const jet = (1 - u) * 0.42 * Math.min(1, u * 7 + 0.3), arms = Math.max(0, 0.95 - Math.abs(u - 0.25) * 9) * (i ? 0.75 : 1);
      const e = Math.max(jet, arms) - v; if (e < 0) continue;
      c.put(x, y, FIRE[e > 0.2 ? 0 : e > 0.09 ? 1 : 2]);
    }
  }, false);
  const radial = (key: string, r: number, f: (d: number) => number, dither = false) => {
    hdSingle(scene, key, r * 2, r * 2, (c) => {
      for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
        const a = f(Math.hypot(x + 0.5 - c.w / 2, y + 0.5 - c.h / 2) / (c.w / 2));
        const q = dither ? (a > bayer(x, y) ? 1 : 0) : a;
        if (q > 0.004) c.put(x, y, [255, 255, 255], q);
      }
    }, false);
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
  };
  radial('glow', 32, (d) => Math.max(0, 1 - d) ** 2);
  radial('flash', 24, (d) => (d < 0.4 ? 1 : Math.max(0, 1 - (d - 0.4) / 0.6) ** 1.6));
  radial('ring', 16, (d) => (d > 0.8 && d < 0.96 ? 0.95 - Math.abs(d - 0.88) * 8 : 0));

  // ------------------------------------------------------------ caixas e barris
  const crateCol: Record<string, string> = { M: '#e84040', E: '#f08020', F: '#f05818', R: '#3878f0', S: '#a858f0', L: '#20b8d0', G: '#38a040' };
  hdSheet(scene, 'crate', 14, 14, Object.keys(crateCol), (c, n) => {
    c.box('#9a6a34', 0.5, 0.5, 13, 13, 1);
    for (const y of [4.5, 9]) c.rect('#9a6a34', 1, y, 12, 0.5, 0);
    c.box('#7a4e26', 0.5, 0.5, 2, 13); c.box('#7a4e26', 11.5, 0.5, 2, 13);
    c.box('#f6ead0', 3, 2, 8, 10); glyph(c, n, 4.5, 3.5, crateCol[n]);
    c.bolts('#c8c8d0', [[1, 1], [12, 1], [1, 12], [12, 12]]);
  });
  hdSheet(scene, 'barrel', 12, 16, ['red', 'blue', 'green'], (c, n) => {
    const col = n === 'red' ? '#c83428' : n === 'blue' ? '#3068c8' : '#3e8e34';
    c.shape(1, 1, 11, 15.5, col, (u) => { const q = (u - 1) / 10; return q < 0.1 ? 0 : q < 0.3 ? 1 : q < 0.6 ? 2 : q < 0.72 ? 3 : q < 0.82 ? 4 : q < 0.92 ? 2 : 1; });
    c.ell(col, 6, 1.6, 5, 1.2); c.rect(col, 3, 1.3, 6, 0.5, 0);
    for (const y of [4, 11.5]) { c.rect(col, 0.6, y, 10.8, 0.5, 4); c.rect(col, 0.6, y + 0.5, 10.8, 0.7, 0); }
    c.weather(0.7, n.length);
    if (n === 'red') { c.poly('#ffd030', [[6, 5], [9, 10.6], [3, 10.6]], 3); c.rect('#201018', 5.6, 7, 0.9, 1.8); c.rect('#201018', 5.6, 9.3, 0.9, 0.7); }
    if (n === 'blue') { c.rect('#e8f8ff', 5.5, 5.4, 1, 5.4, 4); c.rect('#e8f8ff', 3.4, 7.6, 5.2, 1, 4); c.rect('#e8f8ff', 4, 6, 1, 1, 4); c.rect('#e8f8ff', 7, 6, 1, 1, 4); c.rect('#e8f8ff', 4, 9.2, 1, 1, 4); c.rect('#e8f8ff', 7, 9.2, 1, 1, 4); }
    if (n === 'green') { c.ell('#f0f0e8', 6, 7.4, 2.4, 2.1); c.rect('#f0f0e8', 4.8, 9, 2.4, 1.6, 2); c.rect('#181020', 4.4, 7, 1.2, 1.2, 1); c.rect('#181020', 6.5, 7, 1.2, 1.2, 1); }
  });

  // ------------------------------------------------------------ fauna
  hdSheet(scene, 'crab', 24, 16, ['w0', 'w1', 'spit', 'dead'], (c, n) => {
    const b = n === 'dead' ? '#96604a' : '#e05424', l = '#a83418', o = n === 'w1' ? 1 : 0;
    for (let k = 0; k < 3; k++) {
      const u = (k + o) % 2;
      c.cap(l, 7 + k, 11, 0.9, 3.4 + k * 1.6, 12 - u, 0.7); c.cap(l, 3.4 + k * 1.6, 12 - u, 0.7, 2.6 + k * 2 + u, 15.2, 0.5);
      c.cap(l, 17 - k, 11, 0.9, 20.6 - k * 1.6, 12 - (1 - u), 0.7); c.cap(l, 20.6 - k * 1.6, 11 + u, 0.7, 21.4 - k * 2 - u, 15.2, 0.5);
    }
    c.ell(b, 12, 9.4, 8, 4.4);
    for (const [x, y, r] of [[8, 7.4, 1], [12, 6.6, 1.2], [16, 7.4, 1]] as [number, number, number][]) c.ell('#f08848', x, y, r, r * 0.8);
    c.rect(b, 7, 11.6, 10, 0.5, 0);
    const cl = n === 'spit' ? 1.5 : o * 0.6;
    for (const s of [-1, 1]) {
      const X = (v: number) => 12 + s * v;
      c.cap(b, X(7), 8.6, 1.2, X(9.4), 7, 1); c.ell(b, X(9.2), 4.6 - cl, 2.5, 2.4); c.poly('#30141c', [[X(9.2), 4.4 - cl], [X(11), 1.6 - cl], [X(8.4), 1.6 - cl]], 1);
      c.cap(l, X(2.6), 6.4, 0.5, X(3), 3.4, 0.5);
      if (n !== 'dead') { c.ell('#fff8e8', X(3), 2.8, 1.3); c.rect('#181020', X(3) - 1, 2.4, 1, 1.2, 1); } else c.rect('#181020', X(3) - 0.8, 2.6, 1.6, 0.5, 1);
    }
    if (n === 'spit') { c.ell('#c8f0ff', 12, 11, 2, 1.4); } else c.rect('#5a1810', 10.4, 10.6, 3.2, 0.5, 1);
  });
  hdSheet(scene, 'den', 44, 30, ['ok', 'hit'], (c, _n, i) => {
    c.ell('#b08a50', 22, 30, 21.5, 28);
    c.shape(0, 0, 44, 30, '#b08a50', (u, v) => { const q = noise(u / 3, v / 2.2, 5), d = Math.hypot((u - 22) / 21.5, (v - 30) / 28); return d < 1 && q > 0.62 ? 1 : d < 1 && q < 0.2 ? 3 : -1; });
    for (const [x, y, r] of [[8, 23, 2], [35, 20, 2.4], [13, 10, 1.8], [30, 7, 1.6], [38, 27, 1.8]] as [number, number, number][]) c.ell(x % 2 ? '#e8dcc0' : '#8a7868', x, y, r, r * 0.8);
    c.ell('#6a4a2c', 22, 25, 9.6, 10.6); c.ell('#1c1018', 22, 26, 8, 9);
    c.shape(13, 16, 31, 30, '#1c1018', (u, v) => (Math.hypot((u - 22) / 8, (v - 26) / 9) < 1 ? 1 : -1));
    c.rect('#ff5030', 19, 23, 1, 1, 3); c.rect('#ff5030', 22.5, 23, 1, 1, 3); c.rect('#ff5030', 25, 26, 0.7, 0.7, 2);
    if (i) for (const pts of [[[9, 8], [11, 13], [9, 17], [12, 22]], [[31, 5], [30, 11], [34, 15], [33, 21]], [[20, 3], [22, 8], [20, 13]]] as V[][])
      for (let k = 1; k < pts.length; k++) c.cap('#3a2418', pts[k - 1][0], pts[k - 1][1], 0.6, pts[k][0], pts[k][1], 0.6, 1);
  });
  hdSheet(scene, 'dog', 16, 12, ['d0', 'd1', 'bite'], (c, n) => {
    const b = '#c07c40', l = n === 'd1' ? 1.4 : -1;
    for (const [x, s] of [[4.4, 1], [9.6, -1]]) { c.cap(b, x + 0.8, 7, 1, x + 0.8 - l * s, 11.4, 0.6, 1); c.cap(b, x, 7, 1.1, x + l * s, 11.4, 0.7); }
    c.cap(b, 3.6, 5.8, 1.9, 10, 5.6, 2.2); c.cap(b, 2.6, 5, 0.8, 0.8, 2.4, 0.5);
    c.cap(b, 10.4, 5, 1.7, 11.8, 3.2, 1.9); c.cap(b, 12.6, 3.8, 1.1, 14.8, 4, 0.8); c.rect('#201018', 14.8, 3, 0.8, 0.8, 1);
    c.cap('#6a3c20', 10.6, 1.8, 0.9, 9.8, 4, 0.7); c.rect('#201018', 12.4, 2.4, 0.8, 0.8, 1); c.cap('#e03030', 9.6, 6.4, 0.6, 11.8, 5.4, 0.6);
    if (n === 'bite') { c.cap(b, 12.4, 6, 0.7, 14.4, 6.4, 0.5); c.rect('#ffffff', 13, 5, 1.6, 0.5, 4); }
  });

  // ------------------------------------------------------------ Tatu: minitanque com placas de tatu-bola
  hdSheet(scene, 'tatu', 40, 26, ['t0', 't1', 't2'], (c, _n, i) => {
    const h = '#6c8c44', d = '#4e6a38';
    c.cap('#30303a', 6.4, 21, 4.4, 33.6, 21, 4.4); c.cap('#1c1a24', 6.8, 21, 3, 33.2, 21, 3);
    for (let k = 0; k < 13; k++) { const x = 3.6 + k * 2.7 + i * 0.9; if (x < 36.6) { c.rect('#585864', x, 16.6, 1.4, 1, 3); c.rect('#585864', x, 24.6, 1.4, 1, 1); } }
    for (let k = 0; k < 5; k++) {
      const x = 7 + k * 6.5; c.ell('#747480', x, 21, 2.7); c.ell('#40404c', x, 21, 1.5);
      const a = i * 0.7; c.rect('#c8c8d4', x - 0.4 + Math.cos(a) * 1.6, 20.6 + Math.sin(a) * 1.6, 0.8, 0.8, 3);
    }
    // casco e focinho
    c.poly(d, [[3, 12], [8, 9.4], [32, 9.4], [38.6, 13.6], [37, 17.6], [3.4, 17.6]], (_u, v) => (v < 10.4 ? 4 : v < 12 ? 3 : v < 15.5 ? 2 : 1));
    c.ell('#d8584a', 38, 14, 1.3, 1.1); c.ell('#fff4c0', 34.6, 12.6, 1.4); c.rect('#ffffff', 34.4, 11.8, 1, 0.6, 4);
    // carapaça em placas
    c.shape(7, 0, 32, 11, h, (u, v) => {
      const nx = (u - 19.5) / 12, ny = (v - 11) / 10.4; if (nx * nx + ny * ny > 1 || v > 11) return -1;
      const band = (((u - 19.5) * (1 + (11 - v) * 0.02) + 40) % 4.4); return band < 0.6 ? 0 : Math.min(4, c.lit(nx, ny) + (band < 1.3 ? 1 : 0));
    });
    c.box(d, 16, 0.6, 7, 1.8); c.rect('#90e0ff', 26, 6.4, 3, 1.6, 3); c.rect('#ffffff', 26, 6.4, 1.2, 0.5, 4);
    c.poly(h, [[6, 6], [3.6, 3], [8.6, 4.6]], 3);
    c.rect('#f0c850', 9, 13, 4, 2.4, 3); c.rect('#201018', 10, 13.6, 0.6, 1.2, 1); c.rect('#201018', 11.4, 13.6, 0.6, 1.2, 1);
    c.box('#40404c', 0.8, 9, 3.4, 2.4); c.bolts('#a8b890', [[15, 13], [19, 13], [23, 13], [27, 13], [31, 14]]);
    c.weather(0.6, 4);
  });
  hdSingle(scene, 'tatugun', 16, 5, (c) => {
    c.box('#4c4c5a', 0.5, 0.5, 6, 4); c.rect('#6a6a7a', 6, 1.2, 9, 2.6, 2); c.rect('#6a6a7a', 6, 1.2, 9, 0.5, 4); c.rect('#6a6a7a', 6, 3.2, 9, 0.6, 0);
    c.box('#3a3a46', 12.6, 0.6, 2.8, 3.8); c.rect('#6a6a7a', 8, 1.2, 0.5, 2.6, 0);
  });

  // ------------------------------------------------------------ chefe: Draga Carniceira
  const RUST = '#94552e';
  const hazard = (c: Cv, x0: number, y0: number, w: number, h: number) =>
    c.shape(x0, y0, x0 + w, y0 + h, '#f0c028', (u, v) => (u >= x0 && u < x0 + w && v >= y0 && v < y0 + h ? ((u + v) % 6 < 3 ? (v < y0 + 0.6 ? 4 : 2) : -2) : -1));
  const hazBox = (c: Cv, x: number, y: number, w: number, h: number) => { c.rect('#241a28', x, y, w, h, 2); hazard(c, x, y, w, h); };
  hdSingle(scene, 'hull', 150, 50, (c) => {
    c.poly(RUST, [[1, 25], [18, 8], [150, 8], [150, 50], [1, 50]], (u, v) => {
      const g = v < 9 ? 4 : v < 24 ? 2 : v < 38 ? 2 : 1;
      return Math.abs(u % 26 - 13) < 0.3 || Math.abs(v - 24) < 0.3 || Math.abs(v - 38) < 0.3 ? 0 : g;
    });
    c.weather(1, 3); c.weather(0.8, 21, [40, 60, 50]);
    for (let x = 21; x < 148; x += 5.2) c.bolts('#c88858', [[x, 22], [x, 36.4]]);
    c.box('#b46c3a', 17, 6.4, 133, 3.4, 0.7); hazBox(c, 22, 11.6, 128, 3);
    for (let k = 0; k < 6; k++) {
      const x = 26 + k * 21; c.ell('#5a3a2c', x, 30, 4.6); c.ell('#c89868', x, 30, 4); c.ell('#28405c', x, 30, 3); c.ell('#ffb860', x + 0.4, 30.4, 2.1); c.rect('#fff8d8', x + 0.6, 28.4, 1.2, 0.6, 4);
    }
    for (let k = 0; k < 9; k++) { const x = 30 + k * 13; c.rect('#4e2618', x, 40, 0.8, 4 + (k * 7) % 5, 1, 0.7); }
    c.box('#4a4652', 90, 0.5, 9, 7); c.rect('#201820', 91.5, 0.5, 6, 1.6, 1);
    for (const x of [112, 122, 132, 142]) { c.cap('#807484', x, 2, 0.6, x, 7, 0.6); } c.cap('#807484', 110, 2, 0.6, 149, 2, 0.6);
    c.poly('#d8d0c0', [[2, 46], [7, 40], [12, 46]], 3); c.poly('#d8d0c0', [[12, 46], [17, 40], [22, 46]], 3);
  });
  hdSingle(scene, 'arm', 30, 64, (c) => {
    c.shape(11, 0, 19, 42, '#8c8c9c', (u) => (u < 11.6 ? 0 : u < 13.4 ? 1 : u < 15.6 ? 2 : u < 17 ? 4 : u < 18.2 ? 2 : 0));
    hazBox(c, 11, 8, 8, 6); c.box('#5a5866', 9.4, 17, 11.2, 5); c.ell('#c8c8d8', 15, 19.5, 1.7);
    c.cap('#c8a030', 21.4, 20, 0.9, 23, 40, 0.9); c.cap('#c8a030', 8.6, 20, 0.9, 7, 40, 0.9);
    c.poly(RUST, [[8, 38], [22, 38], [29.4, 58], [0.6, 58]], (u, v) => (v < 39 ? 4 : u < 6 ? 1 : u > 22 ? 3 : v > 52 ? 1 : 2));
    c.poly('#2a1820', [[11, 43], [19, 43], [21, 51], [9, 51]], 1); c.rect('#ff5030', 11.4, 46, 2, 1.6, 3); c.rect('#ff5030', 16.6, 46, 2, 1.6, 3);
    c.weather(0.9, 8); c.bolts('#e0a878', [[7.6, 41], [21.4, 41], [4, 54], [25, 54]]);
    c.box('#b8bccc', 0.6, 57, 28.8, 2.6);
    for (let k = 0; k < 6; k++) c.poly('#d8dcec', [[1 + k * 4.8, 59.4], [5.2 + k * 4.8, 59.4], [3.1 + k * 4.8, 63.8]], (u) => (u > 3.1 + k * 4.8 ? 4 : 1));
  });
  hdSingle(scene, 'cauldron', 34, 26, (c) => {
    c.cap('#38343e', 7, 22, 1.6, 5, 25, 1.2); c.cap('#38343e', 27, 22, 1.6, 29, 25, 1.2);
    c.ell('#4c4856', 17, 14.6, 15, 10.6); c.box('#5c5868', 2, 5, 30, 3.4, 0.7);
    c.ell('#6a9a20', 17, 5.4, 13, 2.4); c.ell('#c0f040', 12, 5, 4, 1); c.ell('#c0f040', 22, 5.6, 3, 0.8); c.ell('#a8dc30', 9, 3.4, 1.8); c.ell('#a8dc30', 24, 3.6, 1.4);
    for (const [x, l] of [[7, 6], [13, 3.4], [23, 8], [27, 4]]) { c.cap('#90c828', x, 7, 0.9, x, 8 + l, 0.7); }
    c.ell('#e8e4d8', 17, 15.4, 3.6, 3.2); c.rect('#e8e4d8', 15.4, 17.6, 3.4, 2.2, 1); c.rect('#241a28', 14.8, 14.6, 1.6, 1.8, 1); c.rect('#241a28', 17.8, 14.6, 1.6, 1.8, 1);
  });
  hdSheet(scene, 'cabin', 46, 40, ['open', 'blink'], (c, _n, i) => {
    c.cap('#30303a', 5.6, 35.6, 4, 40.4, 35.6, 4); for (let k = 0; k < 6; k++) { c.ell('#787884', 6.4 + k * 6.7, 35.6, 2.6); c.ell('#38343e', 6.4 + k * 6.7, 35.6, 1.2); }
    for (let k = 0; k < 14; k++) c.rect('#585864', 3 + k * 3, 31.6, 1.4, 0.8, 3);
    c.poly('#b07432', [[4, 11], [10, 5], [42, 5], [43, 31], [3, 31]], (u, v) => (v < 6.4 ? 4 : u < 5 ? 1 : v > 27 ? 1 : 2));
    c.weather(0.9, 5);
    c.poly('#241a28', [[6.4, 12.4], [11, 9], [28, 9], [28, 21.6], [6.4, 21.6]], 1);
    if (!i) for (const x of [10, 19.4]) { c.poly('#ff3828', [[x, 13], [x + 5.4, 15], [x + 5.4, 18.6], [x, 18.6]], 2); c.rect('#ffe8a0', x + 1.6, 15.6, 2, 2, 4); }
    else for (const x of [10, 19.4]) c.rect('#ff3828', x, 17, 5.4, 1, 1);
    c.shape(6.4, 9, 28, 21.6, '#c8b8ff', (u, v) => { const q = u + v * 0.42; return (q > 27 && q < 29.5) || (q > 31 && q < 32) ? 2 : -1; }, 0.22);
    for (let k = 0; k < 7; k++) c.poly('#e0dccc', [[6 + k * 3.2, 22.4], [9 + k * 3.2, 22.4], [7.5 + k * 3.2, 25.4]], 3);
    hazBox(c, 4, 26, 38.6, 3);
    for (const y of [11, 14, 17, 20]) c.box('#5c5868', 31, y, 9, 1.8);
    c.box('#4a4652', 32, 1, 5.4, 6); c.box('#6a6676', 30.6, 0.5, 8.2, 2); c.bolts('#f0c080', [[29, 7], [40.4, 7], [40.4, 23], [29, 23]]);
  });

  // ------------------------------------------------------------ construções
  const wood = (c: Cv, col: string, x: number, y: number, w: number, h: number, vert: boolean, step: number) =>
    c.shape(x, y, x + w, y + h, col, (u, v) => {
      const p = vert ? u - x : v - y, q = vert ? v : u, k = Math.floor(p / step), f = p - k * step;
      if (f < 0.5) return 0; const g = noise(vert ? u * 2 : q / 5, vert ? q / 5 : v * 2, k + 3);
      return f < 1 ? 3 : g > 0.68 ? 1 : g < 0.2 ? 3 : 2;
    });
  hdSingle(scene, 'shack', 56, 48, (c) => {
    for (const x of [5, 18, 34, 48]) { c.cap('#5a3c26', x + 1, 30, 1.5, x + 1, 47, 1.7); } c.cap('#5a3c26', 6, 33, 0.8, 19, 45, 0.8, 1); c.cap('#5a3c26', 49, 33, 0.8, 35, 45, 0.8, 1);
    wood(c, '#96683a', 3, 13, 50, 18, true, 3.4); c.box('#6a4426', 1, 30, 54, 2.4);
    c.shape(3, 13, 53, 17, '#2a1830', () => 1, 0.45);
    c.box('#6a4426', 20.6, 17, 11.8, 14); c.rect('#1c1220', 22, 18.4, 9, 12.4, 1); c.rect('#c8a060', 22, 18.4, 3, 9, 1);
    c.box('#6a4426', 37, 18, 11, 8); c.rect('#ffc860', 38, 19, 9, 6, 3); c.rect('#fff0b0', 39, 19.6, 3, 2, 4); c.rect('#6a4426', 42, 19, 0.8, 6, 1); c.rect('#6a4426', 38, 21.6, 9, 0.6, 1);
    c.ell('#e87840', 10, 22, 2.4); c.ell('#ffffff', 10, 22, 1.1);
    c.poly('#b89048', [[6, 1], [50, 1], [56, 15.6], [0, 15.6]], (u, v) => { const r = Math.floor((v - 1) / 2.6), f = (v - 1) % 2.6, n = noise(u * 1.3, r, 9); return f > 2 + n * 0.6 ? 0 : f < 0.7 ? 3 : n > 0.6 ? 1 : 2; });
    for (let x = 1; x < 56; x += 1.5) c.rect('#b89048', x, 15, 0.8, 0.6 + noise(x * 3, 1, 2) * 2, 1);
  });
  hdSingle(scene, 'wreck', 100, 44, (c) => {
    c.shape(0, 0, 100, 44, '#6e4630', (u, v) => {
      const top = 44 - (16 + Math.sin((u / 100) * Math.PI) * 18 - (u > 70 ? (u - 70) * 0.8 : 0)) + noise(u / 3, 2, 6) * 2; if (v < top) return -1;
      const y = v - top, f = y % 4.2, k = Math.floor(y / 4.2); if (noise(u / 4, k, 31) > 0.86) return 0;
      return y < 1 ? 4 : f < 0.5 ? 0 : f < 1.1 ? 3 : noise(u / 6, k * 3, 12) > 0.6 ? 1 : 2;
    });
    c.weather(0.8, 14, [60, 84, 44]);
    for (const x of [28, 50]) { c.ell('#c08c58', x, 27, 4); c.ell('#181420', x, 27, 2.9); } c.poly('#181420', [[66, 34], [74, 26], [80, 36], [72, 42]], 1);
    c.box('#c04830', 1, 33, 96, 1.6); c.cap('#6a4630', 61, 1, 1.2, 62, 20, 1.6); c.cap('#6a4630', 54, 6, 0.8, 70, 4, 0.8); c.poly('#d8c8a8', [[62, 6], [73, 8], [69, 12], [72, 16], [62, 14]], (u) => (u > 68 ? 1 : 2));
  });
  hdSheet(scene, 'sign', 26, 26, ['A', 'B'], (c, n) => {
    c.cap('#6a4426', 13, 12, 1.4, 13, 26, 1.5); wood(c, '#c8945a', 1, 1, 24, 12, false, 4); c.bolts('#e0e0e8', [[2, 2], [23, 2], [2, 11], [23, 11]]);
    glyph(c, n, 5, 3.4, '#3a2030'); glyph(c, n === 'A' ? '^' : '>', 15, 3.4, '#d83028');
  });
  hdSingle(scene, 'tower', 28, 80, (c) => {
    const w = '#8a5c36';
    for (let j = 0; j < 4; j++) { const y = 26 + j * 13; c.cap('#5e3e28', 5, y, 0.9, 23, y + 12, 0.9, 0); c.cap('#5e3e28', 23, y, 0.9, 5, y + 12, 0.9, 1); }
    c.cap(w, 5, 14, 1.6, 3.6, 80, 1.8); c.cap(w, 23, 14, 1.6, 24.4, 80, 1.8);
    for (let j = 0; j < 5; j++) c.box(w, 4, 24.6 + j * 13, 20, 1.8);
    c.rect('#2a1830', 3, 5, 22, 7, 1); wood(c, w, 1, 8, 26, 6, true, 3); c.box(w, 0.5, 13.6, 27, 2.6);
    c.cap(w, 2.4, 4, 0.9, 2.4, 13, 0.9); c.cap(w, 25.6, 4, 0.9, 25.6, 13, 0.9);
    c.poly('#a87c40', [[14, 0.5], [28, 6.4], [0, 6.4]], (u, v) => ((v * 1.7 + u * 0.1) % 2 < 0.5 ? 0 : u > 15 ? 3 : 2)); c.ell('#ffd060', 14, 9, 1.4);
    c.poly('#c83030', [[4, 16.4], [11, 16.4], [11, 23], [7.5, 21], [4, 23]], (_u, v) => (v < 17 ? 1 : 2)); c.ell('#f0d8a0', 7.5, 19, 1.4);
  });
  hdSingle(scene, 'rock', 32, 24, (c) => {
    c.poly('#7c7072', [[1, 24], [0, 8], [4, 1], [15, 0], [27, 1], [32, 7], [32, 24]], (u, v) => {
      const n = noise(u / 5, v / 4, 3) * 0.7 + noise(u / 2, v / 2, 8) * 0.3; return v < 2.4 + n * 2 ? 4 : v < 5 + n * 3 ? 3 : n > 0.62 ? 1 : v > 20 ? 1 : 2;
    });
    for (const p of [[[13, 5], [11, 11], [14, 16], [12, 23]], [[14, 16], [21, 18], [24, 24]], [[25, 3], [24, 9], [28, 13]]] as V[][]) for (let k = 1; k < p.length; k++) c.cap('#3e3440', p[k - 1][0], p[k - 1][1], 0.5, p[k][0], p[k][1], 0.4, 1);
    c.shape(0, 0, 32, 5, '#6c9a3c', (u, v) => (v < 1 + noise(u / 2, 1, 4) * 3.4 ? (v < 1 ? 4 : 2) : -1));
  });
}
