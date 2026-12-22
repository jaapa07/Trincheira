import Phaser from 'phaser';
import { Cv, hdSheet } from './hd';

// Personagens em alta definição: um esqueleto simples (quadril, joelhos, cotovelos, mãos) vestido com volumes.

export interface HPal {
  skin: string; hair: string; head: string; headC: string; vest: string; pants: string; boots: string; gun: string;
  glasses?: boolean; beard?: boolean; freckles?: boolean; mustache?: boolean; medals?: boolean; jetpack?: boolean;
  bare?: boolean; shirt?: string; strap?: string; shirtless?: boolean; barefoot?: boolean; unarmed?: boolean;
}
type V = [number, number];
type Leg = { k: V; f: V };
export type LegPose = { F: Leg; B: Leg; bob: number; swap?: boolean };

const RUN: LegPose[] = [
  { F: { k: [15.6, 21.4], f: [17.6, 26.4] }, B: { k: [9, 22.4], f: [4.4, 24.4] }, bob: 0 },
  { F: { k: [15, 22.4], f: [15.4, 27] }, B: { k: [10, 22.8], f: [5.4, 22.6] }, bob: 1 },
  { F: { k: [13, 22.6], f: [11.4, 27] }, B: { k: [13.6, 21.6], f: [9.6, 23.6] }, bob: 0 },
  { F: { k: [11, 22.4], f: [7.4, 26.4] }, B: { k: [16, 20.4], f: [15.2, 24.4] }, bob: -1 },
];
export const POSES: Record<string, LegPose> = {
  stand: { F: { k: [13.8, 22.4], f: [13.6, 27] }, B: { k: [10.6, 22.4], f: [8.8, 27] }, bob: 0 },
  stand2: { F: { k: [14.1, 22.7], f: [13.6, 27] }, B: { k: [10.6, 22.8], f: [8.8, 27] }, bob: 0.5 },
  jump: { F: { k: [16.2, 20.4], f: [14.2, 24.8] }, B: { k: [10.4, 22.4], f: [7, 25.6] }, bob: 0 },
  fall: { F: { k: [15, 21.8], f: [16, 26.4] }, B: { k: [9.8, 22.4], f: [7.4, 26.6] }, bob: 0 },
  land: { F: { k: [17, 23.4], f: [15.6, 27] }, B: { k: [8.6, 24], f: [6.6, 27] }, bob: 3 },
  crouch: { F: { k: [17, 22.6], f: [15.4, 27] }, B: { k: [12, 26], f: [6.6, 26.8] }, bob: 7 },
};
RUN.forEach((r, i) => { POSES['run' + i] = r; POSES['run' + (i + 4)] = { ...r, swap: true }; });

export const LEGS = ['stand', 'stand2', 'run0', 'run1', 'run2', 'run3', 'run4', 'run5', 'run6', 'run7', 'jump', 'fall', 'land', 'crouch'];
export const ARMS = ['fwd', 'diag', 'up', 'down', 'throw', 'knife'];
export const SPECIAL = ['surrender', 'surrender2', 'flee0', 'flee1', 'flee2', 'flee3', 'die0', 'dead0', 'dead1', 'blast', 'burn0', 'burn1', 'ash', 'victory'];

/** Deslocamento vertical do tronco para cada quadro de pernas: usado para posicionar o cano. */
export function legBob(legs: string) { return POSES[legs]?.bob ?? 0; }

function drawLeg(c: Cv, pal: HPal, hx: number, hy: number, l: Leg, far: boolean) {
  const d = far ? 1 : 0, [kx, ky] = l.k, [fx, fy] = l.f;
  c.cap(pal.pants, hx, hy, 2.2, kx, ky, 1.7, d);
  const ax = fx - 0.2, ay = fy - 1.6;
  c.cap(pal.barefoot ? pal.skin : pal.pants, kx, ky, 1.65, ax, ay, 1.25, d);
  if (!pal.barefoot) c.cap(pal.boots, kx + (ax - kx) * 0.55, ky + (ay - ky) * 0.55, 1.6, ax, ay, 1.45, d);
  c.cap(pal.barefoot ? pal.skin : pal.boots, ax, fy - 0.5, 1.3, fx + 2, fy - 0.1, 1, d);
}
function drawArm(c: Cv, pal: HPal, s: V, e: V, h: V, far: boolean) {
  const d = far ? 1 : 0, sleeve = pal.bare || pal.shirtless ? pal.skin : pal.shirt ?? pal.vest;
  c.cap(sleeve, s[0], s[1], 1.75, e[0], e[1], 1.4, d);
  c.cap(pal.shirtless || pal.bare ? pal.skin : sleeve, e[0], e[1], 1.35, h[0], h[1], 1.1, d);
  if (pal.shirtless) c.ell(pal.skin, h[0], h[1], 1.25); else { c.ell(pal.boots, h[0], h[1], 1.4); c.rect(pal.skin, h[0] + 0.2, h[1] - 0.4, 1, 1, 3); }
}
function drawGun(c: Cv, pal: HPal, x: number, y: number, a: number) {
  c.push(x, y, a);
  const g = pal.gun;
  c.poly('#6a4426', [[x - 5, y - 0.6], [x - 1.4, y - 1.2], [x - 1.4, y + 0.6], [x - 4.6, y + 1.9]], (_u, v) => (v < y - 0.3 ? 3 : 1));
  c.box(g, x - 1.8, y - 1.5, 5.4, 2.2);
  c.rect(g, x + 3.6, y - 1, 4, 1, 3); c.rect(g, x + 3.6, y - 0.5, 4, 0.5, 1);
  c.rect('#6a4426', x + 2.4, y - 0.4, 2.4, 1.4, 2);
  c.rect(g, x + 6.8, y - 1.5, 1, 2, 1);
  c.poly(g, [[x + 0.4, y + 0.6], [x + 2, y + 0.6], [x + 2.6, y + 3.2], [x + 1.2, y + 3.2]], 1);
  c.rect('#ffffff', x - 1, y - 1.5, 2.5, 0.5, 1, 0.6);
  c.pop();
}
function drawTorso(c: Cv, pal: HPal, b: number) {
  const v = pal.shirtless ? pal.skin : pal.vest;
  if (pal.jetpack) {
    c.cap('#6a6a78', 6.6, 12 + b, 2, 6.6, 18 + b, 2); c.rect('#c03020', 5, 14 + b, 3.2, 1, 2);
    c.box('#40404a', 5.2, 19.4 + b, 3, 1.6); c.rect('#ffb040', 5.8, 20.6 + b, 1.8, 1, 4);
  }
  c.cap(pal.skin, 12.2, 11 + b, 1.5, 12.4, 9 + b, 1.4, 1);
  c.cap(v, 11.6, 17.2 + b, 2.9, 12, 12.9 + b, 3.7);
  if (pal.shirtless) { c.box(pal.pants, 8.9, 17.2 + b, 5.8, 2.6); c.rect(pal.skin, 13, 14.4 + b, 2, 0.5, 1); c.rect(pal.skin, 13.2, 16.4 + b, 1.4, 0.5, 1); }
  else {
    if (pal.shirt) { c.poly(pal.shirt, [[12, 9.6 + b], [15.4, 10.4 + b], [14.2, 13 + b], [12.4, 12.4 + b]], 2); }
    // bandoleira e bolsos
    const st = pal.strap ?? '#4a3420';
    for (let i = 0; i <= 12; i++) { const t = i / 12; c.rect(st, 9.2 + t * 5.4, 10.6 + t * 6 + b, 1.2, 1, i % 3 === 1 ? 4 : 2); }
    c.box(st, 8.6, 16.8 + b, 6.2, 1.6); c.rect('#f0c850', 12.4, 17 + b, 1.2, 1, 3);
    c.box(v, 9.3, 14 + b, 2, 2);
    c.box(st, 8.4, 18 + b, 2.2, 2);
  }
  if (pal.medals) { c.rect('#f0c850', 13.4, 12 + b, 1, 1.5, 3); c.rect('#e04848', 14.8, 12 + b, 1, 1.5, 3); c.rect('#f0c850', 9, 10 + b, 3, 1, 3); }
}
function drawHead(c: Cv, pal: HPal, b: number, shout: boolean, dx = 0) {
  c.push(12, 9 + b, 0, 1, dx, 0);
  const s = pal.skin, h = pal.hair, y = b;
  if (pal.head === 'ponytail') { c.cap(h, 9.4, 4.6 + y, 1.7, 6.2, 6.4 + y, 1.5); c.cap(h, 6.2, 6.4 + y, 1.5, 5.4, 10.4 + y, 0.8); }
  if (pal.head === 'band') { c.cap(pal.headC, 9, 5 + y, 0.8, 5.6, 6.6 + y, 0.7); c.cap(pal.headC, 9, 5 + y, 0.7, 6.4, 8.8 + y, 0.6, 1); }
  c.ell(s, 12.4, 6 + y, 3.6, 3.8);
  c.cap(s, 12.8, 8.2 + y, 1.8, 14, 8.4 + y, 1.3);
  c.ell(s, 16, 6.8 + y, 0.8, 0.7);
  c.ell(s, 10.6, 6.8 + y, 0.9, 1.1); c.rect(s, 10.4, 6.6 + y, 0.5, 1, 0);
  // rosto
  if (pal.glasses) { c.rect('#101018', 12.6, 5 + y, 3.6, 1.6, 2); c.rect('#90c8ff', 14, 5 + y, 1, 0.5, 3); c.rect('#101018', 10.6, 5.4 + y, 2, 0.5, 2); }
  else { c.rect('#ffffff', 13.5, 5.2 + y, 1.5, 1.5, 3); c.rect('#181020', 14.2, 5.2 + y, 0.9, 1.5, 2); c.rect(h, 13.1, 4.4 + y, 2.2, 0.5, 1); }
  if (shout) { c.rect('#501018', 13.6, 8 + y, 1.9, 1.5, 2); c.rect('#ffffff', 13.8, 8 + y, 1.4, 0.5, 3); }
  else c.rect(s, 13.8, 8.2 + y, 1.5, 0.5, 0);
  if (pal.beard) { c.cap(h, 11, 7.8 + y, 0.9, 13.4, 9.4 + y, 1.3); c.cap(h, 13.4, 9.4 + y, 1.2, 15, 8.9 + y, 0.8); if (shout) c.rect('#501018', 13.8, 8 + y, 1.5, 1, 2); }
  if (pal.mustache) c.cap(h, 13.2, 7.9 + y, 0.6, 15.8, 7.8 + y, 0.7);
  if (pal.freckles) { c.rect('#c87850', 12.6, 7.2 + y, 0.5, 0.5); c.rect('#c87850', 13.5, 7.5 + y, 0.5, 0.5); c.rect('#c87850', 14.6, 7.2 + y, 0.5, 0.5); }
  const cap = (col: string, cx: number, cy: number, rx: number, ry: number, cut: number) => c.shape(cx - rx, cy - ry, cx + rx, cut, col, (u, v) => {
    const nx = (u - cx) / rx, ny = (v - cy) / ry; return v < cut && nx * nx + ny * ny <= 1 ? c.lit(nx, ny * 1.1) : -1;
  });
  switch (pal.head) {
    case 'band':
      cap(h, 12, 5 + y, 4, 4.4, 4 + y); c.cap(h, 9.4, 4 + y, 1.2, 9.4, 6.6 + y, 0.9);
      for (const [x, yy] of [[10, 1], [12, 0.6], [14, 1.2]] as V[]) c.cap(h, x, 2.6 + y, 1.1, x - 0.8, yy + y, 0.5);
      c.rect(pal.headC, 8.8, 3.6 + y, 7.2, 1.3, 2); c.rect(pal.headC, 11.6, 3.6 + y, 3.6, 0.5, 4); break;
    case 'helmet': case 'bighelmet': {
      const g = pal.head === 'bighelmet' ? 1 : 0;
      cap(pal.headC, 12.2, 5 + y, 4.6 + g, 4.4 + g * 0.6, 4.6 + y + g * 0.4);
      c.rect(pal.headC, 7.4 - g, 4.4 + y + g * 0.4, 9.8 + g * 2, 0.9, 1); c.rect(pal.headC, 9 - g, 4.4 + y + g * 0.4, 7 + g * 2, 0.4, 3);
      c.rect('#3a2818', 10.6, 5.4 + y, 0.6, 3, 2);
      if (g) { c.rect('#f0c850', 12, 2 + y, 1.6, 1.6, 3); } else c.rect('#2a1a18', 12.6, 2 + y, 1.4, 1.4, 2);
      break;
    }
    case 'capback':
      cap(pal.headC, 12, 5 + y, 3.9, 4, 4.2 + y); c.cap(pal.headC, 9.6, 4.2 + y, 0.8, 6.6, 5 + y, 0.6); c.rect(pal.headC, 9, 3.8 + y, 6.8, 0.5, 0); c.rect(h, 9.2, 4.6 + y, 1, 2, 1); break;
    case 'ponytail':
      cap(h, 11.8, 5.2 + y, 4.1, 4.4, 4 + y); c.cap(h, 9.6, 4 + y, 1.2, 9.5, 7 + y, 0.8); c.cap(h, 14, 2.8 + y, 1.2, 15.4, 4.4 + y, 0.7); c.rect('#f0c850', 8, 4.4 + y, 1, 1.4, 3); break;
    case 'visor':
      cap(pal.headC, 12.2, 5.6 + y, 4.5, 5, 6.8 + y); c.rect('#ff2828', 12.4, 4.6 + y, 4, 1.6, 2); c.rect('#ffd0c0', 14, 4.6 + y, 1.5, 0.5, 4); c.cap(pal.headC, 9.4, 6 + y, 1, 10, 8.6 + y, 0.8); break;
    case 'officer':
      cap(pal.headC, 12, 3.6 + y, 4.8, 3.2, 3.6 + y); c.rect('#181018', 8.8, 3.4 + y, 6.8, 1, 2); c.cap('#181018', 14.6, 4.6 + y, 0.6, 17.2, 5 + y, 0.5); c.ell('#f0c850', 13, 2.2 + y, 1, 1); c.rect(h, 9.4, 4.6 + y, 1, 2, 1); break;
    case 'bald': c.rect(h, 9.4, 5.6 + y, 1, 1.6, 1); c.rect('#ffffff', 12.4, 3 + y, 1.5, 0.5, 4); break;
    case 'long':
      cap(h, 11.8, 5.2 + y, 4.2, 4.6, 4.2 + y); c.cap(h, 9.4, 4 + y, 1.4, 8.8, 9 + y, 1.1); break;
  }
  c.pop();
}

export type Fig = { legs: LegPose; bob: number; near: [V, V]; far: [V, V]; gun?: [number, number, number]; shout?: boolean; hx?: number; knife?: boolean };
function procFig(c: Cv, pal: HPal, f: Fig) {
  const b = f.bob, hy = 18.6 + Math.min(b, 5) * 0.9, L = f.legs;
  const up = (v: V): V => [v[0], v[1] + b];
  // no quadro espelhado da corrida, a perna da frente passa a ser a de trás
  drawLeg(c, pal, 12.8, hy, L.swap ? L.F : L.B, true);
  drawArm(c, pal, up([13.6, 12]), up(f.far[0]), up(f.far[1]), true);
  drawLeg(c, pal, 11, hy, L.swap ? L.B : L.F, false);
  drawTorso(c, pal, b);
  drawHead(c, pal, b, !!f.shout, f.hx ?? 0);
  if (f.gun && !pal.unarmed) drawGun(c, pal, f.gun[0], f.gun[1] + b, f.gun[2]);
  if (f.knife) { const [x, y] = up(f.near[1]); c.poly('#d8e0f0', [[x + 0.6, y - 1], [x + 4.6, y - 0.4], [x + 5.4, y + 0.4], [x + 0.6, y + 0.5]], (_u, v) => (v < y - 0.3 ? 4 : 1)); }
  drawArm(c, pal, up([10.8, 12.4]), up(f.near[0]), up(f.near[1]), false);
}

export const ARMPOSE: Record<string, Omit<Fig, 'legs' | 'bob'>> = {
  fwd: { near: [[11.4, 15.6], [14.8, 13.6]], far: [[15.6, 14.2], [18.6, 12.8]], gun: [15.4, 12.6, 0] },
  diag: { near: [[12.8, 15], [14.8, 11.4]], far: [[16.2, 12.4], [17.4, 8.4]], gun: [15, 10.4, -45] },
  up: { near: [[14.4, 12.4], [13.6, 8.8]], far: [[16.4, 9.8], [14.2, 5]], gun: [13.8, 8, -90] },
  down: { near: [[10.8, 16], [12.8, 18.4]], far: [[15.4, 15.6], [14, 20.6]], gun: [13.4, 19, 90] },
  throw: { near: [[7.6, 10.4], [5.6, 6.4]], far: [[15.4, 14.8], [17, 13]], gun: [15.4, 14.6, 28], shout: true },
  knife: { near: [[14.4, 14.2], [17.4, 13.2]], far: [[10.4, 15.6], [8.4, 17]], gun: [8.4, 17, 60], shout: true, knife: true },
};

export function special(c: Cv, pal: HPal, n: string, fig = procFig) {
  const st = POSES.stand;
  switch (n) {
    case 'surrender': case 'surrender2': {
      const o = n === 'surrender2' ? 0.7 : 0;
      fig(c, pal, { legs: st, bob: o, near: [[7.2 - o, 9.4], [7.4 - o, 4]], far: [[17.2 + o, 9.4], [17.6 + o, 4]], shout: true }); return;
    }
    case 'flee0': case 'flee1': case 'flee2': case 'flee3': {
      const i = +n.slice(4), l = POSES['run' + i * 2], a = i % 2 === 0;
      fig(c, pal, { legs: l, bob: l.bob, near: a ? [[7.6, 9], [8.6, 4]] : [[7.4, 14], [4.4, 12]], far: a ? [[16.8, 13], [19.6, 10.4]] : [[17, 9], [17.4, 4]], shout: true }); return;
    }
    case 'burn0': case 'burn1': {
      const a = n === 'burn1', l = POSES[a ? 'run2' : 'run6'];
      fig(c, pal, { legs: l, bob: 0, near: [[7, 9], [a ? 5.4 : 8.4, 4]], far: [[17.4, 9], [a ? 19 : 16, 4]], shout: true }); return;
    }
    case 'die0':
      c.push(12, 20, -16);
      fig(c, pal, { legs: st, bob: 0, near: [[8, 14.6], [5.6, 11.6]], far: [[17, 11], [19, 7.6]], shout: true, hx: -0.6 }); c.pop(); return;
    case 'dead0':
      c.push(12, 17, -62, 0.86, 0, 2);
      fig(c, pal, { legs: { F: { k: [16.4, 21.4], f: [17, 26] }, B: { k: [13.6, 22.6], f: [12, 27] }, bob: 0 }, bob: 0, near: [[8.4, 15], [9.6, 19]], far: [[17, 10.6], [19.6, 8]], shout: true }); c.pop(); return;
    case 'dead1':
      c.push(12, 14, -90, 0.83, 0, 10.4);
      fig(c, pal, { legs: { F: { k: [14.6, 22], f: [12.4, 26.6] }, B: { k: [12, 22.6], f: [11, 27] }, bob: 0 }, bob: 0, near: [[9.4, 16], [10.6, 19.4]], far: [[15.4, 9.6], [15, 5.4]], shout: true }); c.pop(); return;
    case 'blast':
      c.push(12, 14, 8, 0.94);
      fig(c, pal, { legs: { F: { k: [16.8, 21.4], f: [19.4, 25.4] }, B: { k: [7.6, 21.8], f: [4, 25.4] }, bob: 0 }, bob: 0, near: [[7, 10.4], [3.6, 7]], far: [[17.6, 10], [20.8, 6.4]], shout: true }); c.pop(); return;
    case 'ash':
      c.ell('#3a322e', 12, 26.6, 7, 2.6); c.ell('#564c46', 11, 25, 4.6, 2); c.ell('#7a6e66', 12, 23.8, 2.2, 1.2); c.rect('#ff8030', 9, 25.6, 1, 0.5, 3); c.rect('#ffb050', 14, 26, 0.5, 0.5, 4); return;
    case 'victory':
      fig(c, pal, { legs: st, bob: 0, near: [[9, 16], [12.6, 15.4]], far: [[17, 9.4], [16.4, 3.6]], gun: [11.6, 15.4, -28], shout: true });
  }
}

export function humanSheet(scene: Phaser.Scene, key: string, pal: HPal) {
  const names: string[] = [];
  for (const l of LEGS) for (const a of ARMS) names.push(`${l}_${a}`);
  names.push(...SPECIAL);
  hdSheet(scene, key, 24, 28, names, (c, n) => {
    if (SPECIAL.includes(n)) { special(c, pal, n); return; }
    const [l, a] = n.split('_');
    procFig(c, pal, { ...ARMPOSE[a], legs: POSES[l], bob: POSES[l].bob });
  });
}

export function hostageSheet(scene: Phaser.Scene) {
  const fig = procFig;
  const pal: HPal = { skin: '#eeb48c', hair: '#8a5428', head: 'long', headC: '#8a5428', vest: '#eeb48c', pants: '#4a62b0', boots: '#eeb48c', gun: '#383840', beard: true, shirtless: true, barefoot: true };
  hdSheet(scene, 'hostage', 24, 28, ['tied', 'tied2', 'thanks', 'salute', 'run0', 'run1', 'run2', 'run3'], (c, n) => {
    if (n === 'tied' || n === 'tied2') {
      const o = n === 'tied2' ? 0.8 : 0;
      c.push(12, 26, o * 5);
      fig(c, pal, { legs: { F: { k: [17, 22.6], f: [17.6, 27] }, B: { k: [15, 23], f: [20, 27] }, bob: 5.4 }, bob: 5.4, near: [[8, 15], [8.6, 18]], far: [[15.4, 15], [13, 18]], hx: o });
      for (const y of [18.4, 20.4, 22.2]) { c.cap('#8a5a2c', 7.8, y, 0.75, 15.6, y + 0.5, 0.75); for (let x = 8.5; x < 15; x += 1.5) c.rect('#e8c480', x, y - 0.5, 1, 0.5, 3); }
      c.pop(); return;
    }
    if (n === 'thanks') { fig(c, pal, { legs: POSES.stand, bob: 0, near: [[7.2, 9.4], [6.6, 4]], far: [[17.2, 9.4], [18, 4]], shout: true }); return; }
    if (n === 'salute') { fig(c, pal, { legs: POSES.stand, bob: 0, near: [[9, 16], [9.4, 19]], far: [[18.4, 9], [15.4, 4.2]] }); return; }
    const i = +n.slice(3), l = POSES['run' + i * 2], a = i % 2 === 0;
    fig(c, pal, { legs: l, bob: l.bob, near: a ? [[7.6, 9], [8, 4.4]] : [[7.6, 14.4], [5, 12.4]], far: a ? [[17, 14], [19.6, 11.6]] : [[17, 9], [17.4, 4.4]], shout: true });
  });
}
