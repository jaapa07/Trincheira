import Phaser from 'phaser';
import { createFont } from '../gfx/font';
import { loadKit } from '../gfx/kit';
import { droneTexture } from '../entities/drone';
import { makeArt, makeAnims } from '../gfx/art';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  async create() {
    await loadKit(this);
    createFont(this);
    makeArt(this);
    makeAnims(this);
    droneTexture(this);
    if (this.registry.get('credits') === undefined) this.registry.set('credits', 0);
    this.scene.start('Title');
  }
}
