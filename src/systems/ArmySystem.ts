import type * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { ARMY_VARIANT } from '../assets/art/civilian';
import { ArmyTuning as T, GROUND_Y, PoliceTuning, Score } from '../config/game';
import type { ArmyLine } from '../config/levels';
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
  line: Line;
  role: 'rifle' | 'rocket';
}

/**
 * The army's defense lines (`LevelDef.armyLines`), always on the street: a gabion wall in front (it stops her: break it
 * or jump it), sandbags, soldiers dug in behind them (riflemen and rocket troops, `ARMY_VARIANT`) and tanks at the back
 * (`Vehicle` model 'tank': armoured, a gun that aims at her and lobs shells, `systems/Projectiles`). A line holds its
 * ground and opens fire once she's within `ArmyTuning.lineRange`; it's broken when its tanks are wrecked (or carried
 * off) and its soldiers are dead or have fled. Soldiers are civilians (mode 'cop'), so every way of killing tinies works
 * on them; enough kills near them and they break and run. Nobody fires outside free play.
 */
export class ArmySystem {
  readonly lines: Line[] = [];
  private soldiers = new Map<Civilian, Soldier>();
  private announced = false;
  /** (read by the dev HUD) */
  shots = 0;
  hpLost = 0;

  constructor(
    private registry: Phaser.Data.DataManager,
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
    for (const d of defs) this.lines.push(this.build(d));
    events.onT('kill', (n) => {
      for (const [c] of this.soldiers) if (c.armed && Math.abs(c.x - this.monster.x) < PoliceTuning.fearRadius + 40) c.fear += n;
    });
  }

  /** Soldiers still armed, tanks still working (dev HUD). */
  get counts(): { lines: number; soldiers: number; tanks: number } {
    let soldiers = 0;
    let tanks = 0;
    for (const l of this.lines) {
      if (l.broken) continue;
      soldiers += [...l.soldiers].filter((c) => c.armed).length;
      tanks += l.tanks.filter((v) => v.mode === 'drive').length;
    }
    return { lines: this.lines.filter((l) => !l.broken).length, soldiers, tanks };
  }

  private build(d: ArmyLine): Line {
    const line: Line = { def: d, from: d.x + T.gabionAt - 8, to: d.x + T.tankAt + Math.max(0, d.tanks - 1) * T.tankGap + 24, tanks: [], soldiers: new Set(), forts: [], engaged: false, broken: false };
    // the wall she has to get through, then the sandbags
    line.forts.push(this.props.addFort('gabion', d.x + T.gabionAt), this.props.addFort('gabion', d.x + T.gabionAt + 12));
    for (let k = 0; k < T.sandbags; k++) line.forts.push(this.props.addFort('sandbags', d.x + T.sandbagsAt + k * 16));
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

  /** `active`: free play (no cutscene, mini-game, win or death): only then do they shoot. */
  update(dt: number, active: boolean) {
    const mx = this.monster.x;
    for (const line of this.lines) {
      if (line.broken) continue;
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
    c.fear = Math.max(0, c.fear - PoliceTuning.fearDecay * dt);
    if (c.fear >= T.panicKills) return this.flee(c);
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
