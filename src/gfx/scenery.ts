import Phaser from 'phaser';
import { Cv, S, SKIP, bayer, hdSingle, mix, noise, rgb, tileTex } from './hd';
import { W, H } from '../config';
import { rng } from '../util/rng';

type RGB = [number, number, number];
/** Degradê com pontilhado ordenado: bandas suaves sem perder a cara de pixel art. */
function grad(stops: [number, string][], levels = 40) {
  const st = stops.map(([p, c]) => [p, rgb(c)] as [number, RGB]);
  return (t: number, x: number, y: number): RGB => {
    t = Math.floor(Math.max(0, Math.min(1, t)) * levels + bayer(x, y)) / levels;
    for (let i = 1; i < st.length; i++) if (t <= st[i][0]) return mix(st[i - 1][1], st[i][1], (t - st[i - 1][0]) / (st[i][0] - st[i - 1][0]));
    return st[st.length - 1][1];
  };
}
const px = (c: Cv, f: (x: number, y: number) => RGB | null, a = 1) => { for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const q = f(x, y); if (q) c.put(x, y, q, a); } };

export const SUN = { x: 206, y: 98 };

/** Copa: uma massa escura coberta por folhinhas, claras no alto e do lado do sol. */
function foliage(c: Cv, cx: number, cy: number, rx: number, ry: number, pal: RGB[], r: () => number, wrap: number) {
  const N = Math.round(rx * ry * 2.6);
  const dab = (x: number, y: number, col: RGB, l: number, s: number) => {
    for (const o of [-wrap, 0, wrap]) for (let i = 0; i < l; i++) { const X = Math.round((x + o) * S + i * s), Y = Math.round(y * S + i * 0.6); c.put(X, Y, col); c.put(X, Y + 1, col); }
  };
  const pts: { x: number; y: number; e: number }[] = [];
  for (let i = 0; i < N; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * (0.92 + r() * 0.16); pts.push({ x: cx + Math.cos(a) * d * rx, y: cy + Math.sin(a) * d * ry, e: (Math.sin(a) * d) }); }
  for (const p of pts) dab(p.x, p.y, pal[0], 4, 1);
  pts.sort((a, b) => b.y - a.y);
  for (const p of pts) {
    const l = -p.e * 0.75 + (noise(p.x / 5, p.y / 4, 17) - 0.5) * 1.5 + (r() - 0.5) * 0.35;
    dab(p.x, p.y, pal[l > 0.72 ? 4 : l > 0.36 ? 3 : l > -0.02 ? 2 : l > -0.4 ? 1 : 0], 2 + (r() * 3 | 0), r() < 0.5 ? 1 : -1);
  }
}
/** Curva de raiz/galho com espessura variável, repetida nas bordas. */
function limb(c: Cv, col: string, p: [number, number][], r0: number, r1: number, wrap: number, dark = 0) {
  const n = 10, [a, b, d] = p;
  for (const o of [-wrap, 0, wrap]) {
    if (a[0] + o < -60 || a[0] + o > c.w / S + 60) continue;
    let lx = a[0], ly = a[1];
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * d[1];
      c.cap(col, lx + o, ly, r0 + (r1 - r0) * (t - 1 / n), x + o, y, r0 + (r1 - r0) * t, dark); lx = x; ly = y;
    }
  }
}

export function makeScenery(scene: Phaser.Scene) {
  hdSingle(scene, 'sky', W, H, (c) => {
    const g = grad([[0, '#2c3a7c'], [0.2, '#4a58a0'], [0.38, '#8470ac'], [0.5, '#c8849c'], [0.6, '#f0a07c'], [0.7, '#fcc880'], [1, '#fde0a0']], 44);
    px(c, (x, y) => {
      const u = x / S - SUN.x, v = y / S - SUN.y, d = Math.hypot(u, v);
      if (d < 13) return rgb(d < 11.4 ? '#fffbe4' : '#fff0b8');
      const ang = Math.atan2(v, u), ray = v < 0 ? Math.max(0, noise(ang * 7 + 40, 1, 5) - 0.45) * Math.max(0, 1 - d / 190) * 0.55 : 0;
      const halo = Math.max(0, 1 - d / 84) ** 2 * 0.75;
      const k = Math.floor((halo + ray) * 14 + bayer(x, y)) / 14;
      return mix(g(y / S / 172, x, y), [255, 238, 178], Math.min(1, k));
    });
  }, false);

  // nuvens de fim de tarde: topo creme, base rosada e arroxeada
  tileTex(scene, 'clouds', 512, 128, (c) => {
    const r = rng(21), top = rgb('#fff2dc'), mid = rgb('#f8c4b0'), low = rgb('#c088a4'), deep = rgb('#8c70a4');
    for (let k = 0; k < 13; k++) {
      const cx = k * 40 + r() * 20, cy = 16 + r() * 74, w = (16 + r() * 26) * (0.6 + cy / 110), h = w * 0.24;
      const bl = Array.from({ length: 9 }, (_, i) => { const t = i / 8 - 0.5; return { x: cx + t * w * 2, y: cy - (0.25 - t * t) * h * (2 + r() * 2.4), r: h * (0.5 + (0.25 - t * t) * 3.4) * (0.8 + r() * 0.4) }; });
      for (let y = Math.floor((cy - h * 3) * S); y < (cy + h * 0.5) * S; y++) for (let x = Math.floor((cx - w * 1.4) * S); x < (cx + w * 1.4) * S; x++) {
        const u = x / S, v = y / S; let best = -9, q = 0;
        for (const b of bl) { const e = 1 - Math.hypot(u - b.x, (v - b.y) * 1.25) / b.r + (noise(x / 5, y / 4, 33) - 0.5) * 0.5; if (e > best) { best = e; q = (v - b.y) / b.r; } }
        if (best < 0 || v > cy + noise(x / 9, 3, 7) * 2) continue;
        const t = q * 0.8 + (v - cy + h) / h * 0.5 + (bayer(x, y) - 0.5) * 0.4;
        c.put(((x % c.w) + c.w) % c.w, y, t < -0.25 ? top : t < 0.35 ? mid : t < 0.8 ? low : deep, 0.94);
      }
    }
  });

  // serras em três planos, com névoa
  tileTex(scene, 'far', 512, 128, (c) => {
    const P = Math.PI * 2;
    const layers = [
      { b: 62, a: [15, 9, 5], f: [2, 5, 11], ph: 0.4, top: '#a88cb4', bot: '#e8b0a4', s: 5 },
      { b: 44, a: [12, 8, 4], f: [3, 7, 13], ph: 2.1, top: '#7a70a8', bot: '#c490a4', s: 6 },
      { b: 27, a: [8, 5, 3], f: [4, 9, 17], ph: 4.2, top: '#54588c', bot: '#8c749c', s: 7 },
    ];
    for (const l of layers) {
      const g = grad([[0, l.top], [1, l.bot]], 14), hi = mix(rgb(l.top), [255, 214, 170], 0.42), sh = mix(rgb(l.top), [40, 36, 90], 0.22);
      const hgt = (x: number) => { const t = (x / 1024) * P; return l.b + l.a[0] * Math.sin(t * l.f[0] + l.ph) + l.a[1] * Math.sin(t * l.f[1] + l.ph * 2) + l.a[2] * Math.sin(t * l.f[2]) + noise(x / 7, 1, l.s, 1024 / 7 | 0) * 3; };
      px(c, (x, y) => {
        const h = hgt(x), y0 = 100 - h, v = y / S - y0; if (v < 0) return null;
        const sl = hgt(x + 5) - hgt(x - 5) + (noise((x + v * 3) / 8, v / 5, l.s) - 0.5) * 5;
        if (v < 16 && sl < -0.8 - v * 0.11) return hi; if (v < 24 && sl > 1.1 + v * 0.07) return sh;
        return g(Math.min(1, v / 46), x, y);
      });
    }
  });

  // água com reflexo do céu e ondulação em perspectiva
  tileTex(scene, 'waterbg', 512, 64, (c) => {
    const day = SKIP.has('sky'), g = grad(day ? [[0, '#8cd0ec'], [0.14, '#5cb0dc'], [0.4, '#3488c0'], [1, '#1c5890']] : [[0, '#f0b890'], [0.14, '#b08cac'], [0.4, '#5c70a8'], [1, '#2c4478']], 22), lite: RGB = day ? [214, 246, 255] : [255, 226, 190];
    px(c, (x, y) => {
      const v = y / S, sc = 5 + v * 0.9, n = noise(x / sc, y / (1.6 + v * 0.05), 14, 1024 / sc | 0);
      const b = g(v / 40, x, y); return n > 0.76 ? mix(b, lite, 0.5) : n < 0.2 ? mix(b, [24, 32, 84], 0.3) : b;
    });
  });
  // brilhos do sol na água (rolam no sentido contrário e piscam)
  tileTex(scene, 'glints', 256, 64, (c) => { px(c, (x, y) => (noise(x / 4, y / 1.4, 55, 128) > 0.83 ? [255, 240, 196] : null)); });

  // manguezal distante, em silhueta azulada
  const G1 = ['#4a5a7c', '#566a88', '#667e92', '#7c949c', '#a0aca4'].map(rgb), G2 = ['#16302e', '#1f4438', '#2e6044', '#4c8450', '#8cb25c'].map(rgb);
  tileTex(scene, 'mid2', 512, 128, (c) => {
    const r = rng(41);
    for (let k = 0; k < 15; k++) {
      const x = k * 34 + r() * 14, y = 62 + r() * 14;
      limb(c, '#4c5474', [[x, y], [x + 2, 80], [x, 104]], 1.4, 1.8, 512, 1);
      for (const s of [-1, 1]) for (let q = 1; q < 3; q++) limb(c, '#4c5474', [[x, 92 - q * 3], [x + s * q * 5, 88 - q * 2], [x + s * q * 6, 108]], 0.8, 0.6, 512, 1);
      foliage(c, x, y, 17 + r() * 8, 11 + r() * 5, G1, r, 512);
    }
  });
  // manguezal próximo: troncos retorcidos, raízes-escora e copas em camadas
  tileTex(scene, 'mid', 512, 128, (c) => {
    const r = rng(77), bark = '#5a4242';
    for (let k = 0; k < 8; k++) {
      const x = 26 + k * 64 + (r() - 0.5) * 22, y = 44 + r() * 12, lean = (r() - 0.5) * 16;
      for (let q = 0; q < 7; q++) { const s = q % 2 ? 1 : -1, d = 5 + q * 3.4 + r() * 3; limb(c, bark, [[x + s, 94 - q * 2.6], [x + s * d * 0.8, 82 - q * 1.6], [x + s * d, 118]], 1.5, 0.9, 512, q < 3 ? 1 : 0); }
      limb(c, bark, [[x, 100], [x + lean, 74], [x + lean * 0.4, y]], 3.4, 2.2, 512);
      for (const s of [-1, 1]) limb(c, bark, [[x + lean * 0.7, 72], [x + s * 10, 62], [x + s * (17 + r() * 6), y + 4]], 1.8, 1, 512);
      const X = x + lean * 0.4;
      foliage(c, X - 17, y + 6, 15, 9, G2, r, 512); foliage(c, X + 18, y + 4, 16, 10, G2, r, 512); foliage(c, X, y - 7, 21, 14, G2, r, 512);
      for (let q = 0; q < 5; q++) { const vx = X + (r() - 0.5) * 52, l = 8 + r() * 14; for (let j = 0; j < l * S; j++) { const vv = Math.round((vx + Math.sin(j / 9) * 0.8) * S); c.put(((vv % c.w) + c.w) % c.w, Math.round((y + 10) * S) + j, G2[j % 5 === 0 ? 3 : 1]); } }
    }
    // margem de lama com capim
    px(c, (x, y) => { const v = y / S - 116 - noise(x / 14, 1, 8, 1024 / 14 | 0) * 4; return v < 0 ? null : v < 0.6 ? rgb('#8c6c64') : v < 1.6 ? rgb('#5e4850') : rgb('#40343e'); });
    for (let i = 0; i < 260; i++) { const x = r() * 1024 | 0, h = 4 + r() * 12; for (let j = 0; j < h; j++) c.put((x + Math.round((j / h) ** 2 * 3 * (i % 2 ? 1 : -1)) + 1024) % 1024, 240 - j, G2[j > h * 0.7 ? 3 : 1 + i % 2]); }
  });

  // solo em camadas, com pedras e raízes
  tileTex(scene, 'ground', 256, 32, (c) => {
    const e = ['#8a5c3a', '#744a30', '#5c3a2a', '#482c26', '#362026'].map(rgb), r = rng(5);
    px(c, (x, y) => { const v = y / S + (noise(x / 12, 1, 3, 42) - 0.5) * 5 + (noise(x / 4, y / 3, 9, 128) - 0.5) * 5 + (bayer(x, y) - 0.5) * 2; return e[v < 5 ? 0 : v < 11 ? 1 : v < 18 ? 2 : v < 25 ? 3 : 4]; });
    for (let i = 0; i < 26; i++) { const x = 5 + r() * 246, y = 8 + r() * 21, q = 1 + r() * 2.4; c.ell(i % 3 ? '#8c7464' : '#a89080', x, y, q * 1.3, q); c.rect('#2a1820', x - q, y + q * 0.9, q * 2, 0.5, 1, 0.6); }
    for (let i = 0; i < 12; i++) { const x = 8 + r() * 238; limb(c, '#5e3c2c', [[x, 4], [x + (r() - 0.5) * 12, 9], [x + (r() - 0.5) * 16, 10 + r() * 9]], 0.8, 0.4, 1000); }
    const g = ['#2e5a30', '#4a7e34', '#74a83e', '#b4d85c'].map(rgb);
    px(c, (x, y) => { const h = 6 + noise(x / 2.2, 1, 12, 232) * 6 + noise(x / 9, 2, 12, 56) * 3; if (y > h) return null; const t = y / h + (noise(x / 1.5, y / 2, 4, 341) - 0.5) * 0.6; return g[t < 0.22 ? 3 : t < 0.5 ? 2 : t < 0.8 ? 1 : 0]; });
  });
  // chão visto em perspectiva: relva pisada, trilha de lama e poças
  tileTex(scene, 'floor', 256, 64, (c) => {
    const g = ['#23482e', '#35642f', '#4f8436', '#74a440'].map(rgb), m = ['#4a3430', '#62452f', '#7c5a3c'].map(rgb);
    px(c, (x, y) => {
      const a = noise(x / 32, y / 14, 6, 16), b = noise(x / 8, y / 4, 7, 64), d = noise(x / 2, y / 2, 8, 256), q = (bayer(x, y) - 0.5) * 0.14;
      const mud = a * 0.8 + b * 0.35 + q; if (mud > 0.83) return SKIP.has('sky') ? [96, 160, 196] : [122, 112, 168]; // poça refletindo o céu
      if (mud > 0.68) return m[mud > 0.8 ? 0 : b + d * 0.5 > 0.8 ? 2 : 1];
      const v = b * 0.6 + d * 0.5 + q; return g[v < 0.32 ? 0 : v < 0.58 ? 1 : v < 0.86 ? 2 : 3];
    });
  });
  // capim da frente (passa por cima dos pés)
  tileTex(scene, 'grass', 256, 8, (c) => {
    const r = rng(19), g = ['#3a6c32', '#5c9438', '#94c04c', '#d0e878'].map(rgb);
    for (let i = 0; i < 210; i++) { const x = r() * 512 | 0, h = 3 + (r() ** 2) * 10, s = r() < 0.5 ? -1 : 1; for (let j = 0; j < h; j++) c.put((x + Math.round((j / h) ** 2 * 3 * s) + 512) % 512, 15 - j, g[Math.min(3, Math.floor(j / h * 3.2 + r() * 0.6))]); }
    for (const [x, col] of [[40, '#ffd860'], [130, '#ff9ab0'], [205, '#fff4e0'], [244, '#ffd860']] as [number, string][]) { c.rect(col, x, 2.5, 1.5, 0.5, 3); c.rect(col, x + 0.5, 2, 0.5, 1.5, 3); }
  });
  tileTex(scene, 'reeds', 256, 32, (c) => {
    const r = rng(88), g = ['#0c1820', '#13262a', '#1e3a34'].map(rgb);
    for (let i = 0; i < 230; i++) { const x = r() * 512 | 0, h = 8 + r() ** 1.5 * 44, s = (r() - 0.5) * 16, col = g[r() * 3 | 0]; for (let j = 0; j < h; j++) { const X = x + Math.round((j / h) ** 2 * s); c.put((X + 512) % 512, 63 - j, col); if (j < h * 0.6) c.put((X + 513) % 512, 63 - j, col); } }
    for (let i = 0; i < 9; i++) { const x = 12 + i * 27 + r() * 8, h = 12 + r() * 9; c.cap('#13262a', x, 32, 0.4, x, 32 - h, 0.4, 1); c.cap('#4a3230', x, 32 - h, 1.1, x, 27 - h, 1.1); }
  });
  tileTex(scene, 'plank', 32, 8, (c) => {
    c.shape(0, 0, 32, 6, '#b07c46', (u, v) => { if (v >= 6) return -1; const k = Math.floor(u / 8), f = u - k * 8; if (f < 0.5) return 0; if (v > 4.6) return 0; const n = noise(u / 4, v * 1.6 + k * 7, 3); return v < 0.6 ? 4 : v > 3.6 ? 1 : n > 0.68 ? 1 : n < 0.24 ? 3 : 2; });
    for (let k = 0; k < 4; k++) c.bolts('#e0d8d0', [[k * 8 + 1.2, 1.6], [k * 8 + 6.4, 1.6]]);
  });
  tileTex(scene, 'stilt', 4, 16, (c) => c.shape(0, 0, 4, 16, '#7a5236', (u, v) => (u < 0.5 ? 0 : u < 1.5 ? 1 : u < 3 ? (noise(u * 2, v / 2, 3, 0) > 0.7 ? 1 : 2) : u < 3.5 ? 4 : 1)));
  hdSingle(scene, 'vignette', W, H, (c) => px(c, () => [18, 8, 40], 1), false);
  // recalcula o alfa da vinheta (bordas escuras, centro limpo)
  const t = scene.textures.get('vignette') as Phaser.Textures.CanvasTexture, cv = t.getSourceImage() as HTMLCanvasElement, ctx = cv.getContext('2d')!;
  const im = ctx.getImageData(0, 0, cv.width, cv.height);
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    const d = Math.hypot((x / cv.width - 0.5) * 1.75, (y / cv.height - 0.5) * 1.7);
    im.data[(y * cv.width + x) * 4 + 3] = Math.max(0, d - 0.62) * 190;
  }
  ctx.putImageData(im, 0, 0); t.refresh();
}
