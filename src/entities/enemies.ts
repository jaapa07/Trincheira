import Phaser from 'phaser';
import { Ent } from './ent';
import { MAX_FALL, W } from '../config';
import { sfx } from '../audio/sfx';
import { T } from '../gfx/font';

// ------------------------------------------------------------ Soldado (Legião Ferrugem)
// Máquina de estados: IDLE → ALERT → ATTACK ⇄ RELOAD → (FLEE | SURRENDER | RUNAWAY) → morto
export class Soldier extends Ent {
  state = 'IDLE'; st = 0; nextShot = 0; shots = 0; facing = -1; kind: string;
  para: Phaser.GameObjects.Image | null = null; knifeWind = 0; knifeUntil = 0; throwUntil = 0;
  elite = ''; fleeUntil = 0; dying = false; dieAt = 0;
  deathKind = 'shot'; deathStart = 0; landed = false; burnFx: Phaser.GameObjects.Sprite | null = null; nextSweat = 0;

  constructor(m: any, x: number, y: number, kind = 'rifle') {
    super(m, x, y, kind === 'grenadier' ? 'grenadier' : 'soldier', 'stand_fwd');
    this.kind = kind;
    this.isEnemy = true; this.melee = true; this.knifeBonus = true;
    this.hp = 1; this.scoreVal = 100;
    this.B.setSize(10, 24, false).setOffset(7, 4).setMaxVelocityY(MAX_FALL);
    if (kind === 'para') {
      this.para = m.add.image(x, y - 26, 'parachute').setOrigin(0.5, 1).setDepth(5);
      this.B.setMaxVelocityY(45);
      this.alwaysTick = true;
    }
  }

  tick(t: number) {
    const m = this.m, B = this.B;
    if (this.dying) { this.dyingTick(t); return; }
    const onG = B.blocked.down || B.touching.down;
    if (this.para) {
      this.para.setPosition(this.x, this.y - 20);
      if (onG) { this.para.destroy(); this.para = null; B.setMaxVelocityY(MAX_FALL); this.state = 'ATTACK'; this.alwaysTick = false; }
      else { this.setFrame('jump_fwd'); this.setFlipX(m.focus().x < this.x); return; }
    }
    if (this.disabled(t)) return;
    const p = m.focus();
    const dx = p.x - this.x;
    switch (this.state) {
      case 'IDLE':
        B.setVelocityX(0);
        if (m.onScreen(this.x, 10)) {
          this.state = 'ALERT'; this.st = t + 300; this.facing = Math.sign(dx) || -1;
          if (B.blocked.down || B.touching.down) B.setVelocityY(-110);
          const e = m.add.image(this.x, this.y - 30, 'excl').setOrigin(0.5, 1).setDepth(8);
          m.time.delayedCall(350, () => e.destroy());
          sfx.alert();
        }
        break;
      case 'ALERT':
        B.setVelocityX(0);
        if (t >= this.st) { this.state = 'ATTACK'; this.nextShot = t + 200 + Math.random() * 600; }
        break;
      case 'ATTACK': {
        this.facing = Math.sign(dx) || this.facing;
        const adx = Math.abs(dx);
        let vx = 0;
        if (adx < 15 && Math.abs(p.y - this.y) < 20 && !p.isVehicle && this.kind !== 'grenadier') {
          if (!this.knifeWind) this.knifeWind = t + 380;
          else if (t >= this.knifeWind) {
            this.knifeWind = 0; this.knifeUntil = t + 200;
            if (Math.abs(m.focus().x - this.x) < 17) m.hurtPlayer(this);
          }
        } else {
          this.knifeWind = 0;
          if (adx > 150) vx = this.facing * 40; else if (adx < 60) vx = -this.facing * 30;
          if (t >= this.nextShot && m.onScreen(this.x, 0)) this.attack(t);
        }
        B.setVelocityX(vx);
        break;
      }
      case 'RELOAD':
        B.setVelocityX(0);
        if (t >= this.st) this.state = 'ATTACK';
        break;
      case 'FLEE':
        B.setVelocityX(this.facing * 80);
        if (t >= this.fleeUntil) this.state = 'ATTACK';
        break;
      case 'RUNAWAY':
        B.setVelocityX(this.facing * 95);
        if (!m.onScreen(this.x, -40)) this.destroy();
        return this.frameFor(t, onG);
      case 'SURRENDER':
        B.setVelocityX(0);
        break;
    }
    this.frameFor(t, onG);
  }

  frameFor(t: number, onG: boolean) {
    if (!this.active) return;
    const B = this.B;
    let f: string;
    if (this.state === 'SURRENDER') f = Math.floor(t / 90) % 2 ? 'surrender2' : 'surrender';
    else if (this.state === 'FLEE' || this.state === 'RUNAWAY') {
      f = 'flee' + (Math.floor(t / 80) % 4);
      if (t > this.nextSweat) {
        this.nextSweat = t + 260;
        this.m.debris(this.x - this.facing * 3, this.y - 26, undefined as any, -this.facing * 30, -60, 'sweat');
      }
    } else {
      const legs = !onG ? (B.velocity.y < 40 ? 'jump' : 'fall')
        : Math.abs(B.velocity.x) > 1 ? 'run' + (Math.floor(t / 85) % 8)
        : Math.floor(t / 480) % 2 ? 'stand2' : 'stand';
      const arms = t < this.throwUntil ? 'throw' : t < this.knifeUntil ? 'knife' : 'fwd';
      f = `${legs}_${arms}`;
    }
    this.setFrame(f);
    this.setFlipX(this.facing < 0);
  }

  dyingTick(t: number) {
    const m = this.m, B = this.B, age = t - this.deathStart;
    const onG = B.blocked.down || B.touching.down;
    if (onG && age > 80 && !this.landed) {
      this.landed = true;
      if (this.deathKind !== 'burn') { m.dust(this.x, this.y); B.setVelocityX(B.velocity.x * 0.3); }
      if (this.deathKind === 'blast') { m.tweens.killTweensOf(this); this.setAngle(0); }
    }
    if (onG) B.setVelocityX(B.velocity.x * 0.85);
    switch (this.deathKind) {
      case 'blast': if (this.landed) this.setFrame('dead1'); break;
      case 'burn':
        if (age < 900) {
          this.setFrame(Math.floor(t / 90) % 2 ? 'burn1' : 'burn0');
          this.setTint(0x6a3018);
          B.setVelocityX((this.flipX ? 1 : -1) * 70);
          if (this.burnFx) this.burnFx.setPosition(this.x, this.y - 12);
        } else {
          if (this.burnFx) { this.burnFx.destroy(); this.burnFx = null; m.smokePuff(this.x, this.y - 10); }
          this.setFrame('ash'); this.clearTint(); B.setVelocityX(0);
        }
        break;
      case 'shot':
        this.setFrame(age < 140 ? 'die0' : !this.landed ? 'dead0' : 'dead1');
        break;
    }
    if (t > this.dieAt - 300) this.setVisible(Math.floor(t / 60) % 2 === 0);
    if (t > this.dieAt) { if (this.burnFx) this.burnFx.destroy(); this.destroy(); }
  }

  attack(t: number) {
    const m = this.m;
    const mul = m.diffMul * (this.elite === 'veloz' ? 0.45 : 1);
    if (this.kind === 'grenadier') {
      const p = m.focus();
      const dx = Phaser.Math.Clamp(p.x - this.x, -170, 170);
      m.enemyGrenade(this.x + this.facing * 6, this.y - 22, dx * 1.15, -230);
      this.throwUntil = t + 260;
      this.nextShot = t + 2600 * mul;
    } else {
      m.enemyShot(this.x + this.facing * 11, this.y - 16, this.facing);
      this.shots++;
      if (this.shots >= 3) { this.shots = 0; this.state = 'RELOAD'; this.st = t + 1000; }
      this.nextShot = t + (1100 + Math.random() * 900) * mul;
    }
  }

  surrender() {
    if (!this.alive || this.dying || ['SURRENDER', 'RUNAWAY'].includes(this.state) || this.para) return;
    this.state = 'SURRENDER';
    this.m.neutralize(this);
  }
  runaway(drop: boolean) {
    if (!this.alive || this.dying || this.para) return;
    this.state = 'RUNAWAY';
    this.facing = this.m.focus().x < this.x ? 1 : -1;
    this.alwaysTick = true;
    this.m.neutralize(this);
    if (drop) this.m.dropRandom(this.x, this.y - 12);
  }
  scare(t: number) {
    if (this.state !== 'ATTACK' && this.state !== 'RELOAD') return;
    this.state = 'FLEE'; this.fleeUntil = t + 1500;
    this.facing = this.m.focus().x < this.x ? 1 : -1;
  }
  onTouch() {
    if (this.state === 'SURRENDER' && this.alive) {
      // revista: o rendido solta um item e foge
      this.m.dropRandom(this.x, this.y - 12);
      this.m.addScore(100, this.x, this.y - 30);
      sfx.pickup();
      this.runaway(false);
    }
  }
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    if (this.elite) {
      m.dropRandom(this.x, this.y - 12);
      if (this.elite === 'bomba') { const x = this.x, y = this.y - 10; m.banner('CUIDADO!', 0xff6040, 500); m.time.delayedCall(550, () => m.explode(this.active ? this.x : x, y, 24, 2, 'e')); }
    }
    if (this.para) { this.para.destroy(); this.para = null; }
    this.dying = true; this.deathStart = m.T; this.landed = false;
    const k = src?.kind;
    const away = src && typeof src.x === 'number' ? (this.x >= src.x ? 1 : -1) : -this.facing;
    this.setFlipX(away > 0);
    this.B.setMaxVelocityY(MAX_FALL);
    if (k === 'explosion' || k === 'rocket' || k === 'melee') {
      this.deathKind = 'blast'; this.dieAt = m.T + 1300;
      this.setFrame('blast');
      this.B.setVelocity(away * (70 + Math.random() * 40), -230);
      m.tweens.add({ targets: this, angle: away * 360, duration: 600 });
    } else if (k === 'fire') {
      this.deathKind = 'burn'; this.dieAt = m.T + 1500;
      this.setFrame('burn0');
      this.burnFx = m.add.sprite(this.x, this.y - 12, 'flame').setDepth(6).play('flame');
      this.B.setVelocity(0, -40);
    } else if (k === 'crush') {
      this.deathKind = 'crush'; this.dieAt = m.T + 900;
      this.setFrame('dead1'); this.setScale(1.3, 0.35);
      this.B.setVelocity(0, 0);
    } else {
      this.deathKind = 'shot'; this.dieAt = m.T + 1000;
      this.setFrame('die0');
      this.B.setVelocity(away * 55, -120);
    }
    this.alwaysTick = true;
    if (Math.random() < 0.08) m.dropRandom(this.x, this.y - 10);
  }
}

// ------------------------------------------------------------ Siri-Couraça
export class Crab extends Ent {
  facing = -1; nextSpit = 0; spitUntil = 0;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'crab', 'w0');
    this.isEnemy = true; this.melee = true;
    this.hp = 3; this.scoreVal = 300;
    this.B.setSize(18, 10, false).setOffset(3, 6).setMaxVelocityY(MAX_FALL);
    this.nextSpit = m.T + 1200 + Math.random() * 800;
  }
  tick(t: number) {
    const m = this.m;
    if (!this.alive) return;
    if (this.disabled(t)) return;
    if (!m.onScreen(this.x, -30)) { this.B.setVelocityX(0); return; }
    const p = m.focus();
    const dx = p.x - this.x;
    this.facing = Math.sign(dx) || this.facing;
    if (this.B.blocked.down) this.B.setVelocityX(Math.abs(dx) > 18 ? this.facing * 28 : 0);
    if (t > this.nextSpit && m.onScreen(this.x, 0)) {
      m.bubble(this.x, this.y - 10, this.facing);
      this.nextSpit = t + 2200 + Math.random() * 900;
      this.spitUntil = t + 250;
    }
    const moving = Math.abs(this.B.velocity.x) > 1;
    this.setFrame(t < this.spitUntil ? 'spit' : 'w' + (Math.floor(t / (moving ? 90 : 260)) % 2));
  }
  onTouch() { if (this.alive) this.m.hurtPlayer(this); }
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    this.setFrame('dead').setFlipY(true);
    this.alwaysTick = true;
    this.B.setVelocity((src && typeof src.x === 'number' && src.x > this.x ? -1 : 1) * 40, -150).setBounce(0.3);
    m.puff(this.x, this.y - 6);
    m.tweens.add({ targets: this, alpha: 0, duration: 400, delay: 700, onComplete: () => this.destroy() });
  }
}

// ------------------------------------------------------------ Toca de siris
export class Den extends Ent {
  nextSpawn = 0; crabs: Crab[] = [];
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'den', 'ok');
    this.hp = this.maxHp = 15; this.scoreVal = 2000; this.isProp = true;
    this.usesGround = false; this.radius = 18;
    this.B.setAllowGravity(false).setImmovable(true);
    this.B.setSize(36, 24, false).setOffset(4, 6);
    this.setDepth(4);
  }
  isProp = true;
  tick(t: number) {
    const m = this.m;
    if (!m.onScreen(this.x, 0)) return;
    if (t > this.nextSpawn) {
      this.crabs = this.crabs.filter((c) => c.active && c.alive);
      if (this.crabs.length < 3) {
        const c = new Crab(m, this.x, this.y - 6);
        c.B.setVelocity((m.focus().x < this.x ? -1 : 1) * 50, -140);
        this.crabs.push(c);
      }
      this.nextSpawn = t + 2500;
    }
    if (this.hp < this.maxHp / 2) this.setFrame('hit');
  }
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    m.explode(this.x, this.y - 12, 22, 0, 'p');
    for (let i = 0; i < 5; i++) m.spawnPickup('crab', this.x, this.y - 14, { vx: (Math.random() - 0.5) * 160, vy: -170, run: true, life: 3500 });
    this.destroy();
  }
}

// ------------------------------------------------------------ Caçador (GDD 15.9)
export class Hunter extends Ent {
  side = 1; sideSwap = 0; nextShot = 0; nextPuff = 0; jet: Phaser.GameObjects.Sprite; facing = -1;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'hunter', 'jump_fwd');
    this.isEnemy = true; this.hp = this.maxHp = 20; this.scoreVal = 20000;
    this.usesGround = false; this.alwaysTick = true;
    this.B.setAllowGravity(false).setSize(12, 24, false).setOffset(6, 4);
    this.jet = m.add.sprite(x, y, 'jetflame').setOrigin(0.5, 0).setDepth(5).play('jetflame');
    this.nextShot = m.T + 1500; this.sideSwap = m.T + 4000;
  }
  tick(t: number) {
    const m = this.m;
    const p = m.focus();
    if (t > this.sideSwap) { this.side *= -1; this.sideSwap = t + 4000; }
    const tx = Phaser.Math.Clamp(p.x + this.side * 70, m.camX + 20, m.camX + W - 20);
    const ty = 86 + Math.sin(t / 400) * 14;
    this.B.setVelocity((tx - this.x) * 1.8, (ty - this.y) * 1.8);
    this.facing = Math.sign(p.x - this.x) || 1;
    this.setFlipX(this.facing < 0);
    this.jet.setPosition(this.x - this.facing * 5, this.y - 7).setFlipX(this.facing < 0);
    if (t > this.nextPuff) { this.nextPuff = t + 110; m.smokePuff(this.x - this.facing * 5, this.y + 4); }
    if (t > this.nextShot) {
      const a = Math.atan2(p.y - 14 - (this.y - 16), p.x - this.x);
      m.enemyShotAngle(this.x + this.facing * 10, this.y - 16, a, 170);
      this.nextShot = t + 900;
    }
  }
  die(src?: any) {
    const m = this.m;
    m.onKilled(this, src);
    m.explode(this.x, this.y - 14, 22, 0, 'p');
    this.jet.destroy();
    m.hunterDown();
    this.destroy();
  }
}

// ------------------------------------------------------------ Major Cravo (rival recorrente, GDD 15.6)
export class Cravo extends Ent {
  nextDust = 0;
  phase = 'walk'; st = 0; stopX: number; speech: any = null; barrow: Phaser.GameObjects.Image | null = null; hits = 0;
  constructor(m: any, x: number, y: number) {
    super(m, x, y, m.cravoHelmetLost ? 'cravo2' : 'cravo', 'stand_fwd');
    this.hp = 99; this.usesGround = true; this.alwaysTick = true;
    this.B.setSize(10, 24, false).setOffset(7, 4);
    this.stopX = m.camX + W - 70;
    this.setFlipX(true);
  }
  tick(t: number) {
    const m = this.m;
    if (this.phase === 'walk') {
      this.B.setVelocityX(-50);
      this.setFrame('run' + (Math.floor(t / 85) % 8) + '_fwd');
      if (this.x <= this.stopX) {
        this.phase = 'taunt'; this.B.setVelocityX(0); this.st = t + 2600;
        this.speech = m.say(this.x, this.y - 32, 'HA! VOCES NUNCA\nME PEGARAO!');
      }
    } else if (this.phase === 'taunt') {
      this.setFrame(Math.floor(t / 300) % 2 ? 'victory' : 'stand_fwd');
      if (t > this.st) {
        this.phase = 'flee';
        this.speech?.destroy(); this.speech = null;
        this.barrow = m.add.image(this.x + 8, this.y, 'wheelbarrow').setOrigin(0.5, 1).setDepth(5);
        this.setFlipX(false);
      }
    } else {
      this.B.setVelocityX(150);
      this.setFrame('flee' + (Math.floor(t / 70) % 4));
      this.barrow?.setPosition(this.x + 10, this.y + (Math.floor(t / 70) % 2));
      if (t > this.nextDust) { this.nextDust = t + 120; m.dust(this.x - 4, this.y, true); }
      if (this.x > m.camX + W + 30) { this.barrow?.destroy(); this.speech?.destroy(); this.destroy(); }
    }
  }
  hurt(_d: number, src?: any) {
    const m = this.m;
    if (m.cravoHelmetLost) { m.spark(src?.x ?? this.x, src?.y ?? this.y - 20); sfx.tink(); return; }
    this.flash();
    if (++this.hits >= 3) {
      m.cravoHelmetLost = true;
      m.registry.set('cravoHelmetLost', true);
      this.setTexture('cravo2', this.frame.name);
      m.spawnPickup('helmet', this.x, this.y - 28, { vx: -40, vy: -160 });
      m.banner('CRAVO PERDEU O CAPACETE!', 0xffd040, 1800);
      m.addScore(5000, this.x, this.y - 34);
    }
  }
}

export function speech(m: any, x: number, y: number, text: string) {
  const c = m.add.container(x, y).setDepth(25);
  const t = T(m, 0, 0, text, 0xffffff).setOrigin(0.5, 1);
  const bg = m.add.rectangle(0, 2, t.displayWidth + 6, t.displayHeight + 4, 0x000000, 0.7).setOrigin(0.5, 1);
  c.add([bg, t]);
  return c;
}
