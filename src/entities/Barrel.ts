import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { Depth, GROUND_Y, LabTuning, Score } from '../config/game';
import { Palette as P } from '../config/palette';
import type { CrowdSystem } from '../systems/CrowdSystem';
import type { DestructionSystem } from '../systems/destruction/DestructionSystem';
import type { GameEvents } from '../systems/GameEvents';
import type { Effects } from '../systems/particles/Effects';
import type { Popups } from '../systems/Popups';

export interface BarrelDeps {
  fx: Effects;
  destruction: DestructionSystem;
  crowd: CrowdSystem;
  popups: Popups;
  events: GameEvents;
}

/**
 * A radioactive barrel from the science lab. Falls out of the wall, rolls to a stop
 * and glows on the street until the giant picks it up (E) and chugs it (E again),
 * or throws it (R): it bursts where it lands and melts whoever is near.
 */
export class Barrel extends Phaser.GameObjects.Sprite {
  mode: 'fly' | 'rest' | 'held' | 'thrown' | 'gone' = 'fly';
  vx = 0;
  /** Thrown down into the street (S + throw): flies past the buildings. */
  private spiked = false;
  vy = 0;
  private glowT = 0;
  private dripT = 0;
  private spin = 0;
  private lit = false;
  private dented = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    private d: BarrelDeps,
    /** Level 2's isotope flask from the hospital (chugged: Mega, and the level's won), not a lab barrel. */
    readonly isotope = false,
  ) {
    super(scene, x, y, 'lab', Assets.frame('lab', isotope ? 'isotope0' : 'barrel0'));
    this.setOrigin(0.5, 1).setDepth(Depth.vehicles);
    scene.add.existing(this);
  }

  /** In a hand, or not there at all. */
  get free(): boolean {
    return this.mode === 'fly' || this.mode === 'rest';
  }

  launch(vx: number, vy: number) {
    this.vx = vx;
    this.vy = vy;
    this.spin = (Math.sign(vx) || 1) * (300 + Math.random() * 200);
    this.mode = 'fly';
  }

  grab() {
    this.mode = 'held';
    this.setAngle(0).setDepth(Depth.held);
  }

  throw(vx: number, vy: number) {
    this.launch(vx, vy);
    this.spiked = vy > 0;
    this.mode = 'thrown';
    this.setDepth(Depth.vehicles);
  }

  /** Dropped by a giant who stopped holding it (died, mini-game...). */
  drop() {
    this.launch(0, 20);
    this.setDepth(Depth.vehicles);
  }

  /** Emptied: the barrel itself is crushed and tossed aside. */
  empty() {
    this.mode = 'gone';
    this.d.fx.metal(this.x, this.y - 6, [P.yellow, P.orange], 8, 120, 0);
    this.destroy();
  }

  update(dt: number) {
    if (this.mode === 'gone' || !this.active) return;
    // the slush pulses
    this.glowT -= dt;
    if (this.glowT <= 0) {
      this.glowT = 0.18 + Math.random() * 0.25;
      this.lit = !this.lit;
      if (!this.dented) this.setFrame(Assets.frame('lab', `${this.isotope ? 'isotope' : 'barrel'}${this.lit ? 1 : 0}`));
    }
    this.dripT -= dt;
    if (this.dripT <= 0 && this.mode !== 'held') {
      this.dripT = 0.4 + Math.random() * 0.6;
      this.d.fx.goo(this.x + (Math.random() - 0.5) * 6, this.y - 14, 2, 30, 0, 0.5);
    }
    if (this.mode !== 'fly' && this.mode !== 'thrown') return;

    this.vy += 600 * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle += this.spin * dt;
    // a thrown barrel bursts on whatever wall it meets
    if (this.mode === 'thrown' && !this.spiked && this.d.destruction.tileAt(this.x, this.y - 6)) return this.burst();
    // it tumbles out in front of the buildings, all the way down to the street
    const ground = GROUND_Y;
    if (this.y < ground) return;
    this.y = ground;
    if (this.mode === 'thrown') return this.burst();
    // bounce, then roll to a stop upright
    if (this.vy > 120) {
      this.vy = -this.vy * 0.3;
      this.vx *= 0.6;
      this.d.fx.dust(this.x, ground, 3, 4, 10);
      this.d.fx.goo(this.x, ground - 8, 6, 70);
      this.dented = true;
      this.setFrame(Assets.frame('lab', this.isotope ? 'isotopeDent' : 'barrelDent'));
      return;
    }
    this.mode = 'rest';
    this.vx = 0;
    this.vy = 0;
    this.setAngle(0);
  }

  /** Thrown: it splits open and melts everyone close by. */
  private burst() {
    const x = this.x;
    const y = this.y - 6;
    this.d.fx.goo(x, y, 70, 200);
    this.d.fx.metal(x, y, [P.yellow, P.orange, P.ink], 10, 160, 0);
    this.d.fx.dust(x, y, 6, 8, 30);
    this.d.popups.word('squish', x, y - 14);
    const r = LabTuning.splashRadius;
    for (const c of this.d.crowd.inRect(x - r, y - r, r * 2, r * 2, true)) {
      if (c.mode === 'held' || c.mode === 'dead') continue;
      this.d.crowd.splat(c, Math.sign(c.x - x) || 1, 160);
      this.d.events.emitT('score', Score.squish, c.x, c.y - 20);
    }
    this.d.destruction.hitRect(x - 8, y - 8, 16, 16, 2, Math.sign(this.vx));
    this.mode = 'gone';
    this.destroy();
  }
}
