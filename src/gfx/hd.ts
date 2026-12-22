import Phaser from 'phaser';

/**
 * Pintura em alta definição: a arte é desenhada com S pixels reais por unidade lógica.
 * A lógica do jogo (física, origens, posições) continua em unidades 304×224; só a textura é mais densa.
 */
export const S = 2;
/** Pixels reais do canvas por unidade lógica: 2 a 4, conforme a tela, para não gastar à toa em telas pequenas. */
export let R = typeof window === 'undefined' ? 2 : Math.max(2, Math.min(4, Math.ceil(Math.min(window.innerWidth, window.innerHeight * 304 / 224) * (window.devicePixelRatio || 1) / 304 - 0.15)));
export const setR = (r: number) => { R = r; };
/** Densidade das texturas repetidas que não são geradas por código (padrão: S). */
export const DENS: Record<string, number> = {};
/** Texturas que o kit visual vai fornecer: a versão gerada por código é pulada. */
export const SKIP = new Set<string>();
type RGB = [number, number, number];

export const rgb = (h: string): RGB => {
  if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3];
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const WARM: RGB = [255, 236, 190], COOL: RGB = [34, 22, 66], INK: RGB = [22, 16, 32];
const ramps: Record<string, RGB[]> = {};
/** 5 tons por cor: luz quente do pôr do sol, sombra puxando para o roxo. */
export function ramp(c: string): RGB[] {
  return (ramps[c] ??= (() => { const b = rgb(c); return [mix(b, COOL, 0.62), mix(b, COOL, 0.34), b, mix(b, WARM, 0.26), mix(b, WARM, 0.55)]; })());
}

/** Ruído de valor suave, com período opcional em x (para texturas que se repetem). */
export function noise(x: number, y: number, seed = 0, period = 0) {
  const h = (a: number, b: number) => {
    if (period) a = ((a % period) + period) % period;
    let n = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(seed | 0, 1274126177);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };
  const xi = Math.floor(x), yi = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t);
  const fx = s(x - xi), fy = s(y - yi);
  const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

type M = [number, number, number, number, number, number];

export class Cv {
  d: Uint8ClampedArray; m: M = [1, 0, 0, 1, 0, 0]; stack: M[] = [];
  constructor(public w: number, public h: number) { this.d = new Uint8ClampedArray(w * h * 4); }

  // transformação (rotação/escala em torno de um ponto)
  push(px: number, py: number, deg: number, sc = 1, tx = 0, ty = 0) {
    const r = deg * Math.PI / 180, c = Math.cos(r) * sc, s = Math.sin(r) * sc;
    const n: M = [c, s, -s, c, px + tx - (c * px - s * py), py + ty - (s * px + c * py)];
    const o = this.m;
    this.stack.push(o);
    this.m = [o[0] * n[0] + o[2] * n[1], o[1] * n[0] + o[3] * n[1], o[0] * n[2] + o[2] * n[3], o[1] * n[2] + o[3] * n[3],
      o[0] * n[4] + o[2] * n[5] + o[4], o[1] * n[4] + o[3] * n[5] + o[5]];
    return this;
  }
  pop() { this.m = this.stack.pop()!; return this; }

  put(x: number, y: number, c: RGB, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.d;
    if (a >= 1 || d[i + 3] === 0) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a * 255; return; }
    d[i] += (c[0] - d[i]) * a; d[i + 1] += (c[1] - d[i + 1]) * a; d[i + 2] += (c[2] - d[i + 2]) * a;
    d[i + 3] = Math.max(d[i + 3], a * 255);
  }
  /** Percorre os pixels de uma caixa lógica; fn devolve o tom (0–4) ou -1 para fora. */
  shape(x0: number, y0: number, x1: number, y1: number, col: string, fn: (x: number, y: number) => number, a = 1) {
    const m = this.m, r = ramp(col);
    const xs = [x0, x1, x0, x1], ys = [y0, y0, y1, y1];
    let ax = 1e9, ay = 1e9, bx = -1e9, by = -1e9;
    for (let i = 0; i < 4; i++) {
      const X = m[0] * xs[i] + m[2] * ys[i] + m[4], Y = m[1] * xs[i] + m[3] * ys[i] + m[5];
      ax = Math.min(ax, X); bx = Math.max(bx, X); ay = Math.min(ay, Y); by = Math.max(by, Y);
    }
    const det = m[0] * m[3] - m[1] * m[2];
    const X0 = Math.max(0, Math.floor(ax * S)), X1 = Math.min(this.w - 1, Math.ceil(bx * S));
    const Y0 = Math.max(0, Math.floor(ay * S)), Y1 = Math.min(this.h - 1, Math.ceil(by * S));
    for (let Y = Y0; Y <= Y1; Y++) for (let X = X0; X <= X1; X++) {
      const px = (X + 0.5) / S - m[4], py = (Y + 0.5) / S - m[5];
      const t = fn((m[3] * px - m[2] * py) / det, (m[0] * py - m[1] * px) / det);
      if (t >= 0) this.put(X, Y, r[Math.min(4, t | 0)], a);
    }
  }
  /** Normal local → tom, com a luz vindo do alto e da frente. */
  lit(nx: number, ny: number) {
    const m = this.m, k = Math.hypot(m[0], m[1]) || 1;
    const l = -0.86 * (m[1] * nx + m[3] * ny) / k + 0.3 * (m[0] * nx + m[2] * ny) / k;
    return l > 0.72 ? 4 : l > 0.32 ? 3 : l > -0.3 ? 2 : l > -0.72 ? 1 : 0;
  }
  rect(col: string, x: number, y: number, w = 1, h = 1, tone = 2, a = 1) {
    this.shape(x, y, x + w, y + h, col, (u, v) => (u >= x && u < x + w && v >= y && v < y + h ? tone : -1), a);
  }
  /** Bloco com quina iluminada em cima e sombra embaixo/atrás. */
  box(col: string, x: number, y: number, w: number, h: number, e = 0.5) {
    this.shape(x, y, x + w, y + h, col, (u, v) => {
      if (u < x || u >= x + w || v < y || v >= y + h) return -1;
      if (v < y + e) return 4; if (v >= y + h - e) return 0; if (u < x + e) return 1; if (u >= x + w - e) return 3;
      return v > y + h * 0.66 ? 1 : 2;
    });
  }
  ell(col: string, cx: number, cy: number, rx: number, ry = rx, a = 1) {
    this.shape(cx - rx, cy - ry, cx + rx, cy + ry, col, (u, v) => {
      const nx = (u - cx) / rx, ny = (v - cy) / ry;
      return nx * nx + ny * ny <= 1 ? this.lit(nx, ny) : -1;
    }, a);
  }
  /** Membro: cápsula de raio variável com volume cilíndrico. */
  cap(col: string, x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, dark = 0) {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy || 1e-6, R = Math.max(r0, r1);
    this.shape(Math.min(x0, x1) - R, Math.min(y0, y1) - R, Math.max(x0, x1) + R, Math.max(y0, y1) + R, col, (u, v) => {
      const t = Math.max(0, Math.min(1, ((u - x0) * dx + (v - y0) * dy) / L)), r = r0 + (r1 - r0) * t;
      const nx = (u - x0 - dx * t) / r, ny = (v - y0 - dy * t) / r;
      return nx * nx + ny * ny <= 1 ? Math.max(0, this.lit(nx, ny) - dark) : -1;
    });
  }
  poly(col: string, pts: [number, number][], tone: number | ((x: number, y: number) => number) = 2) {
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    this.shape(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), col, (u, v) => {
      let inn = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > v !== yj > v && u < ((xj - xi) * (v - yi)) / (yj - yi) + xi) inn = !inn;
      }
      return inn ? (typeof tone === 'number' ? tone : tone(u, v)) : -1;
    });
  }
  bolts(col: string, list: [number, number][]) { for (const [x, y] of list) { this.rect(col, x, y, 1, 1, 1); this.rect(col, x, y, 0.5, 0.5, 4); } }
  /** Desgaste: manchas e arranhões sobre o que já foi pintado. */
  weather(amt: number, seed = 1, c: RGB = [70, 34, 20]) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      if (this.d[i + 3] < 200) continue;
      const n = noise(x / 5, y / 7, seed) * 0.6 + noise(x / 2, y / 2, seed + 9) * 0.4;
      if (n > 0.62) { const k = Math.min(0.55, (n - 0.62) * 4) * amt; for (let q = 0; q < 3; q++) this.d[i + q] += (c[q] - this.d[i + q]) * k; }
      else if (n < 0.27) for (let q = 0; q < 3; q++) this.d[i + q] = Math.min(255, this.d[i + q] * (1 + 0.16 * amt));
    }
  }
  /** Contorno escuro de 1 pixel real. */
  outline(c: RGB = INK) {
    const o = this.d.slice(), w = this.w, h = this.h;
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && o[(y * w + x) * 4 + 3] > 120;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++)
      if (!solid(x, y) && (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1))) this.put(x, y, c);
    return this;
  }
  /** Volume automático para arte simples: borda de cima clara, de baixo escura. */
  bevel() {
    const o = this.d.slice(), w = this.w, h = this.h;
    const al = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : o[(y * w + x) * 4 + 3]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (al(x, y) < 120) continue;
      const i = (y * w + x) * 4;
      const up = al(x, y - 1) < 120, dn = al(x, y + 1) < 120 || al(x, y + 2) < 120;
      const t = up ? 0.34 : dn ? -0.36 : 0;
      if (t) for (let q = 0; q < 3; q++) this.d[i + q] += ((t > 0 ? WARM[q] : COOL[q]) - this.d[i + q]) * Math.abs(t);
    }
    return this;
  }
  /** Copia um canvas 1x ampliado 2x com suavização de diagonais (EPX). */
  epx(src: ImageData) {
    const { width: w, height: h } = src, p = new Uint32Array(src.data.buffer), out = new Uint32Array(this.d.buffer);
    const g = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : p[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const P = g(x, y), A = g(x, y - 1), B = g(x + 1, y), C = g(x - 1, y), D = g(x, y + 1), o = (y * 2) * this.w + x * 2;
      out[o] = C === A && C !== D && A !== B ? A : P;
      out[o + 1] = A === B && A !== C && B !== D ? B : P;
      out[o + this.w] = D === C && D !== B && C !== A ? C : P;
      out[o + this.w + 1] = B === D && B !== A && D !== C ? D : P;
    }
    return this;
  }
}

export const isGL = (scene: Phaser.Scene) => scene.sys.renderer.type === Phaser.WEBGL;

/** Faz o quadro "medir" w×h unidades lógicas embora tenha S× mais pixels (as UVs já foram calculadas). */
export function logical(fr: any, w: number, h: number, px = 0, py = 0) {
  if (px || py || fr.kitW === undefined) { fr.kitW = fr.cutWidth; fr.kitH = fr.cutHeight; }
  fr.width = w; fr.height = h; fr.cutWidth = w + 2 * px; fr.cutHeight = h + 2 * py; fr.x = -px; fr.y = -py; // a folga sai do quadro sem mudar a medida
  fr.halfWidth = fr.centerX = Math.floor(w / 2); fr.halfHeight = fr.centerY = Math.floor(h / 2);
  const d = fr.data;
  d.sourceSize.w = w; d.sourceSize.h = h;
  if (d.spriteSourceSize) { d.spriteSourceSize.w = w; d.spriteSourceSize.h = h; }
}

/** Publica os quadros como uma textura. Sem WebGL, reduz para 1x. */
export function commit(scene: Phaser.Scene, key: string, fw: number, fh: number, names: string[] | null, cvs: Cv[]) {
  const hd = isGL(scene), k = hd ? S : 1;
  const tex = scene.textures.createCanvas(key, fw * k * cvs.length, fh * k)!;
  const ctx = tex.getContext();
  cvs.forEach((cv, i) => {
    const im = new ImageData(cv.d as any, cv.w, cv.h);
    if (hd) ctx.putImageData(im, i * cv.w, 0);
    else {
      const t = document.createElement('canvas'); t.width = cv.w; t.height = cv.h; t.getContext('2d')!.putImageData(im, 0, 0);
      ctx.drawImage(t, i * fw, 0, fw, fh);
    }
    if (names) { const f = tex.add(names[i], 0, i * fw * k, 0, fw * k, fh * k); if (hd && f) logical(f, fw, fh); }
  });
  tex.refresh();
  if (hd) logical(tex.get('__BASE'), fw * cvs.length, fh);
  return tex;
}
export function hdSheet(scene: Phaser.Scene, key: string, fw: number, fh: number, names: string[], draw: (c: Cv, name: string, i: number) => void, ink = true) {
  if (SKIP.has(key)) return;
  commit(scene, key, fw, fh, names, names.map((n, i) => { const c = new Cv(fw * S, fh * S); draw(c, n, i); if (ink) c.outline(); return c; }));
}
export function hdSingle(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Cv) => void, ink = true) {
  if (SKIP.has(key)) return;
  const c = new Cv(w * S, h * S); draw(c); if (ink) c.outline();
  commit(scene, key, w, h, null, [c]);
}

/** Textura para TileSprite (pixels reais, dimensões em potência de 2). */
export function tileTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Cv) => void) {
  if (SKIP.has(key)) return;
  const c = new Cv(w * S, h * S); draw(c);
  const tex = scene.textures.createCanvas(key, c.w, c.h)!;
  tex.getContext().putImageData(new ImageData(c.d as any, c.w, c.h), 0, 0);
  tex.refresh();
}
export function tile(scene: Phaser.Scene, x: number, y: number, w: number, h: number, key: string) {
  return scene.add.tileSprite(x, y, w, h, key).setOrigin(0).setTileScale(1 / (DENS[key] ?? S));
}
/** Rolagem em unidades lógicas, alinhada ao pixel real. */
export function scrollTile(t: Phaser.GameObjects.TileSprite, x: number) { const d = DENS[t.texture.key] ?? S; t.tilePositionX = Math.round(x * d); }

/** Câmera em alta definição: 1 unidade lógica = R pixels do canvas. */
export function hdCam(scene: Phaser.Scene) {
  const cam = scene.cameras.main.setOrigin(0, 0).setZoom(R) as any;
  const sh = Phaser.Cameras.Scene2D.Camera.prototype.shake;
  cam.shake = (d: number, i: number) => sh.call(cam, d, i / R);
  return cam as Phaser.Cameras.Scene2D.Camera;
}
