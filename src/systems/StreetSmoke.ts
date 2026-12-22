import type * as Phaser from 'phaser';
import { Effects } from './particles/Effects';
import { ParticleSystem } from './particles/ParticleSystem';

interface Plume {
  x: number;
  y: number;
  dark: boolean;
  /** Seconds between puffs. */
  every: number;
  wind: number;
  rise: number;
}
interface Fire {
  x: number;
  y: number;
  every: number;
}

/** Smoke and fire on the menu background (`ui/title/bg.png`, its pixels): plumes over the skyline, smouldering wrecks on the street. */
const PLUMES: Plume[] = [
  { x: 377, y: 104, dark: true, every: 0.08, wind: 5, rise: 10 },
  { x: 92, y: 138, dark: true, every: 0.1, wind: 5, rise: 9 },
  { x: 128, y: 186, dark: false, every: 0.07, wind: 4, rise: 9 },
  { x: 180, y: 197, dark: true, every: 0.09, wind: 5, rise: 10 },
  { x: 300, y: 204, dark: false, every: 0.14, wind: 4, rise: 7 },
  { x: 30, y: 202, dark: true, every: 0.12, wind: 4, rise: 8 }, // the flattened car
];
const FIRES: Fire[] = [
  { x: 128, y: 190, every: 0.12 },
  { x: 181, y: 200, every: 0.14 },
  { x: 92, y: 140, every: 0.18 },
  { x: 30, y: 203, every: 0.2 },
];
/** The flattened car (lower left): on the title screen its smoke drifts in front of the giant. */
const CAR_X = 30;

/**
 * The menu screens' ambient smoke and embers (`fx.smokePuff` / `fx.ember`). `back` is the depth for the plumes,
 * `front` (optional) for those of the flattened car; call `update(dt)` every frame.
 */
export class StreetSmoke {
  private back: ParticleSystem;
  private front: ParticleSystem | null;
  private fxBack: Effects;
  private fxFront: Effects;
  private puffT = PLUMES.map(() => Math.random());
  private fireT = FIRES.map(() => Math.random());

  constructor(scene: Phaser.Scene, back: number, front?: number) {
    this.back = new ParticleSystem(scene, 400, back);
    this.fxBack = new Effects(scene, this.back, this.back);
    this.front = front === undefined ? null : new ParticleSystem(scene, 120, front);
    this.fxFront = this.front ? new Effects(scene, this.front, this.front) : this.fxBack;
    for (let k = 0; k < 120; k++) this.update(1 / 30); // the plumes are up from the start
  }

  update(dt: number) {
    PLUMES.forEach((p, i) => {
      if ((this.puffT[i] -= dt) > 0) return;
      this.puffT[i] += p.every;
      (p.x === CAR_X ? this.fxFront : this.fxBack).smokePuff(p.x, p.y, p.dark, p.wind, p.rise);
    });
    FIRES.forEach((f, i) => {
      if ((this.fireT[i] -= dt) > 0) return;
      this.fireT[i] += f.every;
      (f.x === CAR_X ? this.fxFront : this.fxBack).ember(f.x, f.y);
    });
    this.back.update(dt);
    this.front?.update(dt);
  }
}
