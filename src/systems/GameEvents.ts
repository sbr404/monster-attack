import * as Phaser from 'phaser';
import type { Building, Floor } from '../entities/Building';

/** Things the giant does that the tutorial ticks off. */
export type ActKind = 'walk' | 'run' | 'sprint' | 'jump' | 'leap' | 'punch' | 'stomp' | 'grab' | 'eat' | 'throw' | 'throwCar' | 'climb' | 'super' | 'grabCar' | 'crushCar' | 'slam' | 'treat' | 'mini';

/** Typed gameplay event bus shared by systems & entities within GameScene. */
export interface GameEventMap {
  /** Points scored at a world position (for popups). */
  score: [points: number, x: number, y: number];
  /** Something big happened: civilians within `radius` panic. */
  quake: [x: number, y: number, radius: number];
  /** A person falls out of a broken window / collapsing floor. */
  eject: [x: number, y: number, dir: number];
  /** Someone appears in a freshly punched hole (building, storey, column). */
  insider: [building: Building, floor: Floor, col: number];
  /** People died. `eaten` = they were eaten rather than squished/splatted/crushed. */
  kill: [count: number, eaten: boolean];
  /** All three parts of a bus squished (passengers aboard, x). */
  busted: [count: number, x: number];
  /** A stomp landed at (x, y); `radius` = the squish radius. Interactables listen for it. */
  stomp: [x: number, y: number, radius: number];
  /** A building came all the way down (stats). */
  leveled: [x: number];
  /** A car or bus was wrecked (stats). */
  wrecked: [x: number];
  /** A mini-game ended (stats). */
  minigame: [won: boolean];
  /** A treat (the ice cream truck) was squished: the giant gets `hp`. */
  treat: [hp: number, x: number, y: number];
  /** The giant did something the tutorial teaches (`systems/Tutorial`). */
  act: [kind: ActKind];
  /** A combo tier was reached (0-based, of `tiers`). */
  combo: [tier: number, tiers: number];
  /** The giant got hurt (HP lost). */
  hurt: [amount: number];
  /** The chemical plant burst at x: the goo flood starts (`systems/GooFlood`). */
  flood: [x: number];
  /** The stadium's gate burst at x: the fans pour out (`systems/Stampede`). */
  stampede: [x: number];
  /** Level 2's hospital caved in at x: the patients run, the isotope flask comes out. */
  hospital: [x: number];
  /** She drank the isotopes (level 2's set piece is done). */
  isotopes: [x: number];
  /** A tank was wrecked at x (`systems/ArmySystem`). */
  tankDown: [x: number];
  /** A moment that may get a comic page (`systems/ComicCues`): 'squish', 'eat', 'crush', 'mega'. */
  comicCue: [occasion: string];
  /** An army defense line was broken at x. */
  lineBroken: [x: number];
  /** Monster HP changed. */
  hp: [hp: number, max: number];
}

export class GameEvents extends Phaser.Events.EventEmitter {
  emitT<K extends keyof GameEventMap>(event: K, ...args: GameEventMap[K]): boolean {
    return super.emit(event, ...args);
  }

  onT<K extends keyof GameEventMap>(event: K, fn: (...args: GameEventMap[K]) => void, ctx?: unknown): this {
    return super.on(event, fn as (...a: unknown[]) => void, ctx);
  }
}
