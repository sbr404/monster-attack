import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import { GarageTuning as T } from '../config/minigames';
import type { Interactable, MiniGame } from '../minigames/MiniGame';
import { ParkingGarage } from '../minigames/ParkingGarage';
import type { Building } from './Building';

/**
 * A multi-storey car park: open decks, cars parked on every level. Stomping (F) in front of
 * it starts the parking garage game. Spent if it's knocked down below `minFloors` first.
 */
export class Garage implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  private prompt: Phaser.GameObjects.Image | null = null;
  /** The blue P sign on the corner (falls when the top deck goes). */
  private sign: Phaser.GameObjects.Image | null;
  private readonly floorsAtStart: number;

  constructor(
    private scene: Phaser.Scene,
    readonly building: Building,
  ) {
    this.x = building.x + building.width / 2;
    this.reach = building.width / 2 + 4;
    this.floorsAtStart = building.floors.length;
    this.sign = scene.add
      .image(building.right - 2, building.topY() + 2, 'garage', Assets.frame('garage', 'sign'))
      .setOrigin(0, 0)
      .setDepth(Depth.props);
  }

  canTrigger(): boolean {
    return this.standing;
  }

  private get standing() {
    const b = this.building;
    return !b.leveled && !b.doomed && b.floors.length >= T.minFloors && !b.floors[b.floors.length - 1]?.dropping;
  }

  /** The flashing F! bubble above the top deck. */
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
    return new ParkingGarage(this);
  }

  /** Hang the sign elsewhere (a mini-game set's corner), or back on the building (null). */
  signAt(x: number | null, y = 0) {
    if (!this.sign) return;
    if (x === null) this.sign.setPosition(this.building.right - 2, this.building.topY() + 2);
    else this.sign.setPosition(x, y);
  }

  /** The sign goes down with the top deck. */
  dropSign() {
    const sign = this.sign;
    if (!sign) return;
    this.sign = null;
    this.scene.tweens.add({ targets: sign, y: GROUND_Y, angle: 80, alpha: 0, duration: 650, ease: 'Quad.In', onComplete: () => sign.destroy() });
  }

  update() {
    const b = this.building;
    if (this.sign && (b.floors.length < this.floorsAtStart || b.floors[b.floors.length - 1]?.dropping)) this.dropSign();
    if (!this.spent && !this.standing) {
      this.spent = true;
      this.showPrompt(false, 0);
    }
  }
}
