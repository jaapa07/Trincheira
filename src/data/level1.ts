import { GROUND_Y } from '../config';
import { Soldier, Den } from '../entities/enemies';
import { Hostage, Pickup, Tower, Barrel } from '../entities/misc';

// Missão 1 — "Mangue de Sal" (layout original).
// Rota A: passarela sobre palafitas (y = 140). Rota B: chão do mangue, sob a passarela, com o casco naufragado.

export const WORLD_W = 4004;
export const ARENA_X = WORLD_W - 304;
const WALK_Y = 140;

export function buildLevel(m: any) {
  m.addGround(0, WORLD_W);

  // decoração
  m.decor(250, 'shack'); m.decor(2520, 'shack'); m.decor(1790, 'wreck'); m.decor(3620, 'shack');
  m.decor(1446, 'sign', 'A', 1); m.decor(1418, 'sign', 'B', 1);

  // blocos sólidos
  m.addBlock(560, GROUND_Y - 24, 32, 24);
  m.addBlock(3290, GROUND_Y - 24, 32, 24);

  // palafitas: degrau + passarela (plataformas atravessáveis por baixo)
  m.addPlatform(1478, 166, 40);
  m.addPlatform(1530, WALK_Y, 832);
  for (let x = 1534; x < 2362; x += 52) m.stilt(x, WALK_Y + 6);
  m.stilt(1482, 172); m.stilt(1512, 172);

  // atalho do engenheiro (escondido até ele ser libertado)
  m.addPlatform(3130, 150, 48, true);
  m.addPlatform(3200, 118, 48, true);
  new Pickup(m, 3224, 100, 'crown', { float: true });
  new Pickup(m, 3154, 132, 'medal', { float: true });

  // --- trecho 1: praia
  new Hostage(m, 330, GROUND_Y, 'medico', null);
  new Soldier(m, 480, GROUND_Y);
  new Soldier(m, 520, GROUND_Y);
  const den1 = new Den(m, 720, GROUND_Y); den1.lockTag = 'L1';
  new Hostage(m, 800, GROUND_Y, null, 'crate_M');

  // --- trecho 2: torre + barril
  new Tower(m, 990, GROUND_Y, 1);
  new Soldier(m, 1030, GROUND_Y); new Soldier(m, 1058, GROUND_Y); new Soldier(m, 1086, GROUND_Y);
  new Barrel(m, 1120, GROUND_Y, 'red');
  new Hostage(m, 1230, GROUND_Y, 'cozinheiro', null);

  // --- rota A (passarela)
  new Pickup(m, 1620, WALK_Y - 10, 'crate_E', { vy: 0 });
  new Soldier(m, 1720, WALK_Y);
  new Hostage(m, 1830, WALK_Y, 'reporter', null);
  new Soldier(m, 1950, WALK_Y);
  new Hostage(m, 2150, WALK_Y, 'cao', null);
  new Soldier(m, 2250, WALK_Y, 'grenadier');

  // --- rota B (chão do mangue)
  new Pickup(m, 1600, GROUND_Y, 'crate_F', { vy: 0 });
  new Den(m, 1760, GROUND_Y);
  new Hostage(m, 1880, GROUND_Y, 'fotografo', null);
  new Barrel(m, 1990, GROUND_Y, 'blue');
  new Soldier(m, 2012, GROUND_Y); new Soldier(m, 2040, GROUND_Y);
  new Barrel(m, 2100, GROUND_Y, 'green');
  new Soldier(m, 2122, GROUND_Y); new Soldier(m, 2150, GROUND_Y);
  // itens escondidos (o fotógrafo revela)
  new Pickup(m, 1700, 172, 'medal', { float: true, hidden: true });
  new Pickup(m, 1930, 150, 'crown', { float: true, hidden: true });
  new Pickup(m, 2205, 176, 'medal', { float: true, hidden: true });
  new Pickup(m, 2290, 162, 'fish', { float: true, hidden: true });

  // --- trecho 3
  new Hostage(m, 2440, GROUND_Y, 'mecanico', null);
  new Soldier(m, 2520, GROUND_Y, 'grenadier');
  new Pickup(m, 2780, GROUND_Y, 'crate_R', { vy: 0 });
  new Tower(m, 2840, GROUND_Y, 1);
  new Soldier(m, 2880, GROUND_Y); new Soldier(m, 2905, GROUND_Y); new Soldier(m, 2930, GROUND_Y);
  new Pickup(m, 2962, GROUND_Y, 'crate_S', { vy: 0 });
  new Hostage(m, 3080, GROUND_Y, 'engenheiro', null);
  new Soldier(m, 3335, GROUND_Y);
  new Barrel(m, 3460, GROUND_Y, 'red');
  new Hostage(m, 3560, GROUND_Y, null, 'crate_G');

  // eventos: disparam quando a borda direita da câmera alcança x
  return [
    { x: 440, spawn: [{ t: 'soldier', side: 'R', n: 2, gap: 600 }] },
    { x: 640, spawn: [{ t: 'crab', side: 'R', n: 2, gap: 700 }] },
    { x: 790, lock: 'L1', spawn: [{ t: 'soldier', side: 'R', n: 2, gap: 900 }] },
    { x: 1150, weather: 'rain' },
    { x: 1320, spawn: [{ t: 'soldier', side: 'R', n: 3, gap: 500 }, { t: 'grenadier', side: 'R', n: 1, delay: 1200 }] },
    { x: 1430, cravo: true },
    { x: 1720, spawn: [{ t: 'soldier', side: 'R', n: 2, gap: 700 }] },
    { x: 2000, spawn: [{ t: 'para', n: 2, gap: 800 }] },
    { x: 2160, weather: 'wind' },
    { x: 2660, lock: 'L2', spawn: [
      { t: 'soldier', side: 'R', n: 4, gap: 650 },
      { t: 'soldier', side: 'L', n: 2, gap: 900, delay: 1600 },
      { t: 'grenadier', side: 'R', n: 1, delay: 2600 },
      { t: 'para', n: 2, gap: 700, delay: 3200 },
    ] },
    { x: 3060, spawn: [{ t: 'crab', side: 'R', n: 2, gap: 600 }, { t: 'soldier', side: 'R', n: 2, gap: 700, delay: 800 }] },
    { x: 3250, weather: 'clear' },
    { x: 3430, lock: 'L3', spawn: [
      { t: 'soldier', side: 'R', n: 3, gap: 600 },
      { t: 'grenadier', side: 'R', n: 1, delay: 1500 },
      { t: 'crab', side: 'R', n: 2, gap: 700, delay: 2300 },
    ] },
    { x: WORLD_W, boss: true },
  ];
}
