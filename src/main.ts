import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/game';
import { hex, Palette } from './config/palette';
import { BootScene } from './scenes/BootScene';
import { ArtPreviewScene } from './scenes/ArtPreviewScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: hex(Palette.ink),
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.NONE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    zoom: Phaser.Scale.MAX_ZOOM,
  },
  physics: {
    default: 'arcade',
    arcade: { gravity: { x: 0, y: 0 }, debug: false },
  },
  scene: [BootScene, ArtPreviewScene],
});

// Keep an integer zoom that fills the window as it resizes.
window.addEventListener('resize', () => {
  if (game.scale.getMaxZoom() !== game.scale.zoom) game.scale.setMaxZoom();
});
