import Phaser from 'phaser';
import { rng } from '../util/rng';
import { drawGlyph } from './font';
import { Cv, S, SKIP, commit } from './hd';
import { HPal, hostageSheet, humanSheet } from './human';
import { makeObjects } from './objects';
import { makeGuns } from './guns';
import { applyKit, kitHero, kitOn } from './kit';
import { makeScenery } from './scenery';

export { legBob } from './human';

/** Folha do herói sem arma: na missão, a arma é um sprite à parte, para trocar na hora. */
export function heroSheet(scene: Phaser.Scene, i: number) {
  if (kitOn()) return kitHero(scene, i);
  const key = CHARS_DEF[i].key + '_h';
  if (!scene.textures.exists(key)) humanSheet(scene, key, { ...CHARS_DEF[i].pal, unarmed: true });
  return key;
}

// Toda a arte do protótipo é gerada por código (pixel art original, sem assets de terceiros).

type P = (c: string, x: number, y: number, w?: number, h?: number) => void;

export const shade = (hex: string, f: number) => {
  const n = parseInt(hex.slice(1), 16);
  const m = (v: number) => Math.max(0, Math.min(255, Math.round(f > 1 ? v + (255 - v) * (f - 1) : v * f)));
  const r = m((n >> 16) & 255), g = m((n >> 8) & 255), b = m(n & 255);
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1);
};

type Mode = 'solid' | 'fx';
/** Arte simples desenhada em 1x: amplia com EPX e, se for objeto sólido, ganha volume e contorno. */
function sheet(scene: Phaser.Scene, key: string, fw: number, fh: number, names: string[] | null,
  draw: (p: P, name: string, i: number, ctx: CanvasRenderingContext2D, ox: number) => void, mode: Mode = 'fx') {
  if (SKIP.has(key)) return;
  const cvs = (names ?? ['']).map((n, i) => {
    const el = document.createElement('canvas'); el.width = fw; el.height = fh;
    const ctx = el.getContext('2d', { willReadFrequently: true })!;
    const p: P = (c, x, y, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    draw(p, n, i, ctx, 0);
    const cv = new Cv(fw * S, fh * S).epx(ctx.getImageData(0, 0, fw, fh));
    return mode === 'solid' ? cv.bevel().outline() : cv;
  });
  return commit(scene, key, fw, fh, names, cvs);
}
const single = (scene: Phaser.Scene, key: string, w: number, h: number, draw: (p: P, ctx: CanvasRenderingContext2D) => void, mode: Mode = 'fx') =>
  sheet(scene, key, w, h, null, (p, _n, _i, ctx) => draw(p, ctx), mode);

function disc(p: P, cx: number, cy: number, r: number, c: string, jag = 0, R: () => number = Math.random) {
  for (let y = -r - 1; y <= r + 1; y++)
    for (let x = -r - 1; x <= r + 1; x++) {
      const rr = r + (jag ? (R() - 0.5) * jag : 0);
      if (x * x + y * y <= rr * rr) p(c, cx + x, cy + y);
    }
}

// ---------------------------------------------------------------- humanos
export const CHARS_DEF: { key: string; name: string; quote: string; pal: HPal }[] = [
  { key: 'p0', name: 'CABO BRASA', quote: 'TA LIBERADO!', pal: { bare: true, skin: '#f0b088', hair: '#3a2410', head: 'band', headC: '#d8282a', vest: '#4c8438', pants: '#7a6a40', boots: '#2a1a10', gun: '#383840' } },
  { key: 'p1', name: 'SARGENTO ONIX', quote: 'PROXIMO!', pal: { skin: '#c88860', hair: '#1a1a1a', head: 'capback', headC: '#2a5ab0', vest: '#70683c', pants: '#4a4a50', boots: '#1a1a1a', gun: '#383840', glasses: true, beard: true, shirt: '#3a5a90' } },
  { key: 'p2', name: 'TENENTE JADE', quote: 'MUITO FACIL.', pal: { bare: true, shirt: '#e8dcc0', skin: '#f8c8a0', hair: '#a03020', head: 'ponytail', headC: '#a03020', vest: '#2a8a7a', pants: '#5a4a3a', boots: '#2a1a10', gun: '#383840' } },
  { key: 'p3', name: 'RECRUTA PIPA', quote: 'EU CONSEGUI?!', pal: { skin: '#f0b890', hair: '#c08030', head: 'bighelmet', headC: '#6a8a3a', vest: '#8a7a40', pants: '#6a5a3a', boots: '#2a1a10', gun: '#383840', freckles: true, shirt: '#b8a878' } },
];

const SOLDIER: HPal = { skin: '#e0a070', hair: '#2a1a10', head: 'helmet', headC: '#9a5a24', shirt: '#c89048', vest: '#a06828', pants: '#6a4a26', boots: '#2a1a10', gun: '#2a2a2a' };
const GRENADIER: HPal = { ...SOLDIER, headC: '#5a6a2a', vest: '#5c6c34', shirt: '#a88c50' };
const HUNTER: HPal = { skin: '#a07050', hair: '#111111', head: 'visor', headC: '#3a3a44', vest: '#3c3c4e', pants: '#34344a', boots: '#101010', gun: '#606068', jetpack: true };
const CRAVO: HPal = { skin: '#e8b080', hair: '#3a2a1a', head: 'officer', headC: '#6a2a6a', vest: '#7a3a7a', pants: '#54305c', boots: '#101010', gun: '#2a2a2a', mustache: true, medals: true };

// ---------------------------------------------------------------- tudo
export function makeArt(scene: Phaser.Scene) {
  const R = rng(7);
  makeScenery(scene);
  makeObjects(scene);
  makeGuns(scene);

  CHARS_DEF.forEach((c) => humanSheet(scene, c.key, c.pal));
  humanSheet(scene, 'soldier', SOLDIER);
  humanSheet(scene, 'grenadier', GRENADIER);
  humanSheet(scene, 'hunter', HUNTER);
  humanSheet(scene, 'cravo', CRAVO);
  humanSheet(scene, 'cravo2', { ...CRAVO, head: 'bald' });
  hostageSheet(scene);

  // poste do refém
  single(scene, 'pole', 4, 30, (p) => { p('#6a4a2a', 0, 0, 4, 30); p('#8a6a3a', 1, 0, 1, 30); p('#4a3018', 0, 0, 4, 2); }, 'solid');

  // ícones (profissões e HUD)
  sheet(scene, 'icons', 9, 9, ['medico', 'mecanico', 'cozinheiro', 'engenheiro', 'fotografo', 'cao', 'reporter', 'star', 'biruta', 'skull'], (p, n, i, ctx, ox) => {
    switch (n) {
      case 'medico': p('#ffffff', 0, 0, 9, 9); p('#e02020', 3, 1, 3, 7); p('#e02020', 1, 3, 7, 3); break;
      case 'mecanico': for (let k = 0; k < 6; k++) p('#c0c0c8', 1 + k, 7 - k, 2, 1); p('#c0c0c8', 6, 0, 3, 2); p('#c0c0c8', 7, 2, 2, 1); p('#000', 7, 1); break;
      case 'cozinheiro': p('#ffffff', 2, 4, 5, 3); p('#ffffff', 1, 2, 3, 3); p('#ffffff', 5, 2, 3, 3); p('#ffffff', 3, 1, 3, 3); p('#c0c0c0', 2, 7, 5, 1); break;
      case 'engenheiro': p('#f0c020', 2, 3, 5, 3); p('#f0c020', 1, 6, 7, 1); p('#c09010', 4, 2, 1, 2); break;
      case 'fotografo': p('#303030', 1, 3, 7, 5); p('#303030', 2, 2, 2, 1); p('#80c0ff', 3, 4, 3, 3); p('#ffffff', 4, 4); break;
      case 'cao': p('#a06030', 3, 5, 3, 3); p('#a06030', 1, 3, 2, 2); p('#a06030', 3, 1, 2, 2); p('#a06030', 6, 3, 2, 2); break;
      case 'reporter': p('#909090', 3, 1, 3, 4); p('#606060', 4, 5, 1, 3); p('#606060', 2, 7, 5, 1); p('#c0c0c0', 3, 1, 1, 1); break;
      case 'star': drawGlyph(ctx, '$', ox + 2, 1, '#ffe040'); break;
      case 'biruta': p('#888888', 0, 0, 1, 9); p('#e03020', 1, 1, 2, 3); p('#ffffff', 3, 1, 2, 3); p('#e03020', 5, 2, 2, 2); p('#ffffff', 7, 2, 2, 1); break;
      case 'skull': p('#ffffff', 2, 1, 5, 5); p('#000', 3, 3); p('#000', 5, 3); p('#ffffff', 3, 6, 3, 2); break;
    }
  });

  // itens
  sheet(scene, 'items', 12, 12, ['coin', 'apple', 'banana', 'melon', 'fish', 'chicken', 'medal', 'crown', 'vest', 'crab', 'hammer', 'helmet', 'sack'], (p, n) => {
    switch (n) {
      case 'coin': p('#d09a18', 3, 2, 6, 8); p('#d09a18', 2, 3, 8, 6); p('#ffd040', 3, 3, 6, 6); p('#fff0a0', 5, 4, 1, 3); break;
      case 'apple': disc(p, 6, 7, 4, '#d02020'); p('#ff8080', 4, 5, 1, 2); p('#5a3a14', 6, 1, 1, 3); p('#40a030', 7, 2, 2, 1); break;
      case 'banana': for (let k = 0; k < 8; k++) p('#f0d020', 2 + k, 8 - Math.round(Math.sin(k / 7 * Math.PI) * 4), 2, 2); p('#6a5010', 9, 3); break;
      case 'melon': disc(p, 6, 7, 5, '#30a030'); disc(p, 6, 7, 4, '#f04040'); p('#000', 5, 6); p('#000', 7, 8); p('#80ff80', 2, 7, 1, 1); break;
      case 'fish': p('#6080a0', 2, 4, 7, 4); p('#a0c0e0', 3, 4, 5, 1); p('#6080a0', 9, 3, 2, 6); p('#000', 3, 5); break;
      case 'chicken': disc(p, 5, 5, 3, '#c07030'); p('#e0a060', 4, 3, 2, 1); p('#f0f0e0', 7, 7, 2, 3); p('#f0f0e0', 9, 9, 2, 2); break;
      case 'medal': p('#3050c0', 4, 0, 4, 4); disc(p, 6, 7, 3, '#e0b020'); p('#fff0a0', 5, 6); break;
      case 'crown': p('#e0b020', 2, 5, 8, 4); p('#e0b020', 2, 2, 2, 3); p('#e0b020', 5, 1, 2, 4); p('#e0b020', 8, 2, 2, 3); p('#e03030', 5, 6, 2, 2); break;
      case 'vest': p('#4e8a3a', 2, 1, 3, 4); p('#4e8a3a', 7, 1, 3, 4); p('#4e8a3a', 2, 4, 8, 7); p('#2e5424', 2, 8, 8, 1); p('#f0c850', 5, 5, 2, 2); break;
      case 'crab': disc(p, 6, 7, 3, '#e05020'); p('#e05020', 1, 4, 2, 2); p('#e05020', 9, 4, 2, 2); p('#000', 5, 5); p('#000', 7, 5); break;
      case 'hammer': p('#7a5a3a', 5, 4, 2, 8); p('#a0a0a8', 1, 1, 10, 4); p('#d0d0d8', 1, 1, 10, 1); break;
      case 'helmet': p('#6a2a6a', 2, 4, 8, 4); p('#202020', 6, 8, 5, 1); p('#e0c040', 5, 5, 2, 1); break;
      case 'sack': disc(p, 6, 7, 4, '#c0a060'); p('#8a6a3a', 5, 1, 2, 3); p('#8a6a3a', 4, 6, 4, 1); break;
    }
  }, 'solid');

  // projéteis
  single(scene, 'bullet', 6, 2, (p) => { p('#fff8c0', 0, 0, 6, 2); p('#ffd040', 0, 0, 2, 2); });
  single(scene, 'ebullet', 5, 5, (p) => { disc(p, 2, 2, 2, '#ff6020'); p('#fff0a0', 2, 2); });
  single(scene, 'rocket', 10, 4, (p) => { p('#a0a0a8', 2, 1, 7, 2); p('#e03020', 8, 1, 2, 2); p('#606068', 2, 0, 2, 4); p('#ffd040', 0, 1, 2, 2); }, 'solid');
  single(scene, 'laser', 14, 2, (p) => { p('#60e0ff', 0, 0, 14, 2); p('#ffffff', 2, 0, 10, 1); });
  single(scene, 'shard', 3, 3, (p) => { p('#e0a0ff', 0, 0, 3, 3); p('#ffffff', 1, 1); });
  single(scene, 'grenade', 5, 5, (p) => { disc(p, 2, 2, 2, '#3a5a2a'); p('#a0a0a0', 2, 0); }, 'solid');
  single(scene, 'shell', 6, 6, (p) => { disc(p, 3, 3, 2, '#303030'); p('#808080', 2, 2); }, 'solid');
  single(scene, 'bubble', 7, 7, (p) => { disc(p, 3, 3, 3, '#a0e0ff'); disc(p, 3, 3, 2, '#5090c0'); p('#ffffff', 2, 2); });
  single(scene, 'sludge', 10, 8, (p) => { disc(p, 5, 4, 3, '#5a7a20', 1.5, R); p('#a0c040', 4, 2, 2, 1); }, 'solid');
  single(scene, 'puddle', 24, 5, (p) => { p('#4a6a18', 2, 1, 20, 3); p('#6a8a28', 0, 2, 24, 2); p('#a0c040', 5, 1, 4, 1); p('#a0c040', 14, 2, 3, 1); });
  single(scene, 'drop', 1, 5, (p) => p('#a0c0ff', 0, 0, 1, 5));
  single(scene, 'excl', 7, 10, (p, ctx) => { p('#000', 0, 0, 7, 9); p('#ffffff', 1, 1, 5, 7); p('#e02020', 3, 2, 1, 3); p('#e02020', 3, 6); p('#ffffff', 2, 8, 2, 2); });
  single(scene, 'parachute', 22, 16, (p) => {
    for (let y = 0; y < 6; y++) p(y % 2 ? '#e0e0d0' : '#c04030', 6 - y, y, 10 + y * 2, 1);
    p('#c04030', 0, 6, 22, 2);
    for (let k = 0; k < 8; k++) { p('#d0d0d0', 2 + k, 8 + k); p('#d0d0d0', 19 - k, 8 + k); }
  }, 'solid');
  single(scene, 'wheelbarrow', 22, 12, (p) => { p('#7a4a2a', 2, 2, 16, 6); p('#a06a3a', 3, 3, 14, 1); disc(p, 15, 9, 2, '#202020'); p('#7a4a2a', 0, 4, 3, 1); p('#7a4a2a', 18, 7, 4, 1); }, 'solid');

  sheet(scene, 'shock', 16, 12, ['s0', 's1'], (p, n, i) => {
    for (let x = 0; x < 16; x++) { const h = Math.round(Math.sin((x / 15) * Math.PI) * (8 + i * 2)); p('#80c0ff', x, 11 - h, 1, h); p('#ffffff', x, 11 - h, 1, 1); }
  });
  single(scene, 'scorch', 30, 6, (p) => { for (let y = 0; y < 6; y++) { const w = Math.round(Math.sqrt(1 - ((y - 2.5) / 3) ** 2) * 15); p(y === 0 || y === 5 ? '#3a2a1a' : '#1e1610', 15 - w, y, w * 2, 1); } });
  sheet(scene, 'debris', 4, 4, ['d0', 'd1', 'd2'], (p, n, i) => { const c = ['#3a2a20', '#6a4a2a', '#505050'][i]; p(c, 0, 0, i === 1 ? 4 : 3, i === 2 ? 3 : 2); p(shade(c, 1.4), 0, 0, 1, 1); }, 'solid');
  single(scene, 'casing', 3, 2, (p) => { p('#e0b030', 0, 0, 3, 2); p('#fff0a0', 0, 0, 1, 1); }, 'solid');
  single(scene, 'rope', 7, 2, (p) => { p('#c8a060', 0, 0, 7, 1); p('#8a6a3a', 1, 1, 5, 1); });
  single(scene, 'sweat', 2, 3, (p) => { p('#a0d8ff', 0, 1, 2, 2); p('#ffffff', 0, 0, 1, 1); });
  sheet(scene, 'splash', 7, 4, ['a', 'b'], (p, n, i) => { if (i === 0) { p('#c0d8ff', 3, 0, 1, 3); p('#c0d8ff', 1, 2, 1, 1); p('#c0d8ff', 5, 2, 1, 1); } else { p('#a0c0f0', 0, 3, 1, 1); p('#a0c0f0', 6, 3, 1, 1); p('#a0c0f0', 2, 1, 1, 1); p('#a0c0f0', 4, 1, 1, 1); } });
  sheet(scene, 'shine', 7, 7, ['a', 'b'], (p, n, i) => { if (i === 0) { p('#ffffff', 3, 0, 1, 7); p('#ffffff', 0, 3, 7, 1); } else { p('#ffffff', 3, 2, 1, 3); p('#ffffff', 2, 3, 3, 1); } });
  single(scene, 'gbubble', 4, 4, (p) => { disc(p, 2, 2, 1, '#a0d040'); p('#e0ff90', 1, 1); });
  sheet(scene, 'bird', 9, 5, ['a', 'b'], (p, n, i) => { const c = '#2a2a3a'; p(c, 3, 2, 3, 2); if (i === 0) { p(c, 0, 0, 3, 1); p(c, 6, 0, 3, 1); p(c, 2, 1, 1, 1); p(c, 6, 1, 1, 1); } else { p(c, 0, 3, 3, 1); p(c, 6, 3, 3, 1); } });
  sheet(scene, 'puff', 12, 12, ['p0', 'p1', 'p2', 'p3'], (p, n, i) => {
    const r = 2 + i;
    for (let a = 0; a < 8; a++) { const x = Math.round(6 + Math.cos(a * Math.PI / 4) * r), y = Math.round(6 + Math.sin(a * Math.PI / 4) * r); p(i < 2 ? '#ffffff' : '#c0c0c0', x, y, 1, 1); }
    if (i === 0) disc(p, 6, 6, 2, '#ffffe0');
  });
  sheet(scene, 'spark', 8, 8, ['k0', 'k1'], (p, n, i) => {
    if (i === 0) { p('#ffffff', 3, 0, 2, 8); p('#ffffff', 0, 3, 8, 2); p('#ffe040', 3, 3, 2, 2); }
    else { p('#ffe040', 1, 1); p('#ffe040', 6, 1); p('#ffe040', 1, 6); p('#ffe040', 6, 6); p('#ffffff', 3, 3, 2, 2); }
  });
  single(scene, 'gas', 16, 16, (p) => { disc(p, 8, 8, 6, '#60a040', 3, R); disc(p, 6, 6, 3, '#90d060', 2, R); });
  single(scene, 'ice', 16, 16, (p) => { for (let a = 0; a < 6; a++) for (let r = 0; r < 7; r++) p('#c0f0ff', Math.round(8 + Math.cos(a * Math.PI / 3) * r), Math.round(8 + Math.sin(a * Math.PI / 3) * r)); p('#ffffff', 7, 7, 2, 2); });
  sheet(scene, 'jetflame', 4, 8, ['j0', 'j1'], (p, n, i) => { p('#ff8020', 0, 0, 4, 5 + i * 2); p('#fff080', 1, 0, 2, 3 + i); });

  sheet(scene, 'rivet', 7, 7, ['r0', 'r1'], (p, n, i) => { disc(p, 3, 3, 3, i ? '#ff60a0' : '#ffe060'); p('#ffffff', 2, 2); }, 'solid');
  applyKit(scene);
}

export function makeAnims(scene: Phaser.Scene) {
  const a = scene.anims;
  const mk = (key: string, tex: string, frames: string[], rate: number, repeat = -1, hide = false) =>
    a.create({ key, frames: frames.map((f) => ({ key: tex, frame: f })), frameRate: rate, repeat, hideOnComplete: hide });
  mk('boom', 'boom', Array.from({ length: 12 }, (_, i) => 'b' + i), 22, 0, true);
  mk('smoke', 'smoke', ['s0', 's1', 's2', 's3'], 8, 0, true);
  mk('dust', 'dust', ['u0', 'u1', 'u2', 'u3'], 14, 0, true);
  mk('splash', 'splash', ['a', 'b'], 14, 0, true);
  mk('shine', 'shine', ['b', 'a', 'b'], 14, 0, true);
  mk('bird', 'bird', ['a', 'b'], 6);
  mk('tread', 'tatu', ['t0', 't1', 't2'], 14);
  mk('flame', 'flame', ['f0', 'f1', 'f2'], 16);
  mk('fire', 'fire', ['a', 'b', 'c', 'd'], 12);
  mk('shock', 'shock', ['s0', 's1'], 12);
  mk('puff', 'puff', ['p0', 'p1', 'p2', 'p3'], 20, 0, true);
  mk('spark', 'spark', ['k0', 'k1'], 20, 0, true);
  mk('jetflame', 'jetflame', ['j0', 'j1'], 14);
  mk('rivet', 'rivet', ['r0', 'r1'], 6);
}
