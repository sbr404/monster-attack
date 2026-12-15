import * as Phaser from 'phaser';
import { SHEETS } from '../assets/manifest';
import { pixelView } from '../systems/View';
import { GAME_WIDTH } from '../config/game';

/**
 * Dev tool: open the game with `?art` to see every generated/loaded sheet.
 * Press LEFT/RIGHT to page through sheets.
 */
export class ArtPreviewScene extends Phaser.Scene {
  private page = 0;
  private group!: Phaser.GameObjects.Group;

  constructor() {
    super('ArtPreview');
  }

  create() {
    pixelView(this);
    this.cameras.main.setBackgroundColor('#34304f');
    this.group = this.add.group();
    this.show();
    this.input.keyboard?.on('keydown-RIGHT', () => this.flip(1));
    this.input.keyboard?.on('keydown-LEFT', () => this.flip(-1));
  }

  private flip(d: number) {
    this.page = (this.page + d + SHEETS.length) % SHEETS.length;
    this.show();
  }

  private show() {
    this.group.clear(true, true);
    const s = SHEETS[this.page];
    this.group.add(this.add.bitmapText(2, 2, 'font', `${s.key.toUpperCase()}  ${this.page + 1}/${SHEETS.length}`));
    let x = 2;
    let y = 12;
    s.frames.forEach((_, i) => {
      if (x + s.frameWidth > GAME_WIDTH && x > 2) {
        x = 2;
        y += s.frameHeight + 2;
      }
      this.group.add(this.add.image(Math.min(x, 0) || x, y, s.key, i).setOrigin(0));
      x += s.frameWidth + 2;
    });
  }
}
