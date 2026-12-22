import { Ent } from './ent';
import { T } from '../gfx/font';

/** Alvo do campo de testes: não morre e mostra o dano de cada acerto. */
export class Dummy extends Ent {
  constructor(m: any, x: number, y: number) {
    super(m, x, y, 'soldier', 'stand_fwd');
    this.isEnemy = true; this.hp = 1e9; this.setFlipX(true); this.baseTint = 0xffd890; this.setTint(this.baseTint);
    this.B.setSize(10, 24, false).setOffset(7, 4);
  }
  tick(t: number) { this.disabled(t); this.B.setVelocityX(0); }
  hurt(d: number) {
    this.flash(); this.m.damageLog.push([this.m.T, d]);
    const t = T(this.m, this.x + (Math.random() - 0.5) * 14, this.y - 30, d < 10 ? String(Math.round(d * 10) / 10) : String(Math.round(d)), d >= 3 ? 0xffe040 : 0xffffff).setOrigin(0.5).setDepth(26);
    this.m.tweens.add({ targets: t, y: t.y - 16, alpha: 0, duration: 500, onComplete: () => t.destroy() });
  }
}
