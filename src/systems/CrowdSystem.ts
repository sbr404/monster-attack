import * as Phaser from 'phaser';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Civilian } from '../entities/Civilian';
import { CivilianTuning, Depth, FLOOR_HEIGHT, GROUND_Y, Score, ThrowTuning, World } from '../config/game';
import type { Building, Floor } from '../entities/Building';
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
    events.onT('insider', (b, floor, col) => this.spawnInsider(b, floor, col));
    const x0 = Math.max(40, World.quietUntil);
    for (let i = 0; i < Math.round(CivilianTuning.initial * World.crowd); i++) this.spawn(x0 + Math.random() * (Math.min(World.end, World.spawnEnd) - 40 - x0));
  }

  get all(): Civilian[] {
    return this.group.getChildren() as Civilian[];
  }

  spawn(x: number, y = GROUND_Y, variant = (Math.random() * CIVILIAN_VARIANTS.length) | 0): Civilian {
    const c = new Civilian(this.scene, x, y, variant);
    this.group.add(c);
    return c;
  }

  /** Someone tumbles out of a building, flailing. */
  eject(x: number, y: number, dir: number) {
    if (x < World.quietUntil) return;
    const c = this.spawn(x, y);
    c.mode = 'falling';
    c.body.setVelocity(dir * (20 + Math.random() * 40), -60 - Math.random() * 60);
    this.scream(c);
  }

  /** A person standing in a hole punched in a building, waving for help. */
  spawnInsider(building: Building, floor: Floor, col: number) {
    if (building.x < World.quietUntil) return;
    if (this.all.some((c) => c.mode === 'inside' && c.home?.floor === floor && c.home.col === col)) return;
    const c = this.spawn(building.x + col * 8 + 4, floor.y + FLOOR_HEIGHT);
    c.mode = 'inside';
    c.home = { building, floor, col };
    c.body.setEnable(false);
    c.think = 2 + Math.random() * 5;
    c.setDepth(Depth.civilians);
    this.placeInsider(c);
    this.scream(c, true);
  }

  private placeInsider(c: Civilian) {
    const h = c.home!;
    c.setPosition(h.building.x + h.col * 8 + 4, Math.round(h.floor.y) + FLOOR_HEIGHT);
  }

  /** Leave the hole: jump (or get dropped) out into the street. */
  private leaveHole(c: Civilian, dir: number) {
    c.home = null;
    c.mode = 'falling';
    c.body.setEnable(true);
    c.body.reset(c.x, c.y);
    c.body.setVelocity(dir * (20 + Math.random() * 40), -40 - Math.random() * 60);
    this.scream(c, true);
  }

  /** Everyone standing in a hole jumps out into the street (a mini-game is starting there). */
  evacuate() {
    for (const c of this.all) if (c.mode === 'inside') this.leaveHole(c, Math.random() < 0.5 ? -1 : 1);
  }

  private updateInsider(c: Civilian, dt: number, monsterX: number) {
    const h = c.home!;
    if (!h.building.floors.includes(h.floor)) {
      // the storey collapsed under them
      this.leaveHole(c, Math.random() < 0.5 ? -1 : 1);
      return;
    }
    this.placeInsider(c);
    c.setFlipX(monsterX < c.x);
    c.think -= dt;
    if (c.think <= 0) {
      c.think = 2 + Math.random() * 4;
      if (Math.random() < 0.3) this.leaveHole(c, monsterX < c.x ? 1 : -1); // leap of faith!
      else this.scream(c);
    }
  }

  panicAround(x: number, radius: number) {
    for (const c of this.all) if (Math.abs(c.x - x) < radius) c.panic(x);
  }

  private scream(c: Civilian, force = false) {
    if (!force && this.screamCooldown > 0) return;
    this.screamCooldown = 0.5;
    this.popups.word('scream', c.x, c.y - 16);
  }

  // ------------------------------------------------------------ queries & verbs

  /**
   * Free civilians overlapping a rect. `includeFlying` = thrown/falling people,
   * `includeInside` = people standing in building holes.
   */
  inRect(x: number, y: number, w: number, h: number, includeFlying = true, includeInside = includeFlying): Civilian[] {
    return this.all.filter((c) => {
      if (c.mode === 'held' || c.mode === 'dead') return false;
      if (!includeFlying && (c.mode === 'thrown' || c.mode === 'falling')) return false;
      if (!includeInside && c.mode === 'inside') return false;
      const b = c.bounds();
      return b.x + b.w > x && b.x < x + w && b.y + b.h > y && b.y < y + h;
    });
  }

  /** People standing in building holes that overlap a rect. */
  insidersInRect(x: number, y: number, w: number, h: number): Civilian[] {
    return this.inRect(x, y, w, h, false, true).filter((c) => c.mode === 'inside');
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
  /** Knocked off their feet (a heavy footfall nearby): a little hop away from `fromX`; they land and run. */
  knock(c: Civilian, fromX: number) {
    if (c.mode !== 'walk' && c.mode !== 'idle' && c.mode !== 'panic' && c.mode !== 'cop') return;
    const dir = Math.sign(c.x - fromX) || 1;
    c.mode = 'falling';
    c.fallTop = c.y;
    c.body.setVelocity(dir * (30 + Math.random() * 40), -(70 + Math.random() * 60));
    if (Math.random() < 0.3) this.scream(c);
  }

  squish(c: Civilian) {
    if (c.mode === 'dead') return;
    this.fx.squish(c.x, Math.min(c.y, GROUND_Y + 2));
    if (Math.random() < 0.5) this.fx.blood(c.x, c.y - 2, 20, 100);
    this.popups.word('squish', c.x, c.y - 12);
    this.events.emitT('score', Score.squish, c.x, c.y - 20);
    this.events.emitT('kill', 1, false);
    this.cam.shake(0.08);
    this.kill(c);
  }

  /** Explode into gibs (punched, thrown, fell too far). */
  splat(c: Civilian, dir = 0, power = 130) {
    if (c.mode === 'dead') return;
    if (c.mode === 'inside') this.fx.wallSplat(c.x, c.y - 6, 18, 9); // paint the room
    this.fx.gibs(c.x, c.y - 5, c.variant, dir, power);
    this.popups.word('squish', c.x, c.y - 12);
    this.events.emitT('kill', 1, false);
    this.cam.shake(0.12);
    this.kill(c);
  }

  /** Remove without effects (eaten, escaped). */
  kill(c: Civilian) {
    c.mode = 'dead';
    this.group.remove(c, true, true);
  }

  grab(c: Civilian) {
    c.home = null;
    c.mode = 'held';
    c.body.setEnable(false);
    c.setAnim('held');
    this.scream(c, true);
  }

  throw(c: Civilian, vx: number, vy: number) {
    c.mode = 'thrown';
    c.flightDir = Math.sign(vx);
    c.spiked = vy > 0;
    c.body.setEnable(true);
    c.body.reset(c.x, c.y);
    c.body.setVelocity(vx, vy);
    c.setFlipX(vx < 0);
    this.popups.word('throw', c.x, c.y - 14);
  }

  // ------------------------------------------------------------ update

  update(dt: number, monsterX: number) {
    this.screamCooldown -= dt;

    for (const c of [...this.all]) {
      if (c.mode === 'dead') continue;
      c.tick(dt);
      if (c.mode === 'inside') {
        this.updateInsider(c, dt, monsterX);
        continue;
      }

      // Spot the monster.
      if ((c.mode === 'walk' || c.mode === 'idle') && Math.abs(c.x - monsterX) < CivilianTuning.panicRadius) {
        c.panic(monsterX);
        if (Math.random() < 0.15) this.scream(c);
      }
      if (c.mode === 'panic' && Math.random() < 0.004) this.scream(c);

      // Panicked people who reach the edge of the world escape.
      if (c.mode === 'panic' && (c.x <= 3 || c.x >= World.end - 3)) {
        this.kill(c);
        continue;
      }

      if (c.mode === 'thrown') this.updateThrown(c);
      else if (c.mode === 'falling' && c.body.blocked.down) {
        // dropped from higher than the third floor: splat
        if (c.y - c.fallTop > CivilianTuning.fatalFallFloors * FLOOR_HEIGHT) this.splat(c, 0, 90);
        else if (c.armed) {
          // an officer picks themselves up and gets back to it
          c.mode = 'cop';
          c.body.setVelocityX(0);
        } else {
          c.mode = 'panic';
          c.panicTime = 5;
          c.body.setVelocityX(0);
        }
      }
    }

    // Keep the street populated: new people wander in from off-screen edges.
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 0.15 + Math.random() * 0.25;
      if (this.all.length < CivilianTuning.maxAlive * World.crowd) {
        const view = this.scene.cameras.main.worldView;
        const camX = view.x;
        const door = Math.random() < 0.5 ? this.pickDoor(camX) : null;
        if (door !== null) {
          // someone steps out of a front door
          if (door < World.quietUntil) return;
          const c = this.spawn(door);
          c.dir = Math.random() < 0.5 ? -1 : 1;
        } else {
          const left = Math.random() < 0.5;
          const x = left ? Math.max(4, camX - 20) : Math.min(Math.min(World.end, World.spawnEnd) - 4, camX + view.width + 20);
          if (x < World.quietUntil) return;
          const c = this.spawn(x);
          c.dir = left ? 1 : -1;
        }
      }
    }
  }

  /** X of an intact front door near the screen, or null. */
  private pickDoor(camX: number): number | null {
    const doors = this.destruction.buildings
      .filter((b) => b.doorX > camX - 60 && b.doorX < camX + this.scene.cameras.main.worldView.width + 60 && b.occupants > 0)
      .filter((b) => this.destruction.tileAt(b.doorX - 4, GROUND_Y - 4) !== null)
      .map((b) => b.doorX);
    return doors.length ? doors[(Math.random() * doors.length) | 0] : null;
  }

  private updateThrown(c: Civilian) {
    const b = c.body;
    // Smack into a building facade → splat and damage it.
    const tile = this.destruction.tileAt(c.x, c.y - 5);
    if (tile && !c.spiked && Math.abs(b.velocity.x) > 60 && Math.random() < 0.25) {
      const r = ThrowTuning.personRadius;
      this.destruction.hitRect(c.x - r, c.y - 5 - r, r * 2, r * 2, ThrowTuning.personDamage, c.flightDir);
      this.hitStop.trigger(2);
      this.fx.wallSplat(c.x, c.y - 5, 16, 8);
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
