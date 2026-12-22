import { okKey } from '../util/touch';
import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { Inp } from '../util/input';
import { sfx } from '../audio/sfx';
import { loadRanking, saveRanking, qualifies, useBoard } from './ranking';

const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ';

export class NameEntry extends Phaser.Scene {
  inp!: Inp; score = 0; letters = [0, 0, 0]; cur = 0; slots: any[] = []; phase = 'enter'; mode = 'campanha';
  constructor() { super('NameEntry'); }
  create(d: any) {
    hdCam(this); this.mode = d.mode ?? 'campanha'; useBoard(this.mode);
    this.inp = new Inp(this); this.score = d.score ?? 0; this.letters = [0, 0, 0]; this.cur = 0; this.slots = [];
    this.add.rectangle(0, 0, W, H, 0x0c1420).setOrigin(0);
    if (!qualifies(this.score)) { this.showRanking(-1); return; }
    this.phase = 'enter';
    T(this, W / 2, 30, 'NOVO RECORDE!', 0xffe040, 2).setOrigin(0.5);
    T(this, W / 2, 54, String(this.score).padStart(7, '0'), 0xffffff).setOrigin(0.5);
    T(this, W / 2, 70, 'DIGITE SUAS INICIAIS', 0xc0c0c0).setOrigin(0.5);
    for (let i = 0; i < 3; i++) this.slots.push(T(this, W / 2 - 20 + i * 20, 92, 'A', 0xffffff, 2).setOrigin(0.5));
    T(this, W / 2, 130, `^ _ LETRA   < > POSICAO   ${okKey()} OK`, 0xc0c0c0).setOrigin(0.5);
  }
  update(time: number) {
    const I = this.inp.read();
    if (this.phase === 'done') { if (I.startP || I.fireP) { useBoard(); this.scene.start('Modes'); } return; }
    if (this.phase !== 'enter') return;
    if (I.upP) { this.letters[this.cur] = (this.letters[this.cur] + 1) % ABC.length; sfx.select(); }
    if (I.downP) { this.letters[this.cur] = (this.letters[this.cur] + ABC.length - 1) % ABC.length; sfx.select(); }
    if (I.rightP) this.cur = Math.min(2, this.cur + 1);
    if (I.leftP) this.cur = Math.max(0, this.cur - 1);
    this.slots.forEach((s, i) => s.setText(ABC[this.letters[i]] === ' ' ? '-' : ABC[this.letters[i]]).setTint(i === this.cur ? 0xffe040 : 0xffffff).setVisible(i !== this.cur || Math.floor(time / 200) % 2 === 0));
    if (I.startP || I.fireP) {
      if (this.cur < 2) { this.cur++; sfx.select(); return; }
      const name = this.letters.map((l) => ABC[l]).join('');
      const r = loadRanking();
      r.push({ name, score: this.score });
      r.sort((a, b) => b.score - a.score);
      saveRanking(r);
      sfx.crate();
      this.children.removeAll();
      this.add.rectangle(0, 0, W, H, 0x0c1420).setOrigin(0);
      this.showRanking(r.findIndex((x) => x.name === name && x.score === this.score));
    }
  }
  showRanking(hi: number) {
    this.phase = 'done';
    T(this, W / 2, 16, this.mode === 'horda' ? 'RANKING HORDA' : this.mode === 'diario' ? 'RANKING DESAFIO' : 'RANKING', 0xffe040, 2).setOrigin(0.5);
    const r = loadRanking();
    for (let i = 0; i < 10; i++) {
      const e = r[i];
      const c = i === hi ? 0xffe040 : 0xffffff;
      T(this, 70, 40 + i * 14, `${String(i + 1).padStart(2, ' ')}.`, c);
      T(this, 100, 40 + i * 14, e ? e.name : '---', c);
      T(this, 234, 40 + i * 14, e ? String(e.score).padStart(7, '0') : '0000000', c).setOrigin(1, 0);
    }
    T(this, W / 2, 206, okKey(), 0xc0c0c0).setOrigin(0.5);
  }
}
