import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import { ElTrainTuning as T } from '../config/minigames';
import { EL_STATION_CELL, EL_STREET_CAR } from '../assets/art/eltrain';
import { ElTrain } from '../minigames/ElTrain';
import type { Interactable, MiniGame } from '../minigames/MiniGame';

/**
 * An elevated train stopped over the street (`elStation` sheet, `public/sprites/eltrain/station.png`):
 * pillars, the track deck and a three-car train. F next to it starts El Train. The train is what
 * the cinematic moments move: she reaches for it, and on a win crushes it car by car.
 */
export class ElStation implements Interactable {
  readonly x: number;
  readonly reach: number;
  spent = false;
  /** The train: a container of its three cars, standing on the deck. */
  readonly train: Phaser.GameObjects.Container;
  /** Its cars, left to right (origin: bottom centre). */
  readonly cars: Phaser.GameObjects.Image[] = [];
  private prompt: Phaser.GameObjects.Image | null = null;

  constructor(
    private scene: Phaser.Scene,
    x: number,
  ) {
    this.x = Math.round(x);
    this.reach = T.trainW / 2 + 10;
    const deck = this.deckY;
    const half = Math.round(T.trainW / 2) + 30;
    // pillars (down to the street) and the track deck
    for (const px of [this.x - half + 6, this.x + half - 14]) {
      scene.add.image(px, deck, 'elStation', Assets.frame('elStation', 'pillar')).setOrigin(0).setCrop(0, 0, 8, GROUND_Y - deck).setDepth(Depth.buildings + 1);
    }
    for (let x = this.x - half; x < this.x + half; x += EL_STATION_CELL.w) {
      const w = Math.min(EL_STATION_CELL.w, this.x + half - x);
      scene.add.image(x, deck, 'elStation', Assets.frame('elStation', 'deck')).setOrigin(0).setCrop(0, 0, w, 6).setDepth(Depth.buildings + 2);
    }
    // the train: three cars
    this.train = scene.add.container(this.x, deck).setDepth(Depth.buildings + 3);
    const cw = EL_STREET_CAR.w;
    for (let i = 0; i < 3; i++) {
      const cx = (i - 1) * cw;
      const car = scene.add.image(cx, 0, 'elStation', Assets.frame('elStation', 'car')).setOrigin(0.5, 1).setCrop(0, 0, cw, EL_STREET_CAR.h);
      // frames are drawn from the cell's top-left: shift so the car's own box sits bottom-centre
      car.setDisplayOrigin(cw / 2, EL_STREET_CAR.h);
      this.cars.push(car);
      this.train.add(car);
    }
  }

  /** World y of the track deck's top. */
  get deckY() {
    return GROUND_Y - T.deckY;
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

  /** A car crushed into a ball (keeps its place, origin bottom-centre). */
  crush(car: Phaser.GameObjects.Image) {
    car.setFrame(Assets.frame('elStation', 'wreck')).setScale(1).setCrop(0, 0, 30, 21).setDisplayOrigin(15, 21);
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new ElTrain(this);
  }
}
