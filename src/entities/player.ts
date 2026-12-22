import Phaser from 'phaser';
import { JUMP_V, RUN_V, MAX_FALL, GROUND_Y } from '../config';
import { WEAPONS, fuseKey } from '../data/weapons';
import { sfx } from '../audio/sfx';
import { Grenade } from './projectiles';
import { legBob } from '../gfx/art';
import { ARMPOSE } from '../gfx/human';
import { GUN, GX, GY, HELD_H, HELD_W } from '../gfx/guns';

interface Slot { id: string; ammo: number; until?: number }
export const MAX_SLOTS = 4;

export class Player extends Phaser.Physics.Arcade.Sprite {
  m: any; facing = 1; dead = false; deadUntil = 0; invulnUntil = 0;
  /** Armas carregadas (posição 0 é sempre a pistola); `weapon` aponta para a que está na mão. */
  inv: Slot[] = [{ id: 'pistol', ammo: Infinity }];
  weapon: Slot = this.inv[0];
  held?: Slot;
  beam!: Phaser.GameObjects.Graphics; gun: Phaser.GameObjects.Image; recoil = 0; pose = 'fwd';
  grenades = 10; colete = false; nextShot = 0; nextBomb = 0; knifeUntil = 0; throwUntil = 0;
  dropUntil = 0; vehicle: any = null; lastCrate = { id: '', t: -99999 }; crouching = false; sweepT = 0;
  airJumps = 0; isVehicle = false; curLegs = 'stand'; wasOnGround = true; fallVy = 0; landUntil = 0; deathStart = 0;

  constructor(m: any, x: number, y: number, tex: string) {
    super(m, x, y, tex, 'stand_fwd');
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(6);
    this.gun = m.add.image(x, y, 'guns', 'pistol').setOrigin(GX / HELD_W, GY / HELD_H).setDepth(6.05);
    this.beam = m.add.graphics().setDepth(6.9);
    this.giveLoadout(1); this.colete = m.charIdx === 1;
    if (m.rank >= 7) this.setTint(0xffe07a); // general: uniforme dourado
    this.B.setSize(10, 24, false).setOffset(7, 4).setMaxVelocityY(MAX_FALL);
  }
  get B() { return this.body as Phaser.Physics.Arcade.Body; }
  get onGround() { return this.B.blocked.down || this.B.touching.down; }

  /** Coloca a arma na mão, depois da física, para não atrasar um quadro. */
  syncGun() {
    const g = this.gun, sp = this.frame.name === 'victory', show = this.visible && !this.dead && !(this.weapon.id === 'H' && this.m.T < this.knifeUntil);
    g.setVisible(show); this.beam.clear(); if (!show) return;
    const [x, y, a] = sp ? [11.6, 15.4, -28] : ARMPOSE[this.pose].gun!, b = sp ? 0 : legBob(this.curLegs), r = a * Math.PI / 180, f = this.facing;
    this.recoil *= 0.72;
    g.setTexture(...(this.m.gunTex('guns', this.weapon.id) as [string, string])).setFlipX(f < 0).setRotation(r * f).setAlpha(this.alpha);
    g.setPosition(this.x + (x - 12 - Math.cos(r) * this.recoil) * f, this.y - 28 + y + b - Math.sin(r) * this.recoil);
    if (!sp && this.m.def(this.weapon.id).beam && this.pose !== 'knife' && this.pose !== 'throw') { const q = this.muzzle(this.pose), n = 150; this.beam.lineStyle(0.8, 0xff3020, 0.5).lineBetween(q.x, q.y, q.x + Math.cos(q.a) * n, q.y + Math.sin(q.a) * n); }
  }
  giveLoadout(frac: number) {
    this.inv = [{ id: 'pistol', ammo: Infinity }];
    for (const id of this.m.loadout ?? []) this.inv.push({ id, ammo: Math.ceil(this.m.def(id).ammo * frac * this.m.mods.ammo) });
    this.weapon = this.inv[1] ?? this.inv[0];
  }
  /** Completa a munição das armas carregadas. */
  refill() { for (const s of this.inv) if (s.id !== 'pistol') s.ammo = Math.max(s.ammo, Math.ceil((this.m.def(s.id).ammo || 100) * this.m.mods.ammo)); }
  /** Troca de arma: próxima da lista ou direto pelo número. */
  swapTo(i: number) {
    const s = this.inv[i]; if (!s || s === this.weapon) return;
    this.weapon = s; this.nextShot = Math.max(this.nextShot, this.m.T + 120); this.recoil = -3;
    this.m.banner(WEAPONS[s.id].name, WEAPONS[s.id].color, 700); sfx.select();
  }

  canBeHit() { return this.m.mode !== 'treino' && !this.dead && !this.vehicle && this.m.T >= this.invulnUntil && !this.m.missionDone; }

  tick(t: number, dt: number) {
    const m = this.m, I = m.in, B = this.B;
    if (this.dead) {
      if (B.blocked.down) B.setVelocityX(0);
      const dt0 = t - this.deathStart;
      this.setFrame(dt0 < 140 ? 'die0' : dt0 < 420 && !B.blocked.down ? 'dead0' : 'dead1');
      if (t >= this.deadUntil) m.afterDeath();
      return;
    }
    if (this.vehicle) { this.setPosition(this.vehicle.x, this.vehicle.y - 4); return; }
    if (m.missionDone) { B.setVelocityX(0); if (this.onGround) this.setFrame('victory'); return; }

    const onG = this.onGround;
    // aterrissagem: quadro de impacto + poeira
    if (onG && !this.wasOnGround && this.fallVy > 160) {
      this.landUntil = t + 90;
      m.dust(this.x - 6, this.y, true); m.dust(this.x + 6, this.y);
    }
    if (!onG) this.fallVy = B.velocity.y;
    this.wasOnGround = onG;
    // entrar no veículo: ↓ + pulo perto do Tatu vazio
    if (I.down && I.jumpP && onG) {
      const v = m.misc.getChildren().find((o: any) => o.isVehicle && o.alive && !o.occupied && !o.dyingAt && Math.abs(o.x - this.x) < 26 && Math.abs(o.y - this.y) < 20);
      if (v) { this.enterVehicle(v); return; }
    }
    if (I.swapP) this.swapTo((this.inv.indexOf(this.weapon) + 1) % this.inv.length);
    else if (I.slot >= 0) this.swapTo(I.slot);
    let dir = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    this.crouching = onG && I.down;
    if (dir) this.facing = dir;
    if (I.lock && onG) dir = 0; // trava os pés: mira sem andar
    const speed = (this.crouching ? 40 : RUN_V) * m.mods.speed * (m.def(this.weapon.id).run ?? 1);
    const target = dir * speed;
    if (m.weather === 'rain' && onG) B.setVelocityX(Phaser.Math.Linear(B.velocity.x, target, 0.08));
    else B.setVelocityX(target);

    if (onG) this.airJumps = m.mods.jumps;
    else if (I.jumpP && this.airJumps > 0) { this.airJumps--; B.setVelocityY(JUMP_V * 0.92); sfx.jump(); m.puff(this.x, this.y); }
    if (I.jumpP && onG) {
      if (I.down && m.onPlatform(this)) this.dropUntil = t + 260;
      else { B.setVelocityY(JUMP_V); sfx.jump(); m.dust(this.x, this.y); }
    }
    // hitbox menor abaixado
    if (this.crouching) B.setSize(10, 13, false).setOffset(7, 15);
    else B.setSize(10, 24, false).setOffset(7, 4);

    let aim = 'fwd';
    if (I.up) aim = I.left || I.right ? 'diag' : 'up'; // cima + lado = diagonal
    else if (!onG && I.down) aim = 'down';

    if (this.weapon.until && t > this.weapon.until) this.weapon = this.held ?? this.inv[0]; // volta para a arma de antes
    if (I.fire && t >= this.nextShot) this.shoot(aim, t);
    else if (!I.fire) this.sweepT = 0;
    if (I.bombP && this.grenades > 0 && t >= this.nextBomb) this.throwGrenade(t);

    let legs: string;
    if (!onG) legs = B.velocity.y < 40 ? 'jump' : 'fall';
    else if (this.crouching) legs = 'crouch';
    else if (t < this.landUntil) legs = 'land';
    else if (Math.abs(B.velocity.x) > 5) legs = 'run' + (Math.floor(t / 72) % 8);
    else legs = Math.floor(t / 480) % 2 ? 'stand2' : 'stand';
    if (legs !== this.curLegs && (legs === 'run0' || legs === 'run4')) m.dust(this.x - this.facing * 5, this.y, this.facing < 0);
    this.curLegs = legs;
    const arms = t < this.knifeUntil ? 'knife' : t < this.throwUntil ? 'throw' : (this.crouching && aim === 'down' ? 'fwd' : aim);
    this.setFrame(`${legs}_${arms}`); this.pose = arms;
    this.setFlipX(this.facing < 0);
    this.setAlpha(t < this.invulnUntil ? (Math.floor(t / 70) % 2 ? 0.35 : 1) : 1);
  }

  muzzle(aim: string) {
    const c = legBob(this.curLegs);
    const tip = GUN[this.weapon.id].tip, f = this.facing;
    if (aim === 'up') return { x: this.x + f * 0.8, y: this.y - 20 - tip + c, a: -Math.PI / 2 };
    if (aim === 'diag') return { x: this.x + f * (2.3 + tip * 0.707), y: this.y - 18.3 - tip * 0.707 + c, a: f > 0 ? -Math.PI / 4 : -Math.PI * 3 / 4 };
    if (aim === 'down') return { x: this.x + f * 2.4, y: this.y - 9 + Math.min(tip, 8), a: Math.PI / 2 };
    return { x: this.x + f * (3.4 + tip), y: this.y - 16.4 + c, a: f > 0 ? 0 : Math.PI };
  }

  shoot(aim: string, t: number) {
    const m = this.m;
    // faca automática se houver inimigo colado (GDD 3.1)
    const close = m.targets.getChildren().find((e: any) => e.alive && e.melee && e.hittable && e.state !== 'SURRENDER' &&
      (e.x - this.x) * this.facing > -4 && (e.x - this.x) * this.facing < 18 && Math.abs(e.y - this.y) < 20);
    if (close && aim === 'fwd') {
      close.hurt(3, { kind: 'knife', x: close.x, y: close.y - 12 });
      this.knifeUntil = t + 200; this.nextShot = t + 260; m.usedKnife = true;
      sfx.knife();
      return;
    }
    const def = m.def(this.weapon.id);
    const mz = this.muzzle(aim);
    if (def.kind === 'melee') { this.hammer(t); return; }
    let a = mz.a;
    if (def.sweep) { this.sweepT += 1; a += Math.sin(this.sweepT * 0.5) * (10 * Math.PI / 180); }
    m.fireWeapon(mz.x, mz.y, a, def);
    this.recoil = def.kind === 'rocket' || def.pellets ? 3.4 : def.kind === 'laser' ? 0.8 : 1.6;
    const rage = m.charIdx === 2 && t < m.rageUntil;
    this.nextShot = t + def.rate * m.mods.rate * (m.charIdx === 2 ? 0.82 : 1) * (rage ? 0.5 : 1);
    if (this.weapon.id !== 'pistol' && !rage && m.mode !== 'treino' && !(def.save && Math.random() < def.save)) {
      this.weapon.ammo--;
      if (this.weapon.ammo <= 0) { this.inv = this.inv.filter((s) => s !== this.weapon); this.weapon = this.inv[this.inv.length - 1]; m.banner('SEM MUNICAO', 0xc0c0c0, 900); }
    }
  }

  hammer(t: number) {
    const m = this.m;
    const x0 = this.x, x1 = this.x + this.facing * 30;
    m.targets.getChildren().slice().forEach((e: any) => {
      if (!e.alive || !e.hittable) return;
      const inX = this.facing > 0 ? e.x > x0 - 4 && e.x < x1 : e.x < x0 + 4 && e.x > x1;
      if (inX && Math.abs(e.cy() - (this.y - 14)) < 26) e.hurt(5, { kind: 'melee', x: e.x, y: e.cy() });
    });
    const img = m.add.image(this.x + this.facing * 10, this.y - 16, 'items', 'hammer').setDepth(7).setOrigin(0.5, 1).setFlipX(this.facing < 0);
    img.setAngle(-90 * this.facing);
    m.tweens.add({ targets: img, angle: 60 * this.facing, duration: 140, onComplete: () => img.destroy() });
    this.knifeUntil = t + 180; this.nextShot = t + WEAPONS.H.rate;
    sfx.knife();
  }

  throwGrenade(t: number) {
    const m = this.m;
    this.grenades--;
    const vx = this.facing * 135 + this.B.velocity.x * 0.4;
    new Grenade(m, this.x + this.facing * 4, this.y - 22, vx, -210, 'p');
    this.throwUntil = t + 220; this.nextBomb = t + 350;
    sfx.grenade();
  }

  setWeapon(id: string, ammo?: number, until?: number) {
    if (until) { if (!this.weapon.until) this.held = this.weapon; this.weapon = { id, ammo: Infinity, until }; return; } // temporária (martelo): não ocupa espaço
    if (id === 'pistol') { this.weapon = this.inv[0]; return; }
    const n = ammo ?? Math.ceil(this.m.def(id).ammo * this.m.mods.ammo), has = this.inv.find((s) => s.id === id);
    if (has) { has.ammo += n; this.weapon = has; return; }
    const s = { id, ammo: n };
    if (this.inv.length < MAX_SLOTS) this.inv.push(s);
    else this.inv[Math.max(1, this.inv.indexOf(this.weapon))] = s; // cheio: troca a que está na mão
    this.weapon = s;
  }

  /** Caixa de arma; duas caixas diferentes em até 5 s viram arma híbrida (GDD 15.1). */
  pickCrate(letter: string) {
    const m = this.m;
    if (letter === 'G') { this.grenades += 10; m.banner('GRANADAS +10', 0x80ff80, 900); sfx.crate(); return; }
    const t = m.T;
    const cur = this.weapon.id;
    const base = WEAPONS[letter];
    if (this.lastCrate.id === cur && cur !== letter && t - this.lastCrate.t <= 5000) {
      const key = fuseKey(cur, letter);
      const hy = WEAPONS[key];
      if (hy) {
        m.fused = true;
        const ammo = Math.round((this.weapon.ammo + base.ammo) * 0.5);
        this.inv = this.inv.filter((s) => s !== this.weapon);
        this.setWeapon(key, ammo);
        this.lastCrate = { id: '', t: -99999 };
        m.banner('FUSAO! ' + hy.name, 0xffe040, 1500);
        m.flashScreen(0xffffff, 0.5);
        sfx.fuse();
        return;
      }
    }
    this.setWeapon(letter);
    this.lastCrate = { id: letter, t };
    m.banner('ARMA NOVA! ' + base.name, base.color, 1100);
    sfx.crate();
  }

  hurt() {
    if (!this.canBeHit()) return;
    if (this.colete) {
      this.colete = false;
      this.invulnUntil = this.m.T + 1200;
      this.m.banner('O COLETE SEGUROU!', 0x80ff80, 900);
      sfx.hurt();
      return;
    }
    this.die();
  }

  die() {
    const m = this.m;
    if (this.dead) return;
    this.dead = true;
    this.deadUntil = m.T + 1400; this.deathStart = m.T;
    this.setVisible(true).setAlpha(1);
    this.B.enable = true;
    this.setFrame('dead0');
    this.B.setSize(10, 24, false).setOffset(7, 4);
    this.B.setVelocity(-this.facing * 60, -160);
    sfx.die();
    m.onPlayerDeath();
  }

  respawn() {
    const m = this.m;
    this.dead = false;
    this.setPosition(m.camX + 50, 30);
    this.B.setVelocity(0, 0);
    this.invulnUntil = m.T + 2200;
    this.giveLoadout(0.5);
    this.grenades = Math.max(10, this.grenades);
    this.colete = m.charIdx === 1;
  }

  enterVehicle(v: any) {
    this.vehicle = v; v.occupied = true; v.enteredAt = this.m.T;
    this.setVisible(false);
    this.B.enable = false;
    this.m.usedVehicle = true;
    this.m.banner('TATU!', 0x80ff80, 700);
    sfx.crate();
  }

  exitVehicle(kill: boolean) {
    const v = this.vehicle;
    if (!v) return;
    v.occupied = false;
    this.vehicle = null;
    this.setVisible(true);
    this.B.enable = true;
    this.setPosition(v.x, v.y - 26);
    this.B.setVelocity(0, -230);
    this.invulnUntil = this.m.T + 1000;
    if (kill) { this.invulnUntil = 0; this.die(); }
  }

  victory() { this.setFrame('victory'); this.B.setVelocityX(0); if (this.y > GROUND_Y) this.y = GROUND_Y; }
}
