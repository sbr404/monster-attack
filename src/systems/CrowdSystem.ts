import * as Phaser from 'phaser';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Civilian } from '../entities/Civilian';
import { CivilianTuning, GROUND_Y, Score, WORLD_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import type { CameraFx } from './CameraFx';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { GameEvents } from './GameEvents';
import type { HitStop } from './HitStop';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';

/** Spawns, steers and (mostly) kills the civilians. */
export class CrowdSystem {
  readonly group: Phaser.Physics.Arcade.Group;
  private spawnTimer = 0;
  private screamCooldown = 0;

  constructor(
    private scene: Phaser.Scene,
    private fx: Effects,
    private popups: Popups,
    private cam: CameraFx,
    private hitStop: HitStop,
    private events: GameEvents,
    private destruction: DestructionSystem,
  ) {
    this.group = scene.physics.add.group({ runChildUpdate: false, collideWorldBounds: true });
    events.onT('quake', (x, _y, r) => this.panicAround(x, r));
    events.onT('eject', (x, y, dir) => this.eject(x, y, dir));
    for (let i = 0; i < 24; i++) this.spawn(40 + Math.random() * (WORLD_WIDTH - 80));
  }

  get all(): Civilian[] {
    return this.group.getChildren() as Civilian[];
  }

  spawn(x: number, y = GROUND_Y): Civilian {
    const c = new Civilian(this.scene, x, y, (Math.random() * CIVILIAN_VARIANTS.length) | 0);
    this.group.add(c);
    return c;
  }

  /** Someone tumbles out of a building, flailing. */
  eject(x: number, y: number, dir: number) {
    const c = this.spawn(x, y);
    c.mode = 'falling';
    c.body.setVelocity(dir * (20 + Math.random() * 40), -60 - Math.random() * 60);
    this.scream(c);
  }

  panicAround(x: number, radius: number) {
    for (const c of this.all) if (Math.abs(c.x - x) < radius) c.panic(x);
  }

  private scream(c: Civilian, force = false) {
    if (!force && this.screamCooldown > 0) return;
    this.screamCooldown = 0.5;
    this.popups.word('scream', c.x, c.y - 16, P.white);
  }

  // ------------------------------------------------------------ queries & verbs

  /** Free civilians whose bodies overlap a rect. */
  inRect(x: number, y: number, w: number, h: number, includeFlying = true): Civilian[] {
    return this.all.filter((c) => {
      if (c.mode === 'held' || c.mode === 'dead') return false;
      if (!includeFlying && (c.mode === 'thrown' || c.mode === 'falling')) return false;
      const b = c.body;
      return b.right > x && b.x < x + w && b.bottom > y && b.y < y + h;
    });
  }

  nearestInRect(x: number, y: number, w: number, h: number, fromX: number): Civilian | null {
    let best: Civilian | null = null;
    let bestD = Infinity;
    for (const c of this.inRect(x, y, w, h)) {
      const d = Math.abs(c.x - fromX);
      if (d < bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  /** Flatten under a foot. */
  squish(c: Civilian) {
    if (c.mode === 'dead') return;
    this.fx.squish(c.x, Math.min(c.y, GROUND_Y + 2));
    if (Math.random() < 0.5) this.fx.blood(c.x, c.y - 2, 20, 100);
    this.popups.word('squish', c.x, c.y - 12, P.bloodLight);
    this.events.emitT('score', Score.squish, c.x, c.y - 20);
    this.cam.shake(0.08);
    this.kill(c);
  }

  /** Explode into gibs (punched, thrown, fell too far). */
  splat(c: Civilian, dir = 0, power = 130) {
    if (c.mode === 'dead') return;
    this.fx.gibs(c.x, c.y - 5, c.variant, dir, power);
    this.popups.word('squish', c.x, c.y - 12, P.bloodLight);
    this.cam.shake(0.12);
    this.kill(c);
  }

  /** Remove without effects (eaten, escaped). */
  kill(c: Civilian) {
    c.mode = 'dead';
    this.group.remove(c, true, true);
  }

  grab(c: Civilian) {
    c.mode = 'held';
    c.body.setEnable(false);
    c.setAnim('held');
    this.scream(c, true);
  }

  throw(c: Civilian, vx: number, vy: number) {
    c.mode = 'thrown';
    c.flightDir = Math.sign(vx);
    c.body.setEnable(true);
    c.body.reset(c.x, c.y);
    c.body.setVelocity(vx, vy);
    c.setFlipX(vx < 0);
    this.popups.word('throw', c.x, c.y - 14, P.white);
  }

  // ------------------------------------------------------------ update

  update(dt: number, monsterX: number) {
    this.screamCooldown -= dt;

    for (const c of [...this.all]) {
      if (c.mode === 'dead') continue;
      c.tick(dt);

      // Spot the monster.
      if ((c.mode === 'walk' || c.mode === 'idle') && Math.abs(c.x - monsterX) < CivilianTuning.panicRadius) {
        c.panic(monsterX);
        if (Math.random() < 0.15) this.scream(c);
      }
      if (c.mode === 'panic' && Math.random() < 0.004) this.scream(c);

      // Panicked people who reach the edge of the world escape.
      if (c.mode === 'panic' && (c.x <= 3 || c.x >= WORLD_WIDTH - 3)) {
        this.kill(c);
        continue;
      }

      if (c.mode === 'thrown') this.updateThrown(c);
      else if (c.mode === 'falling' && c.body.blocked.down) {
        if (c.lastVy > CivilianTuning.fatalFallSpeed) this.splat(c, 0, 90);
        else {
          c.mode = 'panic';
          c.panicTime = 5;
          c.body.setVelocityX(0);
        }
      }
    }

    // Keep the street populated: new people wander in from off-screen edges.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.6 + Math.random() * 0.8;
      if (this.all.length < CivilianTuning.maxAlive) {
        const camX = this.scene.cameras.main.scrollX;
        const left = Math.random() < 0.5;
        const x = left ? Math.max(4, camX - 20) : Math.min(WORLD_WIDTH - 4, camX + this.scene.scale.width + 20);
        const c = this.spawn(x);
        c.dir = left ? 1 : -1;
      }
    }
  }

  private updateThrown(c: Civilian) {
    const b = c.body;
    // Smack into a building facade → splat and damage it.
    const tile = this.destruction.tileAt(c.x, c.y - 5);
    if (tile && Math.abs(b.velocity.x) > 60 && Math.random() < 0.25) {
      this.destruction.damageTile(tile, 2, c.flightDir);
      this.hitStop.trigger(2);
      this.splat(c, -c.flightDir, 80);
      this.events.emitT('score', Score.throwKill, c.x, c.y - 20);
      return;
    }
    // Bowling: take out anyone in the flight path.
    for (const other of this.inRect(b.x - 1, b.y, b.width + 2, b.height, false)) {
      if (other !== c) {
        this.splat(other, c.flightDir, 110);
        this.events.emitT('score', Score.throwKill, other.x, other.y - 20);
      }
    }
    if (b.blocked.down || b.blocked.left || b.blocked.right) {
      this.hitStop.trigger(2);
      this.splat(c, c.flightDir, 120);
      this.events.emitT('score', Score.throwKill, c.x, c.y - 20);
    }
  }
}
