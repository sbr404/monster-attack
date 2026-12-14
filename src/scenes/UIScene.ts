import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { getCharacter } from '../config/characters';
import { GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';

/** HUD overlay: HP bar, score and kill / eaten counters. Runs on its own camera, so it never shakes. */
export class UIScene extends Phaser.Scene {
  private fill!: Phaser.GameObjects.Image;
  private score!: Phaser.GameObjects.BitmapText;
  private shownScore = 0;
  private counts!: Phaser.GameObjects.BitmapText;
  private superText!: Phaser.GameObjects.BitmapText;
  private maxHp = 100;
  private debug!: Phaser.GameObjects.BitmapText;
  private showDebug = false;

  constructor() {
    super('UI');
  }

  create() {
    this.shownScore = 0;
    this.add.image(6, 12, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0);
    this.fill = this.add.image(8, 14, 'ui', Assets.frame('ui', 'hpFill')).setOrigin(0);
    const def = getCharacter(this.registry.get('character'));
    this.maxHp = def.tuning.maxHp;
    this.add.bitmapText(6, 4, 'font', def.name).setLetterSpacing(-1).setTint(def.nameColor);
    this.score = this.add.bitmapText(GAME_WIDTH - 6, 4, 'font', '0').setOrigin(1, 0).setLetterSpacing(-1).setScale(2);
    this.superText = this.add.bitmapText(6, 22, 'font', '').setLetterSpacing(-1);
    this.counts = this.add.bitmapText(GAME_WIDTH - 6, 21, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.bloodLight);
    this.debug = this.add.bitmapText(GAME_WIDTH - 6, 30, 'font', '').setOrigin(1, 0).setLetterSpacing(-1).setTint(P.silver);
    this.input.keyboard?.on('keydown-F1', () => (this.showDebug = !this.showDebug));
  }

  update() {
    const hp = Phaser.Math.Clamp(this.registry.get('hp') ?? 0, 0, this.maxHp);
    const ratio = hp / this.maxHp;
    const low = ratio < 0.3;
    this.fill.setFrame(Assets.frame('ui', low ? 'hpFillLow' : 'hpFill'));
    this.fill.setCrop(0, 0, Math.round(68 * ratio), 4);
    // low HP: the bar flashes
    this.fill.setVisible(!low || Math.floor(this.time.now / 150) % 2 === 0);

    const target: number = this.registry.get('score') ?? 0;
    if (this.shownScore < target) this.shownScore = Math.min(target, this.shownScore + Math.max(1, Math.ceil((target - this.shownScore) * 0.15)));
    this.score.setText(String(this.shownScore));

    const sc: number = this.registry.get('super') ?? 0;
    const sm: number = this.registry.get('superMax') ?? 1;
    if (sc >= sm) {
      this.superText.setText('SUPER READY! PRESS Q').setTint(P.yellow);
      this.superText.setVisible(Math.floor(this.time.now / 250) % 2 === 0);
    } else {
      const bars = Math.floor((sc / sm) * 10);
      this.superText.setText(`SUPER ${'#'.repeat(bars)}${'-'.repeat(10 - bars)}`).setTint(P.silver).setVisible(true);
    }
    this.counts.setText(`KILLED ${this.registry.get('kills') ?? 0}  EATEN ${this.registry.get('eaten') ?? 0}`);
    this.debug.setText(this.showDebug ? `FPS ${Math.round(this.game.loop.actualFps)}  P ${this.registry.get('particles') ?? 0}` : '');
  }
}
