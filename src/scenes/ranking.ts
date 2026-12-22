export interface Rank { name: string; score: number; }
const BASE = 'trincheira-zero-ranking';
let KEY = BASE;
/** Cada modo tem a própria tabela. */
export function useBoard(mode?: string) { KEY = BASE + (mode && mode !== 'campanha' ? '-' + mode : ''); }
export function loadRanking(): Rank[] {
  try { const r = JSON.parse(localStorage.getItem(KEY) || '[]'); if (Array.isArray(r)) return r; } catch (e) { /* vazio */ }
  return [];
}
export function saveRanking(r: Rank[]) {
  try { localStorage.setItem(KEY, JSON.stringify(r.slice(0, 10))); } catch (e) { /* sem storage */ }
}
export function qualifies(score: number) {
  const r = loadRanking();
  return score > 0 && (r.length < 10 || score > r[r.length - 1].score);
}
