import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam, R, tile } from '../gfx/hd';
import { kitOn } from '../gfx/kit';
import { Inp } from '../util/input';
import { okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { Build, savedBuilds } from '../data/parts';
import { gunTex } from '../gfx/parts';
import { rankNow } from '../data/meta';
import { WEAPONS } from '../data/weapons';

const IDS = ['M', 'E', 'F', 'R', 'S', 'L'];
let PICKS = 2;
const INFO: Record<string, { txt: string; dano: number; cad: number; alc: number }> = {
  M: { txt: 'RAJADA SEM PARAR', dano: 2, cad: 5, alc: 5 },
  E: { txt: '5 TIROS EM LEQUE', dano: 4, cad: 3, alc: 4 },
  F: { txt: 'FOGO ATRAVESSA INIMIGOS', dano: 4, cad: 3, alc: 1 },
  R: { txt: 'PERSEGUE O ALVO E EXPLODE', dano: 5, cad: 2, alc: 5 },
  S: { txt: 'ESTILHACOS NO IMPACTO', dano: 3, cad: 3, alc: 4 },
  L: { txt: 'RAIO QUE ATRAVESSA TUDO', dano: 3, cad: 5, alc: 5 },
};
const SLICES = 12;

/** Arsenal: escolha de duas armas antes da missão, com a arma girando em 3D. */
export class Arsenal extends Phaser.Scene {
  inp!: Inp; char = 0; sel = 0; picked: string[] = []; left = 25; done = false; t = 0;
  builds: Record<string, Build> = {}; cards: any[] = []; big: Phaser.GameObjects.Image[] = []; tx: any = {}; g!: Phaser.GameObjects.Graphics;
  constructor() { super('Arsenal'); }
  create(d: any) {
    this.builds = savedBuilds(); hdCam(this); PICKS = rankNow() >= 3 ? 3 : 2; // a patente de sargento libera a terceira arma
    this.inp = new Inp(this); this.inp.read(); // descarta o botão que ainda está apertado
    Object.assign(this, { char: d?.char ?? 0, sel: 0, picked: [], left: 25, done: false, t: 0, cards: [], big: [] });
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(0x504878);
    tile(this, 0, 96, W, 128, 'mid').setTint(0x302850);
    this.add.rectangle(0, 0, W, H, 0x0c0820, 0.5).setOrigin(0);
    this.add.image(92, 72, 'glow').setScale(3, 1.9).setTint(0xff9050).setAlpha(0.4).setBlendMode('ADD');
    this.tx.title = T(this, W / 2, 14, '', 0xffe040).setOrigin(0.5);
    this.tx.time = T(this, W - 8, 8, '', 0xffffff).setOrigin(1, 0);
    // fatias da arma: de trás para a frente
    for (let i = 0; i < SLICES; i++) this.big.push(this.add.image(92, 74, 'gunBig', 'M'));
    this.tx.name = T(this, 184, 36, '', 0xffffff);
    this.tx.txt = T(this, W / 2, 122, '', 0xe0e0f0).setOrigin(0.5);
    ['DANO', 'CADENCIA', 'ALCANCE', 'MUNICAO'].forEach((n, i) => T(this, 184, 52 + i * 14, n, 0xc0c0d8));
    this.g = this.add.graphics();
    IDS.forEach((id, i) => {
      const x = 32 + i * 48, bg = this.add.rectangle(x, 158, 44, 40, 0x241c48, 0.9);
      const icon = this.add.image(x, 154, ...gunTex(this, 'gunIcon', id, this.builds[id])).setScale(kitOn() ? 2 : 1.5);
      const n = T(this, x, 171, id, WEAPONS[id].color).setOrigin(0.5), tag = T(this, x + 15, 145, '', 0x80ff80).setOrigin(0.5);
      this.cards.push({ bg, icon, n, tag });
    });
    T(this, W / 2, 194, 'PISTOLA SEMPRE COM VOCE', 0x9090b0).setOrigin(0.5);
    T(this, W / 2, 209, `< > ESCOLHER   ${okKey()} PEGAR`, 0xc0c0c0).setOrigin(0.5);
    this.input.on('pointerdown', (p: any) => {
      const i = Math.round((p.x / R - 32) / 48), y = p.y / R;
      if (y > 134 && y < 182 && i >= 0 && i < IDS.length) { this.sel = i; this.pick(); }
    });
  }
  pick() {
    if (this.done) return;
    const id = IDS[this.sel];
    if (this.picked.includes(id)) { this.picked = this.picked.filter((q) => q !== id); sfx.tink(); return; }
    this.picked.push(id); sfx.crate();
    this.tweens.add({ targets: this.cards[this.sel].icon, scale: kitOn() ? 2.5 : 1.9, yoyo: true, duration: 90 });
    if (this.picked.length >= PICKS) this.go();
  }
  go() {
    this.done = true;
    for (const id of IDS) if (this.picked.length < PICKS && !this.picked.includes(id)) this.picked.push(id);
    this.time.delayedCall(550, () => this.scene.start('Mission', { char: this.char, loadout: this.picked }));
  }
  update(_t: number, dt: number) {
    this.t += dt;
    const I = this.inp.read();
    if (!this.done) {
      const n = IDS.length;
      if (I.leftP) { this.sel = (this.sel + n - 1) % n; sfx.select(); }
      if (I.rightP) { this.sel = (this.sel + 1) % n; sfx.select(); }
      if (I.startP || I.fireP || I.jumpP) this.pick();
      this.left -= dt / 1000;
      if (this.left <= 0 && !this.done) this.go();
    }
    const id = IDS[this.sel], w = WEAPONS[id], f = INFO[id];
    this.tx.title.setText(`ARSENAL - ESCOLHA ${PICKS} ARMAS (${this.picked.length}/${PICKS})`);
    this.tx.time.setText(String(Math.max(0, Math.ceil(this.left))));
    this.tx.name.setText(w.name).setTint(w.color); this.tx.txt.setText(f.txt);
    // giro em 3D: a silhueta estreita e as fatias se espalham conforme o ângulo
    const a = Math.sin(this.t / 1100) * 0.95, bob = Math.sin(this.t / 600) * 2;
    this.big.forEach((b, i) => {
      const z = (i / (SLICES - 1) - 0.5) * 12, front = i === SLICES - 1, q = 0.36 + (i / SLICES) * 0.26;
      b.setTexture(...gunTex(this, 'gunBig', id, this.builds[id])).setPosition(92 + Math.sin(a) * z, 74 + bob - z * 0.22).setScale(Math.cos(a) * 1.55, 1.55);
      if (front) b.clearTint(); else b.setTint(Phaser.Display.Color.GetColor(255 * q, 240 * q, 285 * q));
    });
    const g = this.g.clear(), bars = [f.dano, f.cad, f.alc, w.ammo >= 200 ? 5 : 2];
    bars.forEach((v, i) => { for (let k = 0; k < 5; k++) g.fillStyle(k < v ? (k > 3 ? 0xff7040 : 0xffd040) : 0x3a3060, 1).fillRect(244 + k * 11, 53 + i * 14, 9, 6); });
    this.cards.forEach((c, i) => {
      const on = this.picked.indexOf(IDS[i]);
      c.bg.setStrokeStyle(i === this.sel ? 2 : 1, i === this.sel ? 0xffe040 : on >= 0 ? 0x80ff80 : 0x7868b0).setFillStyle(on >= 0 ? 0x285038 : 0x241c48, 0.9);
      c.tag.setText(on >= 0 ? String(on + 1) : '');
    });
  }
}
