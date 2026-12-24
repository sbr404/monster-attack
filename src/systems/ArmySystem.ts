import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { ARMY_VARIANT } from '../assets/art/civilian';
import { ArmyTuning as T, ArmyWaveTuning as W, GROUND_Y, PoliceTuning, Score, World } from '../config/game';
import type { ArmyLine, ForceSpec } from '../config/levels';
import type { Civilian } from '../entities/Civilian';
import type { Monster } from '../entities/Monster';
import { Vehicle } from '../entities/Vehicle';
import { announce } from './ComboSystem';
import type { CrowdSystem } from './CrowdSystem';
import type { GameEvents } from './GameEvents';
import { News } from './News';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { Projectiles } from './Projectiles';
import type { Prop, PropSystem } from './PropSystem';
import type { TrafficSystem } from './TrafficSystem';

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <X>(a: readonly X[]): X => a[(Math.random() * a.length) | 0];

const OPEN_FIRE = ['OPEN FIRE!', 'HOLD THE LINE!', 'FIRE AT WILL!', 'ENGAGE!'];
const SHOUTS = ['INCOMING!', 'HOLD!', 'RELOADING!', 'AIM FOR THE KNEES!', 'SHE\'S HUGE!', 'STEADY!', 'FIRE!'];
const DEPLOY = ['DISMOUNT!', 'GO GO GO!', 'FAN OUT!', 'CONTACT!', 'SQUAD, MOVE!'];
const ROLL = ['ARMOUR INBOUND!', 'TANKS!', 'HEAVY ARMOUR!', 'ROLL OUT!'];
const BREAKS = ['RETREAT!', 'FALL BACK!', 'MEDIC!', 'I WANT MY MOM!', 'NOT IN MY CONTRACT!', 'RUN!'];

interface Line {
  def: ArmyLine;
  /** Where its fortifications start and its tanks end (px). */
  from: number;
  to: number;
  tanks: Vehicle[];
  soldiers: Set<Civilian>;
  forts: Prop[];
  engaged: boolean;
  broken: boolean;
}

interface Soldier {
  /** Their defense line; none for a squad out of an APC (they move, flanking her like SWAT). */
  line: Line | null;
  role: 'rifle' | 'rocket';
}

/**
 * The army's defense lines (`LevelDef.armyLines`), always on the street: a bunker (it stops her: break it
 * or jump it), soldiers in front of it (riflemen and rocket troops, `ARMY_VARIANT`) and tanks at the back
 * (`Vehicle` model 'tank': armoured, a gun that aims at her and lobs shells, `systems/Projectiles`). A line holds its
 * ground and opens fire once she's within `ArmyTuning.lineRange`; it's broken when its tanks are wrecked (or carried
 * off) and its soldiers are dead or have fled. Soldiers are civilians (mode 'cop'), so every way of killing tinies works
 * on them; enough kills near them and they break and run. Nobody fires outside free play.
 * Waves (levels with an `army` / `tank` force, `ArmyWaveTuning`), by the police's wanted level (registry `wanted`): from
 * wanted 3 APCs (`Vehicle` model 'apc', armoured like the riot van) drive up, unload a squad (rifles and a rocket or two)
 * that flank her, and fire the auto-cannon while the gunner's aboard; ALL OUT (4) also rolls tanks in from the screen's
 * edges, which park in range and shell her, and drive after her when she gets away.
 */
/** Where a defense line stands along the street: its bunker's left edge to its last tank's right. */
export function lineSpan(d: ArmyLine): { from: number; to: number } {
  return { from: d.x + T.bunkerAt - 76, to: d.x + T.tankAt + Math.max(0, d.tanks - 1) * T.tankGap + 24 };
}

export class ArmySystem {
  readonly lines: Line[] = [];
  private soldiers = new Map<Civilian, Soldier>();
  private announced = false;
  /** The first tank of the level has been called out (the banner shows once). */
  private armourCalled = false;
  /** (read by the dev HUD) */
  shots = 0;
  hpLost = 0;
  /** Waves on this street; APCs and rolling tanks out, and sent at this wanted level. */
  readonly waves: boolean;
  readonly apcs = new Set<Vehicle>();
  readonly rolling = new Set<Vehicle>();
  apcSent = 0;
  tanksSent = 0;
  cannonShots = 0;
  private wanted = 0;
  private apcIn = 0;
  private tankIn = 0;
  private nextSide = 1;

  constructor(
    private registry: Phaser.Data.DataManager,
    private camera: Phaser.Cameras.Scene2D.Camera,
    forces: readonly ForceSpec[],
    defs: readonly ArmyLine[],
    private crowd: CrowdSystem,
    private traffic: TrafficSystem,
    private props: PropSystem,
    private monster: Monster,
    private fx: Effects,
    private popups: Popups,
    private projectiles: Projectiles,
    private events: GameEvents,
  ) {
    this.waves = forces.some((f) => f.kind === 'army' || f.kind === 'tank');
    registry.set('armyIn', false);
    for (const d of defs) this.lines.push(this.build(d));
    events.onT('kill', (n) => {
      for (const [c] of this.soldiers) if (c.armed && Math.abs(c.x - this.monster.x) < PoliceTuning.fearRadius + 40) c.fear += n;
    });
  }

  /** Soldiers still armed, tanks still working (dev HUD). */
  get counts(): { lines: number; soldiers: number; tanks: number; squads: number } {
    let soldiers = 0;
    let tanks = 0;
    const squads = [...this.soldiers].filter(([c, s]) => !s.line && c.armed).length;
    for (const l of this.lines) {
      if (l.broken) continue;
      soldiers += [...l.soldiers].filter((c) => c.armed).length;
      tanks += l.tanks.filter((v) => v.mode === 'drive').length;
    }
    return { lines: this.lines.filter((l) => !l.broken).length, soldiers, tanks, squads };
  }

  private build(d: ArmyLine): Line {
    const line: Line = { def: d, ...lineSpan(d), tanks: [], soldiers: new Set(), forts: [], engaged: false, broken: false };
    // the bunker she has to get through (soldiers in front of it, tanks behind)
    if (!d.noBunker) line.forts.push(this.props.addFort('bunker', d.x + T.bunkerAt));
    const roles: Soldier['role'][] = [...Array(d.rifles).fill('rifle'), ...Array(d.rockets).fill('rocket')];
    roles.forEach((role, i) => {
      const x = d.x + T.soldiersAt[0] + ((i + 0.5) / roles.length) * (T.soldiersAt[1] - T.soldiersAt[0]) + rand(-3, 3);
      const c = this.crowd.spawn(x, GROUND_Y, ARMY_VARIANT);
      c.mode = 'cop';
      c.armed = true;
      c.fireIn = rand(0.5, 2);
      c.body.setVelocityX(0);
      c.setFlipX(true);
      this.soldiers.set(c, { line, role });
      line.soldiers.add(c);
    });
    for (let i = 0; i < d.tanks; i++) {
      const v = this.traffic.spawn('tank', d.x + T.tankAt + i * T.tankGap, -1);
      v.speed = 0;
      v.reacted = true;
      v.deployed = true;
      v.passengers = T.tankCrew;
      v.crewVariant = ARMY_VARIANT;
      v.fireIn = rand(1, 3);
      v.setFlipX(true);
      line.tanks.push(v);
    }
    return line;
  }

  /** `active`: free play (no cutscene, mini-game, win or death) and the way out still shut: only then do they shoot.
   * `free`: free play (guards past the street's end fight on once she's through the blocker). */
  update(dt: number, active: boolean, free = active) {
    const mx = this.monster.x;
    const fighting = active;
    for (const line of this.lines) {
      if (line.broken) continue;
      active = line.def.guard ? free && line.from < World.end : fighting;
      const near = mx > line.from - T.lineRange && mx < line.to + T.lineRange;
      if (near && active && !line.engaged) this.engage(line);
      line.engaged = near;
      for (const c of line.soldiers) {
        if (c.mode === 'dead') line.soldiers.delete(c), this.soldiers.delete(c);
        else if (c.armed) this.duty(c, dt, active && near);
      }
      for (const v of line.tanks) if (v.mode === 'drive' && v.active) this.gunner(v, dt, active && near);
      const tanksLeft = line.tanks.some((v) => v.mode === 'drive' && v.active);
      const troopsLeft = [...line.soldiers].some((c) => c.armed);
      if (!tanksLeft && !troopsLeft) this.breakLine(line);
    }
    if (this.waves) this.updateWaves(dt, fighting);
  }

  // ------------------------------------------------------------ waves

  private updateWaves(dt: number, active: boolean) {
    const wanted = (this.registry.get('wanted') as number | null) ?? 0;
    if (wanted !== this.wanted) {
      // a new wanted level: a fresh wave
      if (wanted >= W.apcFrom && wanted > this.wanted) this.apcSent = 0, this.apcIn = W.apcDelay;
      if (wanted >= 4 && this.wanted < 4) this.tanksSent = 0, this.tankIn = W.tankDelay;
      this.wanted = wanted;
    }
    for (const v of this.apcs) if (v.mode !== 'drive' || !v.active) this.apcs.delete(v);
    for (const v of this.rolling) if (v.mode !== 'drive' || !v.active) this.rolling.delete(v);
    for (const v of this.apcs) this.apc(v, dt, active);
    for (const v of this.rolling) this.roll(v, dt, active);
    for (const [c, s] of this.soldiers) {
      if (s.line) continue;
      if (c.mode === 'dead' || !c.active) this.soldiers.delete(c);
      else if (c.armed) this.squadDuty(c, dt, active);
    }
    if (!active) return;
    const k = wanted - W.apcFrom;
    if (k >= 0) {
      this.apcIn -= dt;
      const total = W.apcTotal[k];
      if (this.apcIn <= 0 && (total < 0 || this.apcSent < total) && this.apcs.size < W.apcAtOnce[k]) {
        this.apcIn = W.apcEvery;
        if (this.send('apc')) this.apcSent++;
      }
    }
    if (wanted >= 4) {
      this.tankIn -= dt;
      if (this.tankIn <= 0 && (W.tankTotal < 0 || this.tanksSent < W.tankTotal) && this.rolling.size < W.tankAtOnce) {
        this.tankIn = W.tankEvery;
        if (this.send('tank')) this.tanksSent++;
      }
    }
  }

  /** In from whichever edge of the screen is further along the street (like the police). */
  private send(model: 'apc' | 'tank'): boolean {
    const view = this.camera.worldView;
    const mx = this.monster.x;
    let left = Math.random() < 0.5;
    if (view.x - 40 < World.trafficFrom + 20 || view.x < 60) left = false;
    if (view.right + 40 > World.end - 60) left = true;
    const x = left ? view.x - 40 : view.right + 40;
    if (x < 20 || x > World.end - 20) return false;
    const v = this.traffic.spawn(model, x, mx > x ? 1 : -1);
    // the army has taken over: the police send nobody new (registry `armyIn`, read by PoliceSystem)
    this.registry.set('armyIn', true);
    v.reacted = true;
    v.setFlipX(v.dir < 0);
    v.crewVariant = ARMY_VARIANT;
    v.fireIn = rand(1, 2);
    if (model === 'apc') {
      v.speed = W.apcSpeed;
      v.passengers = W.squad + W.apcStay;
      this.apcs.add(v);
    } else {
      v.speed = W.tankSpeed;
      v.passengers = T.tankCrew;
      v.deployed = true;
      this.rolling.add(v);
      if (!this.armourCalled) (this.armourCalled = true), announce(this.registry, pick(ROLL), 0.8, true);
    }
    this.fx.sfx?.play('rumble', { x: Math.max(view.x, Math.min(view.right, x)) });
    return true;
  }

  /** Drive after her; park within `stop` (random in the range); off again once she's `regroup` px away. */
  private chase(v: Vehicle, speed: number, stop: readonly [number, number], active: boolean): boolean {
    const dx = this.monster.x - v.x;
    const d = Math.abs(dx);
    if (v.speed > 0) {
      if (Math.sign(dx) !== v.dir && d > 30) {
        v.dir = Math.sign(dx) || 1;
        v.setFlipX(v.dir < 0);
      }
      if (active && d < rand(stop[0], stop[1])) {
        v.speed = 0;
        v.body.setVelocityX(0);
        return true;
      }
    } else if (active && d > W.regroup) {
      v.speed = speed;
      v.dir = Math.sign(dx) || 1;
      v.setFlipX(v.dir < 0);
    }
    return false;
  }

  /** An APC: pull up, drop the ramp, the squad piles out; the auto-cannon fires while the gunner's aboard. */
  private apc(v: Vehicle, dt: number, active: boolean) {
    if (this.chase(v, W.apcSpeed, W.apcStopAt, active)) {
      this.popups.squeal('SCREECH!', v.x, v.y - 18);
      if (!v.deployed) this.unload(v);
    }
    const dx = this.monster.x - v.x;
    if (v.speed > 0 || v.passengers <= 0 || !active || Math.abs(dx) > W.cannonRange) return;
    v.fireIn -= dt;
    if (v.fireIn > 0) return;
    if (v.burst <= 0) v.burst = W.cannonBurst;
    v.burst--;
    v.fireIn = v.burst > 0 ? W.cannonGap : rand(W.cannonEvery[0], W.cannonEvery[1]);
    v.setFlipX(dx < 0);
    v.flash = 0.06;
    const g = v.cannon();
    const b = this.monster.body;
    const tx = b.x + b.width * rand(0.25, 0.75);
    const ty = b.y + b.height * rand(0.15, 0.7);
    this.fx.gunshot(g.x, g.y, tx, ty, 'turret');
    this.fx.sparks(g.x, g.y, 2);
    this.cannonShots++;
    this.shots++;
    if (Math.random() < W.cannonHitChance) {
      const before = this.monster.hp;
      this.monster.sting(W.cannonDamage, tx, ty);
      this.fx.sparks(tx, ty, 3);
      this.hpLost += before - this.monster.hp;
    }
  }

  private unload(v: Vehicle) {
    v.deployed = true;
    const n = Math.max(0, v.passengers - W.apcStay);
    v.passengers -= n;
    for (let i = 0; i < n; i++) {
      const c = this.crowd.spawn(v.x + (i - (n - 1) / 2) * 6, GROUND_Y, ARMY_VARIANT);
      c.mode = 'cop';
      c.armed = true;
      c.side = this.nextSide;
      this.nextSide = -this.nextSide;
      c.fireIn = 0.6 + i * 0.35;
      c.post = rand(W.range[0], W.range[1]);
      this.soldiers.set(c, { line: null, role: i < W.rockets ? 'rocket' : 'rifle' });
    }
    this.popups.squeal(pick(DEPLOY), v.x, v.y - 28);
  }

  /** A rolling tank: in, park in range, shell her. */
  private roll(v: Vehicle, dt: number, active: boolean) {
    this.chase(v, W.tankSpeed, W.tankStopAt, active);
    this.gunner(v, dt, active && v.speed === 0);
  }

  /** A squad soldier: hold a spot on their side of her (like SWAT), fire standing. */
  private squadDuty(c: Civilian, dt: number, active: boolean) {
    c.fear = Math.max(0, c.fear - PoliceTuning.fearDecay * dt);
    if (c.fear >= T.panicKills) return this.flee(c);
    if (c.mode !== 'cop') return;
    const m = this.monster;
    if (m.x + c.side * c.post < 10 || m.x + c.side * c.post > World.end - 10) c.side = -c.side;
    const spot = m.x + c.side * c.post;
    let vx = 0;
    if (active && Math.abs(spot - c.x) > 10) vx = Math.sign(spot - c.x) * W.runSpeed;
    if ((c.x < 6 && vx < 0) || (c.x > World.end - 6 && vx > 0)) vx = 0;
    if (vx && c.burst <= 0) {
      c.body.setVelocityX(vx);
      c.setAnim('walk');
      c.setFlipX(vx < 0);
      return;
    }
    this.duty(c, dt, active);
  }

  private engage(line: Line) {
    announce(this.registry, pick(OPEN_FIRE), 0.7);
    if (!this.announced) {
      this.announced = true;
      News.breaking(this.registry, 'army');
    }
    const c = [...line.soldiers][0];
    if (c) this.popups.squeal(pick(SHOUTS), c.x, c.y - 16);
  }

  /** City wrecked: every line still standing pulls out (fades away: forts, tanks, soldiers; nothing scores). */
  /** Cutscene extras (the finale's surrender): soldiers and tanks lined up between `from` and `to`, facing her, holding fire. */
  private extras: { soldiers: Civilian[]; tanks: Vehicle[] } = { soldiers: [], tanks: [] };

  parade(from: number, to: number, soldiers: number, tanks: number) {
    const face = this.monster.x > (from + to) / 2 ? 1 : -1;
    // tanks at the back, the infantry in front of them (nearer her)
    const split = from + (to - from) * (face > 0 ? 0.45 : 0.55);
    const [tankFrom, tankTo, menFrom, menTo] = face > 0 ? [from, split, split, to] : [split, to, from, split];
    for (let i = 0; i < tanks; i++) {
      const v = this.traffic.spawn('tank', tankFrom + ((i + 0.5) / tanks) * (tankTo - tankFrom), face);
      v.speed = 0;
      v.reacted = true;
      v.passengers = T.tankCrew;
      v.crewVariant = ARMY_VARIANT;
      v.setFlipX(face < 0);
      this.extras.tanks.push(v);
    }
    for (let i = 0; i < soldiers; i++) {
      const c = this.crowd.spawn(menFrom + ((i + 0.5) / soldiers) * (menTo - menFrom) + rand(-2, 2), GROUND_Y, ARMY_VARIANT);
      c.mode = 'cop';
      c.armed = false;
      c.body.setVelocityX(0);
      c.setFlipX(face < 0);
      this.extras.soldiers.push(c);
    }
  }

  /** The extras give up: the infantry run (a squeal or two), the tanks turn tail and drive off. */
  retreat() {
    const { soldiers, tanks } = this.extras;
    soldiers.forEach((c, i) => {
      if (c.mode !== 'cop') return;
      c.mode = 'walk';
      c.panic(this.monster.x, 10);
      if (i % 4 === 0) this.popups.squeal(pick(BREAKS), c.x, c.y - 16);
    });
    for (const v of tanks) {
      if (v.mode === 'dead') continue;
      v.dir = this.monster.x > v.x ? -1 : 1;
      v.setFlipX(v.dir < 0);
      v.speed = W.tankSpeed * 1.5;
    }
    this.fx.sfx?.play('rumble', { x: tanks[0]?.x ?? this.monster.x });
    this.extras = { soldiers: [], tanks: [] };
  }

  withdraw() {
    for (const line of this.lines) {
      if (line.broken || line.def.guard) continue;
      line.broken = true;
      for (const p of line.forts) if (!p.broken) this.props.vanish(p);
      for (const v of line.tanks) if (v.mode !== 'dead') this.traffic.vanish(v);
      for (const c of line.soldiers) {
        this.soldiers.delete(c);
        if (c.mode === 'dead' || c.mode === 'held') continue;
        c.body.setEnable(false);
        c.scene.tweens.add({ targets: c, alpha: 0, duration: 600, onComplete: () => c.mode !== 'dead' && this.crowd.kill(c) });
      }
      line.soldiers.clear();
    }
  }

  private breakLine(line: Line) {
    line.broken = true;
    const x = (line.from + line.to) / 2;
    announce(this.registry, 'LINE BROKEN!', 0.9, true);
    this.events.emitT('score', Score.armyLine, x, GROUND_Y - 60);
    this.events.emitT('lineBroken', x);
    News.breaking(this.registry, 'army-line');
  }

  /** A soldier: holds their spot, faces her, fires (rifle bursts or a rocket); too many deaths nearby and they run. */
  private duty(c: Civilian, dt: number, firing: boolean) {
    const s = this.soldiers.get(c)!;
    if (s.line) {
      c.fear = Math.max(0, c.fear - PoliceTuning.fearDecay * dt);
      if (c.fear >= T.panicKills) return this.flee(c);
    }
    if (c.mode !== 'cop') return; // held, thrown, falling: not now
    const m = this.monster;
    const face = Math.sign(m.x - c.x) || 1;
    c.body.setVelocityX(0);
    c.setFlipX(face < 0);
    c.think -= dt;
    const sheet = `civ${ARMY_VARIANT}`;
    if (s.role === 'rocket') {
      c.anims.stop();
      c.setFrame(Assets.frame(sheet, c.think > 0 ? 'rocket1' : 'rocket0'));
    } else {
      c.setAnim('aim');
      c.setFrame(Assets.frame(sheet, c.think > 0 ? 'aim1' : 'aim0'));
    }
    if (!firing) return;
    c.fireIn -= dt;
    if (c.fireIn > 0) return;
    const b = m.body;
    if (s.role === 'rocket') {
      c.fireIn = rand(T.rocketEvery[0], T.rocketEvery[1]);
      c.think = 0.12;
      const x = c.x + face * 3;
      const y = c.y - 7;
      const tx = b.x + b.width / 2 + rand(-T.rocketSpread, T.rocketSpread);
      const ty = b.y + b.height * 0.35 + rand(-T.rocketSpread, T.rocketSpread);
      const d = Math.hypot(tx - x, ty - y) || 1;
      this.projectiles.fire('rocket', x, y, ((tx - x) / d) * T.rocketSpeed, ((ty - y) / d) * T.rocketSpeed, T.rocketDamage);
      this.fx.dust(x - face * 5, y, 3, 2, 6); // the back blast
      this.fx.sfx?.play('woosh', { x, rate: 0.7 });
      this.shots++;
      if (Math.random() < 0.3) this.popups.squeal(pick(SHOUTS), c.x, c.y - 16);
      return;
    }
    if (c.burst <= 0) c.burst = T.burst;
    c.burst--;
    c.fireIn = c.burst > 0 ? T.burstGap : rand(T.burstEvery[0], T.burstEvery[1]);
    c.think = 0.05;
    const tx = b.x + b.width * rand(0.25, 0.75);
    const ty = b.y + b.height * rand(0.15, 0.7);
    this.fx.gunshot(c.x + face * 4, c.y - 8, tx, ty, 'rifle');
    this.shots++;
    if (Math.random() < T.hitChance) {
      const before = m.hp;
      m.sting(T.damage, tx, ty);
      this.hpLost += before - m.hp;
    }
  }

  /** Nerve gone: the rifle drops, they run. */
  private flee(c: Civilian) {
    c.armed = false;
    c.fear = 0;
    this.popups.squeal(pick(BREAKS), c.x, c.y - 16);
    if (c.mode === 'cop') {
      c.mode = 'walk';
      c.panic(this.monster.x, 8);
    }
  }

  /** A tank: swing the gun onto her and lob a shell every few seconds. */
  private gunner(v: Vehicle, dt: number, firing: boolean) {
    const b = this.monster.body;
    const dx = this.monster.x - v.x;
    v.setFlipX(dx < 0);
    // where the shell has to go (her chest, give or take) and how: a lob timed by the distance
    const tx = b.x + b.width / 2;
    const ty = b.y + b.height * 0.4;
    const flight = Math.min(T.shellTime.max, Math.max(T.shellTime.min, (Math.abs(dx) / 100) * T.shellTime.per100));
    const m0 = v.muzzle();
    const vy0 = (ty - m0.y - 0.5 * T.shellGravity * flight * flight) / flight;
    const elev = (Math.atan2(-vy0, Math.abs(tx - m0.x) / flight) * 180) / Math.PI;
    let best = 0;
    Vehicle.gunAngles.forEach((a, i) => {
      if (Math.abs(a - elev) < Math.abs(Vehicle.gunAngles[best] - elev)) best = i;
    });
    v.gunFrame = best;
    if (!firing) return;
    v.fireIn -= dt;
    if (v.fireIn > 0) return;
    v.fireIn = rand(T.tankEvery[0], T.tankEvery[1]);
    const m = v.muzzle();
    const ax = tx + rand(-T.shellSpread, T.shellSpread);
    const ay = ty + rand(-T.shellSpread, T.shellSpread);
    const vx = (ax - m.x) / flight;
    const vy = (ay - m.y - 0.5 * T.shellGravity * flight * flight) / flight;
    this.projectiles.fire('shell', m.x, m.y, vx, vy, T.shellDamage);
    this.shots++;
    // the muzzle blast, and the tank rocks back on its tracks
    this.fx.sparks(m.x, m.y, 8);
    this.fx.dust(m.x, m.y, 5, 3, 8);
    this.fx.sfx?.play('boom', { x: m.x, vol: 0.7, rate: 1.4 });
    this.popups.word('boom', m.x, m.y - 10);
    const back = v.flipX ? 1 : -1;
    v.x += back;
    v.scene.time.delayedCall(120, () => v.active && v.mode === 'drive' && (v.x -= back));
  }
}
