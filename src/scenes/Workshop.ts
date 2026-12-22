import Phaser from 'phaser';
import { W, H } from '../config';
import { T } from '../gfx/font';
import { hdCam, R, tile } from '../gfx/hd';
import { gunTex } from '../gfx/parts';
import { Inp } from '../util/input';
import { isTouchDevice, okKey } from '../util/touch';
import { sfx } from '../audio/sfx';
import { WEAPONS } from '../data/weapons';
import { loadSave, Save } from '../data/meta';
import { Build, buy, equip, gunDef, GunDef, GUNS, optionsOf, Part, partOf, savedBuilds, SLOTS, levelUp, lvCost, MAX_LV } from '../data/parts';

const Y0 = 95, DY = 14, POWER = 5, TEST = 6, BACK = 7;
let lastGun = 1;

/** Oficina: monta a arma peça a peça. Dá para ver e testar qualquer peça antes de comprar. */
export class Workshop extends Phaser.Scene {
  inp!: Inp; s!: Save; gun = 1; row = 1; view: Build = {}; rows: any[] = []; big!: Phaser.GameObjects.Image; g!: Phaser.GameObjects.Graphics; tx: any = {}; t = 0; leaving = false;
  constructor() { super('Workshop'); }
  create(d: any) {
    hdCam(this); this.inp = new Inp(this); this.inp.read(); this.gun = lastGun; this.row = d?.back ? TEST : 1; this.rows = []; this.leaving = false; this.t = 0;
    this.add.image(0, 0, 'sky').setOrigin(0).setTint(0x504878); tile(this, 0, 96, W, 128, 'mid').setTint(0x302850);
    this.add.rectangle(0, 0, W, H, 0x0c0820, 0.6).setOrigin(0);
    this.add.image(96, 52, 'glow').setScale(3.4, 1.9).setTint(0xff9050).setAlpha(0.42).setBlendMode('ADD');
    T(this, 8, 6, 'OFICINA', 0xffe040); this.tx.scrap = T(this, W - 8, 6, '', 0xffc060).setOrigin(1, 0);
    this.big = this.add.image(98, 52, 'gunBig', 'M').setScale(1.3);
    ['DANO', 'CADENCIA', 'TIROS', 'MUNICAO', 'CORRIDA'].forEach((n, i) => T(this, 196, 22 + i * 13, n, 0xc0c0d8));
    this.g = this.add.graphics();
    for (let i = 0; i <= BACK; i++) {
      const y = Y0 + i * DY, bg = this.add.rectangle(W / 2, y, 292, 13, 0x241c48, 0.9);
      this.rows.push({ bg, a: T(this, 10, y - 4, ['ARMA', 'CANO', 'MIRA', 'PENTE', 'CORONHA', 'POTENCIA', 'TESTAR NO CAMPO', 'VOLTAR'][i], 0xffffff), b: T(this, 154, y - 4, '', 0xffffff).setOrigin(0.5, 0), c: T(this, W - 10, y - 4, '', 0xffffff).setOrigin(1, 0) });
    }
    this.tx.txt = T(this, W / 2, 207, '', 0xffffff).setOrigin(0.5); this.tx.hint = T(this, W / 2, 218, '', 0xa8a8c8).setOrigin(0.5);
    this.load0(d?.trial);
    this.input.on('pointerdown', (p: any) => {
      const x = p.x / R, y = p.y / R, i = Math.round((y - Y0) / DY); if (i < 0 || i > BACK) return;
      const same = i === this.row; this.row = i;
      if (i >= POWER) this.ok(); else if (x > 230 && same) this.ok(); else this.turn(x < 152 ? -1 : 1);
    });
  }
  id() { return GUNS[this.gun]; }
  load0(trial?: Build) { this.s = loadSave(); this.view = { ...(trial ?? savedBuilds()[this.id()]) }; this.paint(); }
  part(): Part | undefined { return this.row >= 1 && this.row <= 4 ? partOf(this.view[SLOTS[this.row - 1]]) : undefined; }
  turn(dir: number) {
    sfx.select();
    if (this.row === 0) { this.gun = lastGun = (this.gun + dir + GUNS.length) % GUNS.length; this.load0(); return; }
    if (this.row > 4) return;
    const slot = SLOTS[this.row - 1], opts = [undefined, ...optionsOf(slot).map((p) => p.id)];
    const id = opts[(opts.indexOf(this.view[slot]) + dir + opts.length) % opts.length];
    if (id) this.view[slot] = id; else delete this.view[slot];
    if (!id || this.s.parts.includes(id)) { equip(this.id(), slot, id); this.s = loadSave(); if (id) sfx.crate(); }
    this.tweens.killTweensOf(this.big); this.big.setScale(1.42); this.tweens.add({ targets: this.big, scale: 1.3, duration: 160 });
    this.paint();
  }
  ok() {
    if (this.leaving) return;
    if (this.row === BACK) { this.leaving = true; sfx.select(); this.scene.start('Modes'); return; }
    if (this.row === TEST) {
      this.leaving = true; sfx.crate(); this.registry.set('mode', 'treino');
      this.scene.start('Mission', { char: 0, loadout: this.id() === 'pistol' ? [] : [this.id()], trial: { gun: this.id(), build: this.view } }); return;
    }
    if (this.row === POWER) {
      if (!levelUp(this.id())) { sfx.tink(); this.cameras.main.shake(90, 0.004); return; }
      this.s = loadSave(); this.view.lv = (this.view.lv ?? 0) + 1; sfx.fuse(); this.cameras.main.flash(140, 255, 220, 120); this.paint(); return;
    }
    const p = this.part(); if (!p) { this.turn(1); return; }
    if (this.s.parts.includes(p.id)) return;
    if (!buy(p)) { sfx.tink(); this.cameras.main.shake(90, 0.004); return; }
    equip(this.id(), p.slot, p.id); this.s = loadSave(); sfx.fuse(); this.cameras.main.flash(140, 255, 220, 120); this.paint();
  }
  paint() {
    const id = this.id(), d = gunDef(id, this.view), o = gunDef(id), own = (p?: Part) => !p || this.s.parts.includes(p.id);
    this.big.setTexture(...gunTex(this, 'gunBig', id, this.view));
    this.tx.scrap.setText(`SUCATA ${this.s.scrap}`);
    this.rows[0].b.setText(`< ${WEAPONS[id].name} >`).setTint(WEAPONS[id].color); this.rows[0].c.setText(`${this.gun + 1}/${GUNS.length}`);
    SLOTS.forEach((k, i) => {
      const p = partOf(this.view[k]), r = this.rows[i + 1];
      r.b.setText(`< ${p?.name ?? 'ORIGINAL'} >`).setTint(p ? 0xffffff : 0x9090b0);
      r.c.setText(!p ? '' : own(p) ? 'EQUIPADO' : `${p.cost} SUCATA`).setTint(own(p) ? 0x80ff80 : this.s.scrap >= p!.cost ? 0xffc060 : 0xff6050);
    });
    const lv = this.view.lv ?? 0, pr = this.rows[POWER];
    pr.b.setText('$'.repeat(lv) + '-'.repeat(MAX_LV - lv)).setTint(0xffd040);
    pr.c.setText(lv >= MAX_LV ? 'MAXIMA' : `+20% DANO: ${lvCost(lv)}`).setTint(lv >= MAX_LV ? 0x80ff80 : this.s.scrap >= lvCost(lv) ? 0xffc060 : 0xff6050);
    this.rows[TEST].c.setText('GRATIS, COM QUALQUER PECA').setTint(0x80ffff);
    const n = (q: GunDef) => (q.pellets ?? 1) * (q.twin ? 2 : 1), v: [number, number][] = [
      [d.dmg * (1 + (d.crit ?? 0) * 2), o.dmg], [o.rate / d.rate, 1], [n(d), n(o)], [Number.isFinite(d.ammo) ? d.ammo * (1 / (1 - (d.save ?? 0))) : 1, Number.isFinite(o.ammo) ? o.ammo : 1], [d.run ?? 1, 1]];
    const g = this.g.clear();
    v.forEach(([a, b], i) => {
      const q = a / b, y = 23 + i * 13, w = 46; // a marca branca é a arma original
      g.fillStyle(0x000000, 0.6).fillRect(248, y, w, 6); const f = Math.min(1, 0.5 * q);
      g.fillStyle(q > 1.01 ? 0x60e080 : q < 0.99 ? 0xff6050 : 0xffd040, 1).fillRect(249, y + 1, (w - 2) * f, 4).fillStyle(0xffffff, 1).fillRect(248 + w / 2, y - 1, 1, 8);
    });
    this.hint();
  }
  hint() {
    const p = this.part(), own = p && this.s.parts.includes(p.id), touch = isTouchDevice();
    this.tx.txt.setText(p ? p.txt : this.row === 0 ? 'CADA ARMA TEM A PROPRIA MONTAGEM' : this.row === POWER ? `NIVEL ${this.view.lv ?? 0} DE ${MAX_LV}: SO VALE PARA ESTA ARMA` : this.row === TEST ? 'ALVOS PARADOS, MUNICAO INFINITA, DANO NA TELA' : this.row === BACK ? '' : 'SEM PECA NESTE ENCAIXE');
    this.tx.hint.setText(p && !own ? (this.s.scrap >= p.cost ? (touch ? 'TOQUE NO PRECO PARA COMPRAR' : `${okKey()} COMPRAR`) : `FALTAM ${p.cost - this.s.scrap} DE SUCATA: JOGUE PARA GANHAR`) : this.row === POWER ? (touch ? 'TOQUE PARA AUMENTAR' : `${okKey()} AUMENTAR`) : touch ? 'TOQUE NOS LADOS PARA TROCAR' : '^ _ ENCAIXE   < > TROCAR PECA');
  }
  update(_t: number, dt: number) {
    this.t += dt; const I = this.inp.read(); if (this.leaving) return;
    this.big.y = 52 + Math.sin(this.t / 600) * 1.5;
    const go = (d: number) => { this.row = (this.row + d + BACK + 1) % (BACK + 1); sfx.select(); this.hint(); };
    if (I.upP) go(-1); if (I.downP) go(1);
    if (I.leftP) this.turn(-1); if (I.rightP) this.turn(1);
    this.rows.forEach((r, i) => r.bg.setStrokeStyle(i === this.row ? 1.5 : 1, i === this.row ? 0xffe040 : 0x584c90).setFillStyle(i === this.row ? 0x40307c : 0x1c1638, 0.92));
    if (I.startP || I.fireP || I.jumpP) this.ok(); else if (I.pauseP) { this.row = BACK; this.ok(); }
  }
}
