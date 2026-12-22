import Phaser from 'phaser';
import { touch } from './touch';

export interface InState {
  left: boolean; right: boolean; up: boolean; down: boolean;
  jump: boolean; fire: boolean; bomb: boolean; lock: boolean; swap: boolean; swapP: boolean; slot: number; furyP: boolean; start: boolean; coin: boolean; pause: boolean;
  jumpP: boolean; fireP: boolean; bombP: boolean; startP: boolean; coinP: boolean; pauseP: boolean;
  leftP: boolean; rightP: boolean; upP: boolean; downP: boolean;
}

/** Teclado (setas/ZXC ou WASD/JKL) + gamepad + toque, com detecção de "acabou de apertar". */
export class Inp {
  keys: any; prev: any = {}; scene: Phaser.Scene;
  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.keys = scene.input.keyboard!.addKeys('LEFT,RIGHT,UP,DOWN,Z,X,C,A,D,W,S,J,K,L,ENTER,FIVE,P,ESC,SPACE,Q,V,ONE,TWO,THREE,FOUR,SHIFT,F');
  }
  read(): InState {
    const k = this.keys;
    const pad: any = (this.scene.input as any).gamepad?.pad1;
    const d = (...n: string[]) => n.some((x) => k[x].isDown);
    const b = (i: number) => !!(pad && pad.buttons[i] && pad.buttons[i].pressed);
    const sx = pad ? pad.leftStick.x : 0, sy = pad ? pad.leftStick.y : 0;
    const cur: any = {
      left: d('LEFT', 'A') || (pad && (pad.left || sx < -0.4)),
      right: d('RIGHT', 'D') || (pad && (pad.right || sx > 0.4)),
      up: d('UP', 'W') || (pad && (pad.up || sy < -0.5)),
      down: d('DOWN', 'S') || (pad && (pad.down || sy > 0.5)),
      jump: d('Z', 'K', 'SPACE') || b(0),
      fire: d('X', 'J') || b(2) || b(1),
      bomb: d('C', 'L') || b(3) || b(5),
      lock: d('SHIFT') || b(6),
      swap: d('Q', 'V') || b(4),
      fury: d('F') || b(7),
      start: d('ENTER') || b(9),
      coin: d('FIVE') || b(8),
      pause: d('P', 'ESC'),
    };
    for (const n of Object.keys(touch)) cur[n] = cur[n] || (touch as any)[n];
    for (const n of ['jump', 'fire', 'bomb', 'swap', 'fury', 'start', 'coin', 'pause', 'left', 'right', 'up', 'down']) {
      cur[n] = !!cur[n];
      cur[n + 'P'] = cur[n] && !this.prev[n];
    }
    cur.slot = ['ONE', 'TWO', 'THREE', 'FOUR'].findIndex((n) => k[n].isDown); // -1 = nenhum
    this.prev = cur;
    return cur;
  }
}
