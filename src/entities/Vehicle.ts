import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import type { VehicleModel } from '../assets/art/vehicles';
import { Depth } from '../config/game';

export type VehicleMode = 'drive' | 'held' | 'thrown' | 'flat' | 'wreck' | 'dead';

/** How far below the street line vehicles are drawn (they drive on the road, in front of the sidewalk). */
const ROAD_DROP = 3;

/** A car or bus full of soon-to-be-juice. Behaviour lives in TrafficSystem. */
export class Vehicle extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  mode: VehicleMode = 'drive';
  readonly model: VehicleModel;
  readonly isBus: boolean;
  passengers: number;
  /** Squeezed into a ball (or crashed). */
  crumpled = false;
  dir: number;
  speed: number;
  /** Seconds since becoming a wreck/pancake (for fading out). */
  age = 0;
  /** Direction it was thrown in. */
  flightDir = 0;
  /** Has already decided whether to flee from the giant. */
  reacted = false;
  private wheelTime = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, model: VehicleModel, dir: number) {
    const isBus = model === 'bus';
    super(scene, x, y, isBus ? 'bus' : 'vehicles', 0);
    this.model = model;
    this.isBus = isBus;
    this.dir = dir;
    this.passengers = isBus ? Phaser.Math.Between(100, 140) : Phaser.Math.Between(1, 4);
    this.speed = isBus ? 32 : Phaser.Math.Between(40, 70);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.setOrigin(0.5, 1).setDepth(Depth.vehicles);
    const fh = isBus ? 24 : 16;
    const w = isBus ? 64 : model === 'compact' ? 20 : 24;
    const h = isBus ? 18 : 9;
    // body bottom sits ROAD_DROP px above the frame bottom, so the art overhangs onto the road
    this.body.setSize(w, h).setOffset(((isBus ? 72 : 32) - w) / 2, fh - ROAD_DROP - h);
    this.body.setCollideWorldBounds(true);
    this.setFrameName('drive0');
    this.setFlipX(dir < 0);
  }

  /** Set a frame by state name (drive0, drive1, flat, crumpled). */
  setFrameName(state: string) {
    if (this.isBus) this.setFrame(Assets.frame('bus', state));
    else this.setFrame(Assets.frame('vehicles', `${this.model}_${state}`));
  }

  /** Spin the wheels while driving. */
  animateWheels(dt: number) {
    this.wheelTime += dt * Math.abs(this.body.velocity.x) * 0.25;
    this.setFrameName(Math.floor(this.wheelTime) % 2 ? 'drive1' : 'drive0');
  }

  /** World-space bounds (works with the body disabled). */
  bounds(): { x: number; y: number; w: number; h: number } {
    if (this.body.enable) return { x: this.body.x, y: this.body.y, w: this.body.width, h: this.body.height };
    return { x: this.x - this.body.width / 2, y: this.y - this.body.height - ROAD_DROP, w: this.body.width, h: this.body.height };
  }
}
