import Phaser from 'phaser';
import { grid, K, kitOn } from './kit';
import { Build, SLOTS } from '../data/parts';

// Desenha as peças em cima da arma do kit. Medidas na arma grande (96×56); as versões pequenas usam a mesma pintura reduzida.
type C = CanvasRenderingContext2D;
type P = [number, number];
/** Encaixes de cada arma: boca do cano, topo, base do pente e fim da coronha. */
const AT: Record<string, { tip: P; top: P; mag: P; back: P; r: number }> = {
  pistol: { tip: [76, 23], top: [50, 13], mag: [51, 34], back: [23, 22], r: 6 }, M: { tip: [79, 24], top: [42, 14], mag: [39, 35], back: [17, 22], r: 4.6 },
  E: { tip: [79, 21.5], top: [38, 12], mag: [38, 36], back: [17, 19], r: 6 }, F: { tip: [79, 25], top: [39, 15], mag: [38, 34], back: [17, 22], r: 5 },
  R: { tip: [79, 25], top: [42, 17.5], mag: [41, 32], back: [17, 22], r: 6 }, S: { tip: [74, 21], top: [43, 13], mag: [43, 34], back: [22, 20], r: 4.4 },
  L: { tip: [79, 21], top: [41, 14], mag: [39, 35], back: [17, 20], r: 5 },
};
const INK = '#120e1a';
const lg = (c: C, y0: number, y1: number, cols: string[]) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); return g; };
const STEEL = ['#eef2ff', '#a8b2c8', '#5a6278', '#2a2e3c'], DARK = ['#7c8498', '#444a5c', '#23262f', '#14151c'], GOLD = ['#fff0a8', '#f0b040', '#a86018', '#5a2c08'];
function solid(c: C, path: () => void, fill: string | CanvasGradient) { c.beginPath(); path(); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke(); c.fillStyle = fill; c.fill(); }
const box = (c: C, x: number, y: number, w: number, h: number, cols: string[], r = 1) => solid(c, () => c.roundRect(x, y, w, h, r), lg(c, y, y + h, cols));
const dot = (c: C, x: number, y: number, r: number, a: string, b: string) => { const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); solid(c, () => c.arc(x, y, r, 0, 7), g); };
const shine = (c: C, x: number, y: number, r: number, col: string) => { c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); c.restore(); };

const DRAW: Record<string, (c: C, a: (typeof AT)[string]) => void> = {
  longo: (c, { tip: [x, y] }) => { box(c, x - 3, y - 2.6, 15, 5.2, STEEL); box(c, x + 9, y - 4, 7, 8, DARK, 1.4); c.fillStyle = INK; for (const q of [10.6, 13]) c.fillRect(x + q, y - 2.6, 1.2, 5.2); c.fillStyle = '#f0b040'; c.fillRect(x + 1, y - 2.6, 1.6, 5.2); },
  boca: (c, { tip: [x, y], r }) => { solid(c, () => { c.moveTo(x - 3, y - r * 0.7); c.lineTo(x + 12, y - r - 5); c.lineTo(x + 12, y + r + 5); c.lineTo(x - 3, y + r * 0.7); }, lg(c, y - r - 5, y + r + 5, GOLD)); solid(c, () => c.ellipse(x + 12, y, 2.6, r + 5, 0, 0, 7), INK); c.strokeStyle = '#ffe9a0'; c.lineWidth = 1; c.beginPath(); c.ellipse(x + 12, y, 2.6, r + 5, 0, 0, 7); c.stroke(); },
  duplo: (c, { tip: [x, y] }) => { for (const d of [-4.6, 1.2]) { box(c, x - 4, y + d, 17, 3.8, STEEL); c.fillStyle = INK; c.fillRect(x + 11.6, y + d + 0.8, 1.4, 2.2); } box(c, x + 3, y - 5.6, 3, 11.6, ['#ff8a70', '#d83a28', '#7a1810']); },
  laser: (c, { top: [x, y] }) => { box(c, x + 2, y - 5, 17, 5.6, DARK); c.fillStyle = '#d83028'; c.fillRect(x + 5, y - 3.4, 6, 1.4); dot(c, x + 19, y - 2.2, 2.4, '#ffe0d8', '#ff2818'); shine(c, x + 19, y - 2.2, 9, 'rgba(255,50,30,.9)'); },
  aguia: (c, { top: [x, y] }) => { box(c, x - 1, y - 3, 3, 5, DARK); box(c, x + 12, y - 3, 3, 5, DARK); box(c, x - 8, y - 9, 30, 6.4, DARK, 2.4); box(c, x + 18, y - 10.6, 6, 9.6, STEEL, 2); box(c, x - 10, y - 9.8, 4.4, 8, STEEL, 2); solid(c, () => c.ellipse(x + 24, y - 5.8, 1.6, 4, 0, 0, 7), '#48b8ff'); shine(c, x + 24, y - 5.8, 7, 'rgba(70,170,255,.8)'); c.fillStyle = '#f0b040'; c.fillRect(x + 5, y - 11, 4, 2.4); },
  termica: (c, { top: [x, y] }) => { box(c, x, y - 2, 13, 3, DARK); box(c, x - 4, y - 12, 20, 10.6, ['#a8c890', '#5a7a48', '#2c4024'], 2); solid(c, () => c.roundRect(x + 11, y - 10.6, 6, 7.8, 1.4), '#0c2010'); c.fillStyle = '#58ff70'; c.fillRect(x + 12.6, y - 9, 3, 4.6); shine(c, x + 15, y - 6.8, 10, 'rgba(70,255,100,.8)'); c.fillStyle = '#ffe060'; c.fillRect(x - 2, y - 10, 2, 2); },
  tambor: (c, { mag: [x, y] }) => { box(c, x - 3, y - 5, 7, 7, DARK); dot(c, x + 1, y + 7, 9.4, '#8c94a8', '#2a2e3a'); dot(c, x + 1, y + 7, 3.4, '#ffe08a', '#a86018'); c.fillStyle = '#12141c'; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + 1 + Math.cos(i * 1.047) * 6.2, y + 7 + Math.sin(i * 1.047) * 6.2, 1.2, 0, 7); c.fill(); } },
  rapido: (c, { mag: [x, y] }) => { solid(c, () => { c.moveTo(x - 4, y - 5); c.lineTo(x + 5, y - 5); c.quadraticCurveTo(x + 6, y + 6, x + 12, y + 14); c.lineTo(x + 3, y + 17); c.quadraticCurveTo(x - 4, y + 8, x - 4, y - 5); }, lg(c, y - 5, y + 17, ['#ffe070', '#e8a020', '#8a4c10'])); c.strokeStyle = INK; c.lineWidth = 1.5; for (const q of [0, 5, 10]) { c.beginPath(); c.moveTo(x - 3 + q * 0.35, y + q); c.lineTo(x + 6 + q * 0.42, y + q - 2); c.stroke(); } },
  fogo: (c, { mag: [x, y] }) => { box(c, x - 5, y - 4, 11, 18, ['#ff9a70', '#e03820', '#7a120c'], 3.6); box(c, x - 2.4, y - 7, 6, 4, GOLD); solid(c, () => { c.moveTo(x + 0.4, y + 0.4); c.quadraticCurveTo(x + 5, y + 6, x + 0.6, y + 10.6); c.quadraticCurveTo(x - 4, y + 7, x + 0.4, y + 0.4); }, '#ffd040'); shine(c, x + 0.5, y + 6, 10, 'rgba(255,130,30,.7)'); },
  leve: (c, { back: [x, y] }) => { c.lineCap = 'round'; for (const [w, q] of [[4.6, INK], [2.4, '#c8d2e4']] as [number, string][]) { c.strokeStyle = q; c.lineWidth = w; c.beginPath(); c.moveTo(x + 3, y - 1); c.lineTo(x - 13, y - 1); c.lineTo(x - 13, y + 12); c.lineTo(x + 3, y + 4); c.stroke(); } box(c, x - 16, y - 3, 3.6, 17, ['#80e8a0', '#2c8848', '#124020']); },
  pesada: (c, { back: [x, y] }) => { solid(c, () => { c.moveTo(x + 4, y - 4); c.lineTo(x - 13, y - 3); c.lineTo(x - 15, y + 14); c.lineTo(x - 7, y + 14); c.lineTo(x + 4, y + 6); }, lg(c, y - 4, y + 14, ['#e0a068', '#a05c2c', '#4c2410'])); box(c, x - 16, y - 4, 4, 19, STEEL); c.fillStyle = '#f0c860'; for (const q of [-1, 5]) { c.beginPath(); c.arc(x - 6 + q, y + 2, 1.3, 0, 7); c.fill(); } },
  recicla: (c, { back: [x, y] }) => { box(c, x - 13, y - 4, 17, 11, DARK, 2.4); c.strokeStyle = '#40ff9a'; c.lineWidth = 1.8; c.beginPath(); for (let i = 0; i < 4; i++) { c.moveTo(x - 10 + i * 3.6, y - 1.6); c.lineTo(x - 8 + i * 3.6, y + 4.6); } c.stroke(); shine(c, x - 5, y + 1.5, 12, 'rgba(40,255,140,.55)'); box(c, x - 16, y - 5, 3.6, 14, ['#80ffc0', '#20a060', '#0c4028']); },
};

const boxes: Record<string, [number, number, number]> = {};
/** Onde a arma está dentro do quadro (x, y, largura), em unidades do quadro. */
function bounds(scene: Phaser.Scene, kind: string, id: string): [number, number, number] {
  return (boxes[kind + id] ??= (() => {
    const f = scene.textures.getFrame(kind, id) as any, cv = document.createElement('canvas'); cv.width = f.kitW; cv.height = f.kitH;
    const c = cv.getContext('2d', { willReadFrequently: true })!; c.drawImage(f.source.image, f.cutX, f.cutY, f.kitW, f.kitH, 0, 0, f.kitW, f.kitH);
    const d = c.getImageData(0, 0, cv.width, cv.height).data; let x0 = 1e9, x1 = 0, y0 = 1e9;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3] > 140) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
    const k = f.cutWidth / f.kitW; return [x0 * k + f.x, y0 * k + f.y, (x1 - x0) * k];
  })());
}
/** Textura e quadro da arma com as peças montadas ('guns' na mão, 'gunIcon' no painel, 'gunBig' na oficina). */
export function gunTex(scene: Phaser.Scene, kind: 'guns' | 'gunIcon' | 'gunBig', id: string, b?: Build): [string, string] {
  const parts = SLOTS.map((s) => b?.[s]).filter(Boolean) as string[];
  if (!parts.length || !AT[id] || !kitOn()) return [kind, id];
  const key = `${kind}:${id}:${parts.join('+')}`;
  if (!scene.textures.exists(key)) {
    const f = scene.textures.getFrame(kind, id) as any, big = kind === 'gunBig', px = big ? 20 : 6, py = big ? 12 : 4;
    const B = bounds(scene, 'gunBig', id), S = big ? B : bounds(scene, 'gunIcon', id), k = S[2] / B[2];
    grid(scene, key, big ? 96 : 24, big ? 56 : 14, px, py, [''], (c) => {
      c.scale(K, K); c.translate(px, py);
      const gun = () => c.drawImage(f.source.image, f.cutX, f.cutY, f.kitW, f.kitH, f.x, f.y, f.cutWidth, f.cutHeight);
      const put = (list: string[]) => { c.save(); c.translate(S[0] - B[0] * k, S[1] - B[1] * k); c.scale(k, k); for (const p of list) { c.save(); DRAW[p](c, AT[id]); c.restore(); } c.restore(); };
      gun(); put(parts);
    });
  }
  return [key, '__BASE'];
}
