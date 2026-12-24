import * as Phaser from 'phaser';
import { BUS_PARTS, BUS_PART_W, carFrame, type CarModel, type CarState, type VehicleModel } from '../assets/art/vehicles';
import { Assets, BOUNCE_KEY } from '../assets/AssetLoader';
import { RIOT_FRAMES, SIREN_GLOW, makeSirenGlow } from '../assets/art/police';
import { APC_GUN, TANK_GUN, TANK_GUN_SHIFT, tankMuzzle } from '../assets/art/army';
import { STATUE_LOOSE } from '../assets/art/centerpiece';
import { SWAT_VARIANT } from '../assets/art/civilian';
import { Depth, TrafficTuning as T } from '../config/game';
import { Palette as P } from '../config/palette';

export type VehicleMode = 'drive' | 'held' | 'thrown' | 'flat' | 'wreck' | 'dead';

/** How far below the street line vehicles are drawn (they drive on the road, in front of the sidewalk). */
/** The art hangs this far below the body: cars drive on the road, below the sidewalk line. */
const ROAD_DROP = 8;
const RIOT_LEFT = 'riotL';
/**
 * The riot van's left-facing frames: cells 6-11 of `riot.png` (the right-facing ones mirrored and repainted),
 * stored mirrored again so a flipped van shows them as painted. False if the PNG has none (then it's just flipped).
 */
function riotLeft(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(RIOT_LEFT)) return true;
  const src = scene.textures.get('riot').getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const n = RIOT_FRAMES.length;
  const W = 40;
  const H = 24;
  if (src.width < W * n * 2) return false;
  const tex = scene.textures.createCanvas(RIOT_LEFT, W * n, H);
  if (!tex) return false;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < n; i++) {
    ctx.save();
    ctx.translate((i + 1) * W, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(src, (n + i) * W, 0, W, H, 0, 0, W, H);
    ctx.restore();
    tex.add(i, 0, i * W, 0, W, H);
  }
  tex.refresh();
  return true;
}


/** A car or bus full of soon-to-be-juice. Behaviour lives in TrafficSystem. */
export class Vehicle extends Phaser.Physics.Arcade.Sprite {
  declare body: Phaser.Physics.Arcade.Body;
  mode: VehicleMode = 'drive';
  readonly model: VehicleModel;
  readonly isBus: boolean;
  /** A parked treat (hot dog cart, ice cream truck): no passengers, and she can eat it whole. */
  readonly isCart: boolean;
  readonly treat: 'hotdog' | 'icecream' | null;
  /** A police cruiser (`systems/PoliceSystem`): black and white, lights flashing. */
  readonly isPolice: boolean;
  /** Police: its officers have got out. */
  deployed = false;
  /** A SWAT riot van: armoured (stomps only), a roof turret. */
  readonly isRiot: boolean;
  /** An army tank (`systems/ArmySystem`): armoured like the van, heavier, a gun that aims at her. */
  readonly isTank: boolean;
  /** An army APC (`systems/ArmySystem`, wanted 3+): armoured like the van, an auto-cannon, a squad of soldiers inside. */
  readonly isApc: boolean;
  /** A level's statue, ripped off (or knocked off) its plinth: held, squeezed and thrown like a car; it ends up a heap. */
  readonly isStatue: boolean;
  /** Walking, punches and squeezes only CLANG; stomps dent it (riot vans, tanks). */
  readonly armored: boolean;
  /** The look of whoever is aboard (shaken out into her mouth). */
  crewVariant = SWAT_VARIANT;
  /** Tank: the gun's elevation frame (0..4), aimed at her by the army. */
  gunFrame = 0;
  /** Tank: its ammo has gone up (once). */
  blown = false;
  private gun: Phaser.GameObjects.Image | null = null;
  /** Riot van: stomps taken; the turret's next burst (s), shots left in it, muzzle flash (s). */
  hits = 0;
  fireIn = 0;
  burst = 0;
  flash = 0;
  passengers: number;
  /** Squeezed into a ball (or crashed). */
  crumpled = false;
  dir: number;
  speed: number;
  /** Seconds since becoming a wreck/pancake (for fading out). */
  age = 0;
  /** Direction it was thrown in. */
  flightDir = 0;
  /** Thrown down into the street (S + throw): flies past the buildings. */
  spiked = false;
  /** Ice cream truck: bitten once (crumpled into the cone in her fist, half its heal eaten). */
  bitten = false;
  /** Has already decided whether to flee from the giant. */
  reacted = false;
  /** Bus only: bit i set = part i (frame space, rear→front) has been flattened. */
  busMask = 0;
  /** Bus only: how many people boarded (for the final tally). */
  readonly busTotal: number;
  private wheelTime = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, model: VehicleModel, dir: number) {
    const isBus = model === 'bus';
    const treat = model === 'hotdog' || model === 'icecream' ? model : null;
    const isCart = treat !== null;
    const isRiot = model === 'riot';
    const isTank = model === 'tank';
    const isPolice = model === 'police' || isRiot;
    const isStatue = model === 'statue';
    const isApc = model === 'apc';
    super(scene, x, y, isBus ? 'bus' : isRiot ? 'riot' : isTank ? 'tank' : isApc ? 'apc' : isPolice ? 'police' : isStatue ? 'centerpiece' : treat ?? 'vehicles', 0);
    this.isTank = isTank;
    this.isStatue = isStatue;
    this.isApc = isApc;
    this.armored = isRiot || isTank || isApc;
    this.treat = treat;
    this.isPolice = isPolice;
    this.isRiot = isRiot;
    this.model = model;
    this.isBus = isBus;
    this.isCart = isCart;
    this.dir = dir;
    this.passengers = isBus ? Phaser.Math.Between(100, 140) : isCart || isTank || isStatue || isApc ? 0 : Phaser.Math.Between(1, 4);
    this.busTotal = isBus ? this.passengers : 0;
    this.speed = isBus ? 32 : isCart || isStatue ? 0 : Phaser.Math.Between(40, 70);
    scene.add.existing(this);
    scene.physics.add.existing(this);
    // tanks a hair behind the vans, each its own slot, so a barrel (just above its hull) never pokes through another vehicle
    // street traffic drives a few px higher or lower (lower ones in front)
    this.lane = isTank || isApc || isRiot || isStatue || isCart ? 0 : Phaser.Math.Between(-T.lane, T.lane);
    this.drop = ROAD_DROP + this.lane;
    this.setOrigin(0.5, 1).setDepth(isTank ? Depth.vans - 0.02 - (Vehicle.tankSerial++ % 100) * 0.0001 : isRiot || isApc ? Depth.vans : Depth.vehicles + this.lane * 0.01);
    const fh = isStatue ? 64 : isBus || isCart || isRiot || isTank || isApc ? 24 : 16;
    const w = isBus ? 64 : model === 'icecream' ? 30 : isRiot ? 34 : isTank || isApc ? 40 : isStatue ? 16 : model === 'compact' ? 20 : 24;
    const h = isBus ? 18 : model === 'icecream' ? 12 : isRiot ? 12 : isTank ? 13 : isApc ? 12 : isStatue ? 30 : 9;
    const fw = isBus ? 72 : model === 'icecream' ? 44 : isRiot ? 40 : isTank || isStatue || isApc ? 48 : model === 'hotdog' ? 36 : 32;
    // body bottom sits `drop` px above the frame bottom, so the art overhangs onto the road
    this.body.setSize(w, h).setOffset((fw - w) / 2, fh - this.drop - h);
    this.body.setCollideWorldBounds(true);
    this.setFrameName('drive0');
    this.setFlipX(dir < 0);
    if (isTank) {
      this.gun = scene.add.image(x, y, 'tank', Assets.frame('tank', 'gun0')).setOrigin(0.5, 1);
      this.once(Phaser.GameObjects.Events.DESTROY, () => this.gun?.destroy());
    }
  }

  /** Tank: the gun barrel rides on the hull (only while it's a working tank). */
  override preUpdate(time: number, delta: number) {
    super.preUpdate(time, delta);
    if (!this.gun) return;
    // on while it's a whole tank: driving, carried or flying (not flattened or crumpled)
    const on = this.active && (this.frameState.startsWith('drive') || this.frameState.startsWith('fire')) && !this.wrung && !this.bent;
    this.gun.setVisible(on && this.visible);
    if (!on) return;
    // the barrel's cell sits TANK_GUN_SHIFT along the hull from its origin, turning with it
    const dx = (this.flipX ? -TANK_GUN_SHIFT : TANK_GUN_SHIFT) * this.scaleX;
    const r = this.rotation;
    this.gun
      .setPosition(this.x + Math.cos(r) * dx, this.y + Math.sin(r) * dx)
      .setRotation(r)
      .setScale(this.scaleX, this.scaleY)
      .setFlipX(this.flipX)
      .setDepth(this.depth + 0.00005)
      .setAlpha(this.alpha)
      .setFrame(Assets.frame('tank', `gun${this.gunFrame}`));
  }

  /** Tank: the world position of the gun's muzzle. */
  muzzle(): { x: number; y: number } {
    const m = tankMuzzle(this.gunFrame);
    const dx = m.x - 24;
    return { x: this.x + (this.flipX ? -dx : dx), y: this.y - 24 + m.y };
  }

  /** APC: the auto-cannon's muzzle in world space. */
  cannon(): { x: number; y: number } {
    const dx = APC_GUN.x - 24;
    return { x: this.x + (this.flipX ? -dx : dx), y: this.y - 24 + APC_GUN.y };
  }

  /** Street traffic's lane: px lower (+) or higher (-) on the road than the rest (`TrafficTuning.lane`). */
  readonly lane: number;
  /** The art's overhang below the body's bottom (px): `ROAD_DROP` + `lane`. */
  readonly drop: number;
  /** Tanks made so far (their depth slots). */
  private static tankSerial = 0;

  /** Tank: the gun's elevation (degrees) per frame. */
  static readonly gunAngles = TANK_GUN.angles;

  /** Police: the emergency lights' glow (red and blue, washed over the street around it). */
  private glow: Phaser.GameObjects.Image | null = null;

  private flashLights(blue: boolean, on: boolean) {
    if (!this.glow) {
      this.glow = this.scene.add.image(0, 0, makeSirenGlow(this.scene)).setScale(1 / SIREN_GLOW.res).setDepth(Depth.vehicles - 0.5);
      this.once(Phaser.GameObjects.Events.DESTROY, () => this.glow?.destroy());
    }
    // centred over the lamp that's lit (the cruiser's bar sits at x 12-18, y 3-4 in the frame, which faces right; the van's at 4-10, y 7-8)
    const fx = this.isRiot ? (blue ? 9 : 5) + (16 - 20) : blue ? 17 : 13;
    this.glow
      .setPosition(Math.round(this.x + (fx - 16) * (this.flipX ? -1 : 1)), Math.round(this.y - 34))
      .setTint(blue ? P.glass : P.bloodLight)
      .setAlpha(on ? 0.6 : 0.35)
      .setVisible(true);
  }

  /** Police: lights off (wrecked, crushed, picked up). */
  lightsOut() {
    this.glow?.setVisible(false);
  }

  /** Bus only: wrung out in a fist (own sprite, `bus_wrung`). */
  wrung = false;
  /** Bus only: crumpled in a fist on pick-up (own sprite, `bus_bent`). */
  bent = false;

  /** Picked up: the bus crumples in the fist. */
  bend() {
    this.bent = true;
    this.setTexture('bus_bent', 0);
    this.body.setSize(36, 14).setOffset(4, 5);
  }

  /** Turn the bus into the wrung-out wreck sprite. */
  wring() {
    this.wrung = true;
    this.bent = false;
    this.crumpled = true;
    this.setTexture('bus_wrung', 0);
    this.body.setSize(20, 12).setOffset(3, 8);
  }

  /** How far below the fist point the sprite's origin (bottom centre) sits when held. */
  get holdDrop(): number {
    if (this.wrung) return 13;
    if (this.bent) return 11;
    if (this.isTank) return 8;
    if (this.isStatue) return 64 - STATUE_LOOSE.waist;
    return this.crumpled ? 6 : 8;
  }

  /** The last state set by `setFrameName` (a riot van picks its left- or right-facing art again when it turns). */
  private frameState = 'drive0';

  override setFlipX(value: boolean): this {
    super.setFlipX(value);
    if (this.isRiot && this.frameState) this.setFrameName(this.frameState);
    return this;
  }

  /** Set a frame by state name (drive0, drive1, flat, crumpled). Cars have one drive frame: drive1 is it 1px up (a bounce). */
  setFrameName(state: string) {
    this.frameState = state;
    if (this.wrung || this.bent) return;
    if (this.isBus) this.setFrame(Assets.frame('bus', state === 'flat' ? `m${(1 << BUS_PARTS) - 1}` : `m${this.busMask}`));
    // carts and trucks have one side view: no `drive1` frame
    else if (this.treat) this.setFrame(Assets.frame(this.treat, state === 'drive1' ? 'drive0' : state));
    // facing left: its own painted frames (so the lettering reads), when riot.png has them
    else if (this.isRiot) this.setTexture(this.flipX && riotLeft(this.scene) ? RIOT_LEFT : 'riot', Assets.frame('riot', state));
    else if (this.isStatue) {
      // squeezed: snapped at the waist, only the top half left in her fist; wrecked: a heap of bronze
      const heap = state === 'flat' || (state === 'crumpled' && this.mode !== 'held');
      this.setFrame(Assets.frame('centerpiece', heap ? 'statue_1' : 'statueLoose'));
      if (state === 'crumpled' && !heap) this.setCrop(0, 0, 48, STATUE_LOOSE.waist + 2);
      else this.setCrop();
    } else if (this.isApc) this.setFrame(Assets.frame('apc', state.replace(/1$/, '0')));
    else if (this.isTank) this.setFrame(Assets.frame('tank', state.startsWith('drive') || state.startsWith('fire') ? 'drive0' : state));
    else if (this.isPolice) this.setFrame(Assets.frame('police', state));
    else {
      const drive = state.startsWith('drive');
      const frame = Assets.frame('vehicles', carFrame(this.model as CarModel, drive ? 'drive' : (state as CarState)));
      this.setTexture(drive && state === 'drive1' ? BOUNCE_KEY : 'vehicles', frame);
    }
  }

  /** Spin the wheels (carts) / bounce on the springs (cars) while driving. */
  animateWheels(dt: number) {
    if (this.isPolice) {
      // the light bar flashes, moving or not: red, then blue, each throwing a glow around the car
      this.wheelTime += dt;
      const blue = Math.floor(this.wheelTime * 6) % 2 === 1;
      this.flash -= dt;
      this.setFrameName(`${this.isRiot && this.flash > 0 ? 'fire' : 'drive'}${blue ? 1 : 0}`);
      this.flashLights(blue, Math.floor(this.wheelTime * 24) % 4 !== 3);
      return;
    }
    if (this.isStatue) return;
    if (this.isApc) {
      // wheels turn while it moves; the cannon flashes when it fires
      this.wheelTime += dt * Math.abs(this.body.velocity.x) * 0.15;
      this.flash -= dt;
      this.setFrameName(`${this.flash > 0 ? 'fire' : 'drive'}${Math.floor(this.wheelTime) % 2}`);
      return;
    }
    if (this.isTank) {
      // the tracks roll only while it moves
      this.wheelTime += dt * Math.abs(this.body.velocity.x) * 0.15;
      this.setFrameName(Math.floor(this.wheelTime) % 2 ? 'drive1' : 'drive0');
      return;
    }
    this.wheelTime += dt * Math.abs(this.body.velocity.x) * (this.treat ? 0.25 : 0.05);
    const up = this.treat ? Math.floor(this.wheelTime) % 2 === 1 : this.wheelTime % 1 < 0.22;
    this.setFrameName(up ? 'drive1' : 'drive0');
  }

  get busFlat(): boolean {
    return this.busMask === (1 << BUS_PARTS) - 1;
  }

  /** Bus parts (indices) whose world x-range overlaps [x0, x1] by at least `min` px. */
  busPartsIn(x0: number, x1: number, min = 4): number[] {
    const out: number[] = [];
    const left = this.x - (BUS_PARTS * BUS_PART_W) / 2;
    for (let i = 0; i < BUS_PARTS; i++) {
      // frame space faces right; flipped buses run the parts the other way
      const slot = this.flipX ? BUS_PARTS - 1 - i : i;
      const a = left + slot * BUS_PART_W;
      if (Math.min(x1, a + BUS_PART_W) - Math.max(x0, a) >= min) out.push(i);
    }
    return out;
  }

  /** World x of the centre of a bus part. */
  busPartX(i: number): number {
    const slot = this.flipX ? BUS_PARTS - 1 - i : i;
    return this.x - (BUS_PARTS * BUS_PART_W) / 2 + slot * BUS_PART_W + BUS_PART_W / 2;
  }

  /** World-space bounds (works with the body disabled). */
  bounds(): { x: number; y: number; w: number; h: number } {
    if (this.body.enable) return { x: this.body.x, y: this.body.y, w: this.body.width, h: this.body.height };
    return { x: this.x - this.body.width / 2, y: this.y - this.body.height - this.drop, w: this.body.width, h: this.body.height };
  }
}
