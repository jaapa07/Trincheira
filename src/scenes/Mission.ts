import { Depth, FLOOR_DEPTH, floorRate, Plane } from '../gfx/depth';
import { farLayer, kitOn, scrollFar } from '../gfx/kit';
import { hdCam, R, scrollTile, tile } from '../gfx/hd';
import { SUN } from '../gfx/scenery';
import { music } from '../audio/music';
import { okKey } from '../util/touch';
import Phaser from 'phaser';
import { W, H, GROUND_Y, DIFFICULTY } from '../config';
import { Inp } from '../util/input';
import { T } from '../gfx/font';
import { CHARS_DEF, heroSheet } from '../gfx/art';
import { sfx } from '../audio/sfx';
import { Player } from '../entities/player';
import { Shot, Grenade, FirePatch, Puddle } from '../entities/projectiles';
import { Soldier, Crab, Hunter, Cravo, speech } from '../entities/enemies';
import { Pickup, Tatu, Dog } from '../entities/misc';
import { Boss } from '../entities/boss';
import { WDef } from '../data/weapons';
import { buildLevel, WORLD_W, ARENA_X } from '../data/level1';
import { buildHorde, buildRange, restock, waveSpawns } from '../data/horde';
import { baseMods, Card, CARDS, daySeed, HEROES, Mode, Mods, rankNow, Report, todayMutators } from '../data/meta';
import { Build, GunDef, gunDef, savedBuilds } from '../data/parts';
import { gunTex } from '../gfx/parts';
import { Drone } from '../entities/drone';
import { rng } from '../util/rng';

const POINTS: Record<string, number> = { coin: 100, apple: 500, banana: 500, melon: 500, fish: 1000, chicken: 1000, medal: 5000, crown: 10000, crab: 1000, helmet: 5000, sack: 2000 };

export class Mission extends Phaser.Scene {
  // estado público lido pelo HUD
  T = 0; score = 0; lives = 2; timer = 60; timerAcc = 0; combo = 0; comboLast = -9999; maxCombo = 0;
  hostagesPending = 0; hostagesFreed = 0; hostagesTotal = 0; reporterKills = 0;
  weather = 'clear'; wind = 0; camX = 0; locked = false; lockRemaining = 0; lockTag: string | null = null;
  deaths = 0; usedKnife = false; usedVehicle = false; missionDone = false; introUntil = 0;
  hunter: Hunter | null = null; boss: Boss | null = null; cravoHelmetLost = false; diffMul = 1;
  postcard: string | null = null; postcardCombo = 0; lastSnap = 0; paused = false; continueT = -1; continues = 0;
  charIdx = 0;
  // variedade entre partidas: modo, cartas, fúria (ver data/meta.ts)
  mode: Mode = 'campanha'; mods: Mods = baseMods(); taken: Record<string, number> = {}; pendingCards = 0; rerolls = 0; rand: () => number = Math.random;
  builds: Record<string, Build> = {}; defs: Record<string, GunDef> = {}; trial: any = null; damageLog: [number, number][] = []; elites = 0;
  mut: string[] = []; scoreMul = 1; fury = 0; rageUntil = 0; kills = 0; fused = false; wave = 0; cleared = 0; nextWaveAt = 0; nextRoll = 0; drones: Drone[] = []; rank = 0;

  loadout: string[] = []; depth3!: Depth; floor!: Plane; water!: Plane;
  glints!: Phaser.GameObjects.TileSprite; mid2!: Phaser.GameObjects.TileSprite; grass!: Phaser.GameObjects.TileSprite; shadows!: Phaser.GameObjects.Graphics;
  player!: Player; inp!: Inp; in: any = {};
  solids!: Phaser.GameObjects.Group; platforms!: Phaser.GameObjects.Group; targets!: Phaser.GameObjects.Group;
  pBullets!: Phaser.GameObjects.Group; eBullets!: Phaser.GameObjects.Group; pickups!: Phaser.GameObjects.Group;
  grenades!: Phaser.GameObjects.Group; misc!: Phaser.GameObjects.Group; hazP!: Phaser.GameObjects.Group; hazE!: Phaser.GameObjects.Group;
  hiddenPlatforms: any[] = []; levelEvents: any[] = [];
  far!: Phaser.GameObjects.TileSprite; mid!: Phaser.GameObjects.TileSprite; waterBg!: Phaser.GameObjects.TileSprite;
  rain!: Phaser.GameObjects.Particles.ParticleEmitter; darkness!: Phaser.GameObjects.Rectangle; flashRect!: Phaser.GameObjects.Rectangle;
  nextLightning = 0; bannerObj: any = null; overlayTexts: any[] = [];
  fxPhys!: Phaser.GameObjects.Group; clouds!: Phaser.GameObjects.TileSprite; reeds!: Phaser.GameObjects.TileSprite;
  stopUntil = 0; hsPaused = false; nextBird = 0; nextSplash = 0;

  constructor() { super('Mission'); }

  init(data: any) {
    this.charIdx = data?.char ?? 0;
    this.loadout = data?.loadout ?? ['M', 'E'];
    Object.assign(this, {
      T: 0, score: 0, lives: 2, timer: 60, timerAcc: 0, combo: 0, comboLast: -9999, maxCombo: 0,
      hostagesPending: 0, hostagesFreed: 0, hostagesTotal: 0, reporterKills: 0, weather: 'clear', wind: 0, camX: 0,
      locked: false, lockRemaining: 0, lockTag: null, deaths: 0, usedKnife: false, usedVehicle: false, missionDone: false,
      hunter: null, boss: null, postcard: null, postcardCombo: 0, lastSnap: 0, paused: false, continueT: -1, continues: 0,
      hiddenPlatforms: [], bannerObj: null, overlayTexts: [],
      mods: baseMods(), taken: {}, pendingCards: 0, scoreMul: 1, fury: 0, rageUntil: 0, kills: 0, fused: false, wave: 0, cleared: 0, nextWaveAt: 0, nextRoll: 0, drones: [], stopUntil: 0, hsPaused: false,
    });
    this.mode = this.registry.get('mode') ?? 'campanha';
    this.elites = 0; this.damageLog = []; this.trial = data?.trial ?? null; this.builds = savedBuilds(); this.defs = {};
    if (this.trial) this.builds[this.trial.gun] = this.trial.build; this.rank = rankNow();
    const daily = this.mode === 'diario';
    this.mut = daily ? todayMutators().map((q) => q.id) : [];
    this.rand = daily ? rng(daySeed() + 7) : Math.random; // no desafio, as cartas do dia também são as mesmas
    if (daily) this.scoreMul = 1.5;
    this.rerolls = this.rank >= 2 ? 1 : 0;
    if (this.rank >= 4) this.fury = 0.5;
    if (this.rank >= 5) this.lives++;
    if (this.rank >= 6 && this.mode !== 'treino') this.pendingCards = 1;
    if (this.mut.includes('fragil')) this.lives = 0;
    if (this.mut.includes('polvora')) this.mods.boom = 0.35;
    this.cravoHelmetLost = !!this.registry.get('cravoHelmetLost');
    this.diffMul = 1 + (4 - DIFFICULTY) * 0.12;
  }

  create() {
    this.inp = new Inp(this);
    this.physics.world.setBounds(0, -400, WORLD_W, H + 600);
    hdCam(this); // os limites da câmera são controlados em updateCamera()
    music.play('mission');

    // parallax
    this.add.image(0, 0, 'sky').setOrigin(0).setScrollFactor(0).setDepth(-10);
    const kit = kitOn();
    if (!kit) this.clouds = tile(this, 0, 0, W, 128, 'clouds').setScrollFactor(0).setDepth(-9.5);
    this.far = farLayer(this).setScrollFactor(0).setDepth(-9);
    // água e chão rolam linha a linha: o plano recua até o horizonte
    this.water = new Plane(this, 'waterbg', 158, 180, 2, -8, (y) => 0.12 + ((y - 158) / 22) * 0.32, (q) => Phaser.Display.Color.GetColor(kit ? 235 : 255, kit ? 250 : 214 + q * 41, kit ? 255 : 220 + q * 35));
    this.floor = new Plane(this, 'floor', GROUND_Y - FLOOR_DEPTH, GROUND_Y, 1, -6.5, floorRate, (q) => Phaser.Display.Color.GetColor(150 + q * 105, (kit ? 165 : 140) + q * (kit ? 90 : 115), (kit ? 150 : 190) + q * 65));
    this.depth3 = new Depth(this);
    this.glints = tile(this, SUN.x - 22, 159, 44, 32, 'glints').setScrollFactor(0).setDepth(-7.9).setBlendMode('ADD');
    this.mid2 = tile(this, 0, 74, W, 128, 'mid2').setScrollFactor(0).setDepth(-7.5);
    // o sol vaza por entre as árvores
    if (!kit) this.add.image(SUN.x, SUN.y, 'glow').setScrollFactor(0).setDepth(-6).setScale(4.2).setTint(0xffa050).setAlpha(0.42).setBlendMode('ADD');
    this.shadows = this.add.graphics().setDepth(2.5);
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(16);
    // pólen e vagalumes
    this.add.particles(0, 0, 'glow', {
      x: { min: 0, max: W }, y: { min: 90, max: 190 }, lifespan: 5200, speedX: { min: -9, max: 5 }, speedY: { min: -7, max: 3 },
      scale: { min: 0.03, max: 0.07 }, alpha: { onEmit: () => 0, onUpdate: (_p: any, _k: string, q: number) => Math.sin(q * Math.PI) * 0.8 }, tint: [0xffe890, 0xffc070, 0xd8ff90], frequency: 260, blendMode: 'ADD',
    }).setScrollFactor(0).setDepth(7.5);
    this.mid = tile(this, 0, 63, W, 126, 'mid').setScrollFactor(0).setDepth(-7);

    this.reeds = tile(this, 0, H - 24, W, 32, 'reeds').setScrollFactor(0).setDepth(15);
    this.grass = tile(this, 0, GROUND_Y - 6, W, 8, 'grass').setScrollFactor(0).setDepth(6.6);
    const g = () => this.add.group();
    this.solids = g(); this.platforms = g(); this.targets = g(); this.pBullets = g(); this.eBullets = g();
    this.pickups = g(); this.grenades = g(); this.misc = g(); this.hazP = g(); this.hazE = g(); this.fxPhys = g();

    this.levelEvents = this.mode === 'treino' ? buildRange(this) : this.mode === 'horda' ? buildHorde(this) : buildLevel(this);
    if (this.mode === 'treino') { this.locked = true; }
    if (this.mode === 'horda') { this.locked = true; this.nextWaveAt = 2700; }
    if (this.mut.includes('elite')) for (const e of this.targets.getChildren().slice() as any[]) if (e instanceof Soldier) this.maybeElite(e);
    this.hostagesTotal = this.targets.getChildren().filter((e: any) => e.isHostage).length;
    this.player = new Player(this, 40, GROUND_Y - 2, heroSheet(this, this.charIdx));
    if (this.rank >= 1) this.player.grenades += 4;
    if (this.mut.includes('lua')) this.player.B.setGravityY(-430);
    const post = () => { this.player.syncGun(); this.depth3.sync(this.cameras.main.scrollX); };
    this.events.on('postupdate', post);
    this.events.once('shutdown', () => this.events.off('postupdate', post));

    // colisões
    const plat = (a: any, b: any) => {
      const body = a.body;
      if (!body || body.velocity.y < 0) return false;
      if (a.dropUntil && a.dropUntil > this.T) return false;
      return body.prev.y + body.height <= b.body.y + 3;
    };
    const P = this.physics.add;
    P.collider(this.player, this.solids);
    P.collider(this.player, this.platforms, undefined, plat);
    P.collider(this.targets, this.solids, undefined, (t: any) => t.usesGround);
    P.collider(this.targets, this.platforms, undefined, (t: any, p: any) => t.usesGround && plat(t, p));
    P.collider(this.pickups, this.solids);
    P.collider(this.pickups, this.platforms, undefined, plat);
    P.collider(this.grenades, this.solids, (gr: any) => gr.bounce());
    P.collider(this.grenades, this.platforms, (gr: any) => gr.bounce(), plat);
    P.collider(this.misc, this.solids);
    P.collider(this.misc, this.platforms, undefined, plat);
    P.collider(this.fxPhys, this.solids);
    P.collider(this.hazP, this.solids);
    P.collider(this.hazP, this.platforms, undefined, plat);
    P.overlap(this.pBullets, this.solids, (b: any) => b.hitSolid());
    P.overlap(this.eBullets, this.solids, (b: any) => b.hitSolid());
    P.overlap(this.pBullets, this.targets, (b: any, t: any) => b.hit(t), (b: any, t: any) => b.canHit(t));
    P.overlap(this.player, this.eBullets, (_p: any, b: any) => { b.destroy(); this.player.hurt(); }, () => this.player.canBeHit());
    // o Phaser só recusa a colisão com `false` exato; `undefined` (o cão não é veículo) passaria
    P.overlap(this.misc, this.eBullets, (v: any, b: any) => v.onBullet(b), (v: any, b: any) => !!v.isVehicle && v.occupied && b.active);
    P.overlap(this.player, this.targets, (_p: any, t: any) => t.onTouch(this.player), (_p: any, t: any) => t.active && t.alive);
    P.overlap(this.player, this.pickups, (_p: any, k: any) => this.collect(k), (_p: any, k: any) => !k.hidden && k.active);
    P.overlap(this.misc, this.pickups, (_v: any, k: any) => this.collect(k), (v: any, k: any) => !!v.isVehicle && v.occupied && !k.hidden && k.active);
    P.overlap(this.player, this.grenades, (_p: any, gr: any) => gr.explode(), (_p: any, gr: any) => gr.owner === 'e');
    P.overlap(this.grenades, this.targets, (gr: any) => gr.explode(), (gr: any, t: any) => gr.owner === 'p' && t.alive && t.hittable && (t.isEnemy || t.isProp));
    P.overlap(this.player, this.hazE, () => this.player.hurt(), () => this.player.canBeHit());

    // clima
    this.rain = this.add.particles(0, 0, 'drop', {
      x: { min: 0, max: W + 80 }, y: -8, lifespan: 700, speedY: { min: 320, max: 400 }, speedX: { min: -90, max: -70 },
      quantity: 3, frequency: 20, alpha: { start: 0.7, end: 0.3 }, emitting: false,
    }).setScrollFactor(0).setDepth(18);
    this.darkness = this.add.rectangle(0, 0, W, H, 0x101a40, 0.42).setOrigin(0).setScrollFactor(0).setDepth(17).setVisible(this.mut.includes('noite'));
    if (this.mut.includes('noite')) this.darkness.setFillStyle(0x060a24, 0.6);
    this.flashRect = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0).setScrollFactor(0).setDepth(40);

    // intro
    this.introUntil = 2600;
    const t1 = T(this, W / 2, 70, { campanha: 'MISSAO 1', horda: 'HORDA', diario: 'DESAFIO', treino: 'TESTE' }[this.mode], 0xffe040, 2).setOrigin(0.5).setScrollFactor(0).setDepth(30);
    t1.x = -80; this.tweens.add({ targets: t1, x: W / 2, duration: 450, ease: 'Back.Out' });
    const t2 = T(this, W / 2, 92, this.mode === 'treino' ? 'PAUSA = VOLTAR A OFICINA' : this.mode === 'horda' ? 'SOBREVIVA AS ONDAS' : this.mode === 'diario' ? todayMutators().map((q) => q.name).join(' + ') : 'MANGUE DE SAL', 0xffffff).setOrigin(0.5).setScrollFactor(0).setDepth(30);
    this.time.delayedCall(1700, () => { t1.setText('INICIAR!'); t2.destroy(); });
    this.time.delayedCall(2600, () => t1.destroy());

    this.scene.launch('HUD');
    this.scene.bringToTop('HUD');
  }

  // ------------------------------------------------------------- construção do nível
  addGround(x: number, w: number) {
    const ts = tile(this, x, GROUND_Y, w, H - GROUND_Y, 'ground').setDepth(1);
    this.physics.add.existing(ts, true);
    this.solids.add(ts);
  }
  addBlock(x: number, y: number, w: number, h: number) {
    const im = this.add.image(x, y, 'rock').setOrigin(0).setDepth(2).setDisplaySize(w, h);
    this.depth3.add(im, 2, 10);
    this.physics.add.existing(im, true);
    this.solids.add(im);
  }
  addPlatform(x: number, y: number, w: number, hidden = false) {
    const ts = tile(this, x, y, w, 6, 'plank').setDepth(2);
    this.physics.add.existing(ts, true);
    const b = ts.body as Phaser.Physics.Arcade.StaticBody;
    b.checkCollision.down = false; b.checkCollision.left = false; b.checkCollision.right = false;
    this.depth3.add(ts, 2.4, 6, 0.3);
    if (hidden) { ts.setVisible(false); b.enable = false; this.hiddenPlatforms.push(ts); }
    else this.platforms.add(ts);
  }
  stilt(x: number, y: number) {
    this.depth3.add(tile(this, x, y, 4, GROUND_Y - y, 'stilt').setDepth(1), 2.4, 1, 0.5);
  }
  decor(x: number, key: string, frame?: string, depth = 0) {
    this.depth3.add(this.add.image(x, GROUND_Y, key, frame).setOrigin(0.5, 1).setDepth(depth), key === 'sign' ? 0.5 : 2, key === 'sign' ? 3 : kitOn() ? 4 : 12);
  }

  // ------------------------------------------------------------- utilidades
  focus(): any { return this.player.vehicle ?? this.player; }
  onScreen(x: number, inset = 0) { return x > this.camX + inset && x < this.camX + W - inset; }
  onPlatform(o: any) {
    const b = o.body;
    return this.platforms.getChildren().some((p: any) => Math.abs(b.bottom - p.body.top) < 3 && b.right > p.body.left && b.left < p.body.right);
  }
  nearestEnemy(x: number, y: number, r: number, filter?: (e: any) => boolean) {
    let best: any = null, bd = r;
    this.targets.getChildren().forEach((e: any) => {
      if (!e.alive || !e.hittable || !e.isEnemy || (e.state === 'SURRENDER') || e.dying) return;
      if (filter && !filter(e)) return;
      const d = Phaser.Math.Distance.Between(x, y, e.x, e.cy());
      if (d < bd) { bd = d; best = e; }
    });
    return best;
  }
  hurtPlayer(_src?: any) {
    if (this.player.vehicle) this.player.vehicle.hurt(1);
    else this.player.hurt();
  }
  addScore(pts: number, x?: number, y?: number) {
    pts = Math.round(pts * this.scoreMul);
    this.score += pts;
    if (x !== undefined) {
      const t = T(this, x, y!, String(pts), 0xffffff).setOrigin(0.5).setDepth(26);
      t.setScale(0.4);
      this.tweens.add({ targets: t, scale: 1, duration: 120, ease: 'Back.Out' });
      this.tweens.add({ targets: t, y: y! - 20, alpha: 0, duration: 750, delay: 150, onComplete: () => t.destroy() });
    }
  }
  banner(text: string, color = 0xffffff, dur = 1200) {
    this.bannerObj?.destroy();
    const b = T(this, W / 2, 60, text, color).setOrigin(0.5).setScrollFactor(0).setDepth(30);
    this.bannerObj = b;
    this.tweens.add({ targets: b, alpha: 0.4, yoyo: true, repeat: -1, duration: 160 });
    this.time.delayedCall(dur, () => { if (this.bannerObj === b) this.bannerObj = null; b.destroy(); });
  }
  say(x: number, y: number, text: string) { return speech(this, x, y, text); }
  flashScreen(color = 0xffffff, a = 0.6) {
    this.flashRect.setFillStyle(color, a);
    this.tweens.add({ targets: this.flashRect, fillAlpha: 0, duration: 220 });
  }
  puff(x: number, y: number) {
    const s = this.add.sprite(x, y, 'puff').setDepth(8).play('puff');
    s.once('animationcomplete', () => s.destroy());
  }
  spark(x: number, y: number) {
    const s = this.add.sprite(x, y, 'spark').setDepth(8).play('spark');
    s.once('animationcomplete', () => s.destroy());
  }
  firePatch(x: number, y: number) { new FirePatch(this, x, y); }
  muzzle(x: number, y: number, a: number) {
    const m = this.add.image(x, y, 'muzzle', Math.random() < 0.5 ? 'm0' : 'm1').setOrigin(0.1, 0.5).setRotation(a).setDepth(9);
    this.time.delayedCall(45, () => m.destroy());
    this.glow(x, y, 0xffb050, 0.75, 90, 0.55);
  }
  /** Luz passageira (aditiva) que ilumina o cenário em volta. */
  glow(x: number, y: number, color: number, scale: number, ms: number, a = 0.6) {
    const g = this.add.image(x, y, 'glow').setDepth(7.6).setBlendMode(Phaser.BlendModes.ADD).setTint(color).setScale(scale).setAlpha(a);
    this.tweens.add({ targets: g, alpha: 0, duration: ms, onComplete: () => g.destroy() });
  }
  /** Sombras projetadas no chão ou na passarela; encolhem conforme o corpo sobe. */
  drawShadows() {
    const g = this.shadows.clear(), plats = this.platforms.getChildren() as any[];
    const one = (o: any, w: number) => {
      const b = o.body; if (!b || !o.visible || o.alpha < 0.3) return;
      let top = GROUND_Y;
      for (const p of plats) if (p.body.top >= b.bottom - 4 && p.body.top < top && o.x > p.body.left && o.x < p.body.right) top = p.body.top;
      const k = Math.max(0.35, 1 - (top - b.bottom) / 110);
      g.fillStyle(0x140a28, 0.38 * k).fillEllipse(o.x, top - 0.5, w * 1.1 * k, 5 * k);
    };
    if (!this.player.vehicle) one(this.player, 18);
    for (const e of this.targets.getChildren() as any[]) if ((e.usesGround || e.alwaysTick) && !e.isBoss && e.active && this.onScreen(e.x, -30)) one(e, e.isEnemy || e.isHostage ? 18 : 12);
    for (const v of this.misc.getChildren() as any[]) if (v.active && v.body && this.onScreen(v.x, -30)) one(v, v.isVehicle ? 42 : 14);
    for (const k of this.pickups.getChildren() as any[]) if (k.active && !k.hidden && this.onScreen(k.x, -20)) one(k, 11);
  }
  casing(x: number, y: number, dir: number) {
    if (this.fxPhys.getLength() > 50) return;
    const c = this.physics.add.image(x, y, 'casing').setDepth(6);
    this.fxPhys.add(c);
    c.setVelocity(-dir * (40 + Math.random() * 50), -110 - Math.random() * 70).setBounce(0.45).setAngularVelocity(720 * (Math.random() < 0.5 ? 1 : -1)).setDragX(60);
    this.tweens.add({ targets: c, alpha: 0, delay: 700, duration: 300, onComplete: () => c.destroy() });
  }
  debris(x: number, y: number, frame: string, vx: number, vy: number, tex = 'debris') {
    if (this.fxPhys.getLength() > 70) return;
    const d = this.physics.add.image(x, y, tex, frame).setDepth(8);
    this.fxPhys.add(d);
    d.setVelocity(vx, vy).setBounce(0.35).setAngularVelocity((Math.random() - 0.5) * 900).setDragX(80);
    this.tweens.add({ targets: d, alpha: 0, delay: 650, duration: 350, onComplete: () => d.destroy() });
    return d;
  }
  dust(x: number, y: number, flip = false) {
    const d = this.add.sprite(x, y, 'dust').setOrigin(0.5, 1).setDepth(5.5).setFlipX(flip).play('dust');
    d.once('animationcomplete', () => d.destroy());
  }
  smokePuff(x: number, y: number) {
    const s = this.add.sprite(x, y, 'smoke').setDepth(7).setAlpha(0.8).play('smoke');
    this.tweens.add({ targets: s, y: y - 14, alpha: 0, duration: 550, onComplete: () => s.destroy() });
  }
  /** Congela o jogo por alguns ms para dar peso aos golpes fortes. */
  hitstop(ms: number) { this.stopUntil = Math.max(this.stopUntil, performance.now() + ms); }
  puddle(x: number) { new Puddle(this, x, GROUND_Y); }
  spawnPickup(kind: string, x: number, y: number, o: any = {}) { return new Pickup(this, x, y, kind, o); }
  dropRandom(x: number, y: number) {
    const r = Math.random();
    const kind = r < 0.1 ? Phaser.Utils.Array.GetRandom(['crate_M', 'crate_E', 'crate_F', 'crate_R', 'crate_S', 'crate_L']) :
      r < 0.2 ? 'crate_G' : Phaser.Utils.Array.GetRandom(['coin', 'coin', 'apple', 'banana', 'fish', 'chicken']);
    this.spawnPickup(kind, x, y, { vx: (Math.random() - 0.5) * 60, vy: -160 });
  }

  explode(x: number, y: number, r: number, dmg: number, owner: 'p' | 'e') {
    if (owner === 'p' && dmg > 0) r *= this.mods.blast * (this.charIdx === 0 ? 1.35 : 1);
    const sc = Math.max(0.5, r / 20);
    const fl = this.add.image(x, y, 'flash').setDepth(9).setBlendMode(Phaser.BlendModes.ADD).setScale(sc * 1.3).setAlpha(0.9);
    this.tweens.add({ targets: fl, alpha: 0, scale: sc * 1.8, duration: 160, onComplete: () => fl.destroy() });
    this.glow(x, y, 0xff8030, sc * 3.2, 420, 0.8);
    const s = this.add.sprite(x, y - 4 * sc, 'boom').setDepth(8).setScale(sc).play('boom');
    s.once('animationcomplete', () => s.destroy());
    if (r >= 20) {
      const ring = this.add.image(x, y, 'ring').setDepth(8).setScale(0.3).setAlpha(0.9);
      this.tweens.add({ targets: ring, scale: r / 11, alpha: 0, duration: 260, ease: 'Quad.Out', onComplete: () => ring.destroy() });
    }
    const n = Math.min(10, 3 + Math.floor(r / 6));
    for (let i = 0; i < n; i++) this.debris(x, y, 'd' + (i % 3), (Math.random() - 0.5) * 260, -120 - Math.random() * 200);
    this.time.delayedCall(220, () => { for (let i = 0; i < 2; i++) this.smokePuff(x + (Math.random() - 0.5) * r, y - 6); });
    if (y > GROUND_Y - 34) {
      const sco = this.add.image(x, GROUND_Y + 1, 'scorch').setOrigin(0.5, 0.5).setDepth(1.5).setScale(Math.max(0.6, r / 24), 1).setAlpha(0.75);
      this.tweens.add({ targets: sco, alpha: 0, delay: 2500, duration: 1500, onComplete: () => sco.destroy() });
    }
    sfx.boom(r > 30);
    if (r >= 20) this.cameras.main.shake(120, 0.005 * sc);
    if (owner === 'p') {
      if (dmg > 0) this.targets.getChildren().slice().forEach((e: any) => {
        if (!e.active || !e.alive) return;
        const d = Phaser.Math.Distance.Between(x, y, e.x, e.cy());
        if (d > r + e.radius) return;
        if (e.isHostage) { e.free?.(); return; }
        if (e.hittable) e.hurt(dmg, { kind: 'explosion', x, y });
      });
    } else {
      const f = this.focus();
      const d = Phaser.Math.Distance.Between(x, y, f.x, f.y - 12);
      if (d < r + 6) this.hurtPlayer();
    }
  }

  // ------------------------------------------------------------- tiros
  /** Arma com as peças da Oficina já somadas. */
  def(id: string): GunDef { return (this.defs[id] ??= gunDef(id, this.builds[id])); }
  gunTex(kind: 'guns' | 'gunIcon', id: string) { return gunTex(this, kind, id, this.builds[id]); }
  fireWeapon(x: number, y: number, a: number, base: GunDef) {
    const q = this.mods, more = q.extra * (base.pellets ? 2 : 1);
    const def: GunDef = { ...base, dmg: base.dmg * q.dmg, pierce: (base.pierce ?? 0) + q.pierce, pellets: (base.pellets ?? 1) + more, arc: base.arc ?? 5 * more };
    const n = def.pellets!;
    for (let i = 0; i < n; i++) {
      const aa = n > 1 ? a + (i / (n - 1) - 0.5) * ((def.arc ?? 0) * Math.PI / 180) : a;
      if (def.twin) for (const o of [-2.4, 2.4]) this.spawnShot(x - Math.sin(aa) * o, y + Math.cos(aa) * o, aa, def); // cano duplo: tiros paralelos
      else this.spawnShot(x, y, aa, def);
    }
    this.muzzle(x, y, a);
    if (def.kind === 'bullet') this.casing(x - Math.cos(a) * 8, y - 2, Math.cos(a) >= 0 ? 1 : -1);
    if (def.kind === 'flame') sfx.flame(); else if (def.kind === 'rocket') sfx.rocket(); else if (def.kind === 'laser') sfx.laser(); else sfx.shot();
  }
  spawnShot(x: number, y: number, a: number, def: Partial<GunDef>) {
    let tex = def.tex ?? 'bullet';
    if (def.kind === 'flame') tex = 'flame';
    if (def.kind === 'rocket') tex = 'rocket';
    const s = new Shot(this, x, y, tex);
    s.owner = 'p'; s.kind = def.kind ?? 'bullet'; s.dmg = def.dmg ?? 1; s.pierce = def.pierce ?? 0;
    s.incendiary = !!def.incendiary; s.ricochet = def.ricochet ?? 0;
    const sp = def.speed ?? 380;
    if (s.kind === 'flame') {
      s.play('flame'); s.life = 320 * (this.weather === 'rain' ? 0.5 : 1); s.growFlame = true; s.noSolid = true;
    } else if (s.kind === 'rocket') {
      s.explodeR = 14; s.homing = true; s.life = 1800; s.cluster = !!def.cluster; s.napalm = !!def.napalm;
    } else if (s.kind === 'shard') {
      s.shardSplit = true; s.setTint(0xd090ff); s.setScale(1.4, 2);
    } else if (s.kind === 'laser') {
      s.life = 900;
    }
    if (def.incendiary) s.setTint(0xff8040);
    if (def.reach && s.kind !== 'flame') s.life = 1000 * def.reach * 380 / sp;
    s.seek = def.seek ?? 0; s.burn = def.burn ?? 0.35;
    if (def.crit && Math.random() < def.crit) { s.dmg *= 3; s.setTint(0xffff60); s.setScale(s.scaleX * 1.5, s.scaleY * 1.5); }
    s.launch(Math.cos(a) * sp, Math.sin(a) * sp);
    this.pBullets.add(s);
    return s;
  }
  enemyShot(x: number, y: number, dir: number) { this.enemyShotAngle(x, y, dir > 0 ? 0 : Math.PI, 150); }
  enemyShotAngle(x: number, y: number, a: number, sp: number) {
    const s = new Shot(this, x, y, 'ebullet');
    s.owner = 'e'; s.life = 3000; s.keepRot = true;
    s.launch(Math.cos(a) * sp, Math.sin(a) * sp);
    s.B.setSize(4, 4);
    this.muzzle(x, y, a);
    this.eBullets.add(s);
    sfx.eshot();
  }
  bubble(x: number, y: number, dir: number) {
    const s = new Shot(this, x, y, 'bubble');
    s.owner = 'e'; s.life = 3000; s.keepRot = true; s.windy = true;
    s.launch(dir * 85, -130, true);
    s.B.setGravityY(-600);
    this.eBullets.add(s);
  }
  enemyGrenade(x: number, y: number, vx: number, vy: number) { new Grenade(this, x, y, vx, vy, 'e', 'grenade', 18, 1); }

  // ------------------------------------------------------------- inimigos e eventos
  spawn(type: string, side: string, tag: string | null) {
    const x = side === 'L' ? this.camX - 14 : this.camX + W + 14;
    let e: any;
    if (type === 'crab') e = new Crab(this, x, GROUND_Y - 2);
    else if (type === 'hunter') { e = this.hunter = new Hunter(this, x, 60); e.hp = e.maxHp = 14 + this.wave * 2; this.banner('O CACADOR CHEGOU!', 0xff4040, 1600); sfx.alarm(); }
    else if (type === 'para') e = new Soldier(this, this.camX + 50 + Math.random() * (W - 100), -20, 'para');
    else e = new Soldier(this, x, GROUND_Y - 2, type === 'grenadier' ? 'grenadier' : 'rifle');
    if (e instanceof Soldier && type !== 'para') { e.state = 'ATTACK'; e.facing = side === 'L' ? 1 : -1; e.nextShot = this.T + 900; }
    if (tag) e.lockTag = tag;
    if (e instanceof Soldier) this.maybeElite(e);
    return e;
  }
  runEvent(ev: any) {
    if (ev.lock) {
      this.locked = true; this.lockTag = ev.lock;
      this.lockRemaining = this.targets.getChildren().filter((e: any) => e.lockTag === ev.lock && e.alive && !e.neutralized).length;
    }
    if (ev.spawn) {
      for (const s of ev.spawn) {
        if (ev.lock) this.lockRemaining += s.n;
        for (let i = 0; i < s.n; i++) {
          this.time.delayedCall((s.delay ?? 0) + i * (s.gap ?? 0), () => this.spawn(s.t, s.side ?? 'R', ev.lock ?? null));
        }
      }
    }
    if (ev.weather) this.setWeather(ev.weather);
    if (ev.cravo) new Cravo(this, this.camX + W + 16, GROUND_Y - 2);
    if (ev.boss) {
      this.locked = true; this.lockTag = 'boss'; this.camX = ARENA_X;
      this.boss = new Boss(this, ARENA_X);
    }
  }
  neutralize(e: any) {
    if (e.neutralized) return;
    e.neutralized = true;
    if (this.locked && e.lockTag && e.lockTag === this.lockTag) {
      this.lockRemaining--;
      if (this.lockRemaining <= 0) this.unlock();
    }
  }
  unlock() {
    if (this.mode === 'horda') { this.waveClear(); return; }
    this.locked = false; this.lockTag = null; this.pendingCards++;
    const t = T(this, W - 8, 100, 'AVANCE >', 0xffe040).setOrigin(1, 0.5).setScrollFactor(0).setDepth(30);
    this.tweens.add({ targets: t, alpha: 0, yoyo: true, repeat: 6, duration: 180, onComplete: () => t.destroy() });
  }

  onKilled(e: any, src?: any) {
    this.neutralize(e);
    if (e.isEnemy) {
      this.kills++; if (e.elite) this.elites++; this.gainFury(1 / 18);
      if (Math.random() < Math.min(0.6, this.mods.boom)) this.time.delayedCall(90, () => this.explode(e.x, e.y - 10, 16, 2, 'p'));
      // Pânico em cadeia (GDD 15.3)
      if (this.T - this.comboLast <= 1500) this.combo++; else this.combo = 1;
      this.comboLast = this.T;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      if (src?.kind === 'knife' || src?.kind === 'melee') this.hitstop(55);
      else if (e.isBoss || e.scoreVal >= 2000) this.hitstop(110);
      if (this.combo === 10) { this.hitstop(80); this.panicSurrender(); }
      if (this.combo === 20) this.stampede();
      if (this.combo >= 5 && this.combo > this.postcardCombo && this.T - this.lastSnap > 1500) this.snapPostcard();
      let pts = e.scoreVal * (src?.kind === 'knife' && e.knifeBonus ? 2 : 1);
      if (this.reporterKills > 0) { pts *= 2; this.reporterKills--; }
      this.addScore(pts, e.x, e.y - 30);
      if (src?.kind === 'explosion' || src?.kind === 'crush') {
        this.targets.getChildren().forEach((o: any) => {
          if (o instanceof Soldier && o.alive && Math.abs(o.x - e.x) < 70 && Math.random() < 0.25) o.scare(this.T);
        });
      }
    } else if (e.scoreVal) this.addScore(e.scoreVal, e.x, e.y - 30);
  }
  panicSurrender() {
    sfx.panic();
    this.banner('PANICO! ELES SE RENDEM!', 0xff8040, 1400);
    this.targets.getChildren().forEach((o: any) => { if (o instanceof Soldier && o.alive && this.onScreen(o.x, -10) && Math.random() < 0.5) o.surrender(); });
  }
  stampede() {
    sfx.panic();
    this.banner('DEBANDADA!', 0xff4040, 1500);
    this.targets.getChildren().forEach((o: any) => { if (o instanceof Soldier && o.alive && this.onScreen(o.x, -20)) o.runaway(true); });
  }
  snapPostcard() {
    this.lastSnap = this.T;
    const combo = this.combo;
    this.game.renderer.snapshot((img: any) => { if (img?.src) { this.postcard = img.src; this.postcardCombo = combo; } });
  }

  onHostage(_h: any) { this.hostagesPending++; this.hostagesFreed++; }
  /** Efeito de cada profissão (GDD 15.2). */
  hostageReward(h: any) {
    const x = h.x, y = h.y - 14;
    switch (h.prof) {
      case 'medico': this.spawnPickup('vest', x, y, { vx: 30, vy: -170 }); break;
      case 'cozinheiro':
        for (let i = 0; i < 5; i++) this.spawnPickup(Phaser.Utils.Array.GetRandom(['apple', 'banana', 'melon', 'fish', 'chicken']), x, y, { vx: (i - 2) * 30, vy: -190 });
        this.banner('BANQUETE!', 0xffc040, 900); break;
      case 'mecanico':
        if (this.player.vehicle) { this.player.vehicle.repair(3); this.banner('TATU CONSERTADO +3', 0x80ff80, 1000); }
        else { new Tatu(this, x + 40, -30); this.banner('CHEGOU O TATU! _+Z', 0x80ff80, 1600); }
        break;
      case 'engenheiro':
        this.spawnPickup('crate_L', x, y, { vx: 30, vy: -170 });
        this.hiddenPlatforms.forEach((p) => {
          p.setVisible(true); p.body.enable = true; this.platforms.add(p);
          this.tweens.add({ targets: p, alpha: { from: 0, to: 1 }, duration: 400 });
        });
        this.banner('ATALHO ABERTO! ^', 0xffe040, 1500); break;
      case 'fotografo':
        this.pickups.getChildren().forEach((k: any) => k.hidden && k.reveal(10000));
        this.flashScreen(0xffffff, 0.8);
        this.banner('FOTO! ITENS REVELADOS', 0xffffff, 1300); break;
      case 'cao':
        new Dog(this, x + 10, h.y - 2);
        this.banner('AU AU! CAO ALIADO', 0xffc080, 1200); break;
      case 'reporter':
        this.reporterKills = 3;
        this.banner('AO VIVO! PONTOS X2', 0xff80ff, 1300); break;
      default:
        if (h.drop) this.spawnPickup(h.drop, x, y, { vx: 30, vy: -170 });
    }
  }

  collect(k: any) {
    if (!k.active) return;
    const kind: string = k.kind;
    if (kind.startsWith('crate_')) this.player.pickCrate(kind.slice(6));
    else if (kind === 'vest') { this.player.colete = true; this.banner('COLETE!', 0x80ff80, 900); sfx.crate(); }
    else if (kind === 'hammer') { this.player.setWeapon('H', Infinity, this.T + 15000); this.banner('MARTELO! 15 S', 0xd0d0d0, 1100); sfx.crate(); }
    else { this.addScore(POINTS[kind] ?? 100, k.x, k.y - 14); sfx.pickup(); }
    k.destroy();
  }

  setWeather(kind: string) {
    const label: Record<string, string> = { rain: 'CHUVA FORTE CHEGANDO!', wind: 'VENTO FORTE CHEGANDO!', clear: 'O TEMPO ABRIU' };
    this.banner(label[kind], 0x90c0ff, 2000);
    this.time.delayedCall(kind === 'clear' ? 0 : 3000, () => {
      this.weather = kind;
      this.wind = kind === 'wind' ? -70 : 0;
      if (kind === 'rain') { this.rain.start(); this.darkness.setVisible(true); this.nextLightning = this.T + 2500; }
      else { this.rain.stop(); this.darkness.setVisible(this.mut.includes('noite')); }
    });
  }

  hunterDown() {
    this.hunter = null;
    this.timer = 60; this.timerAcc = 0;
    this.banner(this.mode === 'horda' ? 'CACADOR ABATIDO!' : 'CACADOR ABATIDO! TEMPO RECARREGADO', 0x80ff80, 1600);
  }

  onPlayerDeath() {
    this.deaths++;
    this.hostagesPending = 0;
    this.combo = 0;
  }
  afterDeath() {
    if (this.lives > 0) { this.lives--; this.player.respawn(); return; }
    if (this.mode === 'horda' || this.mut.includes('fragil')) { this.gameOver(); return; } // recorde limpo: sem continuar
    this.startContinue();
  }
  startContinue() {
    this.continueT = 9.99;
    this.physics.pause();
    const a = T(this, W / 2, 80, 'CONTINUAR?', 0xffe040, 2).setOrigin(0.5).setScrollFactor(0).setDepth(50);
    const b = T(this, W / 2, 104, '9', 0xffffff, 2).setOrigin(0.5).setScrollFactor(0).setDepth(50);
    const c = T(this, W / 2, 126, `PRESSIONE ${okKey()}`, 0xffffff).setOrigin(0.5).setScrollFactor(0).setDepth(50);
    this.overlayTexts = [a, b, c];
  }

  bossDefeated() {
    if (this.missionDone) return;
    this.missionDone = true;
    this.combo = 0;
    if (!this.postcard) this.snapPostcard();
    if (this.player.vehicle) this.player.exitVehicle(false);
    sfx.win();
    this.banner('MISSAO CONCLUIDA!', 0xffe040, 3500);
    const q = T(this, this.player.x, this.player.y - 36, CHARS_DEF[this.charIdx].quote, 0xffffff).setOrigin(0.5).setDepth(30);
    this.time.delayedCall(2500, () => q.destroy());
    this.time.delayedCall(3800, () => {
      this.scene.stop('HUD');
      this.scene.start('Results', {
        score: this.score, hostages: this.hostagesPending, freed: this.hostagesFreed, total: this.hostagesTotal,
        timer: this.timer, deaths: this.deaths, usedKnife: this.usedKnife, usedVehicle: this.usedVehicle,
        report: this.report(true), postcard: this.postcard, combo: Math.max(this.postcardCombo, this.maxCombo), char: this.charIdx, continues: this.continues,
      });
    });
  }

  // ------------------------------------------------------------- laço principal
  update(_time: number, delta: number) {
    const dt = Math.min(delta, 50);
    this.in = this.inp.read();

    if (this.continueT >= 0) { this.updateContinue(dt); return; }
    if (this.in.pauseP && this.mode === 'treino') { this.scene.stop('HUD'); this.registry.set('mode', 'campanha'); this.scene.start('Workshop', { back: true, trial: this.trial?.build }); return; }
    if (this.in.pauseP) {
      this.paused = !this.paused;
      music.duck(this.paused);
      if (this.paused) {
        this.physics.pause(); this.tweens.pauseAll(); this.time.paused = true;
        this.overlayTexts = [T(this, W / 2, 84, 'PAUSA', 0xffffff, 2).setOrigin(0.5).setScrollFactor(0).setDepth(50)];
        CARDS.filter((c) => this.taken[c.id]).forEach((c, i) => this.overlayTexts.push(T(this, i % 2 ? 160 : 40, 104 + Math.floor(i / 2) * 11, `${c.name} X${this.taken[c.id]}`, c.color).setScrollFactor(0).setDepth(50)));
      } else {
        this.physics.resume(); this.tweens.resumeAll(); this.time.paused = false;
        this.overlayTexts.forEach((o) => o.destroy()); this.overlayTexts = [];
      }
    }
    if (this.paused) return;
    if (performance.now() < this.stopUntil) { if (!this.hsPaused) { this.hsPaused = true; this.physics.pause(); this.anims.pauseAll(); } return; }
    if (this.hsPaused) { this.hsPaused = false; this.physics.resume(); this.anims.resumeAll(); }
    if (this.in.coinP) { this.registry.inc('credits', 1); sfx.coin(); }

    this.T += dt;
    const t = this.T;
    if (this.pendingCards > 0 && t > this.introUntil && !this.player.dead && !this.missionDone) { this.pendingCards--; this.scene.launch('Cards'); this.scene.bringToTop('Cards'); this.scene.pause(); return; }
    this.tickExtras(t, dt);

    this.player.tick(t, dt);
    const near = (o: any) => o.alwaysTick || (o.x > this.camX - 160 && o.x < this.camX + W + 160);
    for (const grp of [this.targets, this.pBullets, this.eBullets, this.pickups, this.grenades, this.misc, this.hazP, this.hazE]) {
      const arr = grp.getChildren().slice();
      for (const o of arr as any[]) if (o.active && near(o)) o.tick(t, dt);
    }
    this.boss?.tick(t, dt);

    this.updateCamera();
    scrollFar(this.far, this.camX * 0.12);
    this.water.scroll(this.camX, t * 0.004);
    this.floor.scroll(this.camX);
    scrollTile(this.glints, -t * 0.007);
    this.glints.setAlpha(0.6 + Math.sin(t / 420) * 0.18);
    scrollTile(this.mid2, this.camX * 0.26);
    scrollTile(this.grass, this.camX);
    this.drawShadows();
    scrollTile(this.mid, this.camX * 0.45);
    if (this.clouds?.active) scrollTile(this.clouds, this.camX * 0.04 + t * 0.002);
    scrollTile(this.reeds, this.camX * 1.3 + Math.sin(t / 900) * 1.5);
    for (const o of this.fxPhys.getChildren().slice() as any[]) if (o.body?.blocked.down) o.setAngularVelocity(0);
    if (t > this.nextBird) {
      this.nextBird = t + 6000 + Math.random() * 8000;
      for (let i = 0; i < 3; i++) {
        const b = this.add.sprite(W + 10 + i * 12, 30 + Math.random() * 30 + i * 4, 'bird').setScrollFactor(0).setDepth(-8.5).play({ key: 'bird', startFrame: i % 2 });
        this.tweens.add({ targets: b, x: -20, y: b.y - 10, duration: 7000 + i * 400, onComplete: () => b.destroy() });
      }
    }
    if (this.weather === 'rain' && t > this.nextSplash) {
      this.nextSplash = t + 40;
      const sp = this.add.sprite(this.camX + Math.random() * W, GROUND_Y + 1, 'splash').setOrigin(0.5, 1).setDepth(5).play('splash');
      sp.once('animationcomplete', () => sp.destroy());
    }

    // cronômetro (0 → Caçador, GDD 15.9)
    if (t > this.introUntil && !this.missionDone && this.mode !== 'horda' && this.mode !== 'treino') {
      this.timerAcc += dt * (this.mut.includes('pressa') ? 2 : 1);
      if (this.timerAcc >= 4000) {
        this.timerAcc -= 4000;
        if (this.timer > 0) this.timer--;
        if (this.timer === 0 && !this.hunter && !this.boss) {
          this.hunter = new Hunter(this, this.camX + W + 20, 60);
          this.banner('O CACADOR CHEGOU!', 0xff4040, 1600);
          sfx.alarm();
        }
      }
    }
    if (t - this.comboLast > 1500) this.combo = 0;

    if (this.weather === 'rain' && t > this.nextLightning) {
      this.nextLightning = t + 3000 + Math.random() * 4000;
      this.flashScreen(0xffffff, 0.55);
      this.time.delayedCall(150, () => sfx.thunder());
    }

    // limpeza de quem ficou para trás
    this.targets.getChildren().slice().forEach((o: any) => {
      if (o.x < this.camX - 220 && !o.isBoss && !o.alwaysTick) { if (o.alive) this.neutralize(o); o.destroy(); }
    });
  }

  updateCamera() {
    const p = this.focus();
    if (!this.locked) {
      const look = (this.player.facing > 0 ? 18 : 0);
      const target = Math.min(p.x - 120 + look, WORLD_W - W);
      if (target > this.camX) this.camX += Math.max(Math.min(target - this.camX, 0.5), (target - this.camX) * 0.14);
      if (p.x - this.camX > W - 40) this.camX = Math.min(p.x - (W - 40), WORLD_W - W);
    }
    this.cameras.main.scrollX = Math.round(this.camX * R) / R;
    const minX = this.camX + 8;
    let maxX = this.camX + W - 8;
    if (this.boss?.hull) maxX = Math.min(maxX, this.boss.hull.x - 80); // o casco da draga é uma parede
    if (p.x < minX) { p.x = minX; if (p.body.velocity.x < 0) p.body.velocity.x = 0; }
    if (p.x > maxX) { p.x = maxX; if (p.body.velocity.x > 0) p.body.velocity.x = 0; }
    while (this.levelEvents.length && this.camX + W >= this.levelEvents[0].x - 0.5) this.runEvent(this.levelEvents.shift());
  }

  // ------------------------------------------------------------- cartas, fúria, elites e horda
  takeCard(c: Card) {
    this.input.keyboard!.resetKeys(); // teclas soltas durante a escolha não ficam presas
    this.taken[c.id] = (this.taken[c.id] ?? 0) + 1; c.apply(this);
    this.banner(c.name + '!', c.color, 1100); this.player.invulnUntil = Math.max(this.player.invulnUntil, this.T + 900);
  }
  addDrone() { this.drones.push(new Drone(this, this.drones.length)); }
  gainFury(v: number) {
    if (this.T < this.rageUntil || this.fury >= 1) return;
    this.fury = Math.min(1, this.fury + v * this.mods.fury);
    if (this.fury >= 1) { sfx.fuse(); this.glow(this.focus().x, this.focus().y - 14, 0xff5020, 2.4, 500, 0.8); }
  }
  useFury() {
    if (this.fury < 1 || this.missionDone || this.player.dead) return;
    this.fury = 0; const p = this.focus();
    this.banner(HEROES[this.charIdx].fury.split(':')[0] + '!', 0xff8040, 1300);
    this.flashScreen(0xffa040, 0.5); this.hitstop(90); sfx.alarm();
    if (this.charIdx === 0) {
      for (let i = 0; i < 10; i++) this.time.delayedCall(120 + i * 110, () => { const x = this.camX + 16 + ((i * 97) % (W - 32)); this.explode(x, GROUND_Y - 10 - (i % 3) * 26, 26, 5, 'p'); });
    } else if (this.charIdx === 1) { this.rageUntil = this.T + 7000; this.player.invulnUntil = this.rageUntil; if (this.player.vehicle) this.player.vehicle.repair(3); }
    else if (this.charIdx === 2) this.rageUntil = this.T + 7000;
    else {
      this.targets.getChildren().forEach((e: any) => { if (e.isEnemy && e.alive && this.onScreen(e.x, -20)) e.freeze(5000); });
      this.eBullets.getChildren().slice().forEach((b: any) => { this.spark(b.x, b.y); b.destroy(); });
    }
    this.glow(p.x, p.y - 14, 0xff5020, 4, 600, 0.9);
  }
  /** Inimigos especiais: blindado (resiste), veloz (atira em dobro) e bomba (explode ao cair). */
  maybeElite(e: any) {
    const c = this.mut.includes('elite') ? 0.45 : this.mode === 'horda' ? Math.min(0.5, (this.wave - 2) * 0.05) : e.lockTag ? 0.15 : 0;
    if (Math.random() >= c) return;
    e.elite = Phaser.Utils.Array.GetRandom(['blindado', 'veloz', 'bomba']);
    e.hp = e.elite === 'blindado' ? 5 : 2; e.scoreVal = 500;
    e.baseTint = { blindado: 0x80a8ff, veloz: 0xffe860, bomba: 0xff7060 }[e.elite as string]; e.setTint(e.baseTint);
    if (e.elite === 'blindado') e.setScale(1.18);
  }
  startWave() {
    this.wave++; this.nextWaveAt = 0; this.diffMul = Math.max(0.45, 1.1 - this.wave * 0.035);
    this.banner(this.wave % 5 === 0 ? `ONDA ${this.wave}: CACADOR!` : `ONDA ${this.wave}`, 0xffe040, 1500);
    if (this.wave % 4 === 3) this.setWeather('rain'); else if (this.weather === 'rain') this.setWeather('clear');
    this.runEvent({ lock: 'W' + this.wave, spawn: waveSpawns(this.wave) });
  }
  waveClear() {
    this.lockTag = null; this.cleared = this.wave; this.nextWaveAt = this.T + 2000; sfx.win();
    this.addScore(1000 * this.wave, this.player.x, this.player.y - 40);
    this.banner(`ONDA ${this.wave} VENCIDA!`, 0x80ff80, 1400);
    restock(this, this.wave);
    this.time.delayedCall(900, () => { this.pendingCards++; });
  }
  tickExtras(t: number, dt: number) {
    if (this.in.furyP) this.useFury();
    this.drones.forEach((d) => d.follow(t, dt));
    const p = this.focus();
    if (this.mods.magnet) for (const k of this.pickups.getChildren() as any[]) {
      const d = Phaser.Math.Distance.Between(k.x, k.y, p.x, p.y - 10);
      if (!k.hidden && k.active && d < 80 && d > 4) k.body.setVelocity((p.x - k.x) / d * 170, (p.y - 10 - k.y) / d * 170 - 15);
    }
    if (this.mut.includes('roleta') && t > this.introUntil && t > this.nextRoll && !this.player.dead) {
      this.nextRoll = t + 12000; const id = Phaser.Utils.Array.GetRandom(['M', 'E', 'F', 'R', 'S', 'L', 'FM', 'RS', 'EL', 'EF', 'LM', 'FR']);
      this.player.inv = [this.player.inv[0]]; this.player.setWeapon(id, 200); this.banner('ROLETA!', 0xff80ff, 900); sfx.fuse();
    }
    if (this.mode !== 'horda' || this.missionDone) return;
    if (this.nextWaveAt && t >= this.nextWaveAt && !this.pendingCards && !this.player.dead) this.startWave();
    // ninguém da onda pode ficar preso fora da tela
    for (const e of this.targets.getChildren() as any[]) if (e.lockTag && e.alive && !e.neutralized && !e.para) e.x = Phaser.Math.Clamp(e.x, this.camX - 22, this.camX + W + 22);
  }
  report(win: boolean): Report {
    return { mode: this.mode, score: this.score, kills: this.kills, wave: this.cleared, win, char: this.charIdx, combo: this.maxCombo, continues: this.continues, elites: this.elites, deaths: this.deaths, freed: this.hostagesFreed,
      total: this.hostagesTotal, usedKnife: this.usedKnife, usedVehicle: this.usedVehicle, fused: this.fused, cards: Object.values(this.taken).reduce((a, b) => a + b, 0) };
  }
  gameOver() { this.scene.stop('HUD'); this.scene.start('GameOver', this.report(false)); }

  updateContinue(dt: number) {
    const prev = Math.ceil(this.continueT);
    this.continueT -= dt / 1000;
    const n = Math.max(0, Math.ceil(this.continueT));
    this.overlayTexts[1]?.setText(String(n));
    if (n !== prev) sfx.tick();
    if (this.in.coinP) { this.registry.inc('credits', 1); sfx.coin(); }
    if (this.in.startP) {
      const cr = this.registry.get('credits') ?? 0;
      if (cr > 0) this.registry.set('credits', cr - 1);
      this.continues++;
      this.overlayTexts.forEach((o) => o.destroy()); this.overlayTexts = [];
      this.continueT = -1;
      this.physics.resume();
      this.lives = 2;
      this.player.respawn();
      return;
    }
    if (this.continueT <= 0) {
      this.continueT = -1;
      this.gameOver();
    }
  }
}
