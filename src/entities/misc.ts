import Phaser from 'phaser';
import { Ent } from './ent';
import { GROUND_Y, JUMP_V, MAX_FALL } from '../config';
import { sfx } from '../audio/sfx';
import { T } from '../gfx/font';
import { Grenade } from './projectiles';

// ------------------------------------------------------------ Refém com profissão (GDD 6.1 + 15.2)
export class Hostage extends Ent {
  prof: string | null; drop: string | null; freed = false; running = false;
  pole: Phaser.GameObjects.Image; icon: Phaser.GameObjects.Image | null = null;
  constructor(m: any, x: number, y: number, prof: string | null, drop: string | null) {
    super(m, x, y, 'hostage', 'tied');
    this.prof = prof; this.drop = drop;
    this.isHostage = true; this.hp = 1;
    this.B.setSize(12, 20, false).setOffset(6, 8).setMaxVelocityY(MAX_FALL);
    this.pole = m.add.image(x, y, 'pole').setOrigin(0.5, 1).setDepth(4);
    if (prof) {
      this.icon = m.add.image(x, y - 32, 'icons', prof).setDepth(6);
      m.tweens.add({ targets: this.icon, y: y - 35, yoyo: true, repeat: -1, duration: 500 });
    }
  }
  hurt() { this.free(); }
  onTouch() { this.free(); }
  free() {
    if (this.freed) return;
    const m = this.m;
    this.freed = true; this.hittable = false;
    this.setFrame('thanks');
    sfx.hostage();
    for (let i = 0; i < 3; i++) m.debris(this.x + (i - 1) * 4, this.y - 14 + i * 3, undefined as any, (i - 1) * 50, -90 - i * 20, 'rope');
    this.B.setVelocityY(-150);
    this.icon?.destroy();
    m.onHostage(this);
    m.time.delayedCall(450, () => { if (this.active) { this.setFrame('salute'); m.hostageReward(this); } });
    m.time.delayedCall(950, () => { this.running = true; this.alwaysTick = true; });
  }
  tick(t: number) {
    if (!this.freed) { this.setFrame(Math.floor(t / 400 + this.x) % 5 === 0 ? 'tied2' : 'tied'); return; }
    if (!this.running) return;
    this.B.setVelocityX(-75);
    if (this.B.blocked.left && this.B.blocked.down) this.B.setVelocityY(-230); // pula obstáculos
    this.setFrame('run' + (Math.floor(t / 90) % 4));
    this.setFlipX(true);
    if (!this.m.onScreen(this.x, -30)) this.destroy();
  }
}

// ------------------------------------------------------------ Itens e caixas
export class Pickup extends Phaser.Physics.Arcade.Sprite {
  m: any; kind: string; hidden = false; run = false; runVx = 0; born: number; life = 0; nextShine = 0;
  constructor(m: any, x: number, y: number, kind: string, o: any = {}) {
    const crate = kind.startsWith('crate_');
    super(m, x, y, crate ? 'crate' : 'items', crate ? kind.slice(6) : kind);
    this.m = m; this.kind = kind;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.pickups.add(this);
    this.setOrigin(0.5, 1).setDepth(4);
    const B = this.body as Phaser.Physics.Arcade.Body;
    if (crate) B.setSize(14, 14, false); else B.setSize(10, 10, false).setOffset(1, 2);
    B.setBounce(0.25).setDragX(o.run ? 0 : 140).setMaxVelocityY(MAX_FALL);
    if (o.vx !== undefined || o.vy !== undefined) B.setVelocity(o.vx ?? 0, o.vy ?? -150);
    if (o.float) B.setAllowGravity(false);
    if (o.hidden) { this.hidden = true; this.setVisible(false); }
    if (o.run) { this.run = true; this.runVx = o.vx ?? 60; }
    this.born = m.T;
    this.life = o.life ?? 0;
    if (['coin', 'medal', 'crown'].includes(kind)) m.tweens.add({ targets: this, scaleX: 0.15, yoyo: true, repeat: -1, duration: 260, ease: 'Sine.InOut' });
    if (crate) m.depth3.add(this, 0.9, 4);
    this.nextShine = m.T + 300 + Math.random() * 900;
  }
  tick(t: number) {
    const B = this.body as Phaser.Physics.Arcade.Body;
    if (this.run && B.blocked.down) B.setVelocityX(this.runVx);
    if (this.life) {
      const age = t - this.born;
      if (age > this.life) { this.destroy(); return; }
      if (age > this.life - 800) this.setAlpha(Math.floor(t / 70) % 2 ? 0.3 : 1);
    }
    if (!this.hidden && t > this.nextShine) {
      this.nextShine = t + 1100 + Math.random() * 900;
      const s = this.m.add.sprite(this.x + (Math.random() - 0.5) * 8, this.y - 6 - Math.random() * 6, 'shine').setDepth(8).play('shine');
      s.once('animationcomplete', () => s.destroy());
    }
    if (this.x < this.m.camX - 60) this.destroy();
  }
  reveal(ms: number) {
    if (!this.hidden) return;
    this.hidden = false; this.setVisible(true);
    const sp = this.m.add.sprite(this.x, this.y - 6, 'spark').setDepth(8).play('spark');
    sp.once('animationcomplete', () => sp.destroy());
    this.m.time.delayedCall(ms, () => {
      if (this.active) { this.hidden = true; this.setVisible(false); }
    });
  }
}

// ------------------------------------------------------------ Torre de vigia (cai e esmaga, GDD 15.4)
export class Tower extends Ent {
  fallDir = 1; fallen = false;
  constructor(m: any, x: number, y: number, dir = 1) {
    super(m, x, y, 'tower');
    this.hp = this.maxHp = 10; this.scoreVal = 500; this.isProp = true; this.radius = 14;
    this.usesGround = false; this.fallDir = dir;
    this.B.setAllowGravity(false).setImmovable(true).setSize(22, 76, false).setOffset(3, 4);
    this.setDepth(3);
  }
  isProp = true;
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    this.B.enable = false;
    this.hittable = false;
    m.puff(this.x, this.y - 4);
    sfx.boom();
    m.tweens.add({
      targets: this, angle: 90 * this.fallDir, duration: 700, ease: 'Quad.In',
      onComplete: () => {
        m.cameras.main.shake(200, 0.006);
        sfx.boom(true);
        const x0 = this.x, x1 = this.x + this.fallDir * 78;
        for (let k = 0; k < 4; k++) m.puff(x0 + (x1 - x0) * (k / 3), GROUND_Y - 4);
        m.targets.getChildren().slice().forEach((e: any) => {
          if (e === this || !e.alive || !e.hittable || e.isHostage) return;
          const inX = this.fallDir > 0 ? e.x > x0 && e.x < x1 : e.x < x0 && e.x > x1;
          if (inX && e.y > GROUND_Y - 30) e.hurt(99, { kind: 'crush', x: e.x, y: e.y });
        });
        m.banner('ESMAGADOS!', 0xffa040, 900);
        this.setAlpha(0.85).setDepth(2);
      },
    });
  }
}

// ------------------------------------------------------------ Barris (vermelho explode, azul congela, verde atordoa)
export class Barrel extends Ent {
  kind: string;
  constructor(m: any, x: number, y: number, kind: string) {
    super(m, x, y, 'barrel', kind);
    this.kind = kind; this.hp = 2; this.scoreVal = 100; this.isProp = true;
    this.B.setSize(10, 14, false).setOffset(1, 2).setMaxVelocityY(MAX_FALL);
  }
  isProp = true;
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    const cx = this.x, cy = this.y - 8;
    if (this.kind === 'red') m.explode(cx, cy, 32, 6, 'p');
    else {
      const blue = this.kind === 'blue';
      for (let k = 0; k < 5; k++) {
        const img = m.add.image(cx + (Math.random() - 0.5) * 40, cy + (Math.random() - 0.5) * 16, blue ? 'ice' : 'gas').setDepth(8).setAlpha(0.9);
        m.tweens.add({ targets: img, alpha: 0, scale: 1.8, duration: blue ? 600 : 1800, onComplete: () => img.destroy() });
      }
      sfx.boom();
      m.targets.getChildren().forEach((e: any) => {
        if (e.alive && e.isEnemy && !e.isBoss && Math.abs(e.x - cx) < 46 && Math.abs(e.y - this.y) < 30) blue ? e.freeze(3000) : e.stun(2000);
      });
      m.banner(blue ? 'CONGELADOS!' : 'GAS! COF COF!', blue ? 0x90e8ff : 0xa0ff80, 900);
    }
    this.destroy();
  }
}

// ------------------------------------------------------------ Tatu (minitanque)
export class Tatu extends Phaser.Physics.Arcade.Sprite {
  m: any; hp = 6; maxHp = 6; occupied = false; alive = true; dyingAt = 0; facing = 1; aim = 0;
  nextShot = 0; nextShell = 0; isVehicle = true; enteredAt = -1; recoil = 0; nextSmoke = 0; gun: Phaser.GameObjects.Image; hint: any;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'tatu', 't0');
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.misc.add(this);
    this.setOrigin(0.5, 1).setDepth(5);
    m.depth3.add(this, 1.2, 6);
    this.B.setSize(30, 20, false).setOffset(5, 6).setMaxVelocityY(MAX_FALL);
    this.gun = m.add.image(x, y - 19, 'tatugun').setOrigin(0.15, 0.5).setDepth(5);
    this.hint = T(m, x, y - 40, '_+Z', 0xffff60).setOrigin(0.5, 1).setDepth(9);
  }
  get B() { return this.body as Phaser.Physics.Arcade.Body; }
  get onGround() { return this.B.blocked.down || this.B.touching.down; }
  tick(t: number, dt: number) {
    const m = this.m;
    this.recoil *= 0.75;
    const bob = Math.abs(this.B.velocity.x) > 1 ? Math.floor(t / 70) % 2 : 0;
    this.gun.setPosition(this.x - Math.cos(this.aim) * this.recoil, this.y - 19 + bob - Math.sin(this.aim) * this.recoil);
    if (this.occupied && t > this.nextSmoke) { this.nextSmoke = t + (Math.abs(this.B.velocity.x) > 1 ? 120 : 380); m.smokePuff(this.x - this.facing * 13, this.y - 8); }
    const near = !this.occupied && Math.abs(m.player.x - this.x) < 26 && !m.player.dead;
    this.hint.setPosition(this.x, this.y - 30).setVisible(near && Math.floor(t / 300) % 2 === 0);
    const I = m.in;
    // ejeção: funciona inclusive enquanto o Tatu pisca para explodir (GDD 5)
    if (this.occupied && I.down && I.jumpP && t > this.enteredAt) { m.player.exitVehicle(false); return; }
    if (this.dyingAt) {
      this.setAlpha(Math.floor(t / 50) % 2 ? 0.4 : 1);
      this.B.setVelocityX(0);
      if (t >= this.dyingAt) this.blowUp();
      return;
    }
    if (!this.occupied) { this.B.setVelocityX(0); return; }
    const vx = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    if (vx) this.facing = vx;
    this.B.setVelocityX(vx * 80);
    if (I.jumpP && this.onGround) this.B.setVelocityY(JUMP_V * 0.8);
    let ax = vx, ay = I.up ? -1 : 0;
    if (!ax && !ay) ax = this.facing;
    const target = Math.atan2(ay, ax);
    this.aim = Phaser.Math.Angle.RotateTo(this.aim, target, 9 * dt / 1000);
    this.gun.setRotation(this.aim);
    const tx = this.x + Math.cos(this.aim) * 15, ty = this.y - 19 + Math.sin(this.aim) * 15;
    if (I.fire && t >= this.nextShot) {
      m.spawnShot(tx, ty, this.aim + (Math.random() - 0.5) * 0.08, { kind: 'bullet', dmg: 1, speed: 420, tex: 'bullet' });
      this.nextShot = t + 80;
      sfx.shot();
      m.muzzle(tx, ty, this.aim);
      m.casing(this.x, this.y - 20, Math.cos(this.aim) >= 0 ? 1 : -1);
      this.recoil = 1.5;
    }
    if (I.bombP && t >= this.nextShell) {
      const g = new Grenade(m, tx, ty, Math.cos(this.aim) * 250, Math.sin(this.aim) * 250 - 40, 'p', 'shell', 28, 6, 1);
      g.setDepth(7);
      this.nextShell = t + 700;
      sfx.grenade();
      m.muzzle(tx, ty, this.aim);
      m.smokePuff(tx, ty);
      this.recoil = 4;
    }
    this.setFrame(vx ? 't' + (Math.floor(t / 70) % 3) : 't0');
    this.setFlipX(this.facing < 0);
    if (this.hp <= 2) this.setAlpha(Math.floor(t / 120) % 2 ? 0.6 : 1); else this.setAlpha(1);
  }
  hurt(d: number) {
    if (!this.alive || this.dyingAt) return;
    this.hp -= d;
    this.setTintFill(0xffffff);
    this.m.time.delayedCall(50, () => this.active && this.clearTint());
    sfx.hurt();
    if (this.hp <= 0) { this.dyingAt = this.m.T + 1300; this.m.banner('EJETE! _ + Z', 0xff6040, 1300); }
  }
  repair(n: number) { this.hp = Math.min(this.maxHp, this.hp + n); this.dyingAt = 0; this.setAlpha(1); }
  onBullet(b: any) { this.hurt(1); b.destroy(); }
  blowUp() {
    const m = this.m;
    this.alive = false;
    const inside = this.occupied;
    if (inside) m.player.exitVehicle(true);
    m.explode(this.x, this.y - 10, 40, 8, 'p');
    m.cameras.main.shake(250, 0.008);
    this.gun.destroy(); this.hint.destroy();
    this.destroy();
  }
}

// ------------------------------------------------------------ Cão farejador (aliado por 30 s)
export class Dog extends Phaser.Physics.Arcade.Sprite {
  m: any; until: number; nextBite = 0;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'dog', 'd0');
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.misc.add(this);
    this.setOrigin(0.5, 1).setDepth(6);
    (this.body as Phaser.Physics.Arcade.Body).setSize(12, 8, false).setOffset(2, 4).setMaxVelocityY(MAX_FALL);
    this.until = m.T + 30000;
  }
  tick(t: number) {
    const m = this.m, B = this.body as Phaser.Physics.Arcade.Body;
    if (t > this.until) {
      B.setVelocityX(-130); this.setFlipX(true); this.setFrame('d' + (Math.floor(t / 90) % 2));
      if (!m.onScreen(this.x, -20)) this.destroy();
      return;
    }
    const tgt = m.nearestEnemy(this.x, this.y - 6, 120, (e: any) => e.melee && Math.abs(e.y - this.y) < 30);
    let tx: number;
    if (tgt) {
      tx = tgt.x;
      if (Math.abs(tgt.x - this.x) < 12) {
        B.setVelocityX(0); this.setFrame('bite');
        if (t > this.nextBite) { tgt.hurt(1, { kind: 'dog', x: tgt.x, y: tgt.y - 10 }); this.nextBite = t + 500; sfx.knife(); }
        return;
      }
    } else tx = m.focus().x - 20 * m.player.facing;
    const dx = tx - this.x;
    B.setVelocityX(Math.abs(dx) > 6 ? Math.sign(dx) * 125 : 0);
    if (Math.abs(dx) > 6) this.setFlipX(dx < 0);
    this.setFrame(Math.abs(B.velocity.x) > 1 ? 'd' + (Math.floor(t / 90) % 2) : 'd0');
  }
}
