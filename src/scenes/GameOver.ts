import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { music } from '../audio/music';
import { Inp } from '../util/input';
import { sfx } from '../audio/sfx';

export class GameOver extends Phaser.Scene {
  inp!: Inp; d: any; score = 0; ready = false;
  constructor() { super('GameOver'); }
  create(d: any) {
    hdCam(this);
    music.stop();
    this.inp = new Inp(this); this.d = d; this.score = d.score ?? 0; this.ready = false;
    this.add.rectangle(0, 0, W, H, 0x000000).setOrigin(0);
    T(this, W / 2, 90, 'FIM DE JOGO', 0xff4040, 3).setOrigin(0.5);
    T(this, W / 2, 124, String(this.score).padStart(7, '0'), 0xffffff).setOrigin(0.5);
    if (d.mode === 'horda') T(this, W / 2, 142, `VOCE VENCEU ${d.wave} ONDAS`, 0xffe040).setOrigin(0.5);
    sfx.die();
    this.time.delayedCall(1200, () => (this.ready = true));
  }
  update() {
    const I = this.inp.read();
    if (this.ready && (I.startP || I.fireP)) this.scene.start('Debrief', this.d);
  }
}
