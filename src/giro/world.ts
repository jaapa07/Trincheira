import * as THREE from 'three';
import Phaser from 'phaser';
import { W, H } from '../config';
import { R } from '../gfx/hd';
import { kitHero, layerImg } from '../gfx/kit';
import { ARMPOSE, POSES } from '../gfx/human';
import { HELD_H, HELD_W, GX, GY } from '../gfx/guns';
import { FH, figure, FW, shieldSide } from './figure';

export const LANE = 27, LEN = 1500;
export const laneZ = (l: number) => (l - 1) * LANE;
export interface Tex { t: THREE.Texture; w: number; h: number; foot: number }
const canvas = (w: number, h: number) => { const v = document.createElement('canvas'); v.width = w; v.height = h; return v; };
const toTex = (cv: HTMLCanvasElement | HTMLImageElement) => { const t = new THREE.Texture(cv as any); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.anisotropy = 4; return t; };
const smooth = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** Cenário 3D e câmera do modo Giro. O canvas do three fica atrás do canvas do Phaser, que desenha só o painel. */
export class World {
  gl: THREE.WebGLRenderer; scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, W / H, 1, 4000);
  yaw = 0; face = 0; near: THREE.Mesh[] = []; pano!: THREE.Mesh; strips: THREE.Mesh[] = []; solids: THREE.Mesh[] = []; cache: Record<string, Tex> = {}; boards = new Set<THREE.Mesh>(); shakeT = 0; box = '';
  constructor(public ph: Phaser.Scene) {
    this.gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const el = this.gl.domElement; Object.assign(el.style, { position: 'fixed', zIndex: '0', imageRendering: 'auto', pointerEvents: 'none' }); el.id = 'giro3d';
    ph.game.canvas.style.position = 'relative'; ph.game.canvas.style.zIndex = '1'; ph.game.canvas.parentElement!.prepend(el);
    this.scene.background = new THREE.Color(0x2f7fdc); this.scene.fog = new THREE.Fog(0x7fb0d8, 520, 1500);
    this.build();
  }
  // ------------------------------------------------------------ texturas
  /** Copia um quadro do Phaser (kit) para uma textura do three. */
  frame(key: string, name: string): Tex {
    return (this.cache[key + '/' + name] ??= (() => {
      const f = this.ph.textures.getFrame(key, name) as any, kw = f.kitW ?? f.cutWidth, kh = f.kitH ?? f.cutHeight, cv = canvas(kw, kh);
      cv.getContext('2d')!.drawImage(f.source.image, f.cutX, f.cutY, kw, kh, 0, 0, kw, kh); return { t: toTex(cv), w: f.cutWidth, h: f.cutHeight, foot: f.cutHeight + f.y - f.height };
    })());
  }
  /** Herói de lado, já com a metralhadora na mão. */
  heroSide(legs: string): Tex {
    return (this.cache['hero/' + legs] ??= (() => {
      const f = this.ph.textures.getFrame(kitHero(this.ph, 0), legs + '_fwd') as any, g = this.ph.textures.getFrame('guns', 'M') as any, k = f.kitW / f.cutWidth, cv = canvas(f.kitW + 24, f.kitH), c = cv.getContext('2d')!;
      c.drawImage(f.source.image, f.cutX, f.cutY, f.kitW, f.kitH, 12, 0, f.kitW, f.kitH); const [x, y, a] = ARMPOSE.fwd.gun!;
      c.translate(12 + (x - f.x) * k, (y + (POSES[legs]?.bob ?? 0) - f.y) * k); c.rotate(a * Math.PI / 180); c.scale(k, k); c.translate(-GX * 24 / HELD_W, -GY * 14 / HELD_H); c.drawImage(g.source.image, g.cutX, g.cutY, g.kitW, g.kitH, g.x, g.y, g.cutWidth, g.cutHeight);
      return { t: toTex(cv), w: cv.width / k, h: f.cutHeight, foot: f.cutHeight + f.y - f.height };
    })());
  }
  fig(kind: 'hero' | 'soldier' | 'shield', pose: string, fire = false): Tex { return (this.cache[`f/${kind}/${pose}/${fire}`] ??= { t: toTex(figure(kind, pose, fire)), w: FW, h: FH, foot: 4 }); }
  shield(): Tex { return (this.cache.shield ??= { t: toTex(shieldSide()), w: 8, h: 22, foot: 0 }); }

  // ------------------------------------------------------------ peças do cenário
  board(tex: Tex, x: number, y: number, z: number, scale = 1, o: any = {}) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: o.add ? 0 : 0.35, depthWrite: !o.add, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide, fog: !o.add }));
    m.userData = { s: scale, flip: 1 }; this.scene.add(m); this.boards.add(m); this.put(m, tex, x, y, z); return m;
  }
  put(m: THREE.Mesh, tex: Tex, x: number, y: number, z: number, flip = 1) {
    const mt = m.material as THREE.MeshBasicMaterial, s = m.userData.s; if (mt.map !== tex.t) { const had = !!mt.map; mt.map = tex.t; if (!had) mt.needsUpdate = true; }
    m.scale.set(tex.w * s * flip, tex.h * s, 1); m.position.set(x, y + (tex.h / 2 - tex.foot) * s, z);
  }
  drop(m?: THREE.Object3D | null) { if (!m) return; this.scene.remove(m); this.boards.delete(m as THREE.Mesh); const q = m as THREE.Mesh; q.geometry?.dispose(); (Array.isArray(q.material) ? q.material : [q.material]).forEach((a) => a?.dispose()); }
  block(x: number, lane: number, w: number, h: number, kind = 'wall') {
    const src = layerImg('ground')!, make = (len: number, tall: number) => {
      const cv = canvas(Math.round(len * 8), Math.round(tall * 8)), c = cv.getContext('2d')!; const row = 18, sw = len * 3.4; c.imageSmoothingQuality = 'high'; // pedras em fileiras, sem esticar
      for (let y = 0, n = 0; y < tall; y += row, n++) for (let u = 0; u < len; u += 60) c.drawImage(src, (90 + x * 1.7 + n * 211 + u * 3) % (1020 - Math.min(sw, 204)), 40, Math.min(sw, 204), 61, u * 8, y * 8, Math.min(len, 60) * 8, row * 8);
      if (kind === 'wall') { const g = c.createLinearGradient(0, 0, 0, cv.height); g.addColorStop(0, '#8b95ab'); g.addColorStop(1, '#39404f'); for (const y of [0.03, 0.47, 0.88]) { c.fillStyle = g; c.fillRect(0, y * cv.height, cv.width, cv.height * 0.1); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(0, y * cv.height, cv.width, 3); c.fillStyle = '#1a1e28'; for (let q = 14; q < cv.width; q += 34) { c.beginPath(); c.arc(q, (y + 0.05) * cv.height, 4, 0, 7); c.fill(); } }
        c.fillStyle = '#e8b020'; const y0 = cv.height * 0.18; for (let q = -20; q < cv.width; q += 36) { c.beginPath(); c.moveTo(q, y0 + 22); c.lineTo(q + 18, y0); c.lineTo(q + 34, y0); c.lineTo(q + 16, y0 + 22); c.fill(); } }
      return toTex(cv);
    };
    const side = new THREE.MeshBasicMaterial({ map: make(w, h), color: 0xb8b8c4 }), front = new THREE.MeshBasicMaterial({ map: make(LANE - 3, h) }), top = new THREE.MeshBasicMaterial({ color: kind === 'wall' ? 0xa4aec2 : 0x86a83a });
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, LANE - 3), [front, front, top, top, side, side]); m.position.set(x, h / 2, laneZ(lane)); this.scene.add(m); this.solids.push(m); return m;
  }
  shadow(size = 9) {
    this.cache.sh ??= (() => { const v = canvas(64, 64), c = v.getContext('2d')!, g = c.createRadialGradient(32, 32, 4, 32, 32, 32); g.addColorStop(0, 'rgba(10,8,24,.62)'); g.addColorStop(1, 'rgba(10,8,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return { t: toTex(v), w: 1, h: 1, foot: 0 }; })();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 2, size * 1.5), new THREE.MeshBasicMaterial({ map: this.cache.sh.t, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.35; this.scene.add(m); return m;
  }
  /** Faixa vermelha no chão: por onde o ataque do chefe vai passar. */
  strip(lane: number, x0: number, x1: number) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, LANE - 3), new THREE.MeshBasicMaterial({ color: 0xff2a18, transparent: true, opacity: 0.5, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.6, laneZ(lane)); this.scene.add(m); return m;
  }
  private build() {
    // chão: grama com três trilhas de terra
    const g = canvas(1024, 1024), c = g.getContext('2d')!; c.fillStyle = '#4f7a2a'; c.fillRect(0, 0, 1024, 1024);
    const rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    const blades = (n: number, y0: number, y1: number) => { for (let i = 0; i < n; i++) { const x = rnd() * 1024, y = y0 + rnd() * (y1 - y0), l = 6 + rnd() * 16; c.strokeStyle = ['#3a6420', '#6b9a34', '#86b23c', '#2f541c', '#a2c84a'][Math.floor(rnd() * 5)]; c.lineWidth = 1.5 + rnd() * 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd() * 8 - 4, y - l); c.stroke(); } };
    blades(5200, 0, 1024); const px = 1024 / 128; // 128 unidades de largura
    for (const l of [0, 1, 2]) {
      const y = 512 + laneZ(l) * px, h = (LANE - 7) * px / 2, gr = c.createLinearGradient(0, y - h, 0, y + h); gr.addColorStop(0, 'rgba(122,84,48,0)'); gr.addColorStop(0.18, '#8a6238'); gr.addColorStop(0.5, '#a47a48'); gr.addColorStop(0.82, '#8a6238'); gr.addColorStop(1, 'rgba(122,84,48,0)'); c.fillStyle = gr; c.fillRect(0, y - h, 1024, 2 * h);
      for (let i = 0; i < 260; i++) { const x = rnd() * 1024, q = y + (rnd() - 0.5) * h * 1.7; c.fillStyle = ['#6e4c2a', '#b88e5c', '#7c5a34', '#caa472'][Math.floor(rnd() * 4)]; c.beginPath(); c.ellipse(x, q, 2 + rnd() * 7, 1 + rnd() * 3, 0, 0, 7); c.fill(); }
      blades(200, y - h, y - h + 14); blades(200, y + h - 8, y + h + 10);
    }
    const gt = toTex(g); gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set((LEN + 1400) / 128, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(LEN + 1400, 128), new THREE.MeshBasicMaterial({ map: gt })); road.rotation.x = -Math.PI / 2; road.position.set(LEN / 2, 0, 0); this.scene.add(road);
    const gs = canvas(256, 256); gs.getContext('2d')!.drawImage(g, 0, 0, 1024, 150, 0, 0, 256, 256); const st = toTex(gs); st.wrapS = st.wrapT = THREE.MirroredRepeatWrapping; st.repeat.set(60, 28);
    const land = new THREE.Mesh(new THREE.PlaneGeometry(4600, 2200), new THREE.MeshBasicMaterial({ map: st, color: 0xb8c8a8 })); land.rotation.x = -Math.PI / 2; land.position.set(LEN / 2, -0.4, 0); this.scene.add(land);
    // panorama em volta de tudo: gira junto com a câmera de verdade
    const pt = toTex(layerImg('far')!); pt.wrapS = THREE.MirroredRepeatWrapping; pt.repeat.set(-2, 1); pt.offset.set(0.35, 0);
    this.pano = new THREE.Mesh(new THREE.CylinderGeometry(1050, 1050, 620, 64, 1, true), new THREE.MeshBasicMaterial({ map: pt, side: THREE.BackSide, fog: false, depthWrite: false })); this.pano.position.y = 250; this.pano.renderOrder = -10; this.scene.add(this.pano);
    // árvores recortadas da faixa do kit
    const img = layerImg('mid')!, cut = ([a, b]: number[]): Tex => { const v = canvas(b - a, 512); v.getContext('2d')!.drawImage(img, a, 0, b - a, 512, 0, 0, b - a, 512); return { t: toTex(v), w: (b - a) / 4, h: 128, foot: 2 }; };
    const trees = [[10, 312], [355, 548], [712, 920], [946, 1216], [1410, 1576], [1604, 1922]].map(cut);
    for (let i = 0; i < 74; i++) {
      const far = rnd(), z = i % 2 ? -(84 + far * 230) : 84 + far * 230, x = -260 + (i / 74) * (LEN + 900) + rnd() * 40;
      const m = this.board(trees[Math.floor(rnd() * 6)], x, 0, z, 0.85 + rnd() * 0.5); if (z > 0) this.near.push(m); (m.material as THREE.MeshBasicMaterial).color.setScalar(1 - far * 0.25);
    }
    for (const l of [0, 1, 2]) { const m = this.strip(l, -200, LEN + 300), mt = m.material as THREE.MeshBasicMaterial; mt.color.set(0xffe060); mt.opacity = 0; m.position.y = 0.5; this.strips.push(m); }
  }

  // ------------------------------------------------------------ câmera
  /** yaw 0 = de lado (lente longa, quase 2D); 1 = atrás do soldado. */
  view(x: number, y: number, z: number, dir: number, dt: number) {
    const k = smooth(this.yaw), a = (1 - k) * Math.PI / 2, dist = mix(480, 104, k) + Math.sin(k * Math.PI) * 60;
    this.face += (dir - this.face) * Math.min(1, dt / 350);
    const tx = x + mix(34 * this.face, 60, k), tz = mix(0, z * 0.75, k), ty = mix(64, 28, k), p = this.cam;
    p.fov = mix(24, 56, k); p.position.set(tx - Math.cos(a) * dist * (1 + k * 0.35), mix(58, 84 + y * 0.35, k), tz + Math.sin(a) * dist);
    if (this.shakeT > 0) { this.shakeT -= dt; p.position.y += (Math.random() - 0.5) * 3; p.position.x += (Math.random() - 0.5) * 3; }
    p.lookAt(tx, ty, tz); p.updateProjectionMatrix(); this.pano.position.x = p.position.x; this.pano.position.z = p.position.z;
    const ry = Math.PI / 2 * -k; for (const m of this.boards) m.rotation.y = ry;
    // o muro que ficou entre a câmera e o soldado some, para não tampar a visão
    for (const m of this.solids) m.visible = k < 0.6 || m.position.x > x - 6;
    for (const m of this.near) { m.visible = k > 0.25; (m.material as THREE.MeshBasicMaterial).opacity = Math.min(1, (k - 0.25) * 2.5); }
  }
  draw() {
    const r = this.ph.game.canvas.getBoundingClientRect(), key = [r.left, r.top, r.width, r.height, R].map(Math.round).join();
    if (key !== this.box) { this.box = key; this.gl.setPixelRatio(1); this.gl.setSize(W * R, H * R, false); Object.assign(this.gl.domElement.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' }); }
    this.gl.render(this.scene, this.cam);
  }
  dispose() {
    this.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); if (m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((q: any) => { q.map?.dispose(); q.dispose(); }); });
    Object.values(this.cache).forEach((q) => q.t.dispose()); this.gl.dispose(); this.gl.forceContextLoss(); this.gl.domElement.remove();
  }
}
