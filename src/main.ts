import Phaser from 'phaser';
import { W, H, GRAVITY } from './config';
import { audioUnlock } from './audio/sfx';
import { initTouch, isTouchDevice } from './util/touch';
import { S } from './gfx/hd';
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

// O canvas tem S pixels por unidade lógica (608×448). No celular o zoom é livre, para a tela caber inteira;
// no PC anda de meio em meio, o que mantém o jogo grande sem deformar os pixels.
const zoom = () => {
  const z = Math.min(window.innerWidth / (W * S), window.innerHeight / (H * S));
  return isTouchDevice() ? Math.max(0.25, z) : Math.max(0.5, Math.floor(z * 2) / 2);
};
initTouch();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * S,
  height: H * S,
  pixelArt: true,
  backgroundColor: '#000000',
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: GRAVITY }, debug: false } },
  scale: { mode: Phaser.Scale.NONE, autoCenter: Phaser.Scale.NO_CENTER, zoom: zoom() },
  input: { gamepad: true },
  scene: [Boot, Title, CharSelect, Arsenal, Mission, HUD, Results, NameEntry, GameOver],
});

const rezoom = () => game.scale.setZoom(zoom());
window.addEventListener('resize', rezoom);
window.addEventListener('orientationchange', () => setTimeout(rezoom, 200));
window.addEventListener('keydown', audioUnlock);
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM' && !e.repeat) music.toggle(); });
window.addEventListener('pointerdown', audioUnlock);
(window as any).__game = game;
