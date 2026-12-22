import { okKey } from '../util/touch';
import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { music } from '../audio/music';
import { Inp } from '../util/input';
import { sfx } from '../audio/sfx';

export class Results extends Phaser.Scene {
  inp!: Inp; d: any; total = 0; ready = false;
  constructor() { super('Results'); }
  create(d: any) {
    hdCam(this);
    music.play('title'); this.d = d; this.inp = new Inp(this); this.ready = false;
    this.add.rectangle(0, 0, W, H, 0x0c1420).setOrigin(0);
    T(this, W / 2, 10, 'MISSAO 1 CONCLUIDA!', 0xffe040, 2).setOrigin(0.5, 0);
    const hostPts = d.hostages * 10000, timePts = d.timer * 100, noDeath = d.deaths === 0 ? 30000 : 0;
    const medals = [
      { n: 'ZERAR SEM FACA', ok: !d.usedKnife },
      { n: 'SALVAR TODOS OS REFENS', ok: d.freed >= d.total },
      { n: 'NAO USAR VEICULO', ok: !d.usedVehicle },
    ];
    const lines: [string, string, number][] = [
      ['PONTOS', String(d.score), 0xffffff],
      [`REFENS ${d.hostages} X 10000`, String(hostPts), 0x80ff80],
      [`TEMPO ${d.timer} X 100`, String(timePts), 0x90c0ff],
      ['SEM MORRER', String(noDeath), noDeath ? 0xffe040 : 0x808080],
      [`MAIOR COMBO`, 'X' + d.combo, 0xffa040],
    ];
    this.total = d.score + hostPts + timePts + noDeath;
    lines.forEach((l, i) => this.time.delayedCall(400 + i * 350, () => {
      T(this, 14, 40 + i * 12, l[0], l[2]);
      T(this, 176, 40 + i * 12, l[1], l[2]).setOrigin(1, 0);
      sfx.tick();
    }));
    this.time.delayedCall(400 + lines.length * 350, () => {
      T(this, 14, 106, 'TOTAL', 0xffe040);
      T(this, 176, 106, String(this.total), 0xffe040).setOrigin(1, 0);
      T(this, 14, 124, 'MEDALHAS DE DESAFIO', 0xffffff);
      medals.forEach((md, i) => T(this, 14, 136 + i * 11, (md.ok ? '[#] ' : '[ ] ') + md.n, md.ok ? 0x80ff80 : 0x808080));
      sfx.win();
    });
    // cartão-postal (GDD 15.11)
    if (d.postcard) {
      if (this.textures.exists('postcard')) this.textures.remove('postcard');
      this.textures.once('addtexture', (key: string) => {
        if (key !== 'postcard') return;
        const x = 240, y = 92;
        this.add.rectangle(x + 2, y + 2, 118, 108, 0x000000, 0.5);
        this.add.rectangle(x, y, 118, 108, 0xf4ecd8);
        this.textures.get('postcard').setFilter(Phaser.Textures.FilterMode.LINEAR);
        this.add.image(x, y - 10, 'postcard').setDisplaySize(106, 78);
        const date = new Date().toLocaleDateString('pt-BR');
        T(this, x, y + 34, 'MANGUE DE SAL', 0x403020).setOrigin(0.5, 0);
        T(this, x, y + 44, date, 0x806040).setOrigin(0.5, 0);
        T(this, x, 154, 'P = BAIXAR POSTAL', 0xc0c0c0).setOrigin(0.5);
      });
      this.textures.addBase64('postcard', d.postcard);
    }
    this.time.delayedCall(400 + lines.length * 350 + 600, () => {
      this.ready = true;
      const c = T(this, W / 2, 206, `${okKey()} CONTINUAR`, 0xffffff).setOrigin(0.5);
      this.tweens.add({ targets: c, alpha: 0.2, yoyo: true, repeat: -1, duration: 400 });
    });
  }
  update() {
    const I = this.inp.read();
    if (this.inp.keys.P.isDown && this.d.postcard && !(this as any)._dl) {
      (this as any)._dl = true;
      const a = document.createElement('a');
      a.href = this.d.postcard; a.download = 'trincheira-zero-postal.png'; a.click();
    }
    if (this.ready && (I.startP || I.fireP)) this.scene.start('Debrief', { ...this.d.report, score: this.total });
  }
}
