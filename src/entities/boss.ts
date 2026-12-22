import Phaser from 'phaser';
import { Ent } from './ent';
import { Shot } from './projectiles';
import { GRAVITY, GROUND_Y, MAX_FALL, W } from '../config';
import { sfx } from '../audio/sfx';
import { music } from '../audio/music';

// Chefe da Missão 1: Draga Carniceira (GDD 8 + 15.7)
// Fase 1: dois braços-pá batem no chão (onda de choque). Braço destruído vira MARTELO.
// Fase 2: caldeirão arremessa lodo (poças tóxicas).
// Fase 3: a cabine se solta e persegue o jogador. Rebite brilhante = ponto fraco (dano 3x).

export class BossPart extends Ent {
  boss: Boss; dangerous = false; role: string; mode = ''; nextFire = 0; modeUntil = 0; fired = false; homeX = 0;
  constructor(m: any, x: number, y: number, tex: string, hp: number, boss: Boss, role: string) {
    super(m, x, y, tex);
    this.hp = this.maxHp = hp;
    this.isEnemy = true; this.isBoss = true; this.usesGround = false; this.alwaysTick = true;
    this.B.setAllowGravity(false).setImmovable(true);
    this.boss = boss; this.role = role;
    this.radius = 16;
  }
  die(src?: any) {
    this.m.onKilled(this, src);
    this.boss.partDown(this);
    this.destroy();
  }
  onTouch() { if (this.dangerous) this.m.hurtPlayer(this); }
}

export class Rivet extends Ent {
  boss: Boss;
  constructor(m: any, x: number, y: number, boss: Boss) {
    super(m, x, y, 'rivet', 'r0');
    this.boss = boss; this.usesGround = false; this.alwaysTick = true; this.hp = 9999; this.radius = 4;
    this.B.setAllowGravity(false).setSize(7, 7, false);
    this.play('rivet');
    this.setDepth(7);
  }
  hurt(d: number, src?: any) {
    const c = this.boss.cabin;
    if (c && c.alive) { c.hurt(d * 3, src); this.m.spark(this.x, this.y - 3); }
  }
}

export class Boss {
  m: any; ax: number; phase = 0; hull: Phaser.GameObjects.Image | null; cables: Phaser.GameObjects.Graphics;
  arms: BossPart[] = []; cauldron: BossPart | null = null; cabin: BossPart | null = null; rivet: Rivet | null = null;
  nextAct = 0; armIdx = 0; busy = false; nextFx = 0; name = 'DRAGA CARNICEIRA'; done = false;

  constructor(m: any, ax: number) {
    this.m = m; this.ax = ax;
    const bx = ax + 250;
    this.hull = m.add.image(bx + 220, GROUND_Y, 'hull').setOrigin(0.5, 1).setDepth(3);
    m.depth3.add(this.hull, 2, 10);
    this.cables = m.add.graphics().setDepth(3);
    m.banner('ALERTA! DRAGA CARNICEIRA', 0xff4040, 2600);
    sfx.alarm();
    music.play('boss');
    m.cameras.main.shake(2400, 0.003);
    m.tweens.add({ targets: this.hull, x: bx, duration: 2500, ease: 'Sine.Out', onComplete: () => this.setup() });
  }

  setup() {
    const m = this.m, hx = this.hull!.x, top = GROUND_Y - 46;
    this.arms = [new BossPart(m, hx - 95, 40, 'arm', 25, this, 'arm'), new BossPart(m, hx - 45, 40, 'arm', 25, this, 'arm')];
    this.arms.forEach((a, i) => {
      a.B.setSize(22, 58, false).setOffset(4, 6);
      a.scoreVal = 10000; a.homeX = a.x;
      m.tweens.add({ targets: a, y: 110, duration: 600, delay: i * 200, ease: 'Back.Out' });
    });
    this.cauldron = new BossPart(m, hx - 10, top + 2, 'cauldron', 30, this, 'cauldron');
    this.cauldron.invuln = true; this.cauldron.scoreVal = 15000;
    this.cauldron.B.setSize(30, 22, false).setOffset(2, 4);
    this.cabin = new BossPart(m, hx + 40, top + 2, 'cabin', 40, this, 'cabin');
    this.cabin.setFrame('open');
    this.cabin.invuln = true; this.cabin.scoreVal = 50000;
    this.cabin.B.setSize(40, 34, false).setOffset(3, 6);
    this.phase = 1;
    this.nextAct = m.T + 900;
  }

  hpFrac() {
    if (this.phase === 1) return this.arms.reduce((s, a) => s + Math.max(0, a.active ? a.hp : 0), 0) / 50;
    if (this.phase === 2) return Math.max(0, this.cauldron?.active ? this.cauldron.hp : 0) / 30;
    if (this.phase === 3) return Math.max(0, this.cabin?.active ? this.cabin.hp : 0) / 40;
    return this.phase === 0 ? 1 : 0;
  }

  tick(t: number, dt: number) {
    const m = this.m;
    this.cables.clear();
    if (this.hull && this.phase === 1) {
      this.cables.lineStyle(3, 0x2a2a30, 1);
      this.arms.forEach((a) => {
        if (!a.active) return;
        this.cables.lineBetween(this.hull!.x - 40, GROUND_Y - 44, a.x, a.y - 62);
      });
    }
    this.ambient(t);
    if (this.phase === 1 && !this.busy && t >= this.nextAct) this.slam();
    if (this.phase === 2 && t >= this.nextAct) this.throwSludge(t);
    if (this.phase === 3) this.cabinAI(t);
  }

  /** Animação de fundo: braços balançando, cabine piscando, bolhas e fumaça de avaria. */
  ambient(t: number) {
    const m = this.m;
    if (this.phase === 1) this.arms.forEach((a, i) => {
      if (a.active && a.alive && !a.dangerous && !m.tweens.isTweening(a)) { a.y = 110 + Math.sin(t / 320 + i * 1.7) * 3; a.setAngle(Math.sin(t / 500 + i) * 2); }
    });
    const c = this.cabin;
    if (c && c.active) c.setFrame(t % 2600 < 130 ? 'blink' : 'open');
    if (t < this.nextFx) return;
    this.nextFx = t + 160;
    const cd = this.cauldron;
    if (cd && cd.active && cd.alive && this.phase < 3) {
      const b = m.add.image(cd.x - 10 + Math.random() * 20, cd.y - 22, 'gbubble').setDepth(4);
      m.tweens.add({ targets: b, y: b.y - 10 - Math.random() * 8, alpha: 0, duration: 600, onComplete: () => b.destroy() });
    }
    for (const part of [...this.arms, cd, c]) {
      if (part && part.active && part.alive && !part.invuln && part.hp < part.maxHp / 2 && Math.random() < 0.5)
        m.smokePuff(part.x + (Math.random() - 0.5) * 16, part.y - part.displayHeight * 0.7);
    }
    if (this.phase === 3 && c && c.active && c.mode === 'chase' && c.B.blocked.down && Math.abs(c.B.velocity.x) > 1) m.dust(c.x - Math.sign(c.B.velocity.x) * 18, c.y, c.B.velocity.x > 0);
  }

  slam() {
    const m = this.m;
    const alive = this.arms.filter((a) => a.active && a.alive);
    if (!alive.length) return;
    const a = alive[this.armIdx++ % alive.length];
    this.busy = true;
    const tx = Phaser.Math.Clamp(m.focus().x, this.ax + 18, this.ax + 230);
    const fast = alive.length === 1;
    m.tweens.add({
      targets: a, x: tx, duration: fast ? 420 : 560, ease: 'Sine.InOut',
      onComplete: () => {
        if (!a.active) { this.busy = false; return; }
        m.tweens.add({
          targets: a, x: tx + 2, yoyo: true, repeat: 2, duration: 55,
          onComplete: () => {
            if (!a.active) { this.busy = false; return; }
            a.dangerous = true;
            m.tweens.add({
              targets: a, y: GROUND_Y + 2, duration: 150, ease: 'Quad.In',
              onComplete: () => {
                if (!a.active) { this.busy = false; return; }
                m.cameras.main.shake(160, 0.01);
                sfx.boom();
                m.puff(a.x - 10, GROUND_Y - 4); m.puff(a.x + 10, GROUND_Y - 4);
                this.shock(a.x);
                m.time.delayedCall(420, () => {
                  if (!a.active) { this.busy = false; return; }
                  m.tweens.add({
                    targets: a, y: 110, duration: 380, ease: 'Sine.Out',
                    onComplete: () => { a.dangerous = false; this.busy = false; this.nextAct = m.T + (fast ? 250 : 550); },
                  });
                });
              },
            });
          },
        });
      },
    });
  }

  shock(x: number) {
    const m = this.m;
    for (const dir of [-1, 1]) {
      const s = new Shot(m, x + dir * 14, GROUND_Y - 6, 'shock');
      s.owner = 'e'; s.noSolid = true; s.life = 2600; s.keepRot = true;
      s.play('shock');
      s.launch(dir * 150, 0);
      s.setFlipX(dir < 0);
      s.B.setSize(12, 9);
      m.eBullets.add(s);
    }
  }

  throwSludge(t: number) {
    const m = this.m, c = this.cauldron;
    if (!c || !c.active) return;
    m.tweens.add({ targets: c, angle: -18, yoyo: true, duration: 180 });
    const p = m.focus();
    for (let i = 0; i < 3; i++) {
      const T = 0.85 + i * 0.12;
      const tx = Phaser.Math.Clamp(p.x + (i - 1) * 34, this.ax + 10, this.ax + W - 40);
      const sx = c.x - 10, sy = c.y - 22;
      const vx = (tx - sx) / T;
      const vy = ((GROUND_Y - 4 - sy) - 0.5 * GRAVITY * T * T) / T;
      const s = new Shot(m, sx, sy, 'sludge');
      s.owner = 'e'; s.life = 4000; s.windy = true; s.keepRot = true;
      s.onLand = (sh) => m.puddle(sh.x);
      s.launch(vx, vy, true);
      m.eBullets.add(s);
    }
    sfx.grenade();
    this.nextAct = t + (c.hp < 15 ? 1300 : 1800);
  }

  partDown(part: BossPart) {
    const m = this.m;
    m.explode(part.x, part.cy(), 26, 0, 'p');
    sfx.boom(true);
    if (part.role === 'arm') {
      m.spawnPickup('hammer', part.x, GROUND_Y - 30, { vx: 0, vy: -120 });
      m.banner('PECA SOLTA: MARTELO!', 0xd0d0d0, 1400);
      const alive = this.arms.filter((a) => a !== part && a.active && a.alive);
      if (!alive.length) {
        this.phase = 2;
        this.cauldron!.invuln = false;
        this.nextAct = m.T + 1200;
        m.time.delayedCall(800, () => m.banner('O CALDEIRAO FERVE!', 0xa0ff60, 1400));
      }
    } else if (part.role === 'cauldron') {
      this.phase = 2.5;
      for (let i = 0; i < 6; i++) {
        m.time.delayedCall(i * 180, () => this.hull && m.explode(this.hull.x - 60 + Math.random() * 120, GROUND_Y - 10 - Math.random() * 36, 20, 0, 'p'));
      }
      m.time.delayedCall(1200, () => this.startPhase3());
    } else if (part.role === 'cabin') {
      this.phase = 4; this.done = true; music.stop();
      this.rivet?.destroy();
      for (let i = 0; i < 8; i++) m.time.delayedCall(i * 170, () => m.explode(part.x - 30 + Math.random() * 60, GROUND_Y - Math.random() * 40, 22, 0, 'p'));
      m.time.delayedCall(1000, () => m.bossDefeated());
    }
  }

  startPhase3() {
    const m = this.m, c = this.cabin;
    if (!c || !c.active) return;
    this.hull?.destroy(); this.hull = null;
    this.cables.clear();
    c.invuln = false;
    c.usesGround = true;
    c.B.setAllowGravity(true).setImmovable(false).setMaxVelocityY(MAX_FALL);
    c.dangerous = true;
    c.mode = 'chase';
    c.nextFire = m.T + 2000;
    this.rivet = new Rivet(m, c.x, c.y - 34, this);
    this.phase = 3;
    m.banner('FASE FINAL! MIRE NO REBITE', 0xff8040, 1800);
  }

  cabinAI(t: number) {
    const m = this.m, c = this.cabin;
    if (!c || !c.active || !c.alive) return;
    const p = m.focus();
    if (c.mode === 'chase') {
      const sp = c.hp < 20 ? 105 : 75;
      const dir = Math.sign(p.x - c.x) || 1;
      if (c.B.blocked.down) c.B.setVelocityX(dir * sp);
      c.setFlipX(dir > 0);
      if (t >= c.nextFire) { c.mode = 'fire'; c.modeUntil = t + 700; c.B.setVelocityX(0); c.fired = false; }
    } else if (c.mode === 'fire') {
      if (!c.fired && t > c.modeUntil - 450) {
        c.fired = true;
        const base = Math.atan2(p.y - 14 - (c.y - 26), p.x - c.x);
        for (const s of [-0.28, 0, 0.28]) m.enemyShotAngle(c.x, c.y - 26, base + s, 165);
      }
      if (t >= c.modeUntil) { c.mode = 'chase'; c.nextFire = t + 2400; }
    }
    if (c.x < this.ax + 24) c.x = this.ax + 24;
    if (c.x > this.ax + W - 24) c.x = this.ax + W - 24;
    this.rivet?.setPosition(c.x + (c.flipX ? 4 : -4), c.y - 36);
  }
}
