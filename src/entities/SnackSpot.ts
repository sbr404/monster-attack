import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import { Palette as P } from '../config/palette';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { StadiumSnack } from '../minigames/StadiumSnack';

/**
 * Temporary: a marker on the street (`LevelDef.snack`, the test level) where a stomp (F) starts the
 * Stadium Snack prototype. Can be played again and again. Goes once the stadium hooks it up.
 */
export class SnackSpot implements Interactable {
  readonly reach = 18;
  spent = false;
  private prompt: Phaser.GameObjects.Image | null = null;

  constructor(
    private scene: Phaser.Scene,
    readonly x: number,
  ) {
    scene.add.rectangle(x, GROUND_Y - 9, 2, 18, P.steel).setOrigin(0.5, 0.5).setDepth(Depth.props);
    scene.add.bitmapText(x, GROUND_Y - 24, 'font', 'SNACK').setOrigin(0.5).setLetterSpacing(-1).setTint(P.monsterLight).setDepth(Depth.props);
  }

  showPrompt(on: boolean, now: number) {
    if (!on) {
      this.prompt?.setVisible(false);
      return;
    }
    if (!this.prompt) this.prompt = this.scene.add.image(this.x, 0, 'prompt', Assets.frame('prompt', 'key')).setOrigin(0.5, 1).setDepth(Depth.popups);
    this.prompt
      .setVisible(true)
      .setY(GROUND_Y - 32 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.showPrompt(false, 0);
    return new StadiumSnack(this.x);
  }
}
