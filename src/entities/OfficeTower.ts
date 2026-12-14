import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth } from '../config/game';
import { LunchTuning as T } from '../config/minigames';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { LunchBreak } from '../minigames/LunchBreak';
import type { Building } from './Building';

/**
 * A tall office tower full of people at their desks. Stomping (F) in front of it starts
 * Lunch Break. Spent if the building is knocked down below `minFloors` before that.
 */
export class OfficeTower implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  private prompt: Phaser.GameObjects.Image | null = null;

  constructor(
    private scene: Phaser.Scene,
    readonly building: Building,
  ) {
    this.x = building.x + building.width / 2;
    this.reach = building.width / 2 + 4;
  }

  canTrigger(): boolean {
    return this.standing;
  }

  private get standing() {
    const b = this.building;
    return !b.leveled && !b.doomed && b.floors.length >= T.minFloors && !b.floors[b.floors.length - 1]?.dropping;
  }

  /** The flashing F! bubble on the facade, above her head height. */
  showPrompt(on: boolean, now: number) {
    if (!on || this.spent) {
      this.prompt?.setVisible(false);
      return;
    }
    if (!this.prompt) {
      this.prompt = this.scene.add.image(this.x, 0, 'prompt', Assets.frame('prompt', 'key')).setOrigin(0.5, 1).setDepth(Depth.popups);
    }
    this.prompt
      .setVisible(true)
      .setY(this.building.topY() - 6 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new LunchBreak(this);
  }

  /** Knocked down before anyone came for lunch: no game here any more. */
  update() {
    if (!this.spent && !this.standing) {
      this.spent = true;
      this.showPrompt(false, 0);
    }
  }
}
