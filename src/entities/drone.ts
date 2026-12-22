import Phaser from 'phaser';

/** Aliado das cartas: orbita o jogador e atira no inimigo mais próximo. */
export class Drone extends Phaser.GameObjects.Image {
  nextShot = 0;
  constructor(public m: any, public idx: number) {
    super(m, m.player.x, m.player.y - 40, 'drone');
    m.add.existing(this); this.setDepth(6.5);
    this.setScale(18 / this.width);
  }
  follow(t: number, dt: number) {
    const m = this.m, p = m.focus(), a = t / 900 + this.idx * 2.1;
    const k = Math.min(1, dt / 160);
    this.x += (p.x + Math.cos(a) * 24 - this.x) * k; this.y += (p.y - 42 + Math.sin(a * 1.7) * 6 - this.y) * k;
    if (m.missionDone || m.player.dead || t < this.nextShot) return;
    const e = m.nearestEnemy(this.x, this.y, 170); if (!e) return;
    this.nextShot = t + 750;
    const r = Math.atan2(e.cy() - this.y, e.x - this.x);
    this.setFlipX(e.x < this.x);
    m.spawnShot(this.x, this.y, r, { kind: 'bullet', dmg: 1, speed: 380, tex: 'bullet' });
    m.glow(this.x, this.y, 0x60c0ff, 0.5, 90, 0.5);
  }
}
/** Textura do drone (64×40), desenhada uma vez. */
export function droneTexture(scene: Phaser.Scene) {
  if (scene.textures.exists('drone')) return;
  const tx = scene.textures.createCanvas('drone', 64, 40)!, c = tx.context;
  c.fillStyle = '#1a2030'; c.fillRect(2, 8, 60, 4); c.fillRect(12, 8, 4, 10); c.fillRect(48, 8, 4, 10);
  c.fillStyle = 'rgba(200,230,255,.55)'; c.fillRect(0, 4, 28, 4); c.fillRect(36, 4, 28, 4);
  const g = c.createLinearGradient(0, 12, 0, 34); g.addColorStop(0, '#8fb0d8'); g.addColorStop(0.5, '#4a6088'); g.addColorStop(1, '#222c44');
  c.fillStyle = '#10141f'; c.beginPath(); c.ellipse(32, 23, 20, 12, 0, 0, 7); c.fill();
  c.fillStyle = g; c.beginPath(); c.ellipse(32, 23, 18, 10, 0, 0, 7); c.fill();
  c.fillStyle = '#0a1420'; c.beginPath(); c.arc(42, 24, 6, 0, 7); c.fill();
  c.fillStyle = '#50e0ff'; c.beginPath(); c.arc(43, 24, 4, 0, 7); c.fill();
  c.fillStyle = '#ffffff'; c.fillRect(43, 21, 2, 2);
  c.fillStyle = '#10141f'; c.fillRect(46, 30, 14, 4);
  tx.refresh(); tx.setFilter(Phaser.Textures.FilterMode.LINEAR);
}
