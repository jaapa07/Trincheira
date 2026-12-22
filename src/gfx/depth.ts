import Phaser from 'phaser';
import { GROUND_Y, W } from '../config';
import { S, tile } from './hd';

// Profundidade com perspectiva real: tudo que recua "e" unidades no chão encolhe na direção do ponto de fuga.
// Objetos ganham lateral por fatias empilhadas; chão e água rolam linha a linha.
const K = 0.039;                       // encolhimento por unidade de recuo
export const HORIZON = GROUND_Y - 1 / K;
const persp = (e: number) => 1 - K * e;
export const FLOOR_DEPTH = 14;

type Src = any;
interface Item { src: Src; rise: number; slices: any[] }

export class Depth {
  items: Item[] = [];
  constructor(private scene: Phaser.Scene) {}

  /** Dá profundidade a um sprite, imagem ou TileSprite já criado. */
  add(src: Src, rise: number, n: number, far = 0.42) {
    const slices: any[] = [], isTile = src.type === 'TileSprite';
    for (let i = n; i >= 1; i--) {
      const q = i / n, o: any = isTile ? tile(this.scene, 0, 0, src.width, src.height, src.texture.key) : this.scene.add.image(0, 0, src.texture.key, src.frame.name);
      const f = 0.72 + (far - 0.72) * q; // lateral mais escura ao fundo, puxando para o roxo
      o.setTint(Phaser.Display.Color.GetColor(255 * f, 235 * f, 275 * f > 255 ? 255 : 275 * f));
      o.setOrigin(src.originX, src.originY).setDepth(src.depth - 0.02 - q * 0.02);
      o.e = rise * q; slices.push(o);
    }
    this.items.push({ src, rise, slices });
    src.once('destroy', () => { slices.forEach((s) => s.destroy()); this.items = this.items.filter((it) => it.src !== src); });
    return src;
  }
  sync(camX: number) {
    const cx = camX + W / 2;
    for (const { src, slices } of this.items) {
      const w = src.displayWidth, on = src.visible && src.alpha > 0.9 && src.x + w > camX - 60 && src.x - w < camX + W + 60;
      for (const o of slices) {
        o.visible = on; if (!on) continue;
        const s = persp(o.e);
        if (src.frame !== o.frame && src.type !== 'TileSprite') o.setFrame(src.frame.name);
        o.setPosition(cx + (src.x - cx) * s, HORIZON + (src.y - HORIZON) * s).setScale(src.scaleX * s, src.scaleY * s);
        o.rotation = src.rotation; if (src.type !== 'TileSprite') o.setFlip(src.flipX, src.flipY);
      }
    }
  }
}

/** Faixa horizontal (chão ou água) em que cada linha rola na velocidade da sua distância. */
export class Plane {
  rows: { t: Phaser.GameObjects.TileSprite; s: number }[] = [];
  constructor(scene: Phaser.Scene, key: string, y0: number, y1: number, h: number, depth: number, rate: (y: number) => number, tint: (q: number) => number) {
    for (let y = y0; y < y1; y += h) {
      const s = rate(y), t = tile(scene, 0, y, W, h, key).setScrollFactor(0).setDepth(depth);
      t.setTileScale(s / S, 1 / S).setTint(tint((y - y0) / (y1 - y0)));
      t.tilePositionY = Math.round(34 / s);
      this.rows.push({ t, s });
    }
  }
  scroll(camX: number, drift = 0) {
    for (const { t, s } of this.rows) t.tilePositionX = (camX + W / 2 - W / 2 / s + drift / s) * S;
  }
}
export const floorRate = (y: number) => persp(GROUND_Y - y);
