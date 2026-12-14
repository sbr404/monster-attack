import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { SubwayRush } from '../minigames/SubwayRush';

/** A subway entrance on the sidewalk. Commuters come up from it; stomping it starts Subway Rush. */
export class SubwayEntrance implements Interactable {
  readonly sprite: Phaser.GameObjects.Image;
  reach = 24;
  spent = false;
  /** Seconds until the next commuter wanders up the stairs. */
  emerge = 2 + Math.random() * 4;

  constructor(
    scene: Phaser.Scene,
    readonly x: number,
  ) {
    this.sprite = scene.add.image(x, GROUND_Y + 1, 'subway', Assets.frame('subway', 'intact')).setOrigin(0.5, 1).setDepth(Depth.props);
  }

  private prompt: Phaser.GameObjects.Image | null = null;

  /** The flashing "F!" bubble over the sign while the giant could stomp it. */
  showPrompt(on: boolean, now: number) {
    if (!on || this.spent) {
      this.prompt?.setVisible(false);
      return;
    }
    if (!this.prompt) {
      this.prompt = this.sprite.scene.add.image(this.x, 0, 'prompt', Assets.frame('prompt', 'key')).setOrigin(0.5, 1).setDepth(Depth.popups);
    }
    const bob = Math.floor(now / 200) % 2;
    this.prompt
      .setVisible(true)
      .setY(GROUND_Y - 34 - bob)
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.showPrompt(false, 0);
    this.spent = true;
    return new SubwayRush(this);
  }

  wreck() {
    this.spent = true;
    this.sprite.setFrame(Assets.frame('subway', 'wrecked'));
  }
}
