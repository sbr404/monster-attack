import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CAR_MODELS, VEHICLE_COLORS, type VehicleModel } from '../assets/art/vehicles';
import { Vehicle } from '../entities/Vehicle';
import { ArmyTuning, Depth, GROUND_Y, PropTuning, Score, SwatTuning, ThrowTuning, TrafficTuning as T, World } from '../config/game';
import { Palette as P } from '../config/palette';
import type { CameraFx } from './CameraFx';
import type { CrowdSystem } from './CrowdSystem';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { GameEvents } from './GameEvents';
import type { HitStop } from './HitStop';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';

const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Cars and the bus: driving, fleeing, and every way of turning them into scrap. */
export class TrafficSystem {
  readonly group: Phaser.Physics.Arcade.Group;
  private spawnTimer = 1;
  private honkCooldown = 0;
  private busCooldown = 0;
  /** Stomps it takes to flatten a riot van (set by GameScene from her power). */
  vanStomps = 2;
  /** Stomps it takes to flatten a tank (by her power). */
  tankStomps = 4;

  constructor(
    private scene: Phaser.Scene,
    private fx: Effects,
    private popups: Popups,
    private cam: CameraFx,
    private hitStop: HitStop,
    private events: GameEvents,
    private destruction: DestructionSystem,
    private crowd: CrowdSystem,
  ) {
    this.group = scene.physics.add.group({ runChildUpdate: false, collideWorldBounds: true });
    // a street where the traffic starts further on (level 1) begins empty: cars only come in once she gets there
    if (!World.trafficFrom) {
      for (let i = 0; i < Math.round(T.initialCars * World.traffic); i++) {
        this.spawn(CAR_MODELS[i % CAR_MODELS.length], rand(300, Math.min(World.end, World.spawnEnd) - 100), World.trafficDir || (Math.random() < 0.5 ? -1 : 1));
      }
      this.spawn('bus', 700, -1);
    }
    this.busCooldown = T.busCooldown;
  }

  get all(): Vehicle[] {
    return this.group.getChildren() as Vehicle[];
  }

  spawn(model: VehicleModel, x: number, dir: number): Vehicle {
    const v = new Vehicle(this.scene, x, GROUND_Y, model, dir);
    this.group.add(v);
    return v;
  }

  // ------------------------------------------------------------ queries

  inRect(x: number, y: number, w: number, h: number, modes: readonly string[] = ['drive', 'thrown', 'wreck']): Vehicle[] {
    return this.all.filter((v) => {
      if (!modes.includes(v.mode)) return false;
      const b = v.bounds();
      return b.x + b.w > x && b.x < x + w && b.y + b.h > y && b.y < y + h;
    });
  }

  /** A car (not the bus) that can be picked up, nearest to fromX. */
  nearestPickable(x: number, y: number, w: number, h: number, fromX: number): Vehicle | null {
    let best: Vehicle | null = null;
    for (const v of this.inRect(x, y, w, h, ['drive', 'wreck'])) {
      // the bus only once it's been stepped on (and isn't flat yet): then it fits in a fist
      if (v.isBus && (v.busMask === 0 || v.busFlat)) continue;
      if (!best || Math.abs(v.x - fromX) < Math.abs(best.x - fromX)) best = v;
    }
    return best;
  }

  // ------------------------------------------------------------ ways to ruin a commute

  /**
   * Stepped on (or otherwise crushed) across [x0, x1]. Cars pancake whole; the bus
   * only loses the parts under the foot and needs all three squished to pop.
   */
  stomp(v: Vehicle, x0 = v.x - 999, x1 = v.x + 999, how: 'walk' | 'land' | 'stomp' = 'stomp', crush = false): void {
    // (`crush`: a mega giant's foot, which flattens even an armoured van outright)
    if (v.armored && !crush) return this.dent(v, how);
    // a statue lying about isn't trodden flat: it waits to be picked up (a real stomp does smash it)
    if (v.isStatue && how === 'walk') return;
    if (!v.isBus || v.wrung || crush) return this.flatten(v);
    let parts = v.busPartsIn(x0, x1);
    if (!parts.length) parts = v.busPartsIn(v.x - 999, v.x + 999, 0).sort((a, b) => Math.abs(v.busPartX(a) - (x0 + x1) / 2) - Math.abs(v.busPartX(b) - (x0 + x1) / 2)).slice(0, 1);
    for (const i of parts) this.squashBusPart(v, i);
  }

  /**
   * A riot van is armoured: walking onto it (or a plain landing) only bumps it; a real stomp dents it, and
   * `vanStomps` of them flatten it.
   */
  private dent(v: Vehicle, how: 'walk' | 'land' | 'stomp') {
    if (v.mode === 'flat' || v.mode === 'dead') return;
    if (how !== 'stomp') {
      if (how === 'land') this.clang(v.x, v.y - 16);
      return;
    }
    v.hits++;
    const need = v.isTank ? this.tankStomps : this.vanStomps;
    if (v.hits >= need) return this.flatten(v);
    const y = GROUND_Y - 6;
    this.fx.metal(v.x, y - 6, this.colors(v), 14, 120, 1);
    this.fx.sparks(v.x, y - 10, 10);
    this.cam.shake(0.35);
    this.hitStop.trigger(3);
    this.popups.word('clang', v.x, y - 22);
    this.popups.text(`${v.hits}/${need}`, v.x, y - 34, P.yellow, 1, 12);
  }

  /** Bounced off the armour: sparks and a CLANG, nothing more. */
  private clang(x: number, y: number) {
    this.fx.sparks(x, y, 6);
    this.cam.shake(0.12);
    if (this.honkCooldown <= 0) {
      this.honkCooldown = 0.3;
      this.popups.word('clang', x, y - 10);
    }
  }

  /** Stepped on: pancake. (The bus goes through stomp, part by part.) */
  flatten(v: Vehicle): void {
    if (v.mode === 'flat' || v.mode === 'dead') return;
    if (v.isBus && !v.wrung) return this.stomp(v);
    const colors = this.colors(v);
    this.scene.tweens.killTweensOf(v);
    v.mode = 'flat';
    v.angle = 0;
    v.body.setEnable(false);
    // the wrung-out bus has its own pancake frame
    if (v.wrung) v.setTexture('bus_wrung', Assets.frame('bus_wrung', 'flat'));
    else v.setFrameName('flat');
    v.setDepth(Depth.wrecks);
    v.age = 0;
    const y = GROUND_Y - 2;
    this.fx.metal(v.x, y, colors, 20, 150, v.isStatue ? 0 : 2);
    this.cam.shake(0.3);
    this.hitStop.trigger(3);
    this.popups.word('crunch', v.x, y - 14);
    if (v.isTank || v.isApc) this.tankDown(v, y);
    if (v.isStatue) this.fx.dust(v.x, y - 4, 10);
    if (v.treat === 'icecream') {
      this.fx.icecream(v.x, y - 4, 110, 190);
      this.popups.word('icecream', v.x, y - 30);
      this.events.emitT('treat', PropTuning.icecreamStompHeal, v.x, y);
    }
    this.events.emitT('score', Score.carCrush, v.x, y - 20);
    this.events.emitT('wrecked', v.x);
    this.killPassengers(v, v.x, y - 4, 'stomp');
    this.trimWrecks();
  }

  private squashBusPart(v: Vehicle, part: number) {
    if (v.mode === 'flat' || v.mode === 'dead' || v.busMask & (1 << part)) return;
    v.busMask |= 1 << part;
    const y = GROUND_Y - 2;
    const px = v.busPartX(part);
    const colors = this.colors(v);
    // the bus is going nowhere now
    v.speed = 0;
    v.body.setVelocityX(0);
    v.setFrameName('drive0');

    if (!v.busFlat) {
      // one part down: a squirt, a few unlucky commuters, screaming from the rest
      const n = Math.min(v.passengers, Math.round(v.busTotal * T.busPartKillShare));
      v.passengers -= n;
      this.fx.metal(px, y, colors, 16, 140, 1);
      this.fx.blood(px, y - 4, 40 + n * 3, 170, 0, 1.2);
      this.fx.bloodFountain(px, y - 4, 500);
      this.cam.shake(0.4);
      this.hitStop.trigger(3);
      this.popups.word('crunch', px, y - 16);
      const done = [0, 1, 2].filter((i) => v.busMask & (1 << i)).length;
      this.popups.text(`${done}/3`, px, y - 30, P.yellow, 1, 12);
      this.popups.word('scream', v.x, v.y - 28);
      this.events.emitT('kill', n, false);
      this.events.emitT('score', Score.passenger * n, px, y - 30);
      this.events.emitT('quake', px, y, 200);
      return;
    }

    // all three parts squished: KABLOOSH
    v.mode = 'flat';
    v.angle = 0;
    v.body.setEnable(false);
    v.setFrameName('flat');
    v.setDepth(Depth.wrecks);
    v.age = 0;
    const n = v.passengers;
    v.passengers = 0;
    this.fx.metal(v.x, y, colors, 60, 200, 4);
    this.fx.bloodWave(v.x - 32, v.x + 32, y);
    this.cam.shake(1);
    this.hitStop.trigger(6);
    this.popups.comment('BUS-TED!', v.x, y - 40, 24);
    this.popups.comment(`${v.busTotal} COMMUTERS JUICED!`, v.x, y - 18, 24);
    this.events.emitT('kill', n, false);
    this.events.emitT('score', Score.busCrush + Score.passenger * n, v.x, y - 60);
    this.events.emitT('quake', v.x, y, 400);
    this.events.emitT('busted', v.busTotal, v.x);
    this.events.emitT('wrecked', v.x);
    this.trimWrecks();
  }

  /**
   * Squeeze a (part-squished, held) bus like a juice box. Visuals only: returns how
   * many passengers were still aboard; the caller decides what happens to them.
   */
  wringBus(v: Vehicle, hx: number, hy: number): number {
    const n = v.passengers;
    v.passengers = 0;
    v.busMask = 7;
    v.mode = 'held';
    v.wring();
    this.fx.metal(hx, hy, this.colors(v), 24, 110, 1);
    this.cam.shake(0.4);
    this.hitStop.trigger(4);
    this.popups.word('crunch', hx, hy - 18);
    return n;
  }

  /** A driving vehicle ran into the (standing) giant's feet: slam on the brakes and back off. */
  /** A heavy footfall nearby: the car jumps off the road a little (gravity brings it back), then drives off. */
  hop(v: Vehicle, awayDir: number) {
    if (v.mode !== 'drive' || !v.body.blocked.down) return;
    v.body.setVelocityY(-(60 + Math.random() * 50));
    this.bump(v, awayDir);
  }

  bump(v: Vehicle, awayDir: number) {
    if (v.mode !== 'drive' || v.speed === 0) return;
    if (v.dir === awayDir) return;
    v.dir = awayDir;
    v.reacted = true;
    v.setFlipX(v.dir < 0);
    v.body.setVelocityX(v.dir * v.speed);
    v.x += awayDir * 2;
    // (armour doesn't honk: riot vans, APCs, tanks)
    if (this.honkCooldown <= 0 && !v.armored) {
      this.honkCooldown = 0.6;
      this.popups.squeal(Math.random() < 0.5 ? 'HONK!' : 'SCREECH!', v.x, v.y - 16);
      this.fx.sfx?.play('honk', { x: v.x });
    }
  }

  /** Squeezed in a fist: crumple into a ball, juice everywhere. Hand position given. (A riot van won't give.) */
  squeeze(v: Vehicle, hx: number, hy: number) {
    if (v.armored) return this.clang(hx, hy);
    this.fx.metal(hx, hy, this.colors(v), 14, 90, 0);
    v.crumpled = true;
    v.setFrameName('crumpled');
    this.cam.shake(0.25);
    this.hitStop.trigger(4);
    this.popups.word('crunch', hx, hy - 16);
    if (v.treat === 'icecream') this.fx.icecream(hx, hy, 50, 110);
    this.killPassengers(v, hx, hy, 'squeeze');
  }

  /** Punched: cars go flying, the bus folds in half. */
  punch(v: Vehicle, dir: number, hitX = v.x) {
    if (v.armored && v.mode === 'drive') return this.clang(hitX, v.y - 12);
    if (v.isBus) {
      this.stomp(v, hitX - 6, hitX + 6);
      return;
    }
    this.fx.metal(v.x, v.y - 6, this.colors(v), 10, 120, 0);
    this.launch(v, dir * rand(200, 260), -rand(140, 200));
  }

  grab(v: Vehicle) {
    v.mode = 'held';
    v.body.setEnable(false);
    v.setDepth(Depth.held);
    v.angle = 0;
    if (v.isBus && !v.wrung && !v.bent) {
      v.bend();
      this.fx.metal(v.x, v.y - 8, this.colors(v), 12, 90, 1);
    }
    if (v.passengers > 0) this.popups.word('scream', v.x, v.y - 18);
  }

  throw(v: Vehicle, vx: number, vy: number) {
    this.popups.word('throw', v.x, v.y - 14);
    this.launch(v, vx, vy);
  }

  /** Sent flying by something other than her (a set piece blowing apart): no WHEEE. */
  fling(v: Vehicle, vx: number, vy: number) {
    this.launch(v, vx, vy);
  }

  private launch(v: Vehicle, vx: number, vy: number) {
    v.mode = 'thrown';
    v.flightDir = Math.sign(vx) || 1;
    v.spiked = vy > 0;
    v.setDepth(Depth.vehicles);
    v.body.setEnable(true);
    v.body.reset(v.x, v.y);
    v.body.setVelocity(vx, vy);
    this.scene.tweens.add({ targets: v, angle: v.flightDir * 360, duration: 700, repeat: -1 });
  }

  /** Wrecked where it stands (level 1's drive-in: cars crashing into each other). */
  wreck(v: Vehicle) {
    if (v.mode === 'drive') this.crash(v);
  }

  /** A thrown/punched car hits something: crumple, kill whoever is inside. */
  private crash(v: Vehicle) {
    this.scene.tweens.killTweensOf(v);
    v.angle = 0;
    v.mode = 'wreck';
    v.age = 0;
    v.body.setVelocity(0, 0);
    v.setDepth(Depth.wrecks);
    this.fx.metal(v.x, v.y - 5, this.colors(v), 16, 150, v.crumpled || v.isStatue ? 0 : 2);
    if (v.isStatue) {
      // it doesn't bounce: it smashes into a heap
      v.setFrameName('flat');
      this.fx.dust(v.x, GROUND_Y - 4, 12);
      this.popups.word('crunch', v.x, v.y - 20);
    }
    this.fx.dustWave(v.x, GROUND_Y, 16, 10);
    this.cam.shake(0.3);
    this.hitStop.trigger(3);
    if (!v.crumpled) {
      if (v.treat === 'icecream') this.fx.icecream(v.x, v.y - 5, 80, 170, v.flightDir);
      v.crumpled = true;
      v.setFrameName('crumpled');
      this.events.emitT('score', Score.carCrush, v.x, v.y - 20);
      this.events.emitT('wrecked', v.x);
    }
    if (v.isTank || v.isApc) this.tankDown(v, v.y - 5, true);
    this.killPassengers(v, v.x, v.y - 5, 'crash');
    this.trimWrecks();
  }

  /** A tank is done for (flattened, or thrown and landed): the ammo goes up, the street around it takes it. */
  private tankDown(v: Vehicle, y: number, thrown = false) {
    if (v.blown) return;
    v.blown = true;
    this.fx.fireball(v.x, y - 4, thrown ? 1.5 : 1.25);
    this.cam.shake(thrown ? 1 : 0.85);
    this.hitStop.trigger(5);
    this.popups.word('boom', v.x, y - 30);
    const r = ArmyTuning.blast * 1.6;
    for (const c of this.crowd.inRect(v.x - r, y - r, r * 2, r * 2, false)) this.crowd.splat(c, Math.sign(c.x - v.x), 180);
    for (const o of this.inRect(v.x - r, y - r, r * 2, r * 2, ['drive', 'wreck'])) if (o !== v && !o.armored) this.crash(o);
    if (thrown) this.destruction.hitRect(v.x - r, y - r * 2, r * 2, r * 2, ArmyTuning.blastBuildings * 2, v.flightDir);
    this.events.emitT('score', Score.tank, v.x, y - 40);
    this.events.emitT('quake', v.x, y, 420);
    this.events.emitT('tankDown', v.x);
  }

  private killPassengers(v: Vehicle, x: number, y: number, how: 'stomp' | 'squeeze' | 'crash') {
    const n = v.passengers;
    if (n <= 0) return;
    v.passengers = 0;
    this.events.emitT('kill', n, false);
    this.events.emitT('score', Score.passenger * n, x, y - 30);
    if (v.isBus) return; // the bus has its own blood wave
    if (how === 'squeeze') {
      this.fx.juice(x, y, 600 + n * 250);
      this.fx.spitBones(x, y, 0);
    } else {
      this.fx.blood(x, y, 30 + n * 15, 180, 0, 1.2);
      this.fx.bloodFountain(x - 6, y, 250 + n * 100);
      this.fx.bloodFountain(x + 6, y, 250 + n * 100);
      if (n >= 2) this.fx.gibs(x, y, (Math.random() * 5) | 0, 0, 150);
    }
  }

  private colors(v: Vehicle): number[] {
    const c = VEHICLE_COLORS[v.model];
    return [c.body, c.dark, c.light];
  }

  private trimWrecks() {
    const wrecks = this.all.filter((v) => v.mode === 'flat' || v.mode === 'wreck');
    while (wrecks.length > T.maxWrecks) this.remove(wrecks.shift()!);
  }

  /** Faded out, no wreck (the army pulling its lines out). */
  vanish(v: Vehicle) {
    if (v.mode === 'dead') return;
    v.mode = 'dead';
    v.body.setEnable(false);
    this.scene.tweens.add({ targets: v, alpha: 0, duration: 600, onComplete: () => this.remove(v) });
  }

  /** Gone without a trace (eaten whole). */
  consume(v: Vehicle) {
    this.remove(v);
  }

  private remove(v: Vehicle) {
    v.mode = 'dead';
    this.scene.tweens.killTweensOf(v);
    this.group.remove(v, true, true);
  }

  // ------------------------------------------------------------ update

  update(dt: number, monsterX: number) {
    this.honkCooldown -= dt;
    for (const v of [...this.all]) {
      if (v.mode !== 'drive') v.lightsOut();
      switch (v.mode) {
        case 'drive':
          this.updateDriving(v, dt, monsterX);
          break;
        case 'thrown':
          this.updateThrown(v);
          break;
        case 'flat':
        case 'wreck':
          v.age += dt;
          if (v.mode === 'wreck' && v.body.blocked.down) v.body.setVelocityX(v.body.velocity.x * 0.9);
          if (v.age > T.wreckLife) {
            v.setAlpha(1 - (v.age - T.wreckLife) / 1.5);
            if (v.age > T.wreckLife + 1.5) this.remove(v);
          }
          break;
      }
    }

    // more traffic from the edges of the screen
    this.busCooldown -= dt;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = rand(T.spawnMin, T.spawnMax);
      const driving = this.all.filter((v) => v.mode === 'drive').length;
      if (driving < T.maxCars * World.traffic) {
        const view = this.scene.cameras.main.worldView;
        const camX = view.x;
        // driving right comes in from the left edge, driving left from the right
        const left = World.trafficDir ? World.trafficDir > 0 : Math.random() < 0.5;
        const x = left ? Math.max(40, camX - 40) : Math.min(Math.min(World.end, World.spawnEnd) - 40, camX + view.width + 40);
        if (x < World.trafficFrom) return;
        const busFree = !this.all.some((v) => v.isBus && v.mode === 'drive');
        const bus = busFree && this.busCooldown <= 0 && Math.random() < T.busChance;
        if (bus) this.busCooldown = T.busCooldown;
        this.spawn(bus ? 'bus' : CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0], x, left ? 1 : -1);
      }
    }
  }

  private updateDriving(v: Vehicle, dt: number, monsterX: number) {
    const dx = monsterX - v.x;
    // A giant ahead! Some drivers slam it into reverse, the rest just keep going. Bless them.
    if (!v.reacted && v.speed > 0 && Math.sign(dx) === v.dir && Math.abs(dx) < 170) {
      v.reacted = true;
      if (!v.isBus && Math.random() < 0.45) {
        v.dir *= -1;
        v.speed *= 1.5;
        v.setFlipX(v.dir < 0);
        this.popups.squeal('SCREECH!', v.x, v.y - 14);
      }
    }
    v.body.setVelocityX(v.dir * v.speed);
    v.animateWheels(dt);
    // drove off the end of the street
    if ((v.dir < 0 && v.body.x <= 1) || (v.dir > 0 && v.body.right >= World.end - 1)) this.remove(v);
  }

  private updateThrown(v: Vehicle) {
    const b = v.body;
    // smash into a building
    const hit = this.destruction.tileAt(v.x, v.y - b.height / 2);
    if (hit && !v.spiked && Math.abs(b.velocity.x) > 50) {
      // a riot van hits a lot harder than a car
      const r = ThrowTuning.carRadius * (v.isTank ? ArmyTuning.throwRadiusMul : v.isRiot || v.isApc ? SwatTuning.throwRadiusMul : 1);
      this.destruction.hitRect(v.x - r, v.y - b.height - r, r * 2, b.height + r * 2, ThrowTuning.carDamage * (v.isTank ? ArmyTuning.throwDamageMul : v.isRiot || v.isApc ? SwatTuning.throwDamageMul : 1), v.flightDir);
      this.hitStop.trigger(4);
      if (v.passengers > 0) this.fx.wallSplat(v.x, v.y - 6, 16, 9);
      b.setVelocityX(-b.velocity.x * 0.25);
      this.crash(v);
      v.mode = 'wreck';
      return;
    }
    // bowl people over
    for (const c of this.crowd.inRect(b.x, b.y, b.width, b.height, false)) this.crowd.splat(c, v.flightDir, 160);
    // other cars: both get wrecked
    for (const other of this.inRect(b.x, b.y, b.width, b.height, ['drive'])) {
      if (other === v) continue;
      if (other.isBus) this.stomp(other, b.x, b.right);
      else if (other.armored && !v.isTank) this.clang(other.x, other.y - 12);
      else if (other.armored) this.flatten(other);
      else this.crash(other);
    }
    if (b.blocked.down || b.blocked.left || b.blocked.right) this.crash(v);
  }
}
