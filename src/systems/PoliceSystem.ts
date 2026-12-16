import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { COP_VARIANT } from '../assets/art/civilian';
import { GROUND_Y, PoliceTuning as T, World } from '../config/game';
import type { ForceSpec } from '../config/levels';
import type { Civilian } from '../entities/Civilian';
import type { Monster } from '../entities/Monster';
import type { Vehicle } from '../entities/Vehicle';
import type { CrowdSystem } from './CrowdSystem';
import type { GameEvents } from './GameEvents';
import { News } from './News';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { TrafficSystem } from './TrafficSystem';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <X>(a: readonly X[]): X => a[(Math.random() * a.length) | 0];

const SHOUTS = ['FREEZE!', 'HANDS UP!', 'STOP RIGHT THERE!', 'POLICE!', 'DROP THE BUS!', 'YOU\'RE UNDER ARREST!'];
const BREAKS = ['MOMMY!', 'I QUIT!', 'NOT PAID ENOUGH!', 'RETREAT!', 'NOPE!', 'BACKUP!!'];

/**
 * The police: a wanted level (0-3 stars, registry `wanted`) rises with the destruction and cools off while she's
 * quiet. While it's up, black-and-white cruisers drive in (up to `PoliceTuning.cruisers` by stars, capped by the
 * level's `police` `ForceSpec.max`), pull up near her and their officers get out and shoot (a little HP a hit).
 * Officers are civilians (`COP_VARIANT`, mode 'cop'), so every way of killing tinies works on them; one who sees
 * too many people die near the giant (`panicKills`) loses their nerve and becomes a plain panicking tiny.
 */
export class PoliceSystem {
  // (read by the dev HUD)
  heat = 0;
  stars = 0;
  dispatch = 2;
  private announced = false;
  readonly max: number;
  readonly cruisers = new Set<Vehicle>();
  readonly cops = new Set<Civilian>();
  shotsFired = 0;
  shotsHit = 0;
  hpLost = 0;

  constructor(
    private registry: Phaser.Data.DataManager,
    private camera: Phaser.Cameras.Scene2D.Camera,
    forces: readonly ForceSpec[],
    private crowd: CrowdSystem,
    private traffic: TrafficSystem,
    private monster: Monster,
    private fx: Effects,
    private popups: Popups,
    events: GameEvents,
  ) {
    this.max = forces.find((f) => f.kind === 'police')?.max ?? 0;
    registry.set('wanted', this.max > 0 ? 0 : null);
    if (!this.max) return;
    events.onT('kill', (n) => {
      this.heat += n * T.heatPerKill;
      // everyone on duty near her sees it happen
      for (const c of this.cops) if (c.armed && Math.abs(c.x - this.monster.x) < T.fearRadius) c.fear += n;
    });
    events.onT('wrecked', () => (this.heat += T.heatPerWreck));
    events.onT('leveled', () => (this.heat += T.heatPerLevel));
  }

  /** `active`: free play (no cutscene, mini-game, win or death): only then do they come and shoot. */
  update(dt: number, active: boolean) {
    if (!this.max) return;
    this.heat = Math.min(T.stars[2] * 1.33, Math.max(0, this.heat - T.heatDecay * dt));
    this.stars = T.stars.filter((h) => this.heat >= h).length;
    this.registry.set('wanted', this.stars);

    for (const v of this.cruisers) if (v.mode === 'dead' || v.mode === 'flat' || v.mode === 'wreck' || v.mode === 'thrown' || v.mode === 'held') this.cruisers.delete(v);
    for (const v of this.cruisers) if (!v.deployed) this.drive(v, active);
    for (const c of this.cops) {
      if (c.mode === 'dead') this.cops.delete(c);
      else if (c.armed) this.duty(c, dt, active);
    }

    // send for more
    this.dispatch -= dt;
    if (active && this.dispatch <= 0) {
      this.dispatch = T.dispatchEvery;
      const want = Math.min(this.max, T.cruisers[this.stars]);
      const enRoute = [...this.cruisers].filter((v) => !v.deployed).length;
      const crews = Math.ceil([...this.cops].filter((c) => c.armed).length / T.crew);
      if (enRoute + crews < want) this.send();
    }
  }

  /** A cruiser comes in from whichever edge of the screen is further along the street. */
  private send() {
    const view = this.camera.worldView;
    const mx = this.monster.x;
    let left = Math.random() < 0.5;
    if (view.x - 40 < World.trafficFrom + 20 || view.x < 60) left = false;
    if (view.right + 40 > World.width - 60) left = true;
    const x = left ? view.x - 40 : view.right + 40;
    if (x < 20 || x > World.width - 20) return;
    const v = this.traffic.spawn('police', x, mx > x ? 1 : -1);
    v.reacted = true;
    v.speed = T.cruiserSpeed;
    v.passengers = T.crew;
    v.setFlipX(v.dir < 0);
    this.cruisers.add(v);
    this.fx.sfx?.play('siren', { x: Math.max(view.x, Math.min(view.right, x)) });
    if (!this.announced) {
      this.announced = true;
      News.breaking(this.registry, 'police');
    }
  }

  private drive(v: Vehicle, active: boolean) {
    if (v.mode !== 'drive') return;
    const dx = this.monster.x - v.x;
    // keep heading her way
    if (Math.sign(dx) !== v.dir && Math.abs(dx) > 30) {
      v.dir = Math.sign(dx) || 1;
      v.setFlipX(v.dir < 0);
    }
    if (active && Math.abs(dx) < rand(T.stopAt[0], T.stopAt[1])) {
      // screech to a halt, doors open
      v.speed = 0;
      v.body.setVelocityX(0);
      v.deployed = true;
      this.popups.squeal('SCREECH!', v.x, v.y - 14);
      const n = v.passengers;
      v.passengers = 0;
      for (let i = 0; i < n; i++) {
        const c = this.crowd.spawn(v.x + (i ? 8 : -8), GROUND_Y, COP_VARIANT);
        c.mode = 'cop';
        c.armed = true;
        c.fireIn = rand(0.6, 1.4) + i * 0.4;
        c.post = rand(T.range[0], T.range[1]);
        this.cops.add(c);
      }
      this.popups.squeal(pick(SHOUTS), v.x, v.y - 24);
    }
  }

  /** An officer on duty: keep at pistol range, face her, shoot. */
  private duty(c: Civilian, dt: number, active: boolean) {
    c.fear = Math.max(0, c.fear - T.fearDecay * dt);
    if (c.fear >= T.panicKills) return this.lose(c);
    if (c.mode !== 'cop') return; // held, falling, stuck: not now
    const m = this.monster;
    const dx = m.x - c.x;
    const d = Math.abs(dx);
    const face = Math.sign(dx) || 1;
    let vx = 0;
    // close in or back off to their spot (a little slack so they don't jitter)
    if (active && d > c.post + 8) vx = face * T.runSpeed;
    else if (active && d < Math.min(c.post - 8, T.range[0])) vx = -face * T.runSpeed;
    if (c.x < 6 || c.x > World.width - 6) vx = 0;
    c.body.setVelocityX(vx);
    if (vx) {
      c.setAnim('walk');
      c.setFlipX(vx < 0);
      return;
    }
    c.setFlipX(face < 0);
    c.setAnim('aim');
    // (think: the muzzle flash, for officers)
    c.think -= dt;
    c.setFrame(Assets.frame(`civ${COP_VARIANT}`, c.think > 0 ? 'aim1' : 'aim0'));
    if (!active) return;
    c.fireIn -= dt;
    if (c.fireIn > 0) return;
    c.fireIn = rand(T.fireEvery[0], T.fireEvery[1]);
    // bang
    const b = m.body;
    const tx = b.x + b.width * rand(0.25, 0.75);
    const ty = b.y + b.height * rand(0.15, 0.7);
    const gx = c.x + face * 4;
    const gy = c.y - 8;
    c.think = 0.07;
    this.fx.gunshot(gx, gy, tx, ty);
    this.shotsFired++;
    if (Math.random() < T.hitChance) {
      const before = m.hp;
      m.sting(T.damage, tx, ty);
      this.shotsHit++;
      this.hpLost += before - m.hp;
    }
  }

  /** Too much: the gun goes, and so do they. */
  private lose(c: Civilian) {
    c.armed = false;
    c.fear = 0;
    this.popups.squeal(pick(BREAKS), c.x, c.y - 16);
    if (c.mode === 'cop') {
      c.mode = 'walk';
      c.panic(this.monster.x, 8);
    }
  }
}
