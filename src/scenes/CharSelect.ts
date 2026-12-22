import { okKey } from '../util/touch';
import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam, R, tile } from '../gfx/hd';
import { Inp } from '../util/input';
import { sfx } from '../audio/sfx';
import { CHARS_DEF } from '../gfx/art';
import { HEROES } from '../data/meta';

export class CharSelect extends Phaser.Scene {
  inp!: Inp; sel = 0; left = 15; sprites: any[] = []; frame!: any; timeText!: any; nameText!: any; furyText!: any; done = false; clicked = false;
  constructor() { super('CharSelect'); }
  create() {
    hdCam(this);
    this.inp = new Inp(this); this.sel = 0; this.left = 15; this.done = false; this.sprites = []; this.clicked = false;
    this.input.on('pointerdown', (p: any) => { const i = Math.round((p.x / R - 46) / 70); if (i >= 0 && i < 4) this.sel = i; this.clicked = true; });
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(0x504878);
    tile(this, 0, 96, W, 128, 'mid').setTint(0x302850);
    this.add.rectangle(0, 0, W, H, 0x0c0820, 0.45).setOrigin(0);
    T(this, W / 2, 16, 'ESCOLHA SEU SOLDADO', 0xffe040).setOrigin(0.5);
    this.timeText = T(this, W / 2, 30, '15', 0xffffff, 2).setOrigin(0.5, 0);
    CHARS_DEF.forEach((c, i) => {
      const x = 46 + i * 70;
      this.add.rectangle(x, 120, 56, 80, 0x241c48, 0.85).setStrokeStyle(1, 0x7868b0);
      this.add.image(x, 128, 'glow').setScale(1.1, 0.95).setTint(0xffb070).setAlpha(0.45).setBlendMode('ADD');
      this.add.ellipse(x, 152, 34, 6, 0x000000, 0.4);
      this.sprites.push(this.add.sprite(x, 152, c.key, 'stand_fwd').setOrigin(0.5, 1).setScale(2));
      T(this, x, 168, c.name.split(' ')[0], 0xc0c0c0).setOrigin(0.5);
      T(this, x, 178, c.name.split(' ')[1], 0xffffff).setOrigin(0.5);
    });
    this.frame = this.add.rectangle(46, 120, 58, 82).setStrokeStyle(2, 0xffe040);
    this.nameText = T(this, W / 2, 191, '', 0xffe040).setOrigin(0.5);
    this.furyText = T(this, W / 2, 202, '', 0xff9050).setOrigin(0.5);
    T(this, W / 2, 214, `< > ESCOLHER   ${okKey()} CONFIRMAR`, 0xc0c0c0).setOrigin(0.5);
  }
  update(_t: number, dt: number) {
    if (this.done) return;
    const I = this.inp.read();
    if (I.leftP) { this.sel = (this.sel + 3) % 4; sfx.select(); }
    if (I.rightP) { this.sel = (this.sel + 1) % 4; sfx.select(); }
    this.left -= dt / 1000;
    this.timeText.setText(String(Math.max(0, Math.ceil(this.left))));
    this.frame.x = 46 + this.sel * 70;
    this.sprites.forEach((s, i) => s.setFrame(i === this.sel ? (Math.floor(this.left * 4) % 2 ? 'stand_up' : 'stand_fwd') : 'stand_fwd'));
    this.nameText.setText(HEROES[this.sel].passive); this.furyText.setText('FURIA - ' + HEROES[this.sel].fury);
    if (I.startP || I.fireP || I.jumpP || this.left <= 0 || this.clicked) {
      this.done = true;
      sfx.crate();
      this.sprites[this.sel].setFrame('victory');
      this.time.delayedCall(600, () => this.scene.start('Arsenal', { char: this.sel }));
    }
  }
}
