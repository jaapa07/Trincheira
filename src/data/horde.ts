import { GROUND_Y } from '../config';
import { Dummy } from '../entities/dummy';
import { Barrel, Hostage } from '../entities/misc';

/** Arena da Horda: uma tela, duas passarelas. */
export function buildHorde(m: any, barrel = true) {
  m.addGround(-200, 900);
  m.decor(250, 'shack');
  m.addPlatform(26, 146, 78); m.stilt(34, 152); m.stilt(94, 152);
  m.addPlatform(200, 146, 78); m.stilt(208, 152); m.stilt(268, 152);
  if (barrel) new Barrel(m, 152, GROUND_Y, 'red');
  return [];
}
/** Campo de testes da Oficina: a mesma arena, com alvos que não morrem. */
export function buildRange(m: any) {
  buildHorde(m, false);
  new Dummy(m, 170, GROUND_Y); new Dummy(m, 262, GROUND_Y); new Dummy(m, 222, 146);
  return [];
}
/** Composição da onda n (1, 2, 3...). Cresce para sempre; a cada 5, um Caçador. */
export function waveSpawns(n: number) {
  const out: any[] = [];
  if (n % 5 === 0) out.push({ t: 'hunter', side: 'R', n: 1, delay: 300 });
  const total = Math.min(26, 4 + Math.floor(n * 1.7)) - (n % 5 === 0 ? 4 : 0);
  const left = Math.floor(total * 0.4), gap = Math.max(260, 850 - n * 45);
  const heavy = n >= 2 ? Math.min(4, Math.floor(n / 2)) : 0, crabs = n >= 3 ? Math.min(5, Math.floor(n / 2)) : 0, para = n >= 4 ? Math.min(5, Math.floor(n / 3)) : 0;
  out.push({ t: 'soldier', side: 'R', n: Math.max(2, total - left - para), gap });
  out.push({ t: 'soldier', side: 'L', n: Math.max(1, left), gap: gap * 1.3, delay: 900 });
  if (heavy) out.push({ t: 'grenadier', side: n % 2 ? 'L' : 'R', n: heavy, gap: 1500, delay: 1800 });
  if (crabs) out.push({ t: 'crab', side: n % 2 ? 'R' : 'L', n: crabs, gap: 1100, delay: 1200 });
  if (para) out.push({ t: 'para', side: 'R', n: para, gap: 900, delay: 2200 });
  return out;
}
/** Entre ondas: barril novo e, nas pares, um refém com profissão. */
export function restock(m: any, n: number) {
  const list = m.targets.getChildren() as any[];
  if (!list.some((e) => e.alive && e.isProp)) new Barrel(m, 152, GROUND_Y, ['red', 'blue', 'green'][n % 3]);
  if (n % 2 === 0 && !list.some((e) => e.isHostage)) new Hostage(m, n % 4 ? 70 : 236, GROUND_Y, ['medico', 'cao', 'cozinheiro', 'reporter', 'mecanico'][(n / 2 - 1) % 5], null);
  m.spawnPickup('crate_' + ['M', 'E', 'R', 'F', 'L', 'S'][Math.floor(Math.random() * 6)], 150, 60, { vy: -60 });
}
