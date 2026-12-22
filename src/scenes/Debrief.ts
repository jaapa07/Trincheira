import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { Inp } from '../util/input';
import { okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { MEDALS, RANKS, rankOf, Report, settle } from '../data/meta';
import { xpBar } from './Modes';

/** Fim de partida: experiência ganha, patente e medalhas novas. */
export class Debrief extends Phaser.Scene {
  inp!: Inp; r!: Report; res!: ReturnType<typeof settle>; shown = 0; g!: Phaser.GameObjects.Graphics; tx: any; lv: any; ready = false; rank = 0;
  constructor() { super('Debrief'); }
  create(r: Report) {
    hdCam(this); this.inp = new Inp(this); this.inp.read(); this.r = r; this.ready = false;
    const res = this.res = settle(r); this.shown = res.before; this.rank = rankOf(res.before);
    this.add.rectangle(0, 0, W, H, 0x0c1420).setOrigin(0);
    T(this, W / 2, 16, 'RELATORIO', 0xffe040, 2).setOrigin(0.5);
    const line = r.mode === 'horda' ? `ONDAS VENCIDAS ${r.wave}${res.record ? '  RECORDE!' : `  RECORDE ${res.save.bestWave}`}` : r.mode === 'diario' ? `MELHOR DE HOJE ${res.save.daily.best}` : r.win ? 'MISSAO CUMPRIDA' : 'A DRAGA AINDA ESTA DE PE';
    T(this, W / 2, 38, line, 0xffffff).setOrigin(0.5);
    T(this, W / 2, 52, `ABATES ${r.kills}  CARTAS ${r.cards}  COMBO X${r.combo}  SUCATA +${res.scrap}`, 0xa8c8e8).setOrigin(0.5);
    this.lv = T(this, W / 2, 74, '', 0x80ff80, 2).setOrigin(0.5);
    this.g = this.add.graphics(); this.tx = T(this, W / 2, 102, '', 0xffc030).setOrigin(0.5);
    const up = rankOf(res.save.xp), next = RANKS[up + 1];
    if (up > this.rank) { T(this, W / 2, 118, 'PROMOVIDO! LIBEROU:', 0x80ff80).setOrigin(0.5); T(this, W / 2, 129, RANKS[up].gift, 0xffffff).setOrigin(0.5); }
    else if (next) { T(this, W / 2, 118, `FALTAM ${next.xp - res.save.xp} XP PARA ${next.n}:`, 0xa8a8c8).setOrigin(0.5); T(this, W / 2, 129, next.gift, 0xffffff).setOrigin(0.5); }
    T(this, W / 2, 148, res.news.length ? 'MEDALHAS NOVAS!' : `MEDALHAS ${res.save.medals.length}/${MEDALS.length}`, 0xffe040).setOrigin(0.5);
    const list = res.news.length ? res.news : MEDALS.filter((m) => !res.save.medals.includes(m.id)).slice(0, 3);
    list.slice(0, 4).forEach((m, i) => T(this, W / 2, 161 + i * 10, (res.news.length ? '$ ' : 'PROXIMA: ') + m.n, res.news.length ? 0x80ff80 : 0x9090b0).setOrigin(0.5));
    if (list.length > 4) T(this, W / 2, 201, `E MAIS ${list.length - 4}`, 0x80ff80).setOrigin(0.5);
    T(this, W / 2, 214, `${okKey()} CONTINUAR`, 0xc0c0c0).setOrigin(0.5);
    this.time.delayedCall(700, () => (this.ready = true));
  }
  update(_t: number, dt: number) {
    const to = this.res.save.xp;
    this.shown = Math.min(to, this.shown + Math.max(1, this.res.gain) * dt / 1100);
    const x = Math.floor(this.shown), k = rankOf(x);
    if (k > this.rank) { this.rank = k; sfx.win(); this.cameras.main.flash(200, 255, 230, 120); }
    this.lv.setText(RANKS[k].n); this.tx.setText(`+${this.res.gain} XP   TOTAL ${x}`);
    xpBar(this.g.clear(), 52, 88, 200, x);
    const I = this.inp.read();
    if (this.ready && (I.startP || I.fireP)) this.scene.start('NameEntry', { score: this.r.score, mode: this.r.mode });
  }
}
