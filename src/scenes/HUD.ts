import Phaser from 'phaser';
import { W, H, DIFFICULTY } from '../config';
import { T } from '../gfx/font';
import { hdCam } from '../gfx/hd';
import { kitOn } from '../gfx/kit';
import { MAX_SLOTS } from '../entities/player';
import { isTouchDevice } from '../util/touch';
import { WEAPONS } from '../data/weapons';

// HUD do GDD (seção 2): pontos, munição, granadas, cronômetro, vidas, reféns, créditos
// + diferenciais: anel de fusão, medidor de Pânico, colete, repórter, biruta, barra do chefe.
export class HUD extends Phaser.Scene {
  slots: { x: number; icon: Phaser.GameObjects.Image; n: any }[] = [];
  kit = false; bar: Phaser.GameObjects.Image | null = null;
  m: any; shown = 0; tx: any = {}; g!: Phaser.GameObjects.Graphics; stars: Phaser.GameObjects.Image[] = [];
  crateIcon!: Phaser.GameObjects.Image; crateIcon2!: Phaser.GameObjects.Image; vest!: Phaser.GameObjects.Image; mic!: Phaser.GameObjects.Image; biruta!: Phaser.GameObjects.Image;
  furyOn = false;
  constructor() { super('HUD'); }
  create() {
    hdCam(this);
    this.m = this.scene.get('Mission');
    this.furyOn = false; document.querySelector('#tc .fury')?.classList.remove('ready');
    this.shown = 0; this.stars = []; this.slots = [];
    const kit = this.kit = kitOn();
    if (kit) { this.add.image(15, 24, 'hudFrame'); this.add.image(15, 24, 'face', 'p' + this.m.charIdx); }
    this.bar = kit ? this.add.image(W / 2, 49, 'hudBar').setVisible(false) : null;
    this.g = this.add.graphics();
    const t = (k: string, x: number, y: number, c = 0xffffff, s = 1, ox = 0) => (this.tx[k] = T(this, x, y, '', c, s).setOrigin(ox, 0));
    t('score', 4, 2, 0xffffff);
    t('ammo', 50, 2, 0xffe080);
    t('timer', W / 2, 1, 0xffffff, 2, 0.5);
    t('p2', W - 4, 2, 0xffffff, 1, 1);
    t('weapon', kit ? 31 : 34, 13, 0xffffff);
    t('lives', kit ? 31 : 4, kit ? 24 : 29, 0x80ff80);
    t('combo', 60, 38, 0xffa040);
    t('mic', kit ? 97 : 70, kit ? 24 : 29, 0xff80ff);
    t('wind', W - 16, 14, 0x90c0ff, 1, 1);
    t('level', W / 2, H - 10, 0xc0c0c0, 1, 0.5);
    t('credits', W - 4, H - 10, 0xc0c0c0, 1, 1);
    t('hunter', W / 2, 20, 0xff4040, 1, 0.5);
    t('fury', 4, 49, 0xffa040);
    t('boss', W / 2, kit ? 33 : 36, 0xff8060, 1, 0.5);
    this.crateIcon = this.add.image(11, 19, 'crate', 'M').setVisible(false);
    this.crateIcon2 = this.add.image(26, 19, 'crate', 'M').setVisible(false);
    this.vest = this.add.image(kit ? 75 : 48, kit ? 28 : 33, 'items', 'vest').setVisible(false);
    this.mic = this.add.image(kit ? 90 : 63, kit ? 28 : 33, 'icons', 'reporter').setVisible(false);
    this.biruta = this.add.image(W - 8, 18, 'icons', 'biruta').setVisible(false);
    for (let i = 0; i < MAX_SLOTS; i++) {
      const x = W / 2 + (i - (MAX_SLOTS - 1) / 2) * 34;
      this.slots.push({ x, icon: this.add.image(x + 1, H - 22, 'gunIcon', 'pistol').setDepth(1), n: T(this, x - 15, H - 30, String(i + 1), 0xa0a0c0).setDepth(2) });
    }
    for (let i = 0; i < 10; i++) this.stars.push(this.add.image(8 + i * 9, H - 6, 'icons', 'star').setVisible(false));
  }
  update(time: number) {
    const m = this.m;
    if (!m || !m.player) return;
    const p = m.player;
    this.shown += Math.ceil((m.score - this.shown) * 0.25);
    if (this.shown > m.score) this.shown = m.score;
    this.tx.score.setText(String(this.shown).padStart(7, '0'));
    const w = WEAPONS[p.weapon.id];
    const ammo = p.weapon.id === 'pistol' ? '~' : p.weapon.until ? String(Math.ceil((p.weapon.until - m.T) / 1000)) + 'S' : String(p.weapon.ammo);
    this.tx.ammo.setText(`MUN ${ammo} GRN ${p.grenades}`);
    const range = m.mode === 'treino', horde = m.mode === 'horda' || range;
    if (range) while (m.damageLog.length && m.damageLog[0][0] < m.T - 2000) m.damageLog.shift();
    const dps = range ? m.damageLog.reduce((a: number, q: any) => a + q[1], 0) / 2 : 0;
    this.tx.timer.setX(horde ? 178 : W / 2).setScale(horde ? 1 : 2).setText(range ? 'DANO/S ' + (Math.round(dps * 10) / 10) : horde ? 'ONDA ' + Math.max(1, m.wave) : String(m.timer).padStart(2, '0')).setTint(!horde && m.timer <= 10 ? 0xff4040 : 0xffffff);
    this.tx.p2.setText('INSERIR FICHA').setVisible(Math.floor(time / 500) % 2 === 0);
    this.tx.weapon.setText(w.name).setTint(w.color);
    this.tx.lives.setText(`1P=${m.lives}`);
    this.tx.level.setText(range ? 'CAMPO DE TESTES' : horde ? 'HORDA' : m.mode === 'diario' ? 'DESAFIO' : `NIVEL-${DIFFICULTY}`);
    this.tx.credits.setText('CREDITOS ' + String(this.registry.get('credits') ?? 0).padStart(2, '0'));

    // ícone da arma + anel de fusão (5 s)
    this.g.clear();
    this.crateIcon2.setVisible(false);
    if (this.kit) {
      // o ícone já está na barra de armas; aqui só o tempo que resta para fundir
      const frac = 1 - (m.T - p.lastCrate.t) / 5000;
      if (w.base && p.lastCrate.id === p.weapon.id && frac > 0) this.g.fillStyle(0x000000, 0.6).fillRect(31, 21, 50, 2).fillStyle(0xffff40, 1).fillRect(31, 21, 50 * frac, 2);
    } else if (w.base) {
      this.crateIcon.setFrame(p.weapon.id).setVisible(true);
      const frac = 1 - (m.T - p.lastCrate.t) / 5000;
      if (p.lastCrate.id === p.weapon.id && frac > 0) {
        this.g.lineStyle(2, 0xffff40, 1);
        this.g.beginPath();
        this.g.arc(11, 19, 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        this.g.strokePath();
      }
    } else if (w.hybrid) {
      // arma híbrida: as duas caixas sobrepostas
      const [a, b] = p.weapon.id.split('');
      this.crateIcon.setFrame(a).setVisible(true);
      this.crateIcon2.setFrame(b).setVisible(true);
    } else this.crateIcon.setVisible(false);
    

    // armas carregadas, com barrinha de munição
    this.slots.forEach((s, i) => {
      const q = p.inv[i], on = !!q && q === p.weapon;
      s.icon.setVisible(!!q).setAlpha(on ? 1 : 0.6); s.n.setVisible(!!q).setTint(on ? 0xffe040 : 0xa0a0c0);
      if (!q) return;
      s.icon.setTexture(...(m.gunTex('gunIcon', q.id) as [string, string])); if (this.kit) s.icon.setScale(1.6).setX(s.x);
      this.g.fillStyle(on ? 0x503c90 : 0x140e2c, on ? 0.9 : 0.6).fillRect(s.x - 16, H - 31, 32, 18);
      this.g.lineStyle(1, on ? 0xffe040 : 0x6a5ca0, 1).strokeRect(s.x - 16, H - 31, 32, 18);
      const full = m.def(q.id).ammo || 100, f = q.id === 'pistol' ? 1 : Math.min(1, q.ammo / full);
      this.g.fillStyle(f < 0.25 ? 0xff4040 : 0x60e080, 1).fillRect(s.x - 15, H - 15, 30 * f, 1);
    });

    // fúria do herói
    const rage = m.T < m.rageUntil, full = m.fury >= 1, ff = rage ? (m.rageUntil - m.T) / 7000 : m.fury, fx = this.kit ? 31 : 4;
    this.g.fillStyle(0x000000, 0.7).fillRect(fx, 34, 52, 4).fillStyle(rage ? 0xffffff : full && Math.floor(time / 120) % 2 ? 0xfff080 : 0xff5a20, 1).fillRect(fx + 1, 35, 50 * ff, 2);
    this.tx.fury.setText(full ? (isTouchDevice() ? 'FURIA PRONTA!' : 'F = FURIA!') : '').setVisible(Math.floor(time / 250) % 2 === 0);
    if (full !== this.furyOn) { this.furyOn = full; document.querySelector('#tc .fury')?.classList.toggle('ready', full); }

    // medidor de Pânico (GDD 15.3)
    const c = m.combo;
    if (c >= 2) {
      const left = Math.max(0, 1 - (m.T - m.comboLast) / 1500);
      this.g.fillStyle(0x000000, 0.7).fillRect(4, 40, 52, 5);
      this.g.fillStyle(c >= 20 ? 0xff2020 : c >= 10 ? 0xff8020 : 0xffe040, 1).fillRect(5, 41, Math.min(c, 20) / 20 * 50, 3);
      this.g.fillStyle(0xffffff, 1).fillRect(5, 44, 50 * left, 1);
      this.tx.combo.setText(`PANICO X${c}`).setVisible(true);
    } else this.tx.combo.setVisible(false);

    this.vest.setVisible(p.colete);
    this.mic.setVisible(m.reporterKills > 0);
    this.tx.mic.setText(m.reporterKills > 0 ? 'X' + m.reporterKills : '');
    this.biruta.setVisible(m.weather === 'wind').setFlipX(m.wind < 0);
    this.tx.wind.setText(m.weather === 'wind' ? 'VENTO' : m.weather === 'rain' ? 'CHUVA' : '');
    this.tx.hunter.setText(m.hunter ? 'CACADOR!' : '').setVisible(Math.floor(time / 250) % 2 === 0);

    // reféns pendentes
    this.stars.forEach((s, i) => s.setVisible(i < m.hostagesPending));

    // barra do chefe
    if (m.boss && !m.boss.done && m.boss.phase > 0) {
      const f = m.boss.hpFrac();
      this.tx.boss.setText(m.boss.name).setVisible(true);
      this.bar?.setVisible(true);
      if (this.kit) this.g.fillStyle(0x14141e, 1).fillRect(W / 2 - 57, 46, 112, 6).fillStyle(0xd82020, 1).fillRect(W / 2 - 57, 46, 112 * f, 6).fillStyle(0xff8070, 1).fillRect(W / 2 - 57, 46.5, 112 * f, 1.4);
      else {
        this.g.fillStyle(0x000000, 0.8).fillRect(W / 2 - 61, 46, 122, 6);
        this.g.fillStyle(0xff3030, 1).fillRect(W / 2 - 60, 47, 120 * f, 4);
      }
    } else { this.tx.boss.setVisible(false); this.bar?.setVisible(false); }
  }
}
