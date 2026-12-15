import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y } from '../config/game';
import { ElTrainTuning as T } from '../config/minigames';
import { DECK_END_Y, EL_STATION_RECTS, EL_STREET_CAR } from '../assets/art/eltrain';
import { ElTrain } from '../minigames/ElTrain';
import type { Interactable, MiniGame } from '../minigames/MiniGame';

/**
 * An elevated train stopped over the street (`elStation` sheet, `public/sprites/eltrain/station.png`):
 * pillars, the track deck and a three-car train. F next to it starts El Train. The train is what
 * the cinematic moments move: she reaches for it, and on a win crushes it car by car.
 */
export class ElStation implements Interactable {
  /** The tower at the track's right end: in front of the deck and the train, still behind props. */
  static readonly towerDepth = Depth.buildings + 1;
  readonly x: number;
  readonly reach: number;
  spent = false;
  /** The train: a container of its three cars, standing on the deck. */
  readonly train: Phaser.GameObjects.Container;
  /** Its cars, left to right (origin: bottom centre). */
  readonly cars: Phaser.GameObjects.Image[] = [];
  private prompt: Phaser.GameObjects.Image | null = null;
  private pillars: Phaser.GameObjects.Image[] = [];
  private decks: Phaser.GameObjects.Image[] = [];

  constructor(
    private scene: Phaser.Scene,
    x: number,
  ) {
    this.x = Math.round(x);
    this.reach = T.trainW / 2 + 10;
    const deck = this.deckY;
    const half = Math.round(T.trainW / 2) + 30;
    // pillars (standing on the street, cut off at the deck) and the track deck
    const [, , pw, ph] = EL_STATION_RECTS.pillar;
    const tall = Math.min(ph, GROUND_Y - deck);
    for (const px of [this.x - half + 2, this.x + half - pw - 2]) {
      this.pillars.push(scene.add.image(px, GROUND_Y, 'elStation', Assets.frame('elStation', 'pillar')).setOrigin(0, 1).setCrop(0, ph - tall, pw, tall).setDepth(Depth.buildings + 0.4));
    }
    const [, , dw, dh] = EL_STATION_RECTS.deck;
    for (let x = this.x - half; x < this.x + half; x += dw) {
      const w = Math.min(dw, this.x + half - x);
      this.decks.push(scene.add.image(x, deck, 'elStation', Assets.frame('elStation', 'deck')).setOrigin(0).setCrop(0, 0, w, dh).setDepth(Depth.buildings + 0.6));
    }
    // the track's ends (a signal post on each), the left one mirrored
    const [, , ew, eh] = EL_STATION_RECTS.deckEnd;
    for (const right of [false, true]) {
      const ex = right ? this.x + half - 2 : this.x - half + 2 - ew;
      this.decks.push(
        scene.add.image(ex, deck - DECK_END_Y, 'elStation', Assets.frame('elStation', 'deckEnd')).setOrigin(0).setCrop(0, 0, ew, eh).setFlipX(!right).setDepth(Depth.buildings + 0.6),
      );
    }
    // the train: three cars
    this.train = scene.add.container(this.x, deck).setDepth(Depth.buildings + 0.8);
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
    const [, , w, h] = EL_STATION_RECTS.wreck;
    car.setFrame(Assets.frame('elStation', 'wreck')).setScale(1).setCrop(0, 0, w, h).setDisplayOrigin(w / 2, h);
  }

  /** The win: the pillars snap and the deck sags into a broken heap. */
  breakTrack() {
    const [, , pw, ph] = EL_STATION_RECTS.pillarBroken;
    for (const p of this.pillars) p.setFrame(Assets.frame('elStation', 'pillarBroken')).setCrop(0, 0, pw, ph);
    const [, , dw, dh] = EL_STATION_RECTS.deckBroken;
    this.decks.forEach((d, i) => {
      d.setFrame(Assets.frame('elStation', 'deckBroken')).setCrop(0, 0, dw, dh).setFlipX(i % 2 === 1);
      d.y = GROUND_Y - dh - 8 - (i % 2) * 6;
    });
  }

  play(): MiniGame {
    this.spent = true;
    this.showPrompt(false, 0);
    return new ElTrain(this);
  }
}
