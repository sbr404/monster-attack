import * as Phaser from 'phaser';
import { GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';

/** Overlay shown on top of the (still running) GameScene when the city is flattened. Enter: next city. */
export class LevelWonScene extends Phaser.Scene {
  private input2!: InputMap;
  private ready = false;
  private level = 1;
  private scoreText!: Phaser.GameObjects.BitmapText;

  constructor() {
    super('LevelWon');
  }

  create(data: { score: number; name?: string; level?: number }) {
    this.ready = false;
    this.level = data.level ?? 1;
    this.input2 = new InputMap(this);
    this.add.rectangle(0, 62, GAME_WIDTH, 86, P.ink, 0.85).setOrigin(0);
    this.add.bitmapText(GAME_WIDTH / 2, 70, 'font', 'CITY FLATTENED!').setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.monsterLight);
    this.add.bitmapText(GAME_WIDTH / 2, 92, 'font', `${data.name ?? 'THE GIANT'} WINS CITY ${this.level}`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.white);
    this.scoreText = this.add.bitmapText(GAME_WIDTH / 2, 104, 'font', `SCORE ${data.score ?? 0}`).setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.yellow);
    this.add.bitmapText(GAME_WIDTH / 2, 124, 'font', `KILLED ${this.registry.get('kills') ?? 0}   EATEN ${this.registry.get('eaten') ?? 0}`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.peach);
    const prompt = this.add.bitmapText(GAME_WIDTH / 2, 136, 'font', 'PRESS ENTER FOR THE NEXT CITY').setOrigin(0.5, 0).setLetterSpacing(-1);
    this.time.addEvent({ delay: 400, loop: true, callback: () => prompt.setVisible(!prompt.visible) });
    this.time.delayedCall(800, () => (this.ready = true));
  }

  update() {
    // combo bonuses still land after the screen comes up
    this.scoreText.setText(`SCORE ${this.registry.get('score') ?? 0}`);
    if (this.ready && this.input2.pressed('start')) {
      this.scene.stop();
      this.scene.get('Game').scene.restart({ level: this.level + 1 });
    }
  }
}
