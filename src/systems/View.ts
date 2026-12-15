import type * as Phaser from 'phaser';
import { RES } from '../config/game';

/** A screen scene's camera: lays out in game pixels (GAME_WIDTH x GAME_HEIGHT) on the RES-times canvas. */
export function pixelView(scene: Phaser.Scene) {
  scene.cameras.main.setOrigin(0).setZoom(RES);
}
