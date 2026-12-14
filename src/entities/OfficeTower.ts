import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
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
  /** The Happy Food Corp. neon sign on the roof (falls when the roof goes). */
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
      .image(Math.round(this.x), building.topY() + 1, 'corpsign', Assets.frame('corpsign', 'on'))
      .setOrigin(0.5, 1)
      .setDepth(Depth.props);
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
      .setY(this.building.topY() - 20 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new LunchBreak(this);
  }

  /** Neon flicker; the sign drops when the roof goes. Knocked down before lunch: no game here any more. */
  update(now: number) {
    const sign = this.sign;
    if (sign) {
      const b = this.building;
      if (b.floors.length < this.floorsAtStart || b.floors[b.floors.length - 1]?.dropping) {
        this.sign = null;
        this.scene.tweens.add({ targets: sign, y: GROUND_Y, angle: 70, alpha: 0, duration: 600, ease: 'Quad.In', onComplete: () => sign.destroy() });
      } else {
        // FOOD flashes every other second; now and then the tubes stutter
        const t = Math.floor(now / 90);
        const flicker = t % 47 === 0 || t % 47 === 2 || t % 61 === 5;
        sign.setFrame(Assets.frame('corpsign', flicker ? 'dim' : Math.floor(now / 1000) % 2 ? 'food' : 'on'));
      }
    }
    if (!this.spent && !this.standing) {
      this.spent = true;
      this.showPrompt(false, 0);
    }
  }
}
