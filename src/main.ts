import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/game';
import { hex, Palette } from './config/palette';
import { BootScene } from './scenes/BootScene';
import { ArtPreviewScene } from './scenes/ArtPreviewScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { GameOverScene } from './scenes/GameOverScene';
import { ResultsScene } from './scenes/ResultsScene';
import { MapScene } from './scenes/MapScene';
import { EndScene } from './scenes/EndScene';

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
  // Physics systems are configured per scene (see GameScene).
  scene: [BootScene, TitleScene, MapScene, GameScene, UIScene, GameOverScene, ResultsScene, EndScene, ArtPreviewScene],
});

// Keep an integer zoom that fills the window as it resizes.
window.addEventListener('resize', () => {
  if (game.scale.getMaxZoom() !== game.scale.zoom) game.scale.setMaxZoom();
});

// Expose the game for debugging / automated playtests in dev builds only.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
