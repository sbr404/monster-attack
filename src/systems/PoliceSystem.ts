import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { COP_VARIANT, SWAT_VARIANT } from '../assets/art/civilian';
import { GROUND_Y, PoliceTuning as T, SwatTuning as S, World } from '../config/game';
import type { ForceSpec } from '../config/levels';
import type { Civilian } from '../entities/Civilian';
import type { Monster } from '../entities/Monster';
import type { Vehicle } from '../entities/Vehicle';
import type { CrowdSystem } from './CrowdSystem';
import type { GameEvents } from './GameEvents';
import { announce } from './ComboSystem';
import { News } from './News';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { TrafficSystem } from './TrafficSystem';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <X>(a: readonly X[]): X => a[(Math.random() * a.length) | 0];

const SHOUTS = ['FREEZE!', 'HANDS UP!', 'STOP RIGHT THERE!', 'POLICE!', 'ON YOUR KNEES!', 'YOU\'RE UNDER ARREST!'];
/** The HUD call when the wanted level goes up. */
const CALLS = ['POLICE!', 'BACKUP!', 'ALL UNITS!', 'HUNT HER DOWN!'];
const BREAKS = ['SCREW THIS!', 'I QUIT!', 'NOT PAID ENOUGH!', 'RETREAT!', 'NOPE!', 'THIS IS MADNESS!', 'DIDN\'T TRAIN FOR THIS!'];
const SWAT_SHOUTS = ['GO GO GO!', 'FLANK HER!', 'CONTACT!', 'SPREAD OUT!', 'TARGET THE KNEES!', 'MOVE MOVE!'];

/**
 * The police, in waves. The wanted level (0-4, registry `wanted`; 4 = ALL OUT) only goes up, with the share of the
 * city wrecked (the level goal %, kills included) (`PoliceTuning.wantedAt`). Each new level sends one wave of black-and-white cruisers
 * (`waveTotal`, at most `waveAtOnce` in play), which pull up near her; their officers get out and shoot (a little HP a
 * hit). Beat the wave (officers dead or panicked) and the street is quiet until the next level. Officers are civilians
 * (`COP_VARIANT`, mode 'cop'), so every way of killing tinies works on them; one who sees too many people die near the
 * giant (`panicKills`) loses their nerve and becomes a plain panicking tiny. Nothing arrives and nobody shoots outside free
 * play (cutscenes, mini-games).
 * SWAT (levels with a `swat` / `riot` force, `SwatTuning`): each level also sends riot vans; their crews (`SWAT_VARIANT`,
 * `armored`: not squished by walking) flank her and fire bursts, and the van's roof turret fires too while anyone's aboard.
 */
export class PoliceSystem {
  // (read by the dev HUD)
  level = 0;
  /** Cruisers sent in this level's wave. */
  sent = 0;
  dispatch = 0;
  /** Share of the city wrecked (the level goal %). */
  destroyed = 0;
  readonly on: boolean;
  readonly cruisers = new Set<Vehicle>();
  readonly cops = new Set<Civilian>();
  shotsFired = 0;
  shotsHit = 0;
  hpLost = 0;
  /** SWAT on this street; riot vans out, and sent in this level's wave; turret shots. */
  readonly swat: boolean;
  readonly vans = new Set<Vehicle>();
  vansSent = 0;
  vanDispatch = 0;
  turretShots = 0;
  /** Alternates the side of her a new SWAT officer takes. */
  private nextSide = 1;
  private announced = false;
  /** Dev cheat: the wanted level is set by hand and doesn't rise on its own. */
  frozen = false;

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
    private destroyedShare: () => number,
  ) {
    this.swat = forces.some((f) => f.kind === 'swat' || f.kind === 'riot');
    this.on = this.swat || forces.some((f) => f.kind === 'police');
    registry.set('wanted', this.on ? 0 : null);
    if (!this.on) return;
    events.onT('kill', (n) => {
      // everyone on duty near her sees it happen
        for (const c of this.cops) if (c.armed && Math.abs(c.x - this.monster.x) < T.fearRadius) c.fear += n;
    });
  }

  /** Cruisers in play: on their way, or with officers still armed. */
  get inPlay(): number {
    const enRoute = [...this.cruisers].filter((v) => !v.deployed).length;
    return enRoute + Math.ceil([...this.cops].filter((c) => c.armed && !c.armored && c.mode !== 'dead').length / T.crew);
  }

  /** Riot vans in play: until they're wrecked (the turret keeps them dangerous). */
  get vansInPlay(): number {
    return this.vans.size;
  }

  /** This level's van wave (-1 = endless), and how many at once. */
  get vanTotal(): number {
    return this.swat && this.level ? S.vanTotal[this.level - 1] : 0;
  }

  get vanAtOnce(): number {
    return this.swat && this.level ? S.vanAtOnce[this.level - 1] : 0;
  }

  /** This level's wave size (0 = unlimited), and how many at once. */
  get waveTotal(): number {
    return this.level ? T.waveTotal[this.level - 1] : 0;
  }

  get waveAtOnce(): number {
    return this.level ? T.waveAtOnce[this.level - 1] : 0;
  }

  /** `active`: free play (no cutscene, mini-game, win or death): only then do they come and shoot. */
  update(dt: number, active: boolean) {
    if (!this.on) return;
    this.destroyed = this.destroyedShare();
    const level = T.wantedAt.filter((at) => this.destroyed >= at).length;
    if (level > this.level && !this.frozen) this.raise(level);

    for (const v of this.cruisers) if (v.mode === 'dead' || v.mode === 'flat' || v.mode === 'wreck' || v.mode === 'thrown' || v.mode === 'held') this.cruisers.delete(v);
    for (const v of this.cruisers) if (!v.deployed) this.drive(v, active);
    for (const v of this.vans) if (v.mode !== 'drive') (this.vans.delete(v), v.lightsOut());
    for (const v of this.vans) this.van(v, dt, active);
    for (const c of this.cops) {
      if (c.mode === 'dead') this.cops.delete(c);
      else if (c.armed) this.duty(c, dt, active);
    }

    // the wave: more while there's room, until it's all been sent (none once the army has rolled in)
    if (!this.level || !active || this.registry.get('armyIn')) return;
    this.dispatch -= dt;
    const left = this.waveTotal === 0 || this.sent < this.waveTotal;
    if (this.dispatch <= 0 && left && this.inPlay < this.waveAtOnce) {
      this.dispatch = T.dispatchEvery;
      if (this.send()) this.sent++;
    }
    this.vanDispatch -= dt;
    const vansLeft = this.vanTotal < 0 || this.vansSent < this.vanTotal;
    if (this.vanTotal !== 0 && this.vanDispatch <= 0 && vansLeft && this.vansInPlay < this.vanAtOnce) {
      this.vanDispatch = S.vanEvery;
      if (this.send('riot')) this.vansSent++;
    }
  }

  /** Dev cheat: one wanted level up (with its call and wave); past ALL OUT back to 0, held there until pressed again. */
  cheatStep(): number | null {
    if (!this.on) return null;
    if (this.level >= 4) {
      this.level = 0;
      this.frozen = true;
      this.registry.set('wanted', 0);
    } else this.raise(this.level + 1);
    return this.level;
  }

  /** A new wanted level: stars, siren, a call on the HUD, and a fresh wave. */
  private raise(level: number) {
    this.level = level;
    this.sent = 0;
    this.dispatch = T.waveDelay;
    this.vansSent = 0;
    this.vanDispatch = S.vanDelay;
    this.registry.set('wanted', level);
    announce(this.registry, CALLS[level - 1], 0.6 + level * 0.1, level === 4);
    this.fx.sfx?.play('siren', { x: this.monster.x });
    if (!this.announced) {
      this.announced = true;
      News.breaking(this.registry, 'police');
    }
  }

  /** A cruiser comes in from whichever edge of the screen is further along the street. */
  private send(model: 'police' | 'riot' = 'police'): boolean {
    const view = this.camera.worldView;
    const mx = this.monster.x;
    let left = Math.random() < 0.5;
    if (view.x - 40 < World.trafficFrom + 20 || view.x < 60) left = false;
    if (view.right + 40 > World.end - 60) left = true;
    const x = left ? view.x - 40 : view.right + 40;
    if (x < 20 || x > World.end - 20) return false;
    const v = this.traffic.spawn(model, x, mx > x ? 1 : -1);
    v.reacted = true;
    v.setFlipX(v.dir < 0);
    if (model === 'riot') {
      v.speed = S.vanSpeed;
      v.passengers = S.crew + S.vanStay;
      v.fireIn = rand(1, 2);
      this.vans.add(v);
    } else {
      v.speed = T.cruiserSpeed;
      v.passengers = T.crew;
      this.cruisers.add(v);
    }
    this.fx.sfx?.play('siren', { x: Math.max(view.x, Math.min(view.right, x)) });
    return true;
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

  /** A riot van: drive up to her, unload the crew, and work the roof turret while there's anyone aboard. */
  private van(v: Vehicle, dt: number, active: boolean) {
    const dx = this.monster.x - v.x;
    const d = Math.abs(dx);
    if (v.speed > 0) {
      // on its way (again)
      if (Math.sign(dx) !== v.dir && d > 30) {
        v.dir = Math.sign(dx) || 1;
        v.setFlipX(v.dir < 0);
      }
      if (active && d < rand(S.stopAt[0], S.stopAt[1])) {
        v.speed = 0;
        v.body.setVelocityX(0);
        this.popups.squeal('SCREECH!', v.x, v.y - 18);
        if (!v.deployed) this.unload(v);
      }
    } else if (active && d > S.regroup) {
      // she got away: after her, crew or no crew
      v.speed = S.vanSpeed;
      v.dir = Math.sign(dx) || 1;
      v.setFlipX(v.dir < 0);
    }
    // the turret: only parked, with the gunner aboard, and she's in range
    if (v.speed > 0 || v.passengers <= 0 || !active || d > S.turretRange) return;
    v.fireIn -= dt;
    if (v.fireIn > 0) return;
    if (v.burst <= 0) v.burst = S.turretBurst;
    v.burst--;
    v.fireIn = v.burst > 0 ? S.turretGap : rand(S.turretEvery[0], S.turretEvery[1]);
    v.setFlipX(dx < 0);
    v.flash = 0.05;
    // the barrel's tip (frame x 31, y 6 of 40x24, facing right)
    const gx = v.x + (dx < 0 ? -11 : 11);
    const gy = v.y - 18;
    this.turretShots++;
    this.fire(gx, gy, S.turretHitChance, S.turretDamage, 'turret');
  }

  /** The van's back doors open: its crew pile out and spread round her. */
  private unload(v: Vehicle) {
    v.deployed = true;
    const n = Math.max(0, v.passengers - S.vanStay);
    v.passengers -= n;
    for (let i = 0; i < n; i++) {
      const c = this.crowd.spawn(v.x + (i - (n - 1) / 2) * 6, GROUND_Y, SWAT_VARIANT);
      c.mode = 'cop';
      c.armed = true;
      c.armored = true;
      c.side = this.nextSide;
      this.nextSide = -this.nextSide;
      // they take turns, so the fire never lets up
      c.fireIn = 0.6 + i * 0.35;
      c.post = rand(S.range[0], S.range[1]);
      this.cops.add(c);
    }
    this.popups.squeal(pick(SWAT_SHOUTS), v.x, v.y - 28);
  }

  /** A shot at her from (gx, gy): a tracer, and maybe a little HP. */
  private fire(gx: number, gy: number, chance: number, damage: number, sound: 'shot' | 'rifle' | 'turret') {
    const b = this.monster.body;
    const tx = b.x + b.width * rand(0.25, 0.75);
    const ty = b.y + b.height * rand(0.15, 0.7);
    this.fx.gunshot(gx, gy, tx, ty, sound);
    this.shotsFired++;
    if (Math.random() < chance) {
      const before = this.monster.hp;
      this.monster.sting(damage, tx, ty);
      this.shotsHit++;
      this.hpLost += before - this.monster.hp;
    }
  }

  /** A SWAT officer: hold a spot on their side of her, back off when she comes, fire in bursts. */
  private swatDuty(c: Civilian, dt: number, active: boolean) {
    const m = this.monster;
    const dx = m.x - c.x;
    const face = Math.sign(dx) || 1;
    // their spot: on their own side of her (switch sides if pinned against the edge of the street)
    if (m.x + c.side * c.post < 10 || m.x + c.side * c.post > World.end - 10) c.side = -c.side;
    const spot = m.x + c.side * c.post;
    let vx = 0;
    if (active && Math.abs(spot - c.x) > 10) vx = Math.sign(spot - c.x) * S.runSpeed;
    if ((c.x < 6 && vx < 0) || (c.x > World.end - 6 && vx > 0)) vx = 0;
    c.body.setVelocityX(vx);
    // on the move between bursts; a burst is fired standing
    if (vx && c.burst <= 0) {
      c.setAnim('walk');
      c.setFlipX(vx < 0);
      return;
    }
    c.body.setVelocityX(0);
    c.setFlipX(face < 0);
    c.setAnim('aim');
    c.think -= dt;
    c.setFrame(Assets.frame(`civ${SWAT_VARIANT}`, c.think > 0 ? 'aim1' : 'aim0'));
    if (!active) return;
    c.fireIn -= dt;
    if (c.fireIn > 0) return;
    if (c.burst <= 0) c.burst = S.burst;
    c.burst--;
    c.fireIn = c.burst > 0 ? S.burstGap : rand(S.burstEvery[0], S.burstEvery[1]);
    c.think = 0.05;
    this.fire(c.x + face * 4, c.y - 8, S.hitChance, S.damage, 'rifle');
  }

  /** An officer on duty: keep at pistol range, face her, shoot. */
  private duty(c: Civilian, dt: number, active: boolean) {
    c.fear = Math.max(0, c.fear - T.fearDecay * dt);
    if (c.fear >= (c.armored ? S.panicKills : T.panicKills)) return this.lose(c);
    if (c.mode === 'cop' && c.armored) return this.swatDuty(c, dt, active);
    if (c.mode !== 'cop') return; // held, falling, stuck: not now
    const m = this.monster;
    const dx = m.x - c.x;
    const d = Math.abs(dx);
    const face = Math.sign(dx) || 1;
    let vx = 0;
    // close in or back off to their spot (a little slack so they don't jitter)
    if (active && d > c.post + 8) vx = face * T.runSpeed;
    else if (active && d < Math.min(c.post - 8, T.range[0])) vx = -face * T.runSpeed;
    if (c.x < 6 || c.x > World.end - 6) vx = 0;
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
    c.think = 0.07;
    this.fire(c.x + face * 4, c.y - 8, T.hitChance, T.damage, 'shot');
  }

  /** Too much: the gun goes, and so do they. */
  private lose(c: Civilian) {
    c.armed = false;
    c.armored = false;
    c.fear = 0;
    this.popups.squeal(pick(BREAKS), c.x, c.y - 16);
    if (c.mode === 'cop') {
      c.mode = 'walk';
      c.panic(this.monster.x, 8);
    }
  }
}
