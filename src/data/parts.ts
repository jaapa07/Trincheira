import { WDef, WEAPONS } from './weapons';
import { loadSave, writeSave } from './meta';

// Oficina: cada arma tem 4 encaixes. A peça comprada serve em todas; a montagem é por arma.
export type Slot = 'cano' | 'mira' | 'pente' | 'coronha';
export type Build = Partial<Record<Slot, string>> & { lv?: number };
/** Potência: cada nível soma 20% de dano. */
export const MAX_LV = 5;
export const lvCost = (lv: number) => 25 + lv * 25;
export const SLOTS: Slot[] = ['cano', 'mira', 'pente', 'coronha'];
export const GUNS = ['pistol', 'M', 'E', 'F', 'R', 'S', 'L'];

/** Arma já com as peças: além do WDef, o que só as peças dão. */
export interface GunDef extends WDef { seek?: number; crit?: number; reach?: number; beam?: boolean; save?: number; run?: number; burn?: number; twin?: boolean }
export interface Part { id: string; slot: Slot; name: string; txt: string; cost: number; fit: (d: GunDef) => void }

export const PARTS: Part[] = [
  { id: 'longo', slot: 'cano', name: 'CANO LONGO', txt: 'DANO +35%, CADENCIA -10%', cost: 40, fit: (d) => { d.dmg *= 1.35; d.rate *= 1.1; d.speed = (d.speed ?? 380) * 1.2; } },
  { id: 'boca', slot: 'cano', name: 'BOCA LARGA', txt: '+2 TIROS EM LEQUE, ALCANCE CURTO', cost: 60, fit: (d) => { d.pellets = (d.pellets ?? 1) + 2; d.arc = Math.max(d.arc ?? 0, 24) + 6; d.reach = 0.42; } },
  { id: 'duplo', slot: 'cano', name: 'CANO DUPLO', txt: '+1 TIRO LADO A LADO, DANO -15%', cost: 90, fit: (d) => { d.twin = true; d.dmg *= 0.85; } },
  { id: 'laser', slot: 'mira', name: 'PONTO LASER', txt: 'TIRO RETO, SEM BALANCO, DANO +10%', cost: 40, fit: (d) => { d.beam = true; d.sweep = false; d.arc = (d.arc ?? 0) * 0.5; d.dmg *= 1.1; } },
  { id: 'aguia', slot: 'mira', name: 'OLHO DE AGUIA', txt: '20% DE CHANCE DE DANO X3', cost: 70, fit: (d) => { d.crit = 0.2; } },
  { id: 'termica', slot: 'mira', name: 'MIRA TERMICA', txt: 'O TIRO CURVA ATE O INIMIGO', cost: 100, fit: (d) => { d.seek = 10; } },
  { id: 'tambor', slot: 'pente', name: 'TAMBOR', txt: 'MUNICAO +70%, CORRE -5%', cost: 40, fit: (d) => { d.ammo = Math.ceil(d.ammo * 1.7); d.run = (d.run ?? 1) * 0.95; } },
  { id: 'rapido', slot: 'pente', name: 'PENTE RAPIDO', txt: 'CADENCIA +30%, MUNICAO -15%', cost: 70, fit: (d) => { d.rate *= 0.77; d.ammo = Math.ceil(d.ammo * 0.85); } },
  { id: 'fogo', slot: 'pente', name: 'INCENDIARIO', txt: 'DEIXA FOGO ONDE ACERTA', cost: 90, fit: (d) => { d.incendiary = true; d.burn = 0.08; } },
  { id: 'leve', slot: 'coronha', name: 'CORONHA LEVE', txt: 'CORRE +14% COM ESTA ARMA', cost: 40, fit: (d) => { d.run = (d.run ?? 1) * 1.14; } },
  { id: 'pesada', slot: 'coronha', name: 'CORONHA PESADA', txt: 'DANO +40%, CORRE -8%', cost: 70, fit: (d) => { d.dmg *= 1.4; d.run = (d.run ?? 1) * 0.92; } },
  { id: 'recicla', slot: 'coronha', name: 'RECICLADOR', txt: '35% DOS TIROS NAO GASTAM BALA', cost: 90, fit: (d) => { d.save = 0.35; } },
];
export const partOf = (id?: string) => PARTS.find((p) => p.id === id);
export const optionsOf = (s: Slot) => PARTS.filter((p) => p.slot === s);

export function gunDef(id: string, b?: Build): GunDef {
  const d: GunDef = { ...WEAPONS[id] };
  for (const s of SLOTS) partOf(b?.[s])?.fit(d);
  d.dmg *= 1 + 0.2 * (b?.lv ?? 0);
  return d;
}
/** Montagens que valem na partida: só peças compradas. */
export function savedBuilds(): Record<string, Build> {
  const s = loadSave(), out: Record<string, Build> = {};
  for (const g of GUNS) { const b: Build = {}; for (const k of SLOTS) { const p = partOf(s.builds[g]?.[k]); if (p && p.slot === k && s.parts.includes(p.id)) b[k] = p.id; } b.lv = Math.max(0, Math.min(MAX_LV, Math.floor(Number(s.builds[g]?.lv) || 0))); out[g] = b; }
  return out;
}
export function equip(gun: string, slot: Slot, part?: string) {
  const s = loadSave(), b = { ...(s.builds[gun] ?? {}) };
  if (part) b[slot] = part; else delete b[slot];
  s.builds[gun] = b; writeSave(s);
}
export function levelUp(gun: string) {
  const s = loadSave(), lv = savedBuilds()[gun].lv ?? 0; if (lv >= MAX_LV || s.scrap < lvCost(lv)) return false;
  s.scrap -= lvCost(lv); s.builds[gun] = { ...(s.builds[gun] ?? {}), lv: lv + 1 }; writeSave(s); return true;
}
export function buy(part: Part) {
  const s = loadSave(); if (s.parts.includes(part.id) || s.scrap < part.cost) return false;
  s.scrap -= part.cost; s.parts.push(part.id); writeSave(s); return true;
}
