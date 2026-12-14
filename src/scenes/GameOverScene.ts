import * as Phaser from 'phaser';
import { GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import { InputMap } from '../systems/Input';

/** Overlay shown on top of the (still running) GameScene after the monster faints. */
export class GameOverScene extends Phaser.Scene {
  private input2!: InputMap;
  private ready = false;

  constructor() {
    super('GameOver');
  }

  create(data: { score: number; name?: string }) {
    this.ready = false;
    this.input2 = new InputMap(this);
    this.add.rectangle(0, 72, GAME_WIDTH, 76, P.ink, 0.85).setOrigin(0);
    this.add.bitmapText(GAME_WIDTH / 2, 82, 'font', `${data.name ?? 'THE GIANT'} STARVED`).setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.bloodLight);
    this.add.bitmapText(GAME_WIDTH / 2, 104, 'font', `SCORE ${data.score ?? 0}`).setOrigin(0.5, 0).setScale(2).setLetterSpacing(-1).setTint(P.yellow);
    this.add.bitmapText(GAME_WIDTH / 2, 124, 'font', `KILLED ${this.registry.get('kills') ?? 0}   EATEN ${this.registry.get('eaten') ?? 0}`).setOrigin(0.5, 0).setLetterSpacing(-1).setTint(P.peach);
    const prompt = this.add.bitmapText(GAME_WIDTH / 2, 134, 'font', 'PRESS ENTER TO RAMPAGE AGAIN').setOrigin(0.5, 0).setLetterSpacing(-1);
    this.time.addEvent({ delay: 400, loop: true, callback: () => prompt.setVisible(!prompt.visible) });
    this.time.delayedCall(600, () => (this.ready = true));
  }

  update() {
    if (this.ready && this.input2.pressed('start')) {
      this.scene.stop();
      this.scene.get('Game').scene.restart({ level: 1 });
    }
  }
}
