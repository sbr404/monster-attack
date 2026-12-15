import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import { ElTrainTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import { ElTrain } from '../minigames/ElTrain';
import type { Interactable, MiniGame } from '../minigames/MiniGame';

/**
 * An elevated train stopped over the street (placeholder: plain rectangles until it has art):
 * pillars, the track deck and a three-car train. F next to it starts El Train. The train is what
 * the cinematic moments move: she reaches for it, and on a win squeezes it flat.
 */
export class ElStation implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  /** The train: a container of its three cars, standing on the deck. */
  readonly train: Phaser.GameObjects.Container;
  private prompt: Phaser.GameObjects.Image | null = null;

  constructor(
    private scene: Phaser.Scene,
    x: number,
  ) {
    this.x = Math.round(x);
    this.reach = T.trainW / 2 + 10;
    const deck = this.deckY;
    const half = Math.round(T.trainW / 2) + 30;
    // pillars and the track deck
    for (const px of [this.x - half + 6, this.x + half - 12]) this.box(px, deck, 6, GROUND_Y - deck, P.slate, Depth.buildings + 1);
    this.box(this.x - half, deck, half * 2, 6, P.steel, Depth.buildings + 2);
    this.box(this.x - half, deck, half * 2, 1, P.gray, Depth.buildings + 2);
    // the train: three cars
    this.train = scene.add.container(this.x, deck).setDepth(Depth.buildings + 3);
    const cw = Math.floor(T.trainW / 3);
    for (let i = 0; i < 3; i++) {
      const cx = -Math.round(T.trainW / 2) + i * cw;
      this.train.add([
        this.rect(cx + 1, -22, cw - 2, 22, P.silver),
        this.rect(cx + 1, -12, cw - 2, 2, P.navy),
        this.rect(cx + 4, -19, cw - 8, 6, P.night),
        this.rect(cx + 1, -22, cw - 2, 1, P.white),
      ]);
    }
  }

  /** World y of the track deck's top. */
  get deckY() {
    return GROUND_Y - T.deckY;
  }

  private rect(x: number, y: number, w: number, h: number, c: number) {
    return this.scene.add.image(x, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(w, h).setTint(c).setTintMode(Phaser.TintModes.FILL);
  }

  private box(x: number, y: number, w: number, h: number, c: number, depth: number) {
    return this.rect(x, y, w, h, c).setDepth(depth);
  }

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
      .setY(this.deckY - 30 - (Math.floor(now / 200) % 2))
      .setFrame(Assets.frame('prompt', Math.floor(now / 110) % 2 ? 'keyLit' : 'key'));
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new ElTrain(this);
  }
}
