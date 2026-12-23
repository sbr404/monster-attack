import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { BLOCKER_H, BLOCKER_W } from '../assets/art/blocker';
import { DRIVEIN_H, DRIVEIN_W } from '../assets/art/drivein';
import { cutLines } from '../config/characters';
import { Depth, GROUND_Y, LevelEndTuning as T, World } from '../config/game';
import type { LevelDef } from '../config/levels';
import { Palette as P } from '../config/palette';
import type { Monster } from '../entities/Monster';
import type { CameraFx } from './CameraFx';
import { announce } from './ComboSystem';
import type { HitStop } from './HitStop';
import { News } from './News';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';

/** Her line when she walks into the blocker too early (her `[id.blocked]` lines, else these). */
const BLOCKED = ['LEAVE? THERE ARE STILL TINIES TO SQUISH!', 'NOT YET. I HEAR MORE SCREAMING.', 'EXIT? I\'VE BARELY HAD AN APPETIZER!', 'I LEAVE WHEN THE LAST TINY STOPS RUNNING.'];

/**
 * The street's end (`LevelDef.blocker`): a roadblock (`blocker` sheet: wrecked cars, a police or an army blockade,
 * nobody manning it) she can't get past, jumping or not. Walking into it before the goal is met: she stops, says a line
 * and turns back. Goal met (`reach`): CITY WRECKED!, the camera pans to the blocker, she drops in from the sky in front of
 * it, and the next touch bursts it open; past it, walking up to `LevelDef.setPiece` ends the level (`arrived`). A
 * `finale` level ends with its centerpiece instead. Opposing forces stand down once it's open (`open`).
 * Level 1 (`LevelDef.drivein`): the drive-in's big sign is the gate (it topples when she bursts through) and the blocker
 * stands at the far end of the lot for good, walling the patrons in (`systems/DriveIn` takes it from there).
 */
export class LevelEnd {
  /** The goal is met: the way's open (the blocker breaks on the next touch). */
  open = false;
  broken = false;
  /** She walked up to the set piece: the level's done. */
  arrived = false;
  /** The drop-in is running (GameScene keeps her locked). */
  busy = false;
  readonly x: number;
  private img: Phaser.GameObjects.Image;
  private nag = 0;

  constructor(
    private scene: Phaser.Scene,
    private def: LevelDef,
    private monster: Monster,
    private cam: CameraFx,
    private hitStop: HitStop,
    private fx: Effects,
    private popups: Popups,
  ) {
    const b = def.blocker!;
    const blocker = scene.add.image(b.x + BLOCKER_W / 2, GROUND_Y + 1, 'blocker', Assets.frame('blocker', b.kind)).setOrigin(0.5, 1).setDepth(Depth.vehicles - 0.5);
    const d = def.drivein;
    this.x = d ? d.sign + 4 : b.x;
    this.img = d ? scene.add.image(d.sign + DRIVEIN_W / 2, GROUND_Y + 1, 'drivein', Assets.frame('drivein', 'sign')).setOrigin(0.5, 1).setDepth(Depth.buildings + 1) : blocker;
  }

  /** Where she's stopped: the gate until it's broken; at the drive-in the blocker past the lot for good. */
  private get wall(): number {
    if (!this.broken) return this.x;
    return this.def.drivein ? this.def.blocker!.x : Infinity;
  }

  update(dt: number, free: boolean) {
    this.nag -= dt;
    const m = this.monster;
    const b = m.body;
    const wall = this.wall;
    if (b.right > wall) {
      // a wall, however high she jumps
      b.x = wall - b.width;
      if (b.velocity.x > 0) b.setVelocityX(0);
      if (m.leapVx > 0) m.leapVx = 0;
      if (!this.broken && free && this.open) this.burst();
      else if (!this.broken && free && !this.open && this.nag <= 0) this.turnBack();
    }
    if (this.broken && !this.arrived && this.def.setPiece !== undefined && m.x >= this.def.setPiece) this.arrived = true;
  }

  /** Too early: stop, a line, turn around and step back. */
  private turnBack() {
    this.nag = T.nagEvery;
    const m = this.monster;
    m.faceToward(this.x + 10);
    m.scriptPose('idle', T.turnAfter + 0.3);
    const own = cutLines(m.def, 'blocked');
    const pool = own.length ? own : BLOCKED;
    // the bubble's gone before she turns (it follows her facing)
    m.sayText(pool[(Math.random() * pool.length) | 0], (T.turnAfter - 0.1) * 1000);
    this.scene.time.delayedCall(T.turnAfter * 1000, () => {
      m.faceToward(this.x - 100);
      m.body.x -= T.stepBack;
    });
  }

  /** Goal met: the camera goes to the blocker, she drops in from the sky in front of it. `done` once she's landed. */
  reach(done: () => void) {
    this.open = true;
    this.busy = true;
    const reg = this.scene.registry;
    announce(reg, 'CITY WRECKED!', 1, true);
    News.breaking(reg, 'goal');
    const m = this.monster;
    m.locked = true;
    const at = this.x - T.landAt;
    this.cam.focus({ x: at + 40, y: GROUND_Y - 80, zoom: 1, tilt: 0, lens: 0 });
    this.scene.time.delayedCall(T.panTime * 1000, () => {
      // off the top of the screen, straight down
      m.body.reset(at, GROUND_Y - T.dropFrom);
      m.body.setVelocity(0, T.dropSpeed);
      m.faceToward(this.x + 10);
      this.scene.time.delayedCall(T.landHold * 1000, () => {
        this.cam.focus(null);
        m.locked = false;
        this.busy = false;
        announce(reg, 'BREAK THROUGH!', 0.8);
        done();
      });
    });
  }

  /** Through it: the blockade goes flying, the street beyond opens up. */
  private burst() {
    this.broken = true;
    if (this.def.drivein) return this.topple();
    World.end = World.width;
    const cx = this.x + BLOCKER_W / 2;
    const y = GROUND_Y - BLOCKER_H / 2;
    const kind = this.def.blocker!.kind;
    const colors = kind === 'cars' ? [P.brick, P.navy, P.yellow, P.glassLight, P.ink] : kind === 'police' ? [P.white, P.ink, P.orange, P.glassLight] : [P.concrete, P.steel, P.sand, P.silver];
    this.fx.debris(cx, y, colors, T.debris, 220, 1);
    this.fx.breach(this.x, this.x + BLOCKER_W, BLOCKER_H, T.blasts, T.smoke, T.smokeLinger);
    this.cam.shake(0.8);
    this.cam.lensHit(0.6);
    this.hitStop.trigger(4);
    this.popups.word('punch', cx, y - 20);
    this.monster.squash(1.15, 0.9);
    this.scene.tweens.add({ targets: this.img, x: this.img.x + 30, y: this.img.y + 6, angle: 12, alpha: 0, duration: 450, ease: 'Quad.easeOut', onComplete: () => this.img.destroy() });
  }

  /** The drive-in's sign: she shoulders through, it keels over onto the street. The lot's blocker stays. */
  private topple() {
    World.end = this.def.blocker!.x;
    const d = this.def.drivein!;
    const cx = d.sign + DRIVEIN_W / 2;
    const top = GROUND_Y - DRIVEIN_H + 20;
    this.fx.debris(cx - 20, top + 30, [P.navy, P.night, P.yellow, P.white, P.steel], T.debris, 200, 1);
    this.fx.sparks(cx - 30, GROUND_Y - 50, 18);
    this.fx.glass(cx - 20, top + 20, 14, 1);
    this.cam.shake(0.6);
    this.cam.lensHit(0.5);
    this.hitStop.trigger(4);
    this.popups.word('punch', this.x, GROUND_Y - 60);
    this.monster.squash(1.15, 0.9);
    this.fx.sfx?.play('crunch', { x: cx });
    // it tips over away from her and lands flat in a cloud of dust, then fades
    this.scene.tweens.add({
      targets: this.img,
      angle: 90,
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.popups.word('timber', cx + 40, GROUND_Y - 30);
        this.fx.sfx?.play('crumble', { x: cx + 40 });
        this.fx.dustWave(cx + 50, GROUND_Y, 120, 50);
        this.fx.debris(cx + 50, GROUND_Y - 6, [P.navy, P.yellow, P.white, P.steel], 24, 140, 1);
        this.cam.shake(0.5);
        this.scene.tweens.add({ targets: this.img, alpha: 0, delay: 2500, duration: 800, onComplete: () => this.img.destroy() });
      },
    });
  }
}
