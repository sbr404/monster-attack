import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, FLOOR_HEIGHT, GROUND_Y } from '../config/game';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { ApartmentSquish } from '../minigames/ApartmentSquish';
import type { Building } from './Building';

/**
 * A flat in an apartment block with people hiding in it. Stomping (F) in front of the
 * building starts Apartment Squish. Spent once the building is down to the flat's storey.
 */
export class Flat implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  /** The storey the flat is on (floors[i], bottom-up). */
  readonly floor: number;
  private prompt: Phaser.GameObjects.Image | null = null;

  constructor(
    private scene: Phaser.Scene,
    readonly building: Building,
  ) {
    this.x = building.x + building.width / 2;
    this.reach = building.width / 2 + 4;
    this.floor = Math.floor(building.floors.length / 2);
  }

  /** World y of the flat's floor and ceiling. */
  get floorY() {
    return GROUND_Y - this.floor * FLOOR_HEIGHT;
  }

  get ceilingY() {
    return this.floorY - FLOOR_HEIGHT;
  }

  canTrigger(): boolean {
    return this.standing;
  }

  private get standing() {
    const b = this.building;
    return !b.leveled && !b.doomed && b.floors.length > this.floor + 1 && !b.floors[b.floors.length - 1]?.dropping;
  }

  /** The flashing F! bubble above the roof. */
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
      .setY(this.building.topY() - 20 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new ApartmentSquish(this);
  }

  update() {
    if (!this.spent && !this.standing) {
      this.spent = true;
      this.showPrompt(false, 0);
    }
  }
}
