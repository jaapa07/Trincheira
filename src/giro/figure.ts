// Personagens vistos de costas (herói) e de frente (soldados), para quando a câmera gira. Mesma medida do jogo: 24×28.
type C = CanvasRenderingContext2D;
type P = [number, number];
const INK = '#17101c', D = 10;
export const FW = 32, FH = 36; // quadro com folga
const shade = (h: string, k: number) => { const n = parseInt(h.slice(1), 16), f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };
function blob(c: C, col: string, pts: P[], hi = 0.3, lo = -0.45) {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  c.beginPath(); const n = pts.length, mid = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.moveTo(...mid(pts[n - 1], pts[0])); pts.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, pts[(i + 1) % n]))); c.closePath();
  c.lineWidth = 1.1; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  const g = c.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, shade(col, hi)); g.addColorStop(0.45, col); g.addColorStop(1, shade(col, lo)); c.fillStyle = g; c.fill();
}
function limb(c: C, col: string, a: P, b: P, r: number, r2 = r) {
  const an = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2, s = Math.sin(an), k = Math.cos(an);
  c.beginPath(); c.arc(a[0], a[1], r, an, an + Math.PI, false); c.arc(b[0], b[1], r2, an + Math.PI, an + 2 * Math.PI, false); c.closePath();
  c.lineWidth = 1.1; c.strokeStyle = INK; c.stroke(); const g = c.createLinearGradient(a[0] - k * r, a[1] - s * r, a[0] + k * r, a[1] + s * r);
  const flip = k < 0; g.addColorStop(flip ? 1 : 0, shade(col, 0.28)); g.addColorStop(0.5, col); g.addColorStop(flip ? 0 : 1, shade(col, -0.45)); c.fillStyle = g; c.fill();
}
const r = (c: C, col: string, x: number, y: number, w: number, h: number, q = 0.4) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, q); c.fill(); };

/** kind: 'hero' de costas; 'soldier' e 'shield' de frente. pose: 'stand', 'run0'–'run3', 'jump'. */
export function figure(kind: 'hero' | 'soldier' | 'shield', pose: string, fire = false) {
  const cv = document.createElement('canvas'); cv.width = FW * D; cv.height = FH * D; const c = cv.getContext('2d')!; c.scale(D, D); c.translate(4, 4); // chão em y = 28
  const hero = kind === 'hero', ph = pose.startsWith('run') ? +pose[3] : -1, jump = pose === 'jump', b = ph >= 0 ? (ph % 2 ? -0.7 : 0.3) : 0;
  const pants = hero ? '#6d6238' : '#4a5160', boot = hero ? '#3a2416' : '#1e2028';
  // pernas: na corrida uma sobe enquanto a outra apoia
  const lift = [ph === 0 || jump ? 5 : ph === 1 || ph === 3 ? 1.6 : 0, ph === 2 ? 5 : ph === 1 || ph === 3 ? 1.6 : jump ? 2.6 : 0];
  [[9.4, 8.6], [14.6, 15.4]].forEach(([hx, fx], i) => {
    const u = lift[i], ky = 22.6 + b * 0.5 - u * 0.5, fy = 26 - u;
    limb(c, pants, [hx, 18.6 + b], [(hx + fx) / 2 + (i ? 0.5 : -0.5), ky], 2.3, 1.9); limb(c, pants, [(hx + fx) / 2 + (i ? 0.5 : -0.5), ky], [fx, fy - 1.4], 1.9, 1.5);
    blob(c, boot, [[fx - 2.2, fy - 2.4], [fx + 2.2, fy - 2.4], [fx + 2.6, fy + 2], [fx - 2.6, fy + 2]]); if (u > 3 && hero) r(c, '#6a5038', fx - 1.6, fy + 0.4, 3.2, 1);
  });
  c.save(); c.translate(0, b);
  if (hero) {
    // braços à frente do corpo, segurando a arma: de costas só aparecem os cotovelos
    limb(c, '#e8a27c', [6.6, 11.6], [5, 15.4], 1.9, 1.7); limb(c, '#e8a27c', [5, 15.4], [8, 16.2], 1.6, 1.3); limb(c, '#e8a27c', [17.4, 11.6], [19.4, 14.6], 1.9, 1.7);
    limb(c, '#e8a27c', [19.4, 14.6], [17.8, 11.4], 1.6, 1.3);
    // cano da arma por cima do ombro direito
    limb(c, '#4c5264', [17.6, 12.6], [16.9, 5.2], 1.3, 1); r(c, '#1a1c26', 16, 3.6, 1.9, 2.2); r(c, '#f0a030', 16.6, 8, 1.6, 1.2);
    blob(c, '#566e34', [[6.6, 8.8], [17.4, 8.8], [18.4, 13], [16.8, 19.6], [7.2, 19.6], [5.6, 13]]);
    r(c, '#33441f', 7, 17.4, 10, 1.8); r(c, '#d8a040', 11, 17.5, 2, 1.6);
    blob(c, '#8a6236', [[8, 9.6], [16, 9.6], [16.8, 13], [16, 17.2], [8, 17.2], [7.2, 13]]); r(c, '#5a3c1c', 7.9, 11.4, 8.2, 0.7); r(c, '#a87c48', 9.2, 13, 5.6, 3); r(c, '#5a3c1c', 11.6, 12.4, 0.8, 2); r(c, '#e0b050', 11.4, 13.4, 1.2, 0.9);
    limb(c, '#b06a42', [7.2, 8.7], [16.8, 8.7], 1.1); // cobertor enrolado
    blob(c, '#e8a27c', [[10.2, 6.4], [13.8, 6.4], [13.8, 9], [10.2, 9]]);
    // cabelo espetado
    const hair: P[] = [[7, 5], [5.6, 2.6], [7.2, 2.2], [5.8, -0.6], [8.2, -0.2], [8, -3], [10.4, -1.6], [11.8, -4], [13.4, -1.8], [15.8, -3.2], [15.8, -0.4], [18.2, -0.8], [16.8, 2], [18.4, 3], [17, 5], [15.6, 7.8], [14, 7], [12.6, 8.8], [11.2, 7.2], [9.6, 8.4], [8.4, 6.8]];
    c.beginPath(); hair.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.lineJoin = 'round'; c.lineWidth = 1.1; c.strokeStyle = INK; c.stroke();
    { const g = c.createLinearGradient(8, -3, 15, 8); g.addColorStop(0, '#8a5a30'); g.addColorStop(0.4, '#54341c'); g.addColorStop(1, '#2a180c'); c.fillStyle = g; c.fill(); }
    c.strokeStyle = '#2a180c'; c.lineWidth = 0.6; for (const x of [9.4, 11, 12.8, 14.4]) { c.beginPath(); c.moveTo(x, -0.6); c.quadraticCurveTo(x - 0.4, 2, x + 0.2, 3); c.stroke(); }
    blob(c, '#dc2c2c', [[6.8, 2.2], [17.2, 2.2], [17.2, 4.8], [6.8, 4.8]]);
    const w = ph >= 0 ? (ph % 2 ? 1.4 : -0.6) : 0; limb(c, '#dc2c2c', [12, 3.8], [9.6 - w, 8.6], 0.9, 0.5); limb(c, '#c02020', [12.4, 3.8], [14 + w, 9.6], 0.9, 0.5); blob(c, '#ff4a40', [[11, 2.6], [13.4, 2.6], [13.4, 5], [11, 5]]);
  } else {
    const arm = '#7c8698', dark = '#3a4150';
    limb(c, dark, [6.4, 11.4], [5.4, 15.4], 2, 1.7); limb(c, dark, [17.6, 11.4], [18.6, 15.4], 2, 1.7);
    blob(c, arm, [[6.4, 8.8], [17.6, 8.8], [18.6, 13], [16.8, 19.4], [7.2, 19.4], [5.4, 13]]); r(c, dark, 8.4, 12.6, 7.2, 0.7); r(c, dark, 8.8, 15, 6.4, 0.7); r(c, '#2a2f3b', 7, 17.6, 10, 1.7); for (const x of [7.6, 10.6, 13.8]) r(c, '#5c6474', x, 17.2, 2.2, 2.2);
    blob(c, '#9aa4b6', [[4, 8.4], [8, 8.6], [8.4, 11.6], [4.2, 12.2]]); blob(c, '#8a94a8', [[16, 8.6], [20, 8.4], [19.8, 12.2], [15.6, 11.6]]);
    blob(c, '#8c96aa', [[7.4, 0], [12, -2.4], [16.6, 0], [17.4, 5], [15, 8.8], [9, 8.8], [6.6, 5]], 0.5); r(c, '#141820', 8, 2.6, 8, 2.8, 1.2); r(c, '#38d8ff', 8.8, 3.2, 6.4, 1.4, 0.7); r(c, '#d8faff', 9.4, 3.4, 2, 0.6, 0.3); r(c, dark, 10.4, 6.2, 3.2, 1.8, 0.6); r(c, '#aab4c6', 11.5, -2.2, 1, 3.8);
    // fuzil apontado para a câmera
    limb(c, dark, [5.4, 15.4], [10, 14], 1.6, 1.3); limb(c, dark, [18.6, 15.4], [14, 14.2], 1.6, 1.3); blob(c, '#343a48', [[9.4, 11.4], [14.6, 11.4], [14.8, 16], [9.2, 16]]); c.fillStyle = '#6c7486'; c.beginPath(); c.arc(12, 13.4, 1.8, 0, 7); c.fill(); c.fillStyle = '#0a0b10'; c.beginPath(); c.arc(12, 13.4, 1.05, 0, 7); c.fill();
    if (fire) { const g = c.createRadialGradient(12, 13.4, 0, 12, 13.4, 7); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.35, '#ffc040'); g.addColorStop(1, 'rgba(255,90,10,0)'); c.fillStyle = g; c.fillRect(4, 5, 16, 17); }
    if (kind === 'shield') { blob(c, '#5b6a86', [[4.4, 7], [19.6, 7], [20.4, 16], [18.4, 26.4], [5.6, 26.4], [3.6, 16]], 0.45); r(c, '#2a3346', 6.4, 9.6, 11.2, 2.4, 0.6); r(c, '#48d0ff', 7, 10.2, 10, 1.2, 0.5); blob(c, '#d8b040', [[10, 15], [14, 15], [14.4, 19], [12, 21.6], [9.6, 19]]); for (const [x, y] of [[6.6, 14], [17.4, 14], [7.4, 23], [16.6, 23]] as P[]) { c.fillStyle = '#c4cede'; c.beginPath(); c.arc(x, y, 0.7, 0, 7); c.fill(); } }
  }
  c.restore(); return cv;
}
/** Escudo de perfil, para a visão lateral. */
export function shieldSide() {
  const cv = document.createElement('canvas'); cv.width = 80; cv.height = 220; const c = cv.getContext('2d')!; c.scale(10, 10);
  blob(c, '#6d7e9c', [[2.4, 0.6], [5.8, 1.4], [6.6, 11], [5.6, 20.6], [2.4, 21.2], [3.6, 11]], 0.5); r(c, '#48d0ff', 4.6, 4, 1.4, 2.6); r(c, '#2a3346', 1.6, 9, 2.4, 3.4, 0.6); return cv;
}
