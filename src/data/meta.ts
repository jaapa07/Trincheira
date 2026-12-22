import { rng } from '../util/rng';

// Tudo que faz uma partida ser diferente da outra: heróis, cartas, modos, carreira e medalhas.

export type Mode = 'campanha' | 'horda' | 'diario' | 'treino';

// ------------------------------------------------------------ heróis (mesma ordem de CHARS_DEF)
export const HEROES = [
  { passive: 'EXPLOSOES 35% MAIORES', fury: 'CHUVA DE FOGO' },
  { passive: 'CADA VIDA COMECA COM COLETE', fury: 'MURALHA: 7 S INVENCIVEL' },
  { passive: 'ATIRA 18% MAIS RAPIDO', fury: 'RAJADA: 7 S SEM GASTAR BALA' },
  { passive: 'ESCOLHE ENTRE 4 CARTAS', fury: 'CONGELA TODOS POR 5 S' },
];

// ------------------------------------------------------------ cartas de melhoria
export interface Mods {
  rate: number; dmg: number; extra: number; pierce: number; ice: number; boom: number; speed: number;
  jumps: number; ammo: number; blast: number; magnet: number; drones: number; fury: number;
}
export const baseMods = (): Mods => ({ rate: 1, dmg: 1, extra: 0, pierce: 0, ice: 0, boom: 0, speed: 1, jumps: 0, ammo: 1, blast: 1, magnet: 0, drones: 0, fury: 1 });

export interface Card { id: string; name: string; txt: [string, string]; icon: [string, string]; max: number; color: number; apply: (m: any) => void }
export const CARDS: Card[] = [
  { id: 'gatilho', name: 'GATILHO', txt: ['ATIRA 20%', 'MAIS RAPIDO'], icon: ['gunIcon', 'M'], max: 3, color: 0xff6050, apply: (m) => { m.mods.rate *= 0.8; } },
  { id: 'calibre', name: 'CALIBRE', txt: ['DANO', '+50%'], icon: ['gunIcon', 'S'], max: 3, color: 0xc080ff, apply: (m) => { m.mods.dmg += 0.5; } },
  { id: 'duplo', name: 'TIRO DUPLO', txt: ['+1 PROJETIL', 'POR DISPARO'], icon: ['gunIcon', 'E'], max: 2, color: 0xffa040, apply: (m) => { m.mods.extra++; } },
  { id: 'perfura', name: 'PERFURANTE', txt: ['TIRO ATRAVESSA', '+1 INIMIGO'], icon: ['gunIcon', 'L'], max: 2, color: 0x80ffff, apply: (m) => { m.mods.pierce++; } },
  { id: 'gelo', name: 'BALA GELADA', txt: ['15% DE CHANCE', 'DE CONGELAR'], icon: ['items', 'medal'], max: 3, color: 0x90e8ff, apply: (m) => { m.mods.ice += 0.15; } },
  { id: 'polvora', name: 'POLVORA', txt: ['25% DOS MORTOS', 'EXPLODEM'], icon: ['crate', 'F'], max: 2, color: 0xff7020, apply: (m) => { m.mods.boom += 0.25; } },
  { id: 'botas', name: 'BOTAS', txt: ['CORRE 18%', 'MAIS RAPIDO'], icon: ['icons', 'biruta'], max: 2, color: 0xffe040, apply: (m) => { m.mods.speed += 0.18; } },
  { id: 'pulo', name: 'PULO DUPLO', txt: ['PULA DE NOVO', 'NO AR'], icon: ['icons', 'star'], max: 1, color: 0x80ff80, apply: (m) => { m.mods.jumps = 1; } },
  { id: 'mochila', name: 'MOCHILA', txt: ['+50% MUNICAO', 'E RECARGA JA'], icon: ['crate', 'M'], max: 2, color: 0xffd060, apply: (m) => { m.mods.ammo += 0.5; m.player.refill(); } },
  { id: 'vida', name: 'VIDA EXTRA', txt: ['+1 VIDA E', 'UM COLETE'], icon: ['items', 'vest'], max: 9, color: 0x60ff90, apply: (m) => { m.lives++; m.player.colete = true; } },
  { id: 'bombas', name: 'GRANADEIRO', txt: ['+8 GRANADAS', 'RAIO +25%'], icon: ['crate', 'G'], max: 2, color: 0xa0d060, apply: (m) => { m.player.grenades += 8; m.mods.blast += 0.25; } },
  { id: 'ima', name: 'IMA', txt: ['PUXA ITENS', 'PONTOS +20%'], icon: ['items', 'coin'], max: 1, color: 0xff80c0, apply: (m) => { m.mods.magnet = 1; m.scoreMul *= 1.2; } },
  { id: 'drone', name: 'DRONE', txt: ['UM ALIADO', 'QUE ATIRA'], icon: ['drone', '__BASE'], max: 3, color: 0x60c0ff, apply: (m) => { m.mods.drones++; m.addDrone(); } },
  { id: 'furia', name: 'SANGUE QUENTE', txt: ['FURIA CARREGA', '40% MAIS'], icon: ['crate', 'R'], max: 2, color: 0xff4040, apply: (m) => { m.mods.fury += 0.4; } },
];
/** Sorteia n cartas que ainda não chegaram ao limite. */
export function drawCards(n: number, taken: Record<string, number>, rand: () => number) {
  const pool = CARDS.filter((c) => (taken[c.id] ?? 0) < c.max), out: Card[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

// ------------------------------------------------------------ desafio do dia
export const MUTATORS = [
  { id: 'elite', name: 'TROPA DE ELITE', txt: 'MUITOS INIMIGOS ESPECIAIS' },
  { id: 'noite', name: 'NOITE FECHADA', txt: 'A MISSAO INTEIRA NO ESCURO' },
  { id: 'lua', name: 'GRAVIDADE DA LUA', txt: 'PULOS ALTOS E LENTOS' },
  { id: 'roleta', name: 'ROLETA', txt: 'SUA ARMA MUDA A CADA 12 S' },
  { id: 'fragil', name: 'SEM REDE', txt: 'UMA VIDA SO, SEM CONTINUAR' },
  { id: 'pressa', name: 'PRESSA', txt: 'O CRONOMETRO CORRE EM DOBRO' },
  { id: 'polvora', name: 'BARRIL DE POLVORA', txt: '35% DOS MORTOS EXPLODEM' },
];
export function dayKey(d = new Date()) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export const daySeed = () => parseInt(dayKey().replace(/-/g, ''), 10);
/** Os dois modificadores de hoje: iguais para todo mundo. */
export function todayMutators() {
  const r = rng(daySeed()), pool = MUTATORS.slice();
  return [0, 1].map(() => pool.splice(Math.floor(r() * pool.length), 1)[0]);
}

// ------------------------------------------------------------ carreira
export const RANKS = [
  { n: 'RECRUTA', xp: 0, gift: 'BEM-VINDO A TRINCHEIRA' },
  { n: 'SOLDADO', xp: 120, gift: '+4 GRANADAS NO INICIO' },
  { n: 'CABO', xp: 300, gift: 'TROCAR AS CARTAS 1 VEZ' },
  { n: 'SARGENTO', xp: 600, gift: '3 ARMAS NO ARSENAL' },
  { n: 'TENENTE', xp: 1000, gift: 'FURIA COMECA PELA METADE' },
  { n: 'CAPITAO', xp: 1600, gift: '+1 VIDA' },
  { n: 'MAJOR', xp: 2400, gift: 'COMECA COM UMA CARTA' },
  { n: 'GENERAL', xp: 3500, gift: 'UNIFORME DOURADO' },
];
export const rankOf = (xp: number) => { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++; return i; };

export interface Report {
  mode: Mode; score: number; kills: number; wave: number; win: boolean; char: number; combo: number; continues: number; elites: number;
  deaths: number; freed: number; total: number; usedKnife: boolean; usedVehicle: boolean; fused: boolean; cards: number;
}
export const MEDALS: { id: string; n: string; ok: (r: Report, s: Save) => boolean }[] = [
  { id: 'vitoria', n: 'VENCER A DRAGA', ok: (r) => r.win },
  { id: 'intacto', n: 'VENCER SEM MORRER', ok: (r) => r.win && r.deaths === 0 },
  { id: 'refens', n: 'SALVAR TODOS OS REFENS', ok: (r) => r.win && r.freed >= r.total },
  { id: 'semfaca', n: 'VENCER SEM FACA', ok: (r) => r.win && !r.usedKnife },
  { id: 'ape', n: 'VENCER SEM O TATU', ok: (r) => r.win && !r.usedVehicle },
  { id: 'quatro', n: 'VENCER COM OS 4 HEROIS', ok: (_r, s) => s.wins.length >= 4 },
  { id: 'combo', n: 'COMBO X20', ok: (r) => r.combo >= 20 },
  { id: 'fusao', n: 'FUNDIR DUAS ARMAS', ok: (r) => r.fused },
  { id: 'cartas', n: 'JUNTAR 8 CARTAS', ok: (r) => r.cards >= 8 },
  { id: 'horda5', n: 'VENCER 5 ONDAS', ok: (r) => r.mode === 'horda' && r.wave >= 5 },
  { id: 'horda10', n: 'VENCER 10 ONDAS', ok: (r) => r.mode === 'horda' && r.wave >= 10 },
  { id: 'horda20', n: 'VENCER 20 ONDAS', ok: (r) => r.mode === 'horda' && r.wave >= 20 },
  { id: 'diario', n: 'VENCER UM DESAFIO DO DIA', ok: (r) => r.mode === 'diario' && r.win },
  { id: 'placar', n: '200000 PONTOS', ok: (r) => r.score >= 200000 },
];

// ------------------------------------------------------------ dados salvos no aparelho
export interface Save { xp: number; medals: string[]; wins: number[]; bestWave: number; daily: { day: string; best: number }; scrap: number; parts: string[]; builds: Record<string, any> }
const KEY = 'trincheira-zero-carreira';
export function loadSave(): Save {
  const s: Save = { xp: 0, medals: [], wins: [], bestWave: 0, daily: { day: '', best: 0 }, scrap: 200, parts: [], builds: {} }; // 200 de sucata para já montar as primeiras peças
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (Number.isFinite(r.xp)) s.xp = r.xp;
    if (Number.isFinite(r.bestWave)) s.bestWave = r.bestWave;
    if (Array.isArray(r.medals)) s.medals = r.medals;
    if (Array.isArray(r.wins)) s.wins = r.wins;
    if (Number.isFinite(r.scrap)) s.scrap = r.scrap;
    if (Array.isArray(r.parts)) s.parts = r.parts;
    if (r.builds && typeof r.builds === 'object') s.builds = r.builds;
    if (r.daily && Number.isFinite(r.daily.best)) s.daily = r.daily;
  } catch (e) { /* save ilegível: começa do zero */ }
  return s;
}
export function writeSave(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* sem armazenamento */ } }
export const rankNow = () => rankOf(loadSave().xp);
/** Fecha a partida: soma experiência, confere medalhas e recordes. */
export function settle(r: Report) {
  const s = loadSave(), before = s.xp;
  const gain = r.kills * 2 + r.freed * 10 + r.wave * 15 + (r.win ? 120 : 0);
  s.xp += gain;
  if (r.win && !s.wins.includes(r.char)) s.wins.push(r.char);
  const record = r.mode === 'horda' && r.wave > s.bestWave;
  if (record) s.bestWave = r.wave;
  if (r.mode === 'diario') {
    if (s.daily.day !== dayKey()) s.daily = { day: dayKey(), best: 0 };
    s.daily.best = Math.max(s.daily.best, r.score);
  }
  const news = MEDALS.filter((m) => !s.medals.includes(m.id) && m.ok(r, s));
  s.medals.push(...news.map((m) => m.id));
  const scrap = Math.floor(r.kills / 2) + r.elites * 3 + r.freed * 3 + r.wave * 4 + (r.win ? 40 : 0);
  s.scrap += scrap; writeSave(s);
  return { save: s, before, gain, scrap, news, record };
}
