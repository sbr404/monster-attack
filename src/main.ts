import * as Phaser from 'phaser';

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 384,
  height: 216,
  backgroundColor: '#0d0b14',
  pixelArt: true,
  scene: { create() { this.add.text(8, 8, 'boot ok'); } },
});
