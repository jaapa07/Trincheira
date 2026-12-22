import Phaser from 'phaser';
import { W, H } from '../config';
import { sfx } from '../audio/sfx';

export class Shot extends Phaser.Physics.Arcade.Sprite {
  m: any; owner: 'p' | 'e' = 'p'; dmg = 1; pierce = 0; hitSet = new Set<any>(); kind = 'bullet';
  born: number; life = 2000; homing = false; cluster = false; napalm = false; incendiary = false;
  ricochet = 0; explodeR = 0; shardSplit = false; seek = 0; burn = 0.35; noSolid = false; windy = false; keepRot = false;
  growFlame = false; nextTrail = 0; onLand: ((s: Shot) => void) | null = null;

  constructor(m: any, x: number, y: number, tex: string) {
    super(m, x, y, tex);
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    this.born = m.T;
    this.setDepth(7);
  }
  get B() { return this.body as Phaser.Physics.Arcade.Body; }
  launch(vx: number, vy: number, grav = false) {
    this.B.setAllowGravity(grav);
    this.B.setVelocity(vx, vy);
    if (!this.keepRot) this.setRotation(Math.atan2(vy, vx));
    return this;
  }
  tick(t: number, dt: number) {
    const m = this.m;
    const age = t - this.born;
    if (age > this.life) { this.expire(); return; }
    if (this.x < m.camX - 40 || this.x > m.camX + W + 40 || this.y < -120 || this.y > H + 40) { this.destroy(); return; }
    if (this.kind === 'rocket' && t > this.nextTrail) { this.nextTrail = t + 45; m.smokePuff(this.x - Math.cos(this.rotation) * 6, this.y - Math.sin(this.rotation) * 6); }
    if (this.growFlame) this.setScale(0.6 + (age / this.life) * 0.8);
    if (this.seek && this.kind !== 'rocket') {
      const e = m.nearestEnemy(this.x, this.y, 130, (q: any) => !this.hitSet.has(q));
      if (e) { const v = this.B.velocity, sp = v.length(), a = Phaser.Math.Angle.RotateTo(Math.atan2(v.y, v.x), Math.atan2(e.cy() - this.y, e.x - this.x), this.seek * dt / 1000); this.B.setVelocity(Math.cos(a) * sp, Math.sin(a) * sp); this.setRotation(a); }
    }
    if (this.windy) this.B.setAccelerationX(m.wind);
    if (this.kind === 'rocket' && this.owner === 'p') {
      const tgt = m.nearestEnemy(this.x, this.y, 220);
      if (tgt) {
        const ty = tgt.cy();
        if (this.cluster && Phaser.Math.Distance.Between(this.x, this.y, tgt.x, ty) < 45) { this.splitCluster(); return; }
        if (this.homing) {
          const cur = Math.atan2(this.B.velocity.y, this.B.velocity.x);
          const want = Math.atan2(ty - this.y, tgt.x - this.x);
          const a = Phaser.Math.Angle.RotateTo(cur, want, 4 * dt / 1000);
          const sp = this.B.velocity.length();
          this.B.setVelocity(Math.cos(a) * sp, Math.sin(a) * sp);
        }
      }
      this.setRotation(Math.atan2(this.B.velocity.y, this.B.velocity.x));
    }
    if (this.B.allowGravity && !this.keepRot) this.setRotation(Math.atan2(this.B.velocity.y, this.B.velocity.x));
  }
  canHit(t: any) { return this.active && t.active && t.alive && t.hittable && !this.hitSet.has(t); }
  hit(t: any) {
    if (!this.active) return;
    this.hitSet.add(t);
    if (this.owner === 'p' && t.isEnemy && !t.isBoss && t.hp > this.dmg && Math.random() < this.m.mods.ice) t.freeze(1600);
    t.hurt(this.dmg, { kind: this.kind === 'flame' ? 'fire' : this.kind, x: this.x, y: this.y, shot: this });
    if (this.incendiary && Math.random() < this.burn) this.m.firePatch(t.x, t.y - 4);
    if (this.shardSplit) {
      for (const a of [-60, -90, -120]) {
        const s = new Shot(this.m, this.x, this.y, 'shard');
        s.dmg = 1; s.life = 900;
        s.launch(Math.cos(a * Math.PI / 180) * 200, Math.sin(a * Math.PI / 180) * 200, true);
        this.m.pBullets.add(s);
      }
    }
    if (--this.pierce < 0) this.impact();
  }
  hitSolid() {
    if (!this.active || this.noSolid) return;
    if (this.ricochet > 0 && this.B.velocity.y > 0) {
      this.ricochet--;
      this.B.velocity.y = -Math.abs(this.B.velocity.y);
      this.y -= 3;
      this.setRotation(Math.atan2(this.B.velocity.y, this.B.velocity.x));
      return;
    }
    if (this.onLand) { this.onLand(this); this.destroy(); return; }
    if (this.incendiary) this.m.firePatch(this.x, this.y - 4);
    this.impact();
  }
  impact() {
    if (!this.active) return;
    const m = this.m;
    if (this.explodeR) m.explode(this.x, this.y, this.explodeR, this.dmg, this.owner);
    else if (this.kind !== 'flame') m.puff(this.x, this.y);
    if (this.napalm) for (const dx of [-14, 0, 14]) m.firePatch(this.x + dx, this.y - 6);
    this.destroy();
  }
  expire() { if (this.kind === 'rocket') this.impact(); else this.destroy(); }
  splitCluster() {
    const m = this.m;
    const base = Math.atan2(this.B.velocity.y, this.B.velocity.x);
    for (let i = 0; i < 6; i++) {
      const a = base + (i / 5 - 0.5) * 1.6;
      const s = new Shot(m, this.x, this.y, 'rocket');
      s.kind = 'rocket'; s.dmg = 2; s.explodeR = 9; s.homing = true; s.life = 900;
      s.setScale(0.7);
      s.launch(Math.cos(a) * 200, Math.sin(a) * 200);
      m.pBullets.add(s);
    }
    m.puff(this.x, this.y);
    sfx.rocket();
    this.destroy();
  }
}

export class Grenade extends Phaser.Physics.Arcade.Image {
  m: any; owner: 'p' | 'e'; bounces = 0; born: number; r: number; dmg: number; maxBounces: number;
  constructor(m: any, x: number, y: number, vx: number, vy: number, owner: 'p' | 'e', tex = 'grenade', r = 24, dmg = 5, maxBounces = 2) {
    super(m, x, y, tex);
    this.m = m; this.owner = owner; this.r = r; this.dmg = dmg; this.maxBounces = maxBounces;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.grenades.add(this);
    this.born = m.T;
    this.B.setVelocity(vx, vy).setBounce(0.45, 0.45).setDragX(30);
    this.setDepth(7);
  }
  get B() { return this.body as Phaser.Physics.Arcade.Body; }
  tick(t: number, dt: number) {
    this.B.setAccelerationX(this.m.wind);
    this.rotation += this.B.velocity.x * 0.0004 * dt;
    if (t - this.born > 1500) this.explode();
  }
  bounce() {
    if (this.B.blocked.down || this.B.touching.down) {
      this.bounces++;
      if (this.bounces >= this.maxBounces) this.explode();
    }
  }
  explode() {
    if (!this.active) return;
    this.m.explode(this.x, this.y - 3, this.r, this.dmg, this.owner);
    this.destroy();
  }
}

/** Chamas no chão (lança-chamas, Brasa Contínua, Napalm): ferem inimigos. */
export class FirePatch extends Phaser.Physics.Arcade.Sprite {
  m: any; born: number; nextHit = 0; nextGlow = 0;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'fire', 'a');
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.hazP.add(this);
    this.setOrigin(0.5, 1).setDepth(6).play('fire');
    this.born = m.T;
    (this.body as Phaser.Physics.Arcade.Body).setSize(8, 10);
  }
  tick(t: number) {
    if (t - this.born > 2000) { this.destroy(); return; }
    if (t > this.nextGlow) { this.nextGlow = t + 110; this.m.glow(this.x, this.y - 6, 0xff7020, 0.9 + Math.random() * 0.3, 200, 0.35); }
    if (t >= this.nextHit) {
      this.nextHit = t + 300;
      this.m.targets.getChildren().forEach((e: any) => {
        if (e.alive && e.hittable && (e.isEnemy || e.isProp) && !e.isBoss && Math.abs(e.x - this.x) < 12 && Math.abs(e.y - this.y) < 18) e.hurt(1, { kind: 'fire', x: this.x, y: this.y });
      });
    }
  }
}

/** Poça de lodo do chefe: fere o jogador. */
export class Puddle extends Phaser.Physics.Arcade.Image {
  m: any; born: number;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'puddle');
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this, true);
    m.hazE.add(this);
    this.setOrigin(0.5, 1).setDepth(4);
    this.born = m.T;
    (this.body as Phaser.Physics.Arcade.StaticBody).setSize(20, 4);
  }
  tick(t: number) {
    if (t - this.born > 2500) this.destroy();
    else if (t - this.born > 2000) this.setAlpha(Math.floor(t / 80) % 2 ? 0.3 : 1);
  }
}
