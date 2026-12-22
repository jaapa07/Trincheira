import * as THREE from 'three';
import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { kitOn } from '../gfx/kit';
import { Inp } from '../util/input';
import { isTouchDevice, okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';
import { LANE, laneZ, World } from './world';

type Kind = 'soldier' | 'shield' | 'gen' | 'hostage';
interface Foe { kind: Kind; x: number; lane: number; hp: number; face: number; next: number; m: THREE.Mesh; sh: THREE.Mesh; aux?: THREE.Mesh; hit: number; turnAt: number; fireT: number; dead: number }
interface Shot { x: number; px: number; y: number; z: number; vx: number; mine: boolean; big: boolean; m: THREE.Mesh; life: number }
const WALLS: [number, number][] = [[330, 1], [560, 0], [560, 1], [660, 1], [660, 2], [760, 0], [760, 1], [1010, 1]];
const FOES: [Kind, number, number][] = [['soldier', 220, 1], ['shield', 430, 1], ['soldier', 610, 2], ['soldier', 712, 0], ['hostage', 700, 2], ['soldier', 850, 2], ['shield', 930, 1], ['hostage', 1050, 1], ['gen', 1290, 0], ['gen', 1290, 1], ['gen', 1290, 2]];
const BOSS = 1370, ARENA = 1130, MAXHP = 5;

/** Trecho de teste: o mesmo campo visto de lado (2D) ou por trás (3D), trocando no meio da ação. */
export class Giro extends Phaser.Scene {
  w!: World; inp!: Inp; g!: Phaser.GameObjects.Graphics; tx: any = {}; t = 0; p: any; hero!: THREE.Mesh; hsh!: THREE.Mesh; to = 0; en = 3; foes: Foe[] = []; shots: Shot[] = []; fx: any[] = []; walls: { x: number; lane: number }[] = [];
  boss: any; bar: any[] = []; nextBar = 0; best = 0; done = 0; msgT = 0; saved = 0; turns = 0; deaths = 0; said = new Set<string>(); btn: HTMLElement | null = null; cp = 30; failed = false;
  constructor() { super('Giro'); }
  create() {
    hdCam(this); this.inp = new Inp(this); this.inp.read(); this.failed = false;
    Object.assign(this, { t: 0, to: 0, en: 3, foes: [], shots: [], fx: [], bar: [], nextBar: 0, done: 0, msgT: 0, saved: 0, turns: 0, deaths: 0, said: new Set(), cp: 30, tx: {}, walls: [] });
    if (!kitOn()) { this.failed = true; T(this, W / 2, 100, 'ESTE TESTE PRECISA DE WEBGL', 0xffffff).setOrigin(0.5); return; }
    const w = this.w = new World(this); music.play('mission');
    this.p = { x: 30, y: 0, lane: 1, z: 0, vy: 0, face: 1, hp: MAXHP, inv: 0, shot: 0, run: 0, moving: false };
    this.hero = w.board(w.heroSide('stand'), 30, 0, 0); this.hsh = w.shadow();
    for (const [x, l] of WALLS) { w.block(x, l, 22, 74); this.walls.push({ x, lane: l }); }
    for (const [k, x, l] of FOES) this.addFoe(k, x, l);
    this.boss = { hp: 45, max: 45, m: w.board(w.frame('cabin', 'open'), BOSS, 0, 0, 2.7), next: 0, warn: [] as any[], hit: 0, dead: 0, open: false }; w.boards.add(this.boss.m);
    this.boss.aura = w.board(w.frame('glow', '__BASE'), BOSS, 0, 0, 5, { add: true }); (this.boss.aura.material as any).color.set(0x40b0ff);
    this.g = this.add.graphics();
    this.tx.msg = T(this, W / 2, 58, '', 0xffe040).setOrigin(0.5); this.tx.msg2 = T(this, W / 2, 70, '', 0xffffff).setOrigin(0.5);
    T(this, 6, 5, 'VIDA', 0xffffff); T(this, 6, 17, 'GIRO', 0x80e0ff); this.tx.ready = T(this, 68, 17, '', 0x80e0ff); this.tx.goal = T(this, W - 6, 5, '', 0xffffff).setOrigin(1, 0); this.tx.boss = T(this, W / 2, 26, 'DRAGA', 0xff8060).setOrigin(0.5).setVisible(false);
    this.tx.view = T(this, W - 6, 17, '', 0xc0c0d8).setOrigin(1, 0);
    T(this, W / 2, H - 6, isTouchDevice() ? 'II = SAIR' : 'F = GIRAR   X = TIRO   Z = PULO   P = SAIR', 0xe0e0f0).setOrigin(0.5);
    this.btn = document.querySelector('#tc .fury'); if (this.btn) { this.btn.textContent = 'GIRAR'; this.btn.classList.add('ready'); }
    this.say('CAMPO GIRATORIO', 'TRECHO DE TESTE: ANDE E ATIRE', 3200);
    this.events.once('shutdown', () => { if (this.btn) { this.btn.textContent = 'FURIA'; this.btn.classList.remove('ready'); } this.w?.dispose(); });
  }
  say(a: string, b = '', ms = 3000) { this.tx.msg.setText(a); this.tx.msg2.setText(b); this.msgT = this.t + ms; }
  once(id: string, a: string, b = '', ms = 3600) { if (this.said.has(id)) return; this.said.add(id); this.say(a, b, ms); }
  addFoe(kind: Kind, x: number, lane: number) {
    const w = this.w, m = kind === 'gen' ? w.board(w.frame('barrel', 'blue'), x, 0, laneZ(lane), 1.7) : w.board(w.fig('soldier', 'stand'), x, 0, laneZ(lane));
    const aux = kind === 'shield' ? w.board(w.shield(), x, 0, laneZ(lane)) : kind === 'gen' ? w.board(w.frame('glow', '__BASE'), x, 0, laneZ(lane), 1, { add: true }) : undefined;
    if (kind === 'gen') (aux!.material as any).color.set(0x40b0ff);
    const sh = w.shadow(kind === 'gen' ? 12 : 9); sh.position.x = x; sh.position.z = laneZ(lane);
    this.foes.push({ kind, x, lane, hp: { soldier: 3, shield: 3, gen: 7, hostage: 1 }[kind], face: -1, next: 0, m, sh, aux, hit: 0, turnAt: 0, fireT: 0, dead: 0 });
  }
  boom(x: number, y: number, z: number, s = 1) { this.fx.push({ m: this.w.board(this.w.frame('boom', 'b0'), x, y - 20 * s, z, s, { add: false }), x, y: y - 20 * s, z, t: 0 }); }
  spark(x: number, y: number, z: number, vx = 0) { for (let i = 0; i < 4; i++) { const m = this.w.board(this.w.frame('spark', 'k' + (i % 2)), x, y, z, 0.7, { add: true }); this.fx.push({ m, x, y, z, t: 0, vx: (Math.random() - 0.5) * 90 + vx, vy: 40 + Math.random() * 70, vz: (Math.random() - 0.5) * 60 }); } }
  fire(x: number, y: number, z: number, vx: number, mine: boolean, big = false) {
    const m = this.w.board(big ? this.w.frame('rocket', '__BASE') : mine ? this.w.frame('bullet', '__BASE') : this.w.frame('ebullet', '__BASE'), x, y, z, big ? 3 : mine ? 1.4 : 1.3);
    this.shots.push({ x, px: x, y, z, vx, mine, big, m, life: 2600 });
  }
  /** Tem parede nesta trilha, em volta de x? */
  wall(x: number, lane: number, r = 17) { return this.walls.find((q) => q.lane === lane && Math.abs(q.x - x) < r); }
  hurt() {
    const p = this.p; if (p.inv > 0 || this.done) return; p.hp--; p.inv = 1200; this.w.shakeT = 160; sfx.hurt();
    if (p.hp <= 0) { this.deaths++; this.boom(p.x, 14, p.z); sfx.die(); Object.assign(p, { x: this.cp, y: 0, lane: this.wall(this.cp, 1) ? 2 : 1, hp: MAXHP, vy: 0, inv: 2200 }); this.en = 3; this.boss.warn.forEach((q: any) => this.w.drop(q.m)); this.boss.warn = []; this.say('VOCE CAIU', 'VOLTANDO AO ULTIMO PONTO', 1800); }
  }
  kill(f: Foe) { f.dead = this.t; this.boom(f.x, 14, laneZ(f.lane), f.kind === 'gen' ? 1.3 : 0.8); sfx.boom(f.kind === 'gen'); this.en = Math.min(3, this.en + 0.8); this.w.drop(f.m); this.w.drop(f.sh); this.w.drop(f.aux); if (f.kind === 'gen') { this.w.shakeT = 220; const n = this.foes.filter((q) => q.kind === 'gen' && !q.dead).length; this.say(n ? `FALTAM ${n} GERADORES` : 'ESCUDO CAIU! ATIRE NA DRAGA!', n ? 'CADA UM ESTA EM UMA TRILHA' : '', 2600); } }

  // ------------------------------------------------------------ laço
  update(_t: number, dt0: number) {
    const dt = Math.min(dt0, 50), I = this.inp.read(); if (I.pauseP || (this.failed && I.startP)) { this.scene.start('Modes'); return; } if (this.failed) return;
    this.t += dt; const w = this.w, p = this.p, turning = Math.abs(w.yaw - this.to) > 0.001;
    if (!this.done && !turning && (I.furyP || I.swapP)) {
      if (this.to === 1) { this.to = 0; sfx.jump(); } else if (this.en >= 1) { this.to = 1; this.turns++; sfx.fuse(); } else { sfx.tink(); this.say('SEM ENERGIA', 'DERRUBE INIMIGOS OU ESPERE', 1200); }
    }
    if (turning) w.yaw = this.to > w.yaw ? Math.min(1, w.yaw + dt / 620) : Math.max(0, w.yaw - dt / 620);
    else if (!this.done) this.step(I, dt / 1000, dt); // o tempo congela durante o giro
    else if (this.t > this.done + 1500 && (I.startP || I.fireP)) { this.scene.start('Modes'); return; }
    this.paint(dt);
  }
  step(I: any, s: number, dt: number) {
    const p = this.p, w = this.w, back = this.to === 1, dir = back ? (I.up ? 1 : 0) - (I.down ? 1 : 0) : (I.right ? 1 : 0) - (I.left ? 1 : 0);
    // a visão 3D gasta energia; em 2D ela volta, e cada abate devolve um pouco
    if (back) { this.en = Math.max(0, this.en - s * 0.42); if (this.en <= 0) { this.to = 0; sfx.tink(); this.once('acabou', 'A ENERGIA ACABOU', 'EM 2D ELA RECARREGA. ABATES AJUDAM', 3500); return; } }
    else this.en = Math.min(3, this.en + s * 0.3);
    p.inv = Math.max(0, p.inv - dt); p.shot -= dt;
    if (back) {
      p.face = 1; const d = (I.rightP ? 1 : 0) - (I.leftP ? 1 : 0), l = Phaser.Math.Clamp(p.lane + d, 0, 2);
      if (d && l !== p.lane) { if (this.wall(p.x, l)) { sfx.tink(); this.spark(p.x, 16, (p.z + laneZ(l)) / 2); } else { p.lane = l; sfx.select(); } }
    } else if (dir) p.face = dir;
    p.moving = !!dir; const nx = Phaser.Math.Clamp(p.x + dir * 96 * s, 10, this.foes.some((f) => f.kind === 'gen' && !f.dead) ? 1262 : BOSS - 70);
    if (!this.wall(nx, p.lane) || (this.wall(p.x, p.lane) && true)) p.x = nx;
    else if (dir > 0) this.once('muro', 'O MURO FECHOU O CAMINHO', isTouchDevice() ? 'TOQUE EM GIRAR' : 'APERTE F PARA GIRAR', 6000);
    p.z += (laneZ(p.lane) - p.z) * Math.min(1, s * 14); p.run += dt * (dir ? 1 : 0);
    if (I.jumpP && p.y <= 0) { p.vy = 235; sfx.jump(); } p.vy -= 720 * s; p.y = Math.max(0, p.y + p.vy * s); if (p.y === 0) p.vy = Math.max(0, p.vy);
    // o tiro conta desde o corpo (px): à queima-roupa também acerta
    if (I.fire && p.shot <= 0) { p.shot = 120; this.fire(p.x + p.face * 15, p.y + 12, p.z, p.face * 400, true); this.shots[this.shots.length - 1].px = p.x; sfx.shot(); }
    if (p.x > 500 && this.cp < 500) this.cp = 500; if (p.x > 880 && this.cp < 880) this.cp = 880; if (p.x > ARENA && this.cp < ARENA) this.cp = ARENA;

    // dicas na hora certa
    if (back) this.once('trilhas', 'SAO 3 TRILHAS!', isTouchDevice() ? 'LADOS = TRILHA   CIMA = AVANCAR' : '< > TROCA DE TRILHA   ^ AVANCA', 5000);
    if (!back && p.x > 350 && p.x < 420) this.once('escudo', 'ELE SO CAI PELAS COSTAS', 'PASSE POR OUTRA TRILHA E ATIRE POR TRAS', 5000);
    if (p.x > 660) this.once('refem', 'HA UM REFEM ESCONDIDO', 'DE LADO, O MURO ESCONDE. PROCURE POR TRAS', 4500);
    if (p.x > 800) this.once('barris', 'BARRIS ROLANDO!', 'POR TRAS VOCE VE EM QUAL TRILHA ELES VEM', 4000);
    if (p.x > ARENA) this.once('chefe', 'A DRAGA TEM 3 GERADORES', 'UM EM CADA TRILHA. FUJA DA FAIXA VERMELHA', 5000);

    this.tickFoes(s); this.tickShots(s, dt); this.tickBarrels(s); if (p.x > ARENA - 20 || this.boss.awake) this.tickBoss(s, dt);
  }
  tickFoes(_s: number) {
    const p = this.p;
    for (const f of this.foes) {
      if (f.dead || f.kind === 'gen') continue; const dx = p.x - f.x, near = Math.abs(dx);
      if (f.kind === 'hostage') { if (near < 14 && f.lane === p.lane) { f.dead = this.t; this.saved++; p.hp = Math.min(MAXHP, p.hp + 2); sfx.hostage(); this.say('REFEM SALVO!', '+2 DE VIDA', 1800); this.spark(f.x, 20, laneZ(f.lane)); this.w.drop(f.m); this.w.drop(f.sh); } continue; }
      if (near > 230) continue; const want = Math.sign(dx) || f.face;
      if (want !== f.face) { if (!f.turnAt) f.turnAt = this.t + (f.kind === 'shield' ? 2800 : 250); else if (this.t > f.turnAt) { f.face = want; f.turnAt = 0; } } else f.turnAt = 0;
      const blocked = this.walls.some((q) => q.lane === f.lane && (q.x - f.x) * (q.x - p.x) < 0);
      if (!f.next) f.next = this.t + 700 + Math.random() * 600;
      if (this.t > f.next && f.lane === p.lane && !blocked && f.face === want) { f.next = this.t + (f.kind === 'shield' ? 2200 : 1500) + Math.random() * 500; f.fireT = this.t + 120; this.fire(f.x + f.face * 13, 12, laneZ(f.lane), f.face * 135, false); sfx.eshot(); }
      if (near < 11 && f.lane === p.lane && p.y < 18) this.hurt();
    }
  }
  tickShots(s: number, dt: number) {
    const p = this.p, b = this.boss, end = (q: Shot, fx = true) => { q.life = 0; if (fx) this.spark(q.x, q.y, q.z, -q.vx * 0.1); };
    for (const q of this.shots) {
      const from = q.px; q.x += q.vx * s; q.px = q.x; q.life -= dt; const swept = (x: number, r: number) => x > Math.min(from, q.x) - r && x < Math.max(from, q.x) + r, lane = Math.round(q.z / LANE + 1);
      if (!q.big && this.walls.some((a) => a.lane === lane && swept(a.x, 12))) { end(q); continue; }
      if (!q.mine) { if (Math.abs(q.x - p.x) < (q.big ? 14 : 7) && Math.abs(q.z - p.z) < 12 && (q.big ? p.y < 15 : q.y > p.y + 1 && q.y < p.y + 26)) { this.hurt(); end(q); } continue; }
      for (const f of this.foes) {
        if (f.dead || f.kind === 'hostage' || f.lane !== lane || !swept(f.x, f.kind === 'gen' ? 13 : 4) || q.y > 30) continue;
        if (f.kind === 'shield' && Math.sign(q.vx) !== f.face) { sfx.tink(); end(q); break; } // bateu no escudo
        f.hp--; f.hit = this.t + 70; end(q); if (f.hp <= 0) this.kill(f); break;
      }
      if (q.life > 0 && !b.dead && q.x > BOSS - 42) { end(q); if (b.open) { b.hp--; b.hit = this.t + 60; if (b.hp <= 0) this.win(); } else sfx.tink(); }
    }
    this.shots = this.shots.filter((q) => { if (q.life > 0 && Math.abs(q.x - p.x) < 420) return true; this.w.drop(q.m); return false; });
  }
  tickBarrels(s: number) {
    const p = this.p; if (p.x > 790 && p.x < 1000 && this.t > this.nextBar) { this.nextBar = this.t + 1500; const l = Math.random() < 0.6 ? p.lane : Phaser.Math.Between(0, 2); this.bar.push({ x: p.x + 230, lane: l, m: this.w.board(this.w.frame('barrel', 'red'), p.x + 230, 0, laneZ(l), 1.25), sh: this.w.shadow() }); }
    this.bar = this.bar.filter((b) => {
      b.x -= 105 * s; const wl = this.walls.some((a) => a.lane === b.lane && Math.abs(a.x - b.x) < 16), shot = this.shots.find((q) => q.mine && q.life > 0 && Math.abs(q.x - b.x) < 9 && Math.abs(q.z - laneZ(b.lane)) < 10 && q.y < 22), me = Math.abs(b.x - p.x) < 12 && b.lane === p.lane && p.y < 17;
      if (me) this.hurt(); if (shot) shot.life = 0;
      if (wl || shot || me || b.x < p.x - 200) { if (b.x > p.x - 200) { this.boom(b.x, 12, laneZ(b.lane), 0.8); sfx.boom(false); } this.w.drop(b.m); this.w.drop(b.sh); return false; } return true;
    });
  }
  tickBoss(s: number, dt: number) {
    const b = this.boss, p = this.p; if (b.dead) return; if (!b.awake) { b.awake = true; b.next = this.t + 2600; }
    b.open = !this.foes.some((f) => f.kind === 'gen' && !f.dead); void s; void dt;
    if (this.t > b.next) {
      b.next = this.t + (b.open ? 2100 : 2800); const lanes = [p.lane]; if (b.open || this.foes.filter((f) => f.kind === 'gen' && f.dead).length) lanes.push((p.lane + (Math.random() < 0.5 ? 1 : 2)) % 3);
      for (const l of lanes) b.warn.push({ lane: l, at: this.t + 1250, m: this.w.strip(l, ARENA - 60, BOSS - 40) }); sfx.alarm(); if (this.to === 0) this.once('gire', 'PULE OU GIRE E TROQUE DE TRILHA!', '', 1800);
    }
    b.warn = b.warn.filter((q: any) => { (q.m.material as any).opacity = 0.3 + Math.sin(this.t / 60) * 0.2; if (this.t < q.at) return true; this.w.drop(q.m); this.fire(BOSS - 46, 10, laneZ(q.lane), -330, false, true); sfx.rocket(); return false; });
  }
  win() {
    const b = this.boss; b.dead = this.t; for (let i = 0; i < 9; i++) this.time.delayedCall(i * 130, () => { this.boom(BOSS - 30 + Math.random() * 60, 20 + Math.random() * 60, (Math.random() - 0.5) * 60, 1.4); sfx.boom(true); this.w.shakeT = 160; });
    this.time.delayedCall(1100, () => { this.w.drop(b.m); this.w.drop(b.aura); b.gone = true; sfx.win(); });
    b.warn.forEach((q: any) => this.w.drop(q.m)); b.warn = []; this.done = this.t + 1200; this.tx.boss.setVisible(false);
    this.time.delayedCall(1300, () => { this.add.rectangle(W / 2, 108, 236, 92, 0x0c0820, 0.86).setStrokeStyle(1.5, 0xffe040); T(this, W / 2, 78, 'TRECHO VENCIDO!', 0xffe040, 2).setOrigin(0.5);
      T(this, W / 2, 98, `TEMPO ${Math.round(b.dead / 1000)} S   GIROS ${this.turns}`, 0xffffff).setOrigin(0.5); T(this, W / 2, 112, `REFENS ${this.saved}/2   QUEDAS ${this.deaths}`, 0x80ff80).setOrigin(0.5); T(this, W / 2, 138, `${okKey()} VOLTAR`, 0xc0c0c0).setOrigin(0.5); });
  }

  // ------------------------------------------------------------ desenho
  paint(dt: number) {
    const w = this.w, p = this.p, back = w.yaw > 0.5, run = Math.floor(p.run / (back ? 110 : 72)), side = 1 - Math.min(1, w.yaw * 2);
    w.view(p.x, p.y, p.z, p.face, dt);
    const tex = back ? w.fig('hero', p.y > 0 ? 'jump' : p.moving ? 'run' + (run % 4) : 'stand') : w.heroSide(p.y > 0 ? (p.vy > 0 ? 'jump' : 'fall') : p.moving ? 'run' + (run % 8) : 'stand');
    w.put(this.hero, tex, p.x, p.y, p.z, back ? 1 : p.face); this.hero.visible = p.inv <= 0 || Math.floor(this.t / 70) % 2 === 0; this.hsh.position.set(p.x, 0.7, p.z); this.hsh.scale.setScalar(Math.max(0.5, 1 - p.y / 90));
    // de lado, quem está em outra trilha fica apagado: os tiros não se cruzam
    const tone = (m: THREE.Mesh, lane: number, hit: boolean) => { const c = (m.material as THREE.MeshBasicMaterial).color; if (hit) c.setRGB(3, 3, 3); else { const k = lane === p.lane ? 1 : 1 - side * 0.55; c.setRGB(k, k, Math.min(1, k * 1.15)); } };
    for (const f of this.foes) {
      if (f.dead) continue; const z = laneZ(f.lane), hit = this.t < f.hit;
      if (f.kind === 'gen') { w.put(f.m, w.frame('barrel', 'blue'), f.x, 0, z); const a = f.aux!; a.position.set(f.x - 1, 14, z + 0.5); a.scale.setScalar(46 + Math.sin(this.t / 140) * 6); }
      else if (f.kind === 'hostage') w.put(f.m, w.frame('hostage', Math.floor(this.t / 500) % 2 ? 'tied2' : 'tied'), f.x, 0, z);
      else {
        const front = back && f.face < 0, fire = this.t < f.fireT;
        w.put(f.m, front ? w.fig(f.kind as any, 'stand', fire) : w.frame('soldier', Math.floor(this.t / 480) % 2 ? 'stand2_fwd' : 'stand_fwd'), f.x, 0, z, front ? 1 : f.face);
        if (f.aux) { f.aux.visible = !front; w.put(f.aux, w.shield(), f.x + f.face * 13, 3, z + 0.6, f.face); tone(f.aux, f.lane, hit); }
      }
      tone(f.m, f.lane, hit);
    }
    for (const q of this.shots) { const f = w.frame(q.big ? 'rocket' : q.mine ? 'bullet' : 'ebullet', '__BASE'); w.put(q.m, f, q.x, q.y - (f.h / 2) * q.m.userData.s, q.z, Math.sign(q.vx) || 1); if (back && q.mine) q.m.scale.set(5, 5, 1); if (back && q.big) q.m.scale.set(16, 16, 1); }
    for (const b of this.bar) { w.put(b.m, w.frame('barrel', 'red'), b.x, 0, laneZ(b.lane)); if (!back) b.m.rotation.z = b.x / 10; else b.m.rotation.z = Math.sin(b.x / 6) * 0.2; b.m.position.y += 2; b.sh.position.set(b.x, 0.7, laneZ(b.lane)); tone(b.m, b.lane, false); }
    this.fx = this.fx.filter((f) => { f.t += dt; if (f.vx !== undefined) { f.x += f.vx * dt / 1000; f.vy -= 260 * dt / 1000; f.y += f.vy * dt / 1000; f.z += f.vz * dt / 1000; f.m.position.set(f.x, f.y, f.z); if (f.t < 260) return true; } else { const i = Math.floor(f.t / 48); if (i < 12) { w.put(f.m, w.frame('boom', 'b' + i), f.x, f.y, f.z); return true; } } w.drop(f.m); return false; });
    const b = this.boss; if (!b.gone) { const br = Math.sin(this.t / 260) * 1.6; w.put(b.m, w.frame('cabin', b.open && Math.floor(this.t / 160) % 2 ? 'blink' : 'open'), BOSS, br, 0); (b.m.material as any).color.setScalar(this.t < b.hit ? 3 : 1); b.aura.visible = !b.open; b.aura.position.set(BOSS - 4, 48, 2); b.aura.scale.setScalar(230 + Math.sin(this.t / 200) * 12); (b.aura.material as any).opacity = 0.75; }
    w.strips.forEach((m, i) => { (m.material as any).opacity = i === p.lane ? w.yaw * 0.16 : 0; });
    w.draw(); this.hud();
  }
  hud() {
    const g = this.g.clear(), p = this.p, b = this.boss, on = this.en >= 1;
    for (let i = 0; i < MAXHP; i++) g.fillStyle(0x000000, 0.6).fillRect(32 + i * 10, 5, 9, 7).fillStyle(i < p.hp ? 0x60e080 : 0x402030, 1).fillRect(33 + i * 10, 6, 7, 5);
    for (let i = 0; i < 3; i++) { const f = Phaser.Math.Clamp(this.en - i, 0, 1); g.fillStyle(0x000000, 0.6).fillRect(32 + i * 11, 17, 10, 7).fillStyle(f >= 1 ? 0x40d0ff : 0x2a6080, 1).fillRect(33 + i * 11, 18, 8 * f, 5); }
    this.tx.ready.setText(on && this.to === 0 ? (isTouchDevice() ? 'GIRAR' : 'F') : ''); this.tx.goal.setText(`REFENS ${this.saved}/2`); this.tx.view.setText(this.to ? 'VISAO 3D' : 'VISAO 2D');
    g.fillStyle(0x000000, 0.5).fillRect(100, 6, 104, 4).fillStyle(0xffe040, 1).fillRect(101, 7, 102 * Phaser.Math.Clamp(p.x / ARENA, 0, 1), 2);
    if (b.awake && !b.dead) { this.tx.boss.setVisible(true); g.fillStyle(0x000000, 0.7).fillRect(W / 2 - 61, 32, 122, 6).fillStyle(b.open ? 0xff3030 : 0x4090c0, 1).fillRect(W / 2 - 60, 33, 120 * b.hp / b.max, 4); }
    if (this.t > this.msgT) { this.tx.msg.setText(''); this.tx.msg2.setText(''); }
    else { const h = this.tx.msg2.text ? 26 : 14, wd = Math.max(this.tx.msg.width, this.tx.msg2.width) + 12; g.fillStyle(0x0c0820, 0.72).fillRoundedRect(W / 2 - wd / 2, 51, wd, h, 3); }
  }
}
