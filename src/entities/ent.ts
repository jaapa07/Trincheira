import Phaser from 'phaser';
import { kitOn } from '../gfx/kit';
import { sfx } from '../audio/sfx';

/** Profundidade 3D por textura: [recuo, fatias]. */
const DEPTHS: Record<string, [number, number]> = { den: [2, 10], tower: [1.6, 8], barrel: [1.1, 5], hull: [2, 10], arm: [1, 5], cauldron: [1.2, 6], cabin: [1.8, 9] };

/** Base de tudo que pode levar dano (inimigos, reféns, destrutíveis, partes do chefe). */
export class Ent extends Phaser.Physics.Arcade.Sprite {
  hp = 1; maxHp = 1; alive = true; hittable = true; usesGround = true;
  isEnemy = false; isHostage = false; melee = false; knifeBonus = false; isBoss = false;
  radius = 8; lockTag: string | null = null; neutralized = false; scoreVal = 0; invuln = false;
  frozenUntil = 0; stunUntil = 0; alwaysTick = false; isProp = false;
  baseTint = 0;
  m: any;
  constructor(m: any, x: number, y: number, tex: string, frame?: string) {
    super(m, x, y, tex, frame);
    this.m = m;
    m.add.existing(this);
    m.physics.add.existing(this);
    m.targets.add(this);
    this.setOrigin(0.5, 1).setDepth(5);
    const d = DEPTHS[tex]; if (d && !(kitOn() && tex === 'cabin')) m.depth3.add(this, d[0], kitOn() && tex !== 'arm' && tex !== 'cauldron' ? Math.ceil(d[1] / 2) : d[1]);
  }
  /** Inimigos especiais voltam para a própria cor, não para o branco. */
  clearTint() { super.clearTint(); if (this.baseTint) this.setTint(this.baseTint); return this; }
  get B() { return this.body as Phaser.Physics.Arcade.Body; }
  tick(_t: number, _dt: number) {}
  /** true enquanto congelado ou atordoado (barris azul/verde). */
  disabled(t: number) {
    if (t < this.frozenUntil) { this.B.setVelocityX(0); this.setTint(0x90e8ff); return true; }
    if (this.frozenUntil) { this.frozenUntil = 0; this.clearTint(); }
    if (t < this.stunUntil) { this.B.setVelocityX(0); this.setTint(0xa0ff80); return true; }
    if (this.stunUntil) { this.stunUntil = 0; this.clearTint(); }
    return false;
  }
  freeze(ms: number) { this.frozenUntil = this.m.T + ms; }
  stun(ms: number) { this.stunUntil = this.m.T + ms; }
  hurt(d: number, src?: any) {
    if (!this.alive || !this.hittable) return;
    if (this.invuln) { this.m.spark(src?.x ?? this.x, src?.y ?? this.y - 10); sfx.tink(); return; }
    this.hp -= d;
    if (this.isBoss) this.m.gainFury(0.008);
    this.flash();
    if ((this.isBoss || this.isProp) && Math.random() < 0.5) this.m.spark(src?.x ?? this.x, src?.y ?? this.cy());
    if (this.hp <= 0) { this.alive = false; this.die(src); }
  }
  flash() {
    this.setTintFill(0xffffff);
    this.m.time.delayedCall(50, () => { if (this.active) this.clearTint(); });
  }
  die(src?: any) { this.m.onKilled(this, src); this.destroy(); }
  onTouch(_p: any) {}
  cy() { return this.y - this.displayHeight / 2; }
}
