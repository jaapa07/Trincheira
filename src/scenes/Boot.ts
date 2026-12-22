import Phaser from 'phaser';
import { createFont } from '../gfx/font';
import { makeArt, makeAnims } from '../gfx/art';

export class Boot extends Phaser.Scene {
  constructor() { super('Boot'); }
  create() {
    createFont(this);
    makeArt(this);
    makeAnims(this);
    if (this.registry.get('credits') === undefined) this.registry.set('credits', 0);
    this.scene.start('Title');
  }
}
