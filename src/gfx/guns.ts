import Phaser from 'phaser';
import { Cv, hdSheet } from './hd';

// Cada arma tem desenho próprio. Coordenadas relativas ao punho (0,0), cano para +x.
type V = [number, number];
export const GUN_IDS = ['pistol', 'M', 'E', 'F', 'R', 'S', 'L', 'FM', 'RS', 'EL', 'EF', 'LM', 'FR', 'H'];
/** Distância do punho até a boca do cano e posição da mão de apoio. */
export const GUN: Record<string, { tip: number; hand: number }> = {
  pistol: { tip: 5.4, hand: 1 }, M: { tip: 11, hand: 5.4 }, E: { tip: 10, hand: 5 }, F: { tip: 11, hand: 5 }, R: { tip: 11, hand: 4 }, S: { tip: 10, hand: 4.6 }, L: { tip: 11.4, hand: 5 },
  FM: { tip: 11.4, hand: 5.4 }, RS: { tip: 11.4, hand: 4 }, EL: { tip: 11, hand: 5 }, EF: { tip: 11, hand: 5 }, LM: { tip: 12, hand: 5.4 }, FR: { tip: 11.4, hand: 4 }, H: { tip: 6, hand: 3 },
};
const STEEL = '#5c6070', DARK = '#34343f', WOOD = '#9a5c30', BRASS = '#d8a040';

function draw(c: Cv, id: string, x: number, y: number) {
  const box = (col: string, a: number, b: number, w: number, h: number) => c.box(col, x + a, y + b, w, h, 0.4);
  const tube = (col: string, a: number, b: number, w: number, r: number) => c.shape(x + a, y + b - r, x + a + w, y + b + r, col, (_u, v) => { const q = (v - y - b) / r; return q < -0.7 ? 3 : q < -0.2 ? 4 : q < 0.3 ? 2 : q < 0.75 ? 1 : 0; });
  const poly = (col: string, p: V[], t: any = 2) => c.poly(col, p.map(([a, b]) => [x + a, y + b] as V), t);
  const r = (col: string, a: number, b: number, w: number, h: number, t = 2) => c.rect(col, x + a, y + b, w, h, t);
  const e = (col: string, a: number, b: number, rx: number, ry = rx) => c.ell(col, x + a, y + b, rx, ry);
  const grip = (col = DARK) => { poly(col, [[-1, 0], [1.2, 0], [0.6, 3.6], [-1.9, 3.6]], (u: number) => (u > x ? 3 : 1)); r(DARK, 1.2, 0.2, 1.6, 0.4, 2); r(DARK, 2.5, 0, 0.4, 1.2, 2); };
  const stock = (col: string) => poly(col, [[-1.6, -1.8], [-7, -1.2], [-7.6, 2.4], [-5.8, 2.4], [-2, 0.6]], (_u: number, v: number) => (v < y - 0.9 ? 4 : v < y + 0.4 ? 2 : 1));
  const crystal = (col: string, a: number, b: number, l: number, w: number) => { poly(col, [[a, b - w], [a + l, b], [a, b]], 4); poly(col, [[a, b], [a + l, b], [a, b + w]], 1); };
  const tank = (col: string, a: number, b: number) => { c.cap(col, x + a, y + b, 1.5, x + a + 3.4, y + b, 1.5); r('#ffe060', a + 1, b - 1.4, 0.8, 2.8, 3); };
  switch (id) {
    case 'pistol':
      grip(WOOD); box(STEEL, -1.6, -2.4, 6.6, 1.9); r('#c8ccdc', -1, -2.3, 5.4, 0.5, 4); r(DARK, 0.6, -1.8, 1.6, 0.8, 1); tube(DARK, 4.8, -1.4, 0.7, 0.6); r(DARK, 4, -3, 0.6, 0.6, 1); for (const a of [-1.2, -0.5]) r(DARK, a, -2.2, 0.3, 1.5, 1); break;
    case 'M': case 'FM': case 'LM': {
      const col = id === 'LM' ? '#3c7468' : STEEL;
      stock(id === 'LM' ? DARK : WOOD); grip(); tube(DARK, 5, -1, 6, 0.8); box(col, -1.8, -2.4, 6.6, 2.7); tube(id === 'FM' ? '#c85828' : col, 5, -1.1, 4, 1.3);
      for (const a of [5.6, 6.8, 8]) r('#14101c', a, -1.4, 0.6, 0.7, 1); box(DARK, 10, -2, 1, 1.9); r(DARK, -0.6, -3.4, 4.4, 0.5, 3); r(DARK, -0.4, -3, 0.5, 0.7, 1); r(DARK, 3.2, -3, 0.5, 0.7, 1);
      if (id === 'LM') { r('#80ffd0', -1, -1.4, 5, 0.6, 4); for (const a of [5.8, 7, 8.2]) r('#80ffd0', a, -1.3, 0.5, 0.6, 4); c.poly(DARK, [[x + 3, y + 0.4], [x + 4.8, y + 0.4], [x + 5.4, y + 3.8], [x + 3.6, y + 3.8]], 2); r('#80ffd0', 11, -1.4, 0.9, 0.8, 4); }
      else { e(DARK, 3.6, 2, 2.3); e(BRASS, 3.6, 2, 1.1); }
      if (id === 'FM') { tank('#d84028', -5, -3.6); r('#ff9030', 10.8, -1.6, 0.8, 1.2, 4); c.cap(BRASS, x - 1.2, y - 3.6, 0.35, x + 5, y - 2.4, 0.35); }
      break;
    }
    case 'E':
      stock(WOOD); grip(WOOD); tube(STEEL, 1, -1.9, 9, 0.9); tube(STEEL, 1, -0.4, 8.6, 0.8); box(STEEL, -1.8, -2.6, 4, 2.9); r('#ffe0a0', -1.2, -1.4, 2.4, 0.5, 3);
      c.cap(WOOD, x + 4, y + 0.6, 1.2, x + 7, y + 0.6, 1.2); for (const a of [4, 5, 6, 7]) r(WOOD, a, -0.2, 0.4, 1.8, 0); for (const a of [-5.4, -4.4, -3.4]) r('#d83a30', a, -1.9, 0.7, 1.4, 3); box(DARK, 9.4, -2.8, 0.7, 3); break;
    case 'F': case 'EF':
      grip(); c.cap(DARK, x - 6.4, y - 0.4, 0.5, x - 1.6, y - 0.6, 0.5); tank('#d84028', -5.4, 1.4); box(DARK, -1.8, -2, 5.6, 2.3); c.cap(BRASS, x - 2, y + 1.6, 0.4, x + 3, y + 1.4, 0.4); c.cap(BRASS, x + 3, y + 1.4, 0.4, x + 5, y - 0.4, 0.4);
      if (id === 'F') { tube(STEEL, 3.6, -1, 5.4, 0.9); tube('#e08030', 8, -1, 2.4, 1.5); for (const a of [4.4, 5.6, 6.8]) r(DARK, a, -1.8, 0.4, 1.7, 1); r('#fff0a0', 10.4, -1.4, 0.8, 0.8, 4); }
      else { // cabeça de dragão
        tube('#a83820', 3, -1, 4, 1.4); poly('#c84828', [[6, -3.4], [9, -3.2], [11.6, -1.4], [7, -1.2]], (_u: number, v: number) => (v < y - 2.4 ? 4 : 2)); poly('#c84828', [[6, 0.8], [10.6, 0.6], [7, -0.4]], 1);
        poly('#ffb030', [[7, -1.2], [10.6, -1.2], [10, 0.2], [7, -0.2]], 3); for (const a of [8, 9.2, 10.4]) poly('#fff8e0', [[a, -1.4], [a + 0.7, -1.4], [a + 0.3, -0.5]], 4); r('#ffe860', 8.4, -2.7, 0.8, 0.6, 4); poly(BRASS, [[6.4, -3.2], [3.6, -5], [7.4, -3.4]], 3); }
      break;
    case 'R': case 'RS': case 'FR': {
      const col = id === 'FR' ? '#a83428' : id === 'RS' ? '#545090' : '#5c7a48';
      grip(); tube(col, -8, -1.8, 16.6, 1.7); box(DARK, -8.6, -3.8, 1.2, 4); box(DARK, 7.4, -3.8, 1, 4); box(DARK, -0.6, -4.8, 2.6, 1.4); r('#80e0ff', 1.4, -4.5, 0.6, 0.8, 4); c.cap(DARK, x + 4, y, 0.7, x + 3.8, y + 2.4, 0.6);
      if (id === 'RS') { crystal('#c070ff', 8.4, -2.4, 3, 1); crystal('#e0a0ff', 8.2, -1, 2.6, 0.9); r('#e0a0ff', -5, -2.2, 3, 0.6, 4); }
      else poly('#e84030', [[8.2, -3.1], [10, -2.8], [11.4, -1.8], [10, -0.8], [8.2, -0.5]], (_u: number, v: number) => (v < y - 2.3 ? 4 : v < y - 1.4 ? 2 : 1));
      if (id === 'FR') for (const a of [-6, -3, 3.4]) poly('#ffc030', [[a, -0.6], [a + 2.2, -0.6], [a + 2.6, -2.6], [a + 1.2, -1.8], [a + 0.4, -3]], 3); else r('#f0c850', -3.6, -3.2, 0.8, 2.8, 3);
      break;
    }
    case 'S':
      stock(BRASS); grip(WOOD); box('#6c4c90', -1.8, -2.4, 6, 2.8); tube(BRASS, 4, -1, 3, 1.5); for (const a of [4.6, 5.8]) r('#6c4c90', a, -2.4, 0.5, 2.8, 1);
      crystal('#c878ff', 6.8, -1, 3.6, 1.5); crystal('#e8b0ff', 6.4, -2.4, 2.6, 0.9); crystal('#a050e8', 6.4, 0.6, 2.4, 0.9); e('#e8b0ff', 1.2, -1, 1.4, 1); r('#ffffff', 0.8, -1.5, 0.7, 0.4, 4); break;
    case 'L': case 'EL':
      poly('#d8e0ec', [[-1.6, -2.2], [-6.4, -2.6], [-7, 1.6], [-5.4, 1.4], [-2, 0.4]], (_u: number, v: number) => (v < y - 1.4 ? 4 : 1)); grip(); box('#d8e0ec', -1.8, -2.8, 6.4, 3); r('#30e0ff', -1, -1.6, 4.8, 0.7, 4);
      if (id === 'L') { tube('#40485c', 4.6, -1.2, 6, 0.7); for (const a of [5.2, 7, 8.8]) { box('#d8e0ec', a, -2.6, 0.9, 2.8); r('#30e0ff', a + 1, -1.6, 0.6, 0.8, 4); } r('#c0ffff', 10.6, -1.7, 0.9, 1, 4); }
      else { tube('#40485c', 4.6, -1.2, 3, 1.2); for (const [b, q] of [[-3.2, -3.6], [-1.2, -1.2], [0.8, 1.2]]) { c.cap('#d8e0ec', x + 7, y - 1.2, 0.7, x + 9.8, y + q, 0.6); r('#a0ffe0', 9.8, b === -1.2 ? -1.7 : q - 0.5, 1.2, 1, 4); } poly('#a0ffe0', [[6, -3], [8.4, -1.2], [6, 0.6]], 4); }
      break;
    case 'H': c.cap(WOOD, x - 5, y + 1, 0.8, x + 6, y - 1.4, 0.7); box('#a8acbc', 4.4, -5, 3.6, 7.4); r('#ffffff', 4.8, -4.8, 2.8, 0.5, 4); break;
  }
}
const glove = (c: Cv, x: number, y: number) => { c.ell('#4a3430', x, y, 1.5, 1.35); c.rect('#f0b890', x + 0.1, y - 0.7, 1, 0.8, 3); };

export const HELD_W = 24, HELD_H = 14, GX = 10, GY = 7;
export function makeGuns(scene: Phaser.Scene) {
  hdSheet(scene, 'guns', HELD_W, HELD_H, GUN_IDS, (c, id) => { draw(c, id, GX, GY); c.outline(); glove(c, GX - 0.2, GY + 1); glove(c, GX + GUN[id].hand, GY + 0.6); });
  hdSheet(scene, 'gunIcon', HELD_W, HELD_H, GUN_IDS, (c, id) => draw(c, id, GX, GY));
  // versão grande para o arsenal: mesmo desenho, 4× mais detalhe
  hdSheet(scene, 'gunBig', HELD_W * 4, HELD_H * 4, GUN_IDS.slice(0, 7), (c, id) => { c.push(0, 0, 0, 4); draw(c, id, GX, GY); c.pop(); });
}
