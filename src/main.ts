import * as Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, RES } from './config/game';
import { hex, Palette } from './config/palette';
import { BootScene } from './scenes/BootScene';
import { ArtPreviewScene } from './scenes/ArtPreviewScene';
import { StylesScene } from './scenes/StylesScene';
import { SelectScene } from './scenes/SelectScene';
import { TitleScene } from './scenes/TitleScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { GameOverScene } from './scenes/GameOverScene';
import { ResultsScene } from './scenes/ResultsScene';
import { MapScene } from './scenes/MapScene';
import { EndScene } from './scenes/EndScene';
import { WipeScene } from './scenes/WipeScene';
import { SplashScene } from './scenes/SplashScene';

const W = GAME_WIDTH * RES;
const H = GAME_HEIGHT * RES;
/**
 * Display zoom in half steps: a game pixel (RES canvas pixels) is then always a whole number of
 * screen pixels at normal zoom (2x on a 1920x1080 window, 1.5x on a 1366x768 one).
 */
/** The frame around the game (`public/ui/frame.png`, 16 px a side), in canvas pixels: one frame pixel per game pixel. */
const FRAME = 16 * RES;
const fitZoom = () => Math.max(0.5, Math.floor(2 * Math.min(window.innerWidth / (W + 2 * FRAME), window.innerHeight / (H + 2 * FRAME))) / 2);
const setFrame = (z: number) => document.getElementById('game')?.style.setProperty('--frame', `${FRAME * z}px`);

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W,
  height: H,
  backgroundColor: hex(Palette.ink),
  pixelArt: true,
  roundPixels: true,
  scale: {
    mode: Phaser.Scale.NONE,
    zoom: fitZoom(),
  },
  // Physics systems are configured per scene (see GameScene).
  scene: [BootScene, SplashScene, TitleScene, SelectScene, MapScene, GameScene, UIScene, GameOverScene, ResultsScene, EndScene, ArtPreviewScene, StylesScene, WipeScene],
});

// Keep the zoom filling the window as it resizes (the page centres the framed game).
setFrame(game.scale.zoom);
window.addEventListener('resize', () => {
  const z = fitZoom();
  if (z !== game.scale.zoom) game.scale.setZoom(z);
  setFrame(z);
});

// Expose the game for debugging / automated playtests in dev builds only.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
