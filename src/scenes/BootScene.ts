import * as Phaser from 'phaser';
import { Progress } from '../systems/Progress';
import { Assets } from '../assets/AssetLoader';
import { pixelView } from '../systems/View';

/** Loads real spritesheets (if any), generates placeholders, builds anims/fonts. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    Assets.preload(this);
  }

  create() {
    pixelView(this);
    Assets.create(this);
    if (!this.registry.has('character') && Progress.character) this.registry.set('character', Progress.character);
    const params = new URLSearchParams(window.location.search);
    if (params.has('art')) this.scene.start('ArtPreview');
    else if (params.has('styles')) this.scene.start('Styles');
    else if (params.has('play')) this.scene.start('Game', { level: params.get('play') === '0' ? 0 : Number(params.get('play')) || 1 });
    else if (params.has('map')) this.scene.start('Map');
    else if (params.has('end')) this.scene.start('End');
    else this.scene.start('Splash');
    // screen transitions sit on top of everything (scenes/WipeScene)
    this.scene.launch('Wipe');
  }
}
