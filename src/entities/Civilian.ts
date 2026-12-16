import * as Phaser from 'phaser';
import { CivilianTuning, Depth, World } from '../config/game';
import type { Building, Floor } from './Building';

/** 'cop': an armed officer on duty, steered by `systems/PoliceSystem` (once they lose their nerve they're plain tinies). */
export type CivState = 'walk' | 'idle' | 'panic' | 'held' | 'thrown' | 'falling' | 'inside' | 'stuck' | 'cop' | 'dead';

/** Where an 'inside' civilian is standing: a hole in a building storey. */
export interface Home {
  building: Building;
  floor: Floor;
  col: number;
}

/** A tiny, doomed person. Behaviour is driven by CrowdSystem. */
export class Civilian extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  mode: CivState = 'walk';
  readonly variant: number;
  dir = 1;
  /** Seconds until the next behaviour decision. */
  think = 0;
  panicTime = 0;
  /** Vertical speed last frame (Arcade zeroes it on landing). */
  lastVy = 0;
  /** Thrown civilians remember the thrower's direction for splats. */
  flightDir = 0;
  /** Thrown down into the street (S + throw): flies past the buildings. */
  spiked = false;
  /** Set while standing in a hole in a building. */
  home: Home | null = null;
  /** While falling: the highest point (feet y) of the fall, for the fatal-height check. */
  fallTop = 0;
  private wasFalling = false;
  /** A stadium fan's own running speed (px/s), else the usual panic speed. */
  runSpeed = 0;
  /** Caught in the goo flood: seconds of struggling left (`systems/GooFlood`). */
  stuckTime = 0;
  /** A police officer who still has the nerve to shoot (`systems/PoliceSystem`). */
  armed = false;
  /** Officers: people killed near them lately (decays); too many and they panic. */
  fear = 0;
  /** Officers: seconds to the next shot. */
  fireIn = 0;
  /** Officers: how far from her they like to stand. */
  post = 0;
  /** SWAT: walking over them doesn't squish them (only real attacks do). */
  armored = false;
  /** SWAT: which side of her they hold (-1 left, 1 right), and shots left in the current burst. */
  side = 1;
  burst = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, variant: number) {
    super(scene, x, y, `civ${variant}`, 0);
    this.variant = variant;
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1);
    this.setDepth(Depth.civilians);
    this.body.setSize(4, 10).setOffset(2, 1);
    this.body.setCollideWorldBounds(true);
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.think = Math.random() * 2;
    this.play(`civ${variant}_walk`);
  }

  setAnim(name: 'walk' | 'panic' | 'held' | 'fall' | 'aim') {
    const key = `civ${this.variant}_${name}`;
    if (this.anims.currentAnim?.key !== key) this.play(key);
  }

  /** World-space bounds (works while the body is disabled, e.g. inside a building). */
  bounds(): { x: number; y: number; w: number; h: number } {
    if (this.body.enable) return { x: this.body.x, y: this.body.y, w: this.body.width, h: this.body.height };
    return { x: this.x - 2, y: this.y - 10, w: 4, h: 10 };
  }

  panic(fromX: number, seconds = 4 + Math.random() * 4) {
    if (this.mode === 'walk' || this.mode === 'idle' || this.mode === 'panic') {
      this.mode = 'panic';
      this.panicTime = Math.max(this.panicTime, seconds);
      // run AWAY from the danger, with a small chance of running the wrong way
      this.dir = this.x < fromX ? -1 : 1;
      if (Math.random() < 0.08) this.dir *= -1;
    }
  }

  /** Per-frame behaviour for free (non-held, non-flying) states. */
  tick(dt: number) {
    this.lastVy = this.body.velocity.y;
    const falling = this.mode === 'falling';
    if (falling) this.fallTop = this.wasFalling ? Math.min(this.fallTop, this.y) : this.y;
    this.wasFalling = falling;
    if (this.mode === 'held' || this.mode === 'dead' || this.mode === 'cop') return;
    if (this.mode === 'inside') {
      this.setAnim('panic');
      return;
    }
    if (this.mode === 'thrown' || this.mode === 'falling') {
      this.setAnim('fall');
      return;
    }
    if (this.mode === 'stuck') {
      // knee-deep in goo, flailing, sinking
      this.body.setVelocityX(0);
      this.setAnim('panic');
      if (Math.random() < dt * 6) this.setFlipX(!this.flipX);
      return;
    }

    this.think -= dt;
    if (this.mode === 'panic') {
      this.panicTime -= dt;
      if (this.panicTime <= 0) this.mode = 'walk';
      this.body.setVelocityX(this.dir * (this.runSpeed || CivilianTuning.panicSpeed * (0.85 + (this.variant % 3) * 0.1)));
      this.setAnim('panic');
    } else {
      if (this.think <= 0) {
        this.think = 1 + Math.random() * 3;
        if (Math.random() < 0.3) this.mode = this.mode === 'idle' ? 'walk' : 'idle';
        if (Math.random() < 0.3) this.dir *= -1;
      }
      const speed = this.mode === 'idle' ? 0 : CivilianTuning.walkSpeed;
      this.body.setVelocityX(this.dir * speed);
      this.setAnim('walk');
      if (this.mode === 'idle') this.anims.pause();
      else if (this.anims.isPaused) this.anims.resume();
      if (this.x < Math.max(8, World.quietUntil)) this.dir = 1; // strolling, nobody wanders into level 1's empty start
      if (this.x > World.width - 8) this.dir = -1;
    }
    this.setFlipX(this.dir < 0);
  }
}
