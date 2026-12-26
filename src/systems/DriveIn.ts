import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { DRIVEIN_H, DRIVEIN_W } from '../assets/art/drivein';
import { SIREN_GLOW, makeSirenGlow } from '../assets/art/police';
import { CAR_MODELS } from '../assets/art/vehicles';

/** Moviegoers' own cars: no taxis in the lot. */
const LOT_MODELS = CAR_MODELS.filter((m) => m !== 'taxi' && m !== 'cab');
import { cutLines } from '../config/characters';
import { Depth, DriveInTuning as T, GROUND_Y } from '../config/game';
import type { LevelDef } from '../config/levels';
import { Palette as P } from '../config/palette';
import type { Civilian } from '../entities/Civilian';
import type { Monster } from '../entities/Monster';
import type { Vehicle } from '../entities/Vehicle';
import type { CameraFx } from './CameraFx';
import type { CrowdSystem } from './CrowdSystem';
import type { HitStop } from './HitStop';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { TrafficSystem } from './TrafficSystem';

/** Her line as she steps through the screen (her `[id.drivein]` lines, else these). */
const LINES = ['KNOCK KNOCK!', 'SORRY, IS THIS SEAT TAKEN?', 'PLOT TWIST!', 'NOW SHOWING: ME!', 'I HEAR THE ENDING IS A REAL SMASH.'];
const PANIC = ['HONK!', 'MY CAR!', 'DRIVE!', 'REVERSE!', 'GET US OUT!', 'SHE\'S REAL!', 'WORST DATE EVER!'];

/**
 * Level 1's drive-in cinema (`LevelDef.drivein`). Past the big sign (the street's first blocker, `LevelEnd`) stands the
 * back of the screen; she walks into it and tears straight through (a short beat, her `[id.drivein]` line). On the
 * other side the lot: rows of parked cars facing the screen, walled in by the blocker at its far end. Once she's
 * through, the lot panics: cars start driving back and forth, bumping and crashing into each other and the lot's
 * ends, people pile out of the parked ones and run around, boxed in. The HUD counts the cars left (registry
 * `carsLeft`); the level's won when they're all wrecked (`done`).
 */
export class DriveIn {
  torn = false;
  done = false;
  readonly cars: Vehicle[] = [];
  private screen: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image | null = null;
  private moving = new Set<Vehicle>();
  private patrons = new Set<Civilian>();
  private cooldown = new Map<Vehicle, number>();
  private panicking = false;
  private startIn = 0;
  private squealIn = 0;
  /** The lot: from the screen's front to the blocker. */
  private x0: number;
  private x1: number;
  private screenX: number;

  constructor(
    private scene: Phaser.Scene,
    def: LevelDef,
    private monster: Monster,
    private traffic: TrafficSystem,
    private crowd: CrowdSystem,
    private fx: Effects,
    private popups: Popups,
    private cam: CameraFx,
    private hitStop: HitStop,
  ) {
    const d = def.drivein!;
    this.screenX = d.screen;
    this.x0 = d.screen + DRIVEIN_W;
    this.x1 = def.blocker!.x;
    this.screen = scene.add.image(d.screen + DRIVEIN_W / 2, GROUND_Y + 1, 'drivein', Assets.frame('drivein', 'screen')).setOrigin(0.5, 1).setDepth(Depth.buildings + 1);
    // the parked cars, all facing the screen, packed in rows (alternate depths), up to the snack bar
    const from = this.x0 + 20;
    const to = this.x1 - 170;
    for (let i = 0; i < d.cars; i++) {
      const x = from + ((to - from) * (i + 0.5)) / d.cars + Phaser.Math.Between(-3, 3);
      const v = traffic.spawn(LOT_MODELS[(Math.random() * LOT_MODELS.length) | 0], x, -1);
      v.speed = 0;
      v.reacted = true;
      v.setDepth(Depth.vehicles - (i % 2) * 0.02);
      this.cars.push(v);
    }
    scene.registry.set('carsLeft', null);
  }

  update(dt: number, free: boolean) {
    const m = this.monster;
    const b = m.body;
    // the screen is a wall until she walks into it (only reachable once the sign's down)
    if (!this.torn && b.right > this.screenX + 6) {
      b.x = this.screenX + 6 - b.width;
      if (b.velocity.x > 0) b.setVelocityX(0);
      if (m.leapVx > 0) m.leapVx = 0;
      if (free) this.tear();
    }
    if (!this.panicking) return;

    // more cars start up, one at a time
    this.startIn -= dt;
    if (this.startIn <= 0) {
      this.startIn = T.startEvery;
      const parked = this.cars.filter((v) => v.mode === 'drive' && v.speed === 0);
      if (parked.length) this.start(parked[(Math.random() * parked.length) | 0]);
    }
    this.squealIn -= dt;
    if (this.squealIn <= 0 && this.moving.size) {
      this.squealIn = 0.6 + Math.random() * 1.2;
      const v = [...this.moving][(Math.random() * this.moving.size) | 0];
      this.popups.squeal(PANIC[(Math.random() * PANIC.length) | 0], v.x, v.y - 16);
      if (Math.random() < 0.5) this.fx.sfx?.play('honk', { x: v.x });
    }

    // the driving ones: boxed in, back and forth, into each other
    for (const [v, t] of this.cooldown) this.cooldown.set(v, t - dt);
    const live = [...this.moving].filter((v) => v.mode === 'drive' && v.active);
    this.moving = new Set(live);
    for (const v of live) {
      if (v.dir < 0 && v.body.x < this.x0 + 4) this.bump(v, 1);
      else if (v.dir > 0 && v.body.right > this.x1 - 8) this.bump(v, -1);
    }
    for (let i = 0; i < live.length; i++) {
      for (let j = i + 1; j < live.length; j++) {
        const a = live[i];
        const c = live[j];
        if (a.mode !== 'drive' || c.mode !== 'drive') continue;
        if (Math.abs(a.x - c.x) > (a.body.width + c.body.width) / 2) continue;
        if (a.dir !== c.dir && a.dir * (c.x - a.x) > 0) {
          // head-on: both done for
          this.popups.word('crunch', (a.x + c.x) / 2, a.y - 18);
          this.traffic.wreck(a);
          this.traffic.wreck(c);
        } else if (a.dir === c.dir) {
          // rear-ended: the one behind backs off
          const behind = a.dir * (c.x - a.x) > 0 ? a : c;
          this.bump(behind, -behind.dir);
          this.bump(behind === a ? c : a, behind === a ? c.dir : a.dir);
        }
      }
    }

    // people on foot stay in the lot
    for (const c of this.patrons) {
      if (!c.active || c.mode === 'dead') {
        this.patrons.delete(c);
        continue;
      }
      if (c.mode !== 'panic') continue;
      if (c.x < this.x0 + T.penMargin) c.dir = 1;
      else if (c.x > this.x1 - T.penMargin) c.dir = -1;
    }

    const left = this.cars.filter((v) => v.active && (v.mode === 'drive' || v.mode === 'held')).length;
    this.scene.registry.set('carsLeft', left);
    if (left <= T.winLeft) this.done = true;
  }

  /** She walks into the screen and through it. */
  private tear() {
    this.torn = true;
    const m = this.monster;
    m.locked = true;
    m.faceToward(this.screenX + 100);
    m.scriptPose('punch', T.tearHold);
    const cx = this.screenX + DRIVEIN_W / 2;
    const y = GROUND_Y - DRIVEIN_H * 0.45;
    this.screen.setFrame(Assets.frame('drivein', 'screenTorn'));
    // boards burst out all down the hole, canvas scraps flutter, the wiring up top sparks
    const BOARDS = [P.gray, P.steel, P.slate, P.brickDark, P.brick, P.sand];
    const top = GROUND_Y - DRIVEIN_H * 0.85;
    const burst = (share: number) => {
      for (let k = 0; k < T.bursts; k++) {
        const by = top + ((GROUND_Y - 8 - top) * (k + 0.5)) / T.bursts;
        this.fx.debris(cx + (Math.random() - 0.5) * 20, by, BOARDS, Math.round(T.debris * share), 260, 1);
        this.fx.dust(cx, by, Math.round(8 * share) + 2, 18, 14);
      }
    };
    burst(1);
    this.fx.debris(cx, y - 10, [P.white, P.silver, P.white], T.canvas, 140, 1);
    this.fx.sparks(cx, top + 6, T.sparks);
    this.fx.dust(cx, GROUND_Y - 4, 24, 44, 30);
    T.after.forEach((s, i) =>
      this.scene.time.delayedCall(s * 1000, () => {
        burst(T.afterShare);
        this.fx.debris(cx, top + Math.random() * 40, [P.white, P.silver], Math.round(T.canvas / 3), 110, 1);
        if (i % 2 === 0) this.fx.sparks(cx + (Math.random() - 0.5) * 16, top + Math.random() * 30, Math.round(T.sparks / 2));
        this.cam.shake(0.35);
        this.fx.sfx?.play(i % 2 ? 'crumble' : 'crunch', { x: cx, vol: 0.7 });
      }),
    );
    // dust and smoke rolling out of the hole for a while
    const smoke = this.scene.time.addEvent({
      delay: T.smokeEvery * 1000,
      repeat: Math.round(T.smokeFor / T.smokeEvery),
      callback: () => this.fx.smokePuff(cx + (Math.random() - 0.5) * 24, top + Math.random() * (GROUND_Y - top), Math.random() < 0.5, 4, 12),
    });
    this.scene.events.once('shutdown', () => smoke.remove());
    this.cam.shake(0.9);
    this.cam.lensHit(0.5);
    this.hitStop.trigger(4);
    this.popups.word('snap', cx, y - 30);
    this.fx.sfx?.play('crunch', { x: cx });
    this.fx.sfx?.play('crumble', { x: cx });
    // the film's light spilling out through the hole, flickering
    this.glow = this.scene.add
      .image(this.x0 + 6, GROUND_Y - 50, makeSirenGlow(this.scene))
      .setTint(P.glassLight)
      .setBlendMode('ADD')
      .setDepth(Depth.buildings + 0.5)
      .setScale(1.2 / SIREN_GLOW.res)
      .setAlpha(0.5);
    // a flash of projector light as it rips, then the flicker
    const glow = this.glow;
    this.scene.tweens.add({
      targets: glow,
      alpha: { from: 1, to: 0.4 },
      scale: { from: 2.4 / SIREN_GLOW.res, to: 1.2 / SIREN_GLOW.res },
      duration: 260,
      onComplete: () => this.scene.tweens.add({ targets: glow, alpha: { from: 0.25, to: 0.6 }, duration: 90, yoyo: true, repeat: -1, repeatDelay: 140 }),
    });
    this.scene.time.delayedCall(T.lineAt * 1000, () => {
      const own = cutLines(m.def, 'drivein');
      const pool = own.length ? own : LINES;
      m.sayText(pool[(Math.random() * pool.length) | 0], 2200);
    });
    this.scene.time.delayedCall(T.tearHold * 1000, () => {
      m.locked = false;
      // step through
      m.body.x = this.screenX + 8;
    });
    this.scene.time.delayedCall((T.tearHold + T.panicDelay) * 1000, () => this.panic());
  }

  /** The lot sees her: horns, headlights, everybody out. */
  private panic() {
    this.panicking = true;
    this.startIn = T.startEvery;
    const parked = Phaser.Utils.Array.Shuffle(this.cars.filter((v) => v.mode === 'drive'));
    const n = Math.ceil(parked.length * T.panicShare);
    parked.slice(0, n).forEach((v) => this.start(v));
    for (const v of parked.slice(n)) {
      if (Math.random() > T.ejectChance) continue;
      const k = Math.min(v.passengers, Phaser.Math.Between(T.eject[0], T.eject[1]));
      v.passengers -= k;
      for (let i = 0; i < k; i++) {
        const c = this.crowd.spawn(v.x + Phaser.Math.Between(-8, 8));
        c.panic(this.monster.x);
        c.panicTime = 1e9;
        if (Math.random() < 0.5) c.dir *= -1;
        this.patrons.add(c);
      }
    }
    this.popups.squeal('HONK! HONK!', (this.x0 + this.x1) / 2, GROUND_Y - 40);
    this.fx.sfx?.play('honk', { x: this.x0 + 60 });
  }

  /** A parked car starts up and drives, either way. */
  private start(v: Vehicle) {
    v.speed = Phaser.Math.Between(T.speed[0], T.speed[1]);
    v.dir = Math.random() < 0.5 ? -1 : 1;
    v.setFlipX(v.dir < 0);
    v.setDepth(Depth.vehicles + 0.05);
    this.moving.add(v);
  }

  /** Ran into something: turn back, and a dent (enough of them and it's a wreck). */
  private bump(v: Vehicle, dir: number) {
    v.dir = dir;
    v.setFlipX(dir < 0);
    v.body.setVelocityX(dir * v.speed);
    v.x += dir * 2;
    if ((this.cooldown.get(v) ?? 0) > 0) return;
    this.cooldown.set(v, 0.3);
    v.hits++;
    this.fx.sparks(v.x - dir * 10, v.y - 6, 6);
    if (v.hits >= T.crashHits) this.traffic.wreck(v);
    else {
      this.popups.word('crunch', v.x, v.y - 18);
      this.fx.sfx?.play('crunch', { x: v.x, vol: 0.6 });
    }
  }
}
