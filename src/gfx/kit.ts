import Phaser from 'phaser';
import { H, W } from '../config';
import { DENS, SKIP, isGL, logical, scrollTile, tile } from './hd';
import { glyphRows } from './font';
import { ARMPOSE, ARMS, Fig, HPal, LEGS, POSES, SPECIAL, special } from './human';
import data from '../assets/kit/kit.json';
import atlasUrl from '../assets/kit/atlas.webp';
import panoUrl from '../assets/kit/panorama.webp';
import midUrl from '../assets/kit/mid.webp';
import mid2Url from '../assets/kit/mid2.webp';
import reedsUrl from '../assets/kit/reeds.webp';
import groundUrl from '../assets/kit/ground.webp';

/**
 * Kit visual: sprites pintados, recortados por tools/kit-visual/gerar.py.
 * Substitui as texturas geradas por código usando as MESMAS chaves, quadros e medidas lógicas;
 * física, origens e animações não mudam. Os personagens são montados aqui, peça por peça,
 * no mesmo esqueleto da versão procedural (human.ts).
 */
export const K = 4; // pixels do kit por unidade lógica
type V = [number, number];
type R4 = [number, number, number, number];
interface Spr { w: number; h: number; px: number; py: number; f: Record<string, R4> }
interface Part { r: R4; a: V; b: V }
type Rig = Record<string, Part> & { u: number };
const SPR = data.sprites as unknown as Record<string, Spr>, RIGS = data.rigs as unknown as Record<string, Rig>;
const PARTIAL = ['items', 'guns', 'gunBig'], EXTRA = ['crateBox'];
const PX = 6, PY = 5; // folga em volta do quadro dos personagens
let atlas: HTMLImageElement | null = null;
const layers: Record<string, HTMLImageElement> = {};
export const kitOn = () => !!atlas;
export const layerImg = (k: string) => layers[k];

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/** Decodifica as imagens embutidas. Se algo falhar, o jogo segue com a arte gerada por código. */
export async function loadKit(scene: Phaser.Scene) {
  if (!isGL(scene) || atlas) return;
  try {
    const [a, far, mid, mid2, reeds, ground] = await Promise.all([atlasUrl, panoUrl, midUrl, mid2Url, reedsUrl, groundUrl].map(load));
    Object.assign(layers, { far, mid, mid2, reeds, ground }); atlas = a;
    for (const k of Object.keys(SPR)) if (!PARTIAL.includes(k)) SKIP.add(k);
    for (const k of Object.keys(RIGS)) SKIP.add(k);
    ['crate', 'sky', 'clouds', ...Object.keys(layers)].forEach((k) => SKIP.add(k));
  } catch (e) { console.warn('Kit visual indisponível', e); }
}

type Ctx = CanvasRenderingContext2D;
/** Cria a textura em grade; cada quadro mede w×h na lógica, com folga px/py desenhada em volta. */
export function grid(scene: Phaser.Scene, key: string, w: number, h: number, px: number, py: number, names: string[], draw: (c: Ctx, n: string) => void) {
  const fw = (w + 2 * px) * K, fh = (h + 2 * py) * K, cols = Math.max(1, Math.min(names.length, Math.floor(2048 / fw)));
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, cols * fw, Math.ceil(names.length / cols) * fh)!, c = tex.getContext();
  c.imageSmoothingQuality = 'high';
  names.forEach((n, i) => {
    const x = (i % cols) * fw, y = Math.floor(i / cols) * fh;
    c.save(); c.beginPath(); c.rect(x, y, fw, fh); c.clip(); c.translate(x, y); draw(c, n); c.restore();
    const f = n ? tex.add(n, 0, x, y, fw, fh) : tex.get('__BASE'); logical(f, w, h, px, py);
  });
  tex.refresh(); tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return tex;
}
const blit = (c: Ctx, r: R4) => c.drawImage(atlas!, r[0], r[1], r[2], r[3], 0, 0, r[2], r[3]);

function sprite(scene: Phaser.Scene, key: string) {
  const s = SPR[key];
  if (!PARTIAL.includes(key) || !scene.textures.exists(key)) { grid(scene, key, s.w, s.h, s.px, s.py, Object.keys(s.f), (c, n) => blit(c, s.f[n])); return; }
  // folha parcial: o que não está no kit continua com o desenho original, ampliado
  const old = scene.textures.get(key), src = old.getSourceImage() as HTMLCanvasElement, names = old.getFrameNames(), rect: Record<string, R4> = {};
  const cp = document.createElement('canvas'); cp.width = src.width; cp.height = src.height; cp.getContext('2d')!.drawImage(src, 0, 0);
  const fw = src.width / names.length; names.forEach((n, i) => { rect[n] = [i * fw, 0, fw, src.height]; });
  grid(scene, key, s.w, s.h, s.px, s.py, names, (c, n) => {
    if (s.f[n]) { blit(c, s.f[n]); return; }
    c.imageSmoothingEnabled = false; const r = rect[n]; c.drawImage(cp, r[0], r[1], r[2], r[3], s.px * K, s.py * K, s.w * K, s.h * K); c.imageSmoothingEnabled = true;
  });
}

// ---------------------------------------------------------------- personagens
const dark: Record<string, HTMLCanvasElement> = {};
/** Versão sombreada da peça, para braço e perna do lado de lá. */
function far(p: Part) {
  return (dark[p.r.join()] ??= (() => {
    const cv = document.createElement('canvas'); cv.width = p.r[2]; cv.height = p.r[3];
    const c = cv.getContext('2d')!; blit(c, p.r); c.globalCompositeOperation = 'source-atop'; c.fillStyle = 'rgba(14,14,38,.42)'; c.fillRect(0, 0, cv.width, cv.height); return cv;
  })());
}
/** Encaixa a peça entre duas articulações: gira e estica de leve ao longo do osso. */
function bone(c: Ctx, p: Part, u: number, from: V, to: V, back = false) {
  const ax = p.b[0] - p.a[0], ay = p.b[1] - p.a[1], bx = to[0] - from[0], by = to[1] - from[1];
  const st = Math.max(0.8, Math.min(1.3, Math.hypot(bx, by) / (Math.hypot(ax, ay) * u))), aa = Math.atan2(ay, ax);
  c.save(); c.translate(from[0], from[1]); c.rotate(Math.atan2(by, bx)); c.scale(u * st, u); c.rotate(-aa); c.translate(-p.a[0], -p.a[1]);
  if (back) c.drawImage(far(p), 0, 0); else blit(c, p.r);
  c.restore();
}

function puppet(c: Ctx, rig: Rig, f: Fig, armed: boolean) {
  const b = f.bob, u = rig.u, L = f.legs, hy = 18.4 + Math.min(b, 5) * 0.9, up = (v: V): V => [v[0], v[1] + b];
  const run = Math.abs(L.F.f[0] - L.B.f[0]) > 6 ? 0.7 : 0, neck: V = [12.1 + run, 10.2 + b], hip: V = [11.9, hy + 0.2];
  const leg = (h: V, l: { k: V; f: V }, back: boolean) => { bone(c, rig.leg1, u, h, l.k, back); bone(c, rig.leg2, u, l.k, [l.f[0] - 0.4, l.f[1] + 0.7], back); };
  const arm = (s: V, j: [V, V], back: boolean) => { bone(c, rig.arm1, u, s, up(j[0]), back); bone(c, rig.arm2, u, up(j[0]), up(j[1]), back); };
  leg([13, hy], L.swap ? L.F : L.B, true);
  arm(up([13.8 + run, 12]), f.far, true);
  if (rig.pack) bone(c, rig.pack, u, [neck[0] - 2.4, neck[1] + 0.8], [neck[0] - 4.8, neck[1] + 6]);
  leg([11, hy], L.swap ? L.B : L.F, false);
  bone(c, rig.torso, u, neck, hip);
  const hx = f.hx ?? 0; bone(c, rig.head, u, [neck[0] + hx, neck[1]], [neck[0] + hx * 1.6, neck[1] - 6]);
  if (f.gun && armed) {
    const g = RIGS.gun as any as Part, a = f.gun[2] * Math.PI / 180, k = 0.125;
    c.save(); c.translate(f.gun[0], f.gun[1] + b + 0.6); c.rotate(a); c.scale(k, k); c.translate(-g.a[0], -g.a[1]); blit(c, g.r); c.restore();
  }
  if (f.knife) {
    const [x, y] = up(f.near[1]); c.fillStyle = '#20222c'; c.beginPath(); c.moveTo(x, y - 1.2); c.lineTo(x + 5.4, y - 0.8); c.lineTo(x + 6.6, y + 0.5); c.lineTo(x, y + 0.9); c.fill();
    c.fillStyle = '#e6eefc'; c.beginPath(); c.moveTo(x, y - 0.8); c.lineTo(x + 5.2, y - 0.4); c.lineTo(x + 5.9, y + 0.2); c.lineTo(x, y + 0.4); c.fill();
  }
  arm(up([10.4 + run, 12.2]), f.near, false);
}
/** Adaptador: deixa as poses especiais de human.ts desenharem com as peças do kit. */
const painter = (c: Ctx) => ({
  push(px: number, py: number, deg: number, sc = 1, tx = 0, ty = 0) { c.save(); c.translate(px + tx, py + ty); c.rotate(deg * Math.PI / 180); c.scale(sc, sc); c.translate(-px, -py); return this; },
  pop() { c.restore(); return this; },
  ell(col: string, x: number, y: number, rx: number, ry = rx) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); },
  cap(col: string, x0: number, y0: number, r0: number, x1: number, y1: number) { c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = r0 * 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); },
  rect(col: string, x: number, y: number, w = 1, h = 1) { c.fillStyle = col; c.fillRect(x, y, w, h); },
});
function person(scene: Phaser.Scene, key: string, rig: Rig, names: string[], armed: boolean) {
  grid(scene, key, 24, 28, PX, PY, names, (c, n) => {
    c.scale(K, K); c.translate(PX, PY);
    const fig = (_c: any, _p: any, f: Fig) => puppet(c, rig, f, armed);
    if (key === 'hostage') { hostagePose(painter(c), fig, n); return; }
    if (SPECIAL.includes(n)) { special(painter(c) as any, {} as HPal, n, fig); return; }
    const [l, a] = n.split('_'); fig(null, null, { ...ARMPOSE[a], legs: POSES[l], bob: POSES[l].bob });
  });
}
function hostagePose(c: any, fig: (c: any, p: any, f: Fig) => void, n: string) {
  if (n.startsWith('tied')) {
    const o = n === 'tied2' ? 0.8 : 0; c.push(12, 26, o * 5);
    fig(0, 0, { legs: { F: { k: [17, 22.6], f: [17.6, 27] }, B: { k: [15, 23], f: [20, 27] }, bob: 5.4 }, bob: 5.4, near: [[8, 15], [8.6, 18]], far: [[15.4, 15], [13, 18]], hx: o });
    for (const y of [18.6, 20.4, 22.2]) { c.cap('#3a2414', 7.8, y, 0.95, 15.4, y + 0.5); c.cap('#c89a5c', 7.8, y, 0.6, 15.4, y + 0.5); }
    c.pop(); return;
  }
  if (n === 'thanks') { fig(0, 0, { legs: POSES.stand, bob: 0, near: [[7.2, 9.4], [6.6, 4]], far: [[17.2, 9.4], [18, 4]] }); return; }
  if (n === 'salute') { fig(0, 0, { legs: POSES.stand, bob: 0, near: [[9, 16], [9.4, 19]], far: [[18.4, 9], [15.4, 4.2]] }); return; }
  const i = +n.slice(3), l = POSES['run' + i * 2], a = i % 2 === 0;
  fig(0, 0, { legs: l, bob: l.bob, near: a ? [[7.6, 9], [8, 4.4]] : [[7.6, 14.4], [5, 12.4]], far: a ? [[17, 14], [19.6, 11.6]] : [[17, 9], [17.4, 4.4]] });
}
const FULL = LEGS.flatMap((l) => ARMS.map((a) => `${l}_${a}`)).concat(SPECIAL);
/** Herói em missão: folha completa, sem arma (ela é um sprite à parte). */
export function kitHero(scene: Phaser.Scene, i: number) { const k = `p${i}_h`; if (!scene.textures.exists(k)) person(scene, k, RIGS['p' + i], FULL, false); return k; }

// ---------------------------------------------------------------- tudo
export function applyKit(scene: Phaser.Scene) {
  if (!atlas) return;
  for (const k of Object.keys(SPR)) if (!EXTRA.includes(k)) sprite(scene, k);
  scene.textures.remove('gunIcon'); grid(scene, 'gunIcon', 24, 14, SPR.guns.px, SPR.guns.py, scene.textures.get('guns').getFrameNames(), (c, n) => { const f = scene.textures.get('guns').get(n) as any; c.drawImage(f.source.image, f.cutX, f.cutY, f.kitW, f.kitH, 0, 0, f.kitW, f.kitH); });
  // o quadro da mão recebe as luvas por cima; o ícone fica limpo
  const g = SPR.guns, glove = RIGS.glove as any as Part, icon = scene.textures.get('gunIcon');
  const hand: Record<string, number> = { pistol: 1.4, H: 3 };
  scene.textures.remove('guns');
  grid(scene, 'guns', 24, 14, g.px, g.py, icon.getFrameNames(), (c, n) => {
    const f = icon.get(n) as any; c.drawImage(f.source.image, f.cutX, f.cutY, f.kitW, f.kitH, 0, 0, f.kitW, f.kitH);
    for (const x of [9.6, 10 + (hand[n] ?? 5)]) { c.save(); c.translate((x + g.px) * K, (7.6 + g.py) * K); c.scale(0.17 * K, 0.17 * K); c.translate(-glove.a[0], -glove.a[1]); blit(c, glove.r); c.restore(); }
  });
  const crates: Record<string, string> = { M: '#d82c2c', E: '#e07010', F: '#e84810', R: '#2468e8', S: '#9040e0', L: '#109cb8', G: '#28902c' }, box = SPR.crateBox;
  grid(scene, 'crate', 14, 14, 1, 1, Object.keys(crates), (c, n) => {
    blit(c, box.f['']); c.scale(K, K); c.translate(1, 1);
    c.fillStyle = '#2a1810'; c.fillRect(3.2, 2.2, 7.6, 9.6); c.fillStyle = '#fff2d6'; c.fillRect(3.7, 2.7, 6.6, 8.6); c.fillStyle = crates[n];
    glyphRows(n).forEach((row, j) => [...row].forEach((q, i) => { if (q === '#') c.fillRect(4.6 + i, 3.7 + j, 1.05, 1.05); }));
  });
  for (const [k, r] of Object.entries(RIGS)) {
    if (k === 'gun' || k === 'glove') continue;
    if (k === 'hostage') person(scene, k, r, ['tied', 'tied2', 'thanks', 'salute', 'run0', 'run1', 'run2', 'run3'], false);
    else if (/^p\d$/.test(k)) person(scene, k, r, ['stand_fwd', 'stand_up', 'victory'], true); // só as telas de menu usam
    else person(scene, k, r, FULL, true);
  }
  // retratos do placar
  grid(scene, 'face', 20, 18, 0, 0, ['p0', 'p1', 'p2', 'p3'], (c, n) => { const r = RIGS[n], p = r.head; c.scale(K, K); c.translate(9.4, 18.4); const k = r.u * 1.55; c.scale(k, k); c.translate(-p.a[0], -p.a[1]); blit(c, p.r); });
  for (const k of ['mid', 'mid2', 'reeds', 'ground']) {
    if (scene.textures.exists(k)) scene.textures.remove(k);
    const im = layers[k], t = scene.textures.createCanvas(k, im.width, im.height)!; t.getContext().drawImage(im, 0, 0); t.refresh(); t.setFilter(Phaser.Textures.FilterMode.LINEAR); DENS[k] = K;
  }
  // panorama: camada única, mais larga que o percurso da câmera, portanto sem emendas
  const p = layers.far;
  const wide = (key: string, w: number, h: number, draw: (c: Ctx) => void) => { const t = scene.textures.createCanvas(key, w * 2, h * 2)!, c = t.getContext(); c.imageSmoothingQuality = 'high'; c.scale(2, 2); draw(c); t.refresh(); t.setFilter(Phaser.Textures.FilterMode.LINEAR); logical(t.get('__BASE'), w, h); };
  wide('far', PANO_W, PANO_H, (c) => c.drawImage(p, 0, 0, PANO_W, PANO_H));
  wide('sky', W, H, (c) => c.drawImage(p, 560, 0, p.height * W / H, p.height, 0, 0, W, H));
}
const PANO_W = 880, PANO_H = 162;

/** Fundo distante: o panorama do kit ou, sem ele, as serras repetidas. */
export function farLayer(scene: Phaser.Scene): any {
  return kitOn() ? scene.add.image(0, 0, 'far').setOrigin(0) : tile(scene, 0, 60, W, 128, 'far');
}
export function scrollFar(o: any, x: number) { if (kitOn()) o.x = -Math.min(x * 1.25, PANO_W - W); else scrollTile(o, x); }
