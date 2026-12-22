import Phaser from 'phaser';
import { W, H, GRAVITY } from './config';
import { audioUnlock } from './audio/sfx';
import { initTouch, isTouchDevice } from './util/touch';
import { R, setR } from './gfx/hd';
import { music } from './audio/music';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { CharSelect } from './scenes/CharSelect';
import { Arsenal } from './scenes/Arsenal';
import { Mission } from './scenes/Mission';
import { HUD } from './scenes/HUD';
import { Results } from './scenes/Results';
import { NameEntry } from './scenes/NameEntry';
import { GameOver } from './scenes/GameOver';
import { Career, Modes } from './scenes/Modes';
import { Cards } from './scenes/Cards';
import { Giro } from './giro/Giro';
import { Workshop } from './scenes/Workshop';
import { Debrief } from './scenes/Debrief';

// O canvas tem R pixels por unidade lógica (608×448 a 1216×896, conforme a tela).
const zoom = () => {
  const z = Math.min(window.innerWidth / (W * R), window.innerHeight / (H * R));
  return Math.max(0.2, Math.min(z, 2)); // a arte do kit é suave, então aceita qualquer escala
};
initTouch();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * R,
  height: H * R,
  pixelArt: true,
  transparent: true, // o modo Giro desenha o cenário 3D num canvas atrás deste
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY }, debug: false } },
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, zoom: zoom() },
  input: { gamepad: true },
  scene: [Boot, Title, CharSelect, Arsenal, Mission, HUD, Results, NameEntry, GameOver, Modes, Career, Cards, Debrief, Workshop, Giro],
});

// Aparelho lento: se o jogo não segura a taxa de quadros, a resolução do canvas cai um degrau (até 2).
let slow = 0;
setInterval(() => {
  const fps = game.loop?.actualFps ?? 60;
  slow = !document.hidden && R > 2 && fps < 45 ? slow + 1 : 0;
  if (slow < 3) return;
  slow = 0; setR(R - 1);
  game.scale.resize(W * R, H * R); game.scale.setZoom(zoom());
  game.canvas.style.imageRendering = 'auto';
  game.scene.getScenes(true).forEach((s) => s.cameras.main.setZoom(R));
}, 1000);

const rezoom = () => game.scale.setZoom(zoom());
window.addEventListener('resize', rezoom);
window.addEventListener('orientationchange', () => setTimeout(rezoom, 200));
window.addEventListener('keydown', audioUnlock);
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) music.toggle(); });
window.addEventListener('pointerdown', audioUnlock);
game.events.once('ready', () => { game.canvas.style.imageRendering = 'auto'; });
(window as any).__game = game;
