import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam, R } from '../gfx/hd';
import { Inp } from '../util/input';
import { isTouchDevice, okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { Card, drawCards } from '../data/meta';

/** Escolha de uma carta: a missão fica parada por baixo. */
export class Cards extends Phaser.Scene {
  inp!: Inp; m: any; sel = 0; list: Card[] = []; boxes: Phaser.GameObjects.Container[] = []; bgs: Phaser.GameObjects.Rectangle[] = []; age = 0; done = false; hint: any;
  constructor() { super('Cards'); }
  create() {
    hdCam(this); this.inp = new Inp(this); this.inp.read();
    this.m = this.scene.get('Mission'); this.age = 0; this.done = false; this.boxes = [];
    this.add.rectangle(0, 0, W, H, 0x080418, 0.72).setOrigin(0);
    T(this, W / 2, 36, 'ESCOLHA UMA CARTA', 0xffe040, 2).setOrigin(0.5);
    T(this, W / 2, 54, 'VALE ATE O FIM DA PARTIDA', 0xc0c0d8).setOrigin(0.5);
    this.hint = T(this, W / 2, 196, '', 0xc0c0c0).setOrigin(0.5);
    this.deal();
    this.input.on('pointerdown', (p: any) => {
      const x = p.x / R, y = p.y / R; if (y < 66 || y > 186) return;
      const i = this.boxes.findIndex((b) => Math.abs(b.x - x) < this.cw() / 2 + 2); if (i >= 0) { this.sel = i; this.pick(); }
    });
  }
  cw() { return this.list.length > 3 ? 71 : 88; }
  deal() {
    this.boxes.forEach((b) => b.destroy()); this.boxes = []; this.bgs = [];
    const m = this.m; this.list = drawCards(m.charIdx === 3 ? 4 : 3, m.taken, m.rand);
    const n = this.list.length, w = this.cw(); this.sel = Math.floor((n - 1) / 2);
    this.list.forEach((c, i) => {
      const bg = this.add.rectangle(0, 0, w, 112, 0x241c48, 0.97), k = n > 3 ? 0.8 : 1;
      const top = this.add.rectangle(0, -45, w - 4, 18, c.color, 0.28);
      const gl = this.add.image(0, -12, 'glow').setScale(1.2, 0.95).setTint(c.color).setAlpha(0.55).setBlendMode('ADD');
      const ic = this.add.image(0, -12, c.icon[0], c.icon[1]);
      ic.setScale(Math.min(w * 0.62 / ic.width, 32 / ic.height));
      const own = m.taken[c.id] ?? 0;
      const tx = [T(this, 0, -45, c.name, 0xffffff), T(this, 0, 18, c.txt[0], 0xffffff), T(this, 0, 29, c.txt[1], 0xffffff), T(this, 0, 45, own ? `VOCE TEM ${own}` : 'NOVA', own ? 0xffc060 : 0x80ff80)];
      tx.forEach((q) => { q.setOrigin(0.5); q.setScale(Math.min(k, (w - 6) / q.width)); });
      const b = this.add.container(W / 2 + (i - (n - 1) / 2) * (w + 4), 320, [bg, top, gl, ic, ...tx]);
      this.tweens.add({ targets: b, y: 126, duration: 260, delay: i * 70, ease: 'Back.Out' });
      this.boxes.push(b); this.bgs.push(bg);
    });
    this.hint.setText(`< > ESCOLHER  ${okKey()} PEGAR` + (m.rerolls > 0 ? `  ${isTouchDevice() ? 'ARMA' : 'Q'} TROCAR` : ''));
    sfx.crate();
  }
  pick() {
    if (this.done || this.age < 450) return; // evita escolher sem querer com o tiro apertado
    this.done = true; const c = this.list[this.sel], m = this.m;
    sfx.fuse(); this.tweens.add({ targets: this.boxes[this.sel], scale: 1.12, yoyo: true, duration: 110 });
    this.time.delayedCall(260, () => { this.scene.resume('Mission'); m.takeCard(c); this.scene.stop(); });
  }
  update(_t: number, dt: number) {
    this.age += dt; const I = this.inp.read(), n = this.list.length; if (this.done) return;
    if (!n) { this.done = true; this.scene.resume('Mission'); this.scene.stop(); return; }
    if (I.leftP) { this.sel = (this.sel + n - 1) % n; sfx.select(); }
    if (I.rightP) { this.sel = (this.sel + 1) % n; sfx.select(); }
    if (I.swapP && this.m.rerolls > 0 && this.age > 450) { this.m.rerolls--; this.age = 0; this.deal(); return; }
    this.bgs.forEach((b, i) => b.setStrokeStyle(i === this.sel ? 2 : 1, i === this.sel ? 0xffe040 : 0x7868b0).setFillStyle(i === this.sel ? 0x40307c : 0x241c48, 0.97));
    if (I.startP || I.fireP || I.jumpP) this.pick();
  }
}
