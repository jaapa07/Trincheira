import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam, R, tile } from '../gfx/hd';
import { Inp } from '../util/input';
import { okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { dayKey, loadSave, MEDALS, Mode, RANKS, rankOf, todayMutators } from '../data/meta';

const backdrop = (s: Phaser.Scene) => {
  s.add.image(0, 0, 'sky').setOrigin(0).setTint(0x504878);
  tile(s, 0, 96, W, 128, 'mid').setTint(0x302850);
  s.add.rectangle(0, 0, W, H, 0x0c0820, 0.55).setOrigin(0);
};
/** Barra de experiência até a próxima patente. */
export function xpBar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, xp: number) {
  const i = rankOf(xp), a = RANKS[i].xp, b = RANKS[i + 1]?.xp ?? xp, f = b > a ? (xp - a) / (b - a) : 1;
  g.fillStyle(0x000000, 0.7).fillRect(x, y, w, 7).fillStyle(0xffc030, 1).fillRect(x + 1, y + 1, (w - 2) * Math.min(1, f), 5).fillStyle(0xfff0a0, 1).fillRect(x + 1, y + 1, (w - 2) * Math.min(1, f), 1.4);
}

export class Modes extends Phaser.Scene {
  inp!: Inp; sel = 0; done = false; rows: Phaser.GameObjects.Rectangle[] = [];
  constructor() { super('Modes'); }
  create() {
    hdCam(this); this.inp = new Inp(this); this.inp.read(); this.sel = 0; this.done = false; this.rows = [];
    backdrop(this);
    const s = loadSave(), mut = todayMutators(), best = s.daily.day === dayKey() ? s.daily.best : 0;
    T(this, W / 2, 14, 'COMO VOCE QUER JOGAR?', 0xffe040).setOrigin(0.5);
    const items: [string, number, string, string][] = [
      ['CAMPANHA', 0xffc030, 'MISSAO 1: MANGUE DE SAL', 'GANHE UMA CARTA A CADA EMBOSCADA'],
      ['HORDA', 0xff6050, 'ONDAS SEM FIM, UMA CARTA POR ONDA', s.bestWave ? `SEU RECORDE: ${s.bestWave} ONDAS` : 'ATE ONDE VOCE AGUENTA?'],
      ['DESAFIO DO DIA', 0x60d0ff, `${mut[0].name} + ${mut[1].name}`, best ? `SEU MELHOR HOJE: ${best}` : 'PONTOS X1.5  MUDA TODO DIA'],
      ['CAMPO GIRATORIO', 0xff80ff, 'GIRE O MUNDO DE 2D PARA 3D', 'NOVO! TRECHO DE TESTE'],
      ['OFICINA', 0xff9a40, 'MONTE SUA ARMA PECA A PECA', `SUCATA: ${s.scrap}`],
      ['CARREIRA', 0x80ff80, `${RANKS[rankOf(s.xp)].n}  ${s.xp} XP`, `MEDALHAS ${s.medals.length}/${MEDALS.length}`],
    ];
    items.forEach(([n, c, a, b], i) => {
      const y = 40 + i * 30;
      this.rows.push(this.add.rectangle(W / 2, y, 284, 27, 0x241c48, 0.9));
      T(this, 18, y - 10, n, c); T(this, 18, y + 2, a, 0xffffff); T(this, W - 18, y - 10, b, 0xa8a8c8).setOrigin(1, 0);
    });
    T(this, W / 2, 214, `^ _ ESCOLHER   ${okKey()} CONFIRMAR`, 0xc0c0c0).setOrigin(0.5);
    this.input.on('pointerdown', (p: any) => { const i = Math.round((p.y / R - 40) / 30); if (i >= 0 && i < 6) { this.sel = i; this.go(); } });
  }
  go() {
    if (this.done) return; this.done = true; sfx.crate();
    if (this.sel < 3) this.registry.set('mode', (['campanha', 'horda', 'diario'] as Mode[])[this.sel]);
    this.time.delayedCall(180, () => this.scene.start(this.sel === 3 ? 'Giro' : this.sel === 4 ? 'Workshop' : this.sel === 5 ? 'Career' : 'CharSelect'));
  }
  update() {
    const I = this.inp.read(); if (this.done) return;
    if (I.upP) { this.sel = (this.sel + 5) % 6; sfx.select(); }
    if (I.downP) { this.sel = (this.sel + 1) % 6; sfx.select(); }
    this.rows.forEach((r, i) => r.setStrokeStyle(i === this.sel ? 2 : 1, i === this.sel ? 0xffe040 : 0x7868b0).setFillStyle(i === this.sel ? 0x40307c : 0x241c48, 0.92));
    if (I.startP || I.fireP || I.jumpP) this.go();
  }
}

/** Patentes (com o que cada uma libera) e medalhas. */
export class Career extends Phaser.Scene {
  inp!: Inp; clicked = false;
  constructor() { super('Career'); }
  create() {
    hdCam(this); this.inp = new Inp(this); this.inp.read(); this.clicked = false; backdrop(this);
    const s = loadSave(), r = rankOf(s.xp);
    T(this, W / 2, 6, `${RANKS[r].n}  ${s.xp} XP`, 0xffe040).setOrigin(0.5, 0);
    xpBar(this.add.graphics(), 52, 17, 200, s.xp);
    RANKS.forEach((k, i) => T(this, 10, 29 + i * 10, `${i <= r ? '#' : ' '} ${k.n.padEnd(9)} ${k.gift}`, i <= r ? 0x80ff80 : 0x8080a0));
    T(this, W / 2, 114, `MEDALHAS ${s.medals.length}/${MEDALS.length}`, 0xffe040).setOrigin(0.5, 0);
    MEDALS.forEach((m, i) => { const ok = s.medals.includes(m.id); T(this, i < 7 ? 6 : 156, 127 + (i % 7) * 11, (ok ? '# ' : '  ') + m.n, ok ? 0x80ff80 : 0x8080a0).setScale(0.82, 1); });
    T(this, W / 2, 214, `${okKey()} VOLTAR`, 0xc0c0c0).setOrigin(0.5);
    this.input.on('pointerdown', () => { this.clicked = true; });
  }
  update() { const I = this.inp.read(); if (I.startP || I.fireP || I.jumpP || this.clicked) { sfx.select(); this.scene.start('Modes'); } }
}
