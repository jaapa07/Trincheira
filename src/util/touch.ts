/**
 * Controles de toque para celular: analógico flutuante à esquerda,
 * botões TIRO / PULO / GRANADA à direita e FICHA / START / pausa / tela cheia.
 * Vive em HTML por cima do canvas, então não depende do zoom do jogo.
 * O estado fica em `touch` e é somado ao teclado/gamepad em Inp.read().
 */
export const touch = {
  left: false, right: false, up: false, down: false,
  jump: false, fire: false, bomb: false, swap: false, fury: false, start: false, coin: false, pause: false,
};
type Key = keyof typeof touch;

export const isTouchDevice = () =>
  typeof window !== 'undefined' &&
  ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.matchMedia?.('(pointer: coarse)').matches);

let built = false;
const buzz = () => { try { navigator.vibrate?.(8); } catch { /* sem vibração */ } };

const FULL_ICON = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#fff" stroke-width="2"><path d="M1 5V1h4M9 1h4v4M13 9v4H9M5 13H1V9"/></svg>';

/** Posiciona FICHA/START/pausa/tela cheia fora da área do jogo sempre que possível. */
function layoutPills(root: HTMLElement) {
  const c = document.querySelector('#game canvas') as HTMLCanvasElement | null;
  if (!c) return;
  const r = c.getBoundingClientRect();
  const put = (sel: string, o: Record<string, string>) => {
    const el = root.querySelector(sel) as HTMLElement;
    el.style.left = el.style.right = el.style.top = el.style.bottom = '';
    Object.assign(el.style, o);
  };
  if (window.innerHeight > window.innerWidth) {
    // retrato: uma fileira logo abaixo da tela do jogo
    const top = r.bottom + 12 + 'px';
    put('.p-full', { left: '10px', top });
    put('.p-coin', { left: 'calc(50% - 96px)', top });
    put('.p-start', { left: 'calc(50% + 14px)', top });
    put('.p-pause', { right: '10px', top });
  } else {
    // paisagem: colunas nas margens laterais
    put('.p-full', { left: '10px', top: '10px' });
    put('.p-coin', { left: '10px', top: '52px' });
    put('.p-pause', { right: '10px', top: '10px' });
    put('.p-start', { right: '10px', top: '52px' });
  }
}

const CSS = `
#tc { position: fixed; inset: 0; pointer-events: none; z-index: 10; font-family: monospace; color: #fff;
  -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; touch-action: none; }
#tc .zone { position: absolute; pointer-events: auto; touch-action: none; }
#tc .stickzone { left: 0; bottom: 0; width: 46%; height: 62%; }
#tc .btnzone { right: 0; bottom: 0; width: 46%; height: 62%; }
#tc .base, #tc .knob { position: absolute; border-radius: 50%; transform: translate(-50%, -50%); pointer-events: none; }
#tc .base { width: 112px; height: 112px; border: 2px solid rgba(255,255,255,.35); background: rgba(0,0,0,.22); }
#tc .knob { width: 50px; height: 50px; background: rgba(255,255,255,.45); border: 2px solid rgba(255,255,255,.7); }
#tc .idle { opacity: .45; }
#tc .btn { position: absolute; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  font-weight: bold; font-size: 13px; letter-spacing: 1px; border: 2px solid rgba(255,255,255,.55);
  text-shadow: 0 1px 0 #000; pointer-events: none; transition: transform .05s; }
#tc .btn.on { transform: scale(.9); filter: brightness(1.5); }
#tc .fire { width: 80px; height: 80px; right: 22px; bottom: 26px; background: rgba(210,60,40,.55); }
#tc .jump { width: 68px; height: 68px; right: 112px; bottom: 16px; background: rgba(50,130,220,.55); }
#tc .bomb { width: 58px; height: 58px; right: 46px; bottom: 118px; background: rgba(230,170,40,.55); font-size: 11px; }
#tc .swap { width: 54px; height: 54px; right: 118px; bottom: 98px; background: rgba(130,80,210,.55); font-size: 11px; }
#tc .fury { width: 52px; height: 52px; right: 112px; bottom: 160px; background: rgba(70,60,70,.5); font-size: 10px; opacity: .5; }
#tc .fury.ready { background: rgba(255,90,20,.85); opacity: 1; box-shadow: 0 0 14px #ff7a20; }
#tc .pill { position: absolute; pointer-events: auto; touch-action: none; padding: 7px 12px; border-radius: 14px;
  background: rgba(0,0,0,.45); border: 1px solid rgba(255,255,255,.4); font-size: 11px; font-weight: bold; letter-spacing: 1px; }
#tc .pill.on { background: rgba(255,255,255,.35); }
#tc .pill { min-width: 34px; text-align: center; box-sizing: border-box; }
#tc .p-full svg { display: block; margin: 0 auto; }
@media (orientation: portrait) {
  #tc .stickzone, #tc .btnzone { height: 46%; }
}
body.touch #game { align-items: center; }
@media (orientation: portrait) { body.touch #game { align-items: flex-start; padding-top: 8px; box-sizing: border-box; } }
`;

export function initTouch() {
  if (built || !isTouchDevice()) return;
  built = true;
  document.body.classList.add('touch');
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.id = 'tc';
  root.innerHTML = `
    <div class="zone stickzone"><div class="base idle"></div><div class="knob idle"></div></div>
    <div class="zone btnzone">
      <div class="btn fire" data-k="fire">TIRO</div>
      <div class="btn jump" data-k="jump">PULO</div>
      <div class="btn bomb" data-k="bomb">GRAN</div>
      <div class="btn swap" data-k="swap">ARMA</div>
      <div class="btn fury" data-k="fury">FURIA</div>
    </div>
    <div class="pill p-coin" data-k="coin">FICHA</div>
    <div class="pill p-start" data-k="start">START</div>
    <div class="pill p-pause" data-k="pause">II</div>
    <div class="pill p-full">${FULL_ICON}</div>`;
  document.body.appendChild(root);
  root.addEventListener('contextmenu', (e) => e.preventDefault());
  const relayout = () => requestAnimationFrame(() => layoutPills(root));
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', () => setTimeout(relayout, 250));
  const wait = setInterval(() => { if (document.querySelector('#game canvas')) { clearInterval(wait); relayout(); setTimeout(relayout, 300); } }, 50);

  // ---------------------------------------------------------------- analógico flutuante
  const zone = root.querySelector('.stickzone') as HTMLDivElement;
  const base = zone.querySelector('.base') as HTMLDivElement;
  const knob = zone.querySelector('.knob') as HTMLDivElement;
  let sid: number | null = null, ox = 0, oy = 0;
  const place = (el: HTMLElement, x: number, y: number) => { el.style.left = x + 'px'; el.style.top = y + 'px'; };
  const rest = () => {
    const r = zone.getBoundingClientRect();
    const x = Math.min(110, r.width / 2), y = r.height - 90;
    place(base, x, y); place(knob, x, y);
    base.classList.add('idle'); knob.classList.add('idle');
  };
  const setDir = (dx: number, dy: number) => {
    const dead = 14, ax = Math.abs(dx), ay = Math.abs(dy);
    touch.left = dx < -dead && ax > ay * 0.45;
    touch.right = dx > dead && ax > ay * 0.45;
    touch.up = dy < -dead && ay > ax * 0.45;
    touch.down = dy > dead && ay > ax * 0.45;
  };
  const local = (e: PointerEvent) => { const r = zone.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  zone.addEventListener('pointerdown', (e) => {
    if (sid !== null) return;
    sid = e.pointerId; zone.setPointerCapture(e.pointerId);
    [ox, oy] = local(e);
    place(base, ox, oy); place(knob, ox, oy);
    base.classList.remove('idle'); knob.classList.remove('idle');
    e.preventDefault();
  });
  zone.addEventListener('pointermove', (e) => {
    if (e.pointerId !== sid) return;
    const [x, y] = local(e);
    let dx = x - ox, dy = y - oy;
    const d = Math.hypot(dx, dy), max = 46;
    if (d > max + 24) { // a base acompanha o dedo quando ele vai longe
      ox = x - (dx / d) * (max + 24); oy = y - (dy / d) * (max + 24);
      dx = x - ox; dy = y - oy; place(base, ox, oy);
    }
    const k = Math.min(1, max / Math.max(1, Math.hypot(dx, dy)));
    place(knob, ox + dx * k, oy + dy * k);
    setDir(dx, dy);
    e.preventDefault();
  });
  const endStick = (e: PointerEvent) => {
    if (e.pointerId !== sid) return;
    sid = null; setDir(0, 0); rest();
  };
  zone.addEventListener('pointerup', endStick);
  zone.addEventListener('pointercancel', endStick);
  rest();
  window.addEventListener('resize', () => { if (sid === null) rest(); });

  // ---------------------------------------------------------------- botões (dá para deslizar o dedo entre eles)
  const bz = root.querySelector('.btnzone') as HTMLDivElement;
  const btns = Array.from(bz.querySelectorAll('.btn')) as HTMLDivElement[];
  const held = new Map<number, Key | null>();
  const hit = (x: number, y: number): Key | null => {
    let best: Key | null = null, bd = Infinity;
    for (const b of btns) {
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (d < r.width / 2 + 16 && d < bd) { bd = d; best = b.dataset.k as Key; }
    }
    return best;
  };
  const sync = () => {
    const on = new Set(held.values());
    for (const b of btns) {
      const k = b.dataset.k as Key;
      const v = on.has(k);
      if (v && !touch[k]) buzz();
      touch[k] = v;
      b.classList.toggle('on', v);
    }
  };
  bz.addEventListener('pointerdown', (e) => { bz.setPointerCapture(e.pointerId); held.set(e.pointerId, hit(e.clientX, e.clientY)); sync(); e.preventDefault(); });
  bz.addEventListener('pointermove', (e) => { if (held.has(e.pointerId)) { held.set(e.pointerId, hit(e.clientX, e.clientY)); sync(); } });
  const endBtn = (e: PointerEvent) => { held.delete(e.pointerId); sync(); };
  bz.addEventListener('pointerup', endBtn);
  bz.addEventListener('pointercancel', endBtn);

  // ---------------------------------------------------------------- FICHA / START / pausa
  root.querySelectorAll<HTMLDivElement>('.pill[data-k]').forEach((p) => {
    const k = p.dataset.k as Key;
    const down = (e: PointerEvent) => { touch[k] = true; p.classList.add('on'); buzz(); e.preventDefault(); };
    // segura o "apertado" por um instante para o jogo ver o toque mesmo se for muito rápido
    const up = () => setTimeout(() => { touch[k] = false; p.classList.remove('on'); }, 70);
    p.addEventListener('pointerdown', down);
    p.addEventListener('pointerup', up);
    p.addEventListener('pointercancel', up);
    p.addEventListener('pointerleave', up);
  });

  // ---------------------------------------------------------------- tela cheia (+ tenta travar em paisagem)
  const full = root.querySelector('.p-full') as HTMLDivElement;
  full.addEventListener('pointerdown', async (e) => {
    e.preventDefault();
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else {
        await document.documentElement.requestFullscreen();
        await (screen.orientation as any)?.lock?.('landscape');
      }
    } catch { /* o navegador ou o iframe pode não permitir */ }
  });
  document.addEventListener('fullscreenchange', () => setTimeout(() => layoutPills(root), 100));
  if (!document.fullscreenEnabled) full.style.display = 'none';
}

/** Nome do botão de confirmar para os textos de ajuda ("ENTER" no teclado, "START" no toque). */
export const okKey = () => (isTouchDevice() ? 'START' : 'ENTER');
