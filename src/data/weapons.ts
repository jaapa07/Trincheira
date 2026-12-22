export interface WDef {
  name: string; short: string; rate: number; ammo: number;
  kind: 'bullet' | 'flame' | 'rocket' | 'laser' | 'shard' | 'melee';
  dmg: number; speed?: number; pellets?: number; arc?: number; pierce?: number; ricochet?: number;
  incendiary?: boolean; cluster?: boolean; napalm?: boolean; sweep?: boolean; tex?: string;
  base?: boolean; hybrid?: boolean; color: number;
}

export const WEAPONS: Record<string, WDef> = {
  pistol: { name: 'PISTOLA', short: '', rate: 200, ammo: Infinity, kind: 'bullet', dmg: 1, speed: 380, tex: 'bullet', color: 0xffffff },
  M: { name: 'METRALHADORA', short: 'M', rate: 70, ammo: 200, kind: 'bullet', dmg: 1, speed: 420, sweep: true, tex: 'bullet', base: true, color: 0xff5050 },
  E: { name: 'ESPALHADOR', short: 'E', rate: 380, ammo: 30, kind: 'bullet', dmg: 1, speed: 340, pellets: 5, arc: 30, tex: 'bullet', base: true, color: 0xffa040 },
  F: { name: 'LANCA-CHAMAS', short: 'F', rate: 240, ammo: 30, kind: 'flame', dmg: 2, speed: 220, pierce: 99, base: true, color: 0xff7020 },
  R: { name: 'FOGUETE', short: 'R', rate: 420, ammo: 30, kind: 'rocket', dmg: 4, speed: 230, base: true, color: 0x60a0ff },
  S: { name: 'ESTILHACO', short: 'S', rate: 300, ammo: 30, kind: 'shard', dmg: 2, speed: 360, tex: 'bullet', base: true, color: 0xc080ff },
  L: { name: 'LASER', short: 'L', rate: 50, ammo: 200, kind: 'laser', dmg: 0.5, speed: 700, pierce: 99, tex: 'laser', base: true, color: 0x80ffff },
  // híbridas (GDD 15.1): chave = letras em ordem alfabética
  FM: { name: 'BRASA CONTINUA', short: 'M+F', rate: 70, ammo: 0, kind: 'bullet', dmg: 1, speed: 420, sweep: true, incendiary: true, tex: 'bullet', hybrid: true, color: 0xff6030 },
  RS: { name: 'FOGUETE CACHO', short: 'R+S', rate: 450, ammo: 0, kind: 'rocket', dmg: 4, speed: 230, cluster: true, hybrid: true, color: 0x9090ff },
  EL: { name: 'LEQUE PRISMA', short: 'E+L', rate: 260, ammo: 0, kind: 'laser', dmg: 1, speed: 600, pellets: 5, arc: 30, ricochet: 1, pierce: 2, tex: 'laser', hybrid: true, color: 0xa0ffe0 },
  EF: { name: 'SOPRO DE DRAGAO', short: 'F+E', rate: 260, ammo: 0, kind: 'flame', dmg: 2, speed: 200, pellets: 3, arc: 40, pierce: 99, hybrid: true, color: 0xff4000 },
  LM: { name: 'AGULHA', short: 'M+L', rate: 80, ammo: 0, kind: 'laser', dmg: 1.5, speed: 650, pierce: 3, tex: 'laser', sweep: true, hybrid: true, color: 0x60ffa0 },
  FR: { name: 'NAPALM', short: 'R+F', rate: 450, ammo: 0, kind: 'rocket', dmg: 4, speed: 230, napalm: true, hybrid: true, color: 0xff3020 },
  H: { name: 'MARTELO', short: 'H', rate: 330, ammo: Infinity, kind: 'melee', dmg: 5, color: 0xd0d0d0 },
};

export const fuseKey = (a: string, b: string) => [a, b].sort().join('');
