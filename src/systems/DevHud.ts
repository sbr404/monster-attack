import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CENTERPIECE_SPEC } from '../assets/art/centerpiece';
import { Depth, LevelTuning, PoliceTuning, StompTuning, SwatTuning, ThrowTuning } from '../config/game';
import type { LevelDef } from '../config/levels';
import { Palette as P } from '../config/palette';
import type { Building } from '../entities/Building';
import { ElStation } from '../entities/ElStation';
import { Flat } from '../entities/Flat';
import { Garage } from '../entities/Garage';
import type { Monster } from '../entities/Monster';
import { OfficeTower } from '../entities/OfficeTower';
import { RooftopBar } from '../entities/RooftopBar';
import { SubwayEntrance } from '../entities/SubwayEntrance';
import type { Interactable } from '../minigames/MiniGame';
import type { ComboSystem } from './ComboSystem';
import type { CrowdSystem } from './CrowdSystem';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { ParticleSystem } from './particles/ParticleSystem';
import type { ArmySystem } from './ArmySystem';
import type { Projectiles } from './Projectiles';
import type { PoliceSystem } from './PoliceSystem';
import type { PropSystem } from './PropSystem';
import type { StreetDamage } from './StreetDamage';
import type { TrafficSystem } from './TrafficSystem';

export interface DevHudSources {
  scene: Phaser.Scene;
  def: LevelDef;
  monster: Monster;
  destruction: DestructionSystem;
  crowd: CrowdSystem;
  traffic: TrafficSystem;
  police: PoliceSystem;
  army: ArmySystem;
  projectiles: Projectiles;
  props: PropSystem;
  combo: ComboSystem;
  street: StreetDamage;
  fxLayer: ParticleSystem;
  decalLayer: ParticleSystem;
  interactables: () => Interactable[];
  storeys: () => number;
}

/** Lines of text for the HUD: page 1 (giant, attacks | building, police), page 2 (world | performance, cheats). */
export interface DevHudText {
  left: string[];
  right: string[];
}

/** Readable names (class names don't survive the minified build). */
function kindOf(i: Interactable): string {
  if (i instanceof SubwayEntrance) return 'SUBWAY RUSH';
  if (i instanceof RooftopBar) return 'SKY HIGH BAR';
  if (i instanceof OfficeTower) return 'LUNCH BREAK';
  if (i instanceof Garage) return 'PARKING GARAGE';
  if (i instanceof Flat) return 'APARTMENT SQUISH';
  if (i instanceof ElStation) return 'EL TRAIN';
  return 'MINI-GAME';
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();
const stars = (n: number) => '*'.repeat(n) + '.'.repeat(Math.max(0, 5 - n));

/**
 * Dev / test overlay (the period key cycles page 1, page 2, off; registry `devPage`, kept in localStorage). Gathers
 * numbers from the game's systems a few times a second into registry `devHud` (drawn green by UIScene), and outlines
 * the building behind her in the world. Read-only: it never changes the game.
 */
export class DevHud {
  private acc = 0;
  private outline: Phaser.GameObjects.Image[];

  constructor(private s: DevHudSources) {
    this.outline = [0, 1, 2, 3].map(() =>
      s.scene.add.image(0, 0, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setTint(P.monsterLight).setTintMode(Phaser.TintModes.FILL).setDepth(Depth.popups + 1).setVisible(false),
    );
  }

  update(dt: number) {
    const page: number = this.s.scene.registry.get('devPage') ?? 0;
    const b = page ? this.buildingAt(this.s.monster.x) : null;
    this.drawOutline(page === 1 ? b : null);
    if (!page) {
      if (this.s.scene.registry.get('devHud')) this.s.scene.registry.set('devHud', null);
      return;
    }
    this.acc -= dt;
    if (this.acc > 0) return;
    this.acc = 0.2;
    const text: DevHudText = page === 1 ? { left: [...this.giant(), '', ...this.attacks()], right: [...this.building(b), '', ...this.policeLines()] } : { left: this.world(), right: [...this.perf(), '', ...this.cheats()] };
    this.s.scene.registry.set('devHud', text);
  }

  private buildingAt(x: number): Building | null {
    return this.s.destruction.buildings.find((k) => k.floors.length && x >= k.x && x < k.x + k.width) ?? null;
  }

  private drawOutline(b: Building | null) {
    if (!b) return this.outline.forEach((o) => o.setVisible(false));
    const top = Math.min(...b.floors.map((f) => f.y));
    const bottom = Math.max(...b.floors.map((f) => f.y)) + 16;
    const [t, r, bo, l] = this.outline;
    t.setPosition(b.x, top).setDisplaySize(b.width, 1);
    bo.setPosition(b.x, bottom - 1).setDisplaySize(b.width, 1);
    l.setPosition(b.x, top).setDisplaySize(1, bottom - top);
    r.setPosition(b.x + b.width - 1, top).setDisplaySize(1, bottom - top);
    for (const o of this.outline) o.setVisible(true).setAlpha(0.8);
  }

  // ------------------------------------------------------------ page 1

  private giant(): string[] {
    const m = this.s.monster;
    const T = m.def.tuning;
    const priv = m as unknown as { sprinting: boolean; loco: string; action: string };
    const anim = m.anims.currentAnim?.key ?? '-';
    const frame = m.anims.currentFrame?.index ?? 0;
    const flags = [m.god && 'GOD', m.mega > 0 && `MEGA ${f1(m.mega)}S`, m.locked && 'LOCKED', priv.loco === 'climb' && 'CLIMB', priv.sprinting && 'SPRINT', m.holding && 'HOLDING'].filter(Boolean).join(' ');
    return [
      `== GIANT: ${m.def.name}`,
      `X ${Math.round(m.x)}  Y ${Math.round(m.y)}  SIZE ${f1(m.size)} (G${m.growth})`,
      `HP ${f1(m.hp)}/${T.maxHp}  HUNGER ${f1(T.hungerPerSecond)}/S`,
      `${priv.loco.toUpperCase()}  ACT ${priv.action.toUpperCase()}`,
      `ANIM ${anim.toUpperCase().replace(/_/g, ' ')} F${frame}`,
      flags || 'NO FLAGS',
    ];
  }

  private attacks(): string[] {
    const m = this.s.monster;
    const T = m.def.tuning;
    const st = m.def.stats;
    return [
      '== ATTACKS',
      `PUNCH ${f1(T.punchDamage)}  STOMP ${f1(StompTuning.damage * T.stompMul)} R${Math.round(T.stompSquish * m.size)}`,
      `LAND ${T.landDamage}  SLAM ${T.slamDamage}`,
      `THROWN CAR ${ThrowTuning.carDamage}  PERSON ${ThrowTuning.personDamage}`,
      `SUPER ${m.superCharge}/${m.def.superAttack.kills} ${m.def.superAttack.kind.toUpperCase()}`,
      `POW ${stars(st.power)} SPD ${stars(st.speed)} JMP ${stars(st.jump)}`,
      `TGH ${stars(st.toughness)} APP ${stars(st.appetite)}`,
      `WALK ${T.walkSpeed}  JUMP ${-T.jumpVelocity}  EAT +${T.eatHeal}`,
    ];
  }

  private building(b: Building | null): string[] {
    if (!b) return ['== BUILDING', 'NONE BEHIND HER'];
    let intact = 0;
    let cracked = 0;
    let gone = 0;
    let hp = 0;
    let maxHp = 0;
    for (const f of b.floors)
      for (const row of f.tiles)
        for (const t of row) {
          if (!t.maxHp) continue;
          maxHp += t.maxHp;
          hp += Math.max(0, t.hp);
          if (t.state >= 3) gone++;
          else if (t.state > 0) cracked++;
          else intact++;
        }
    const mini = this.s.interactables().find((i) => i.x >= b.x - 8 && i.x <= b.x + b.width + 8);
    return [
      `== BUILDING @${b.x}`,
      `${b.style.toUpperCase()}  ${b.cols} COLS  ${b.floors.length} FLOORS`,
      `TILES ${intact} OK ${cracked} CRACKED ${gone} GONE`,
      `HP ${Math.round(hp)}/${maxHp} (${Math.round((hp / Math.max(1, maxHp)) * 100)}%)`,
      `INSIDE ${b.occupants}  DIST ${Math.round(Math.abs(b.x + b.width / 2 - this.s.monster.x))}`,
      mini ? `MINI-GAME: ${kindOf(mini)}${mini.spent ? ' (SPENT)' : ''}` : 'NO MINI-GAME',
    ];
  }

  private policeLines(): string[] {
    const p = this.s.police;
    if (!p.on) return ['== POLICE', 'NONE ON THIS STREET'];
    const next = PoliceTuning.wantedAt.find((at) => at > p.destroyed);
    const cruisers = [...p.cruisers];
    const cops = [...p.cops];
    const armed = cops.filter((c) => c.armed && !c.armored);
    const swat = cops.filter((c) => c.armed && c.armored);
    const vans = [...p.vans];
    const swatLines = p.swat
      ? [
          `VANS ${p.vansSent}/${p.vanTotal < 0 ? 'ENDLESS' : p.vanTotal}  OUT ${p.vansInPlay}/${p.vanAtOnce}  NEXT ${f1(Math.max(0, p.vanDispatch))}S`,
          `VAN ARMOUR ${vans.map((v) => `${v.hits}/${this.s.traffic.vanStomps}`).join(' ') || '-'}  ABOARD ${vans.map((v) => v.passengers).join(' ') || '-'}`,
          `SWAT ${swat.length}  FEAR ${swat.map((c) => Math.round(c.fear)).join(' ') || '-'} /${SwatTuning.panicKills}  TURRET ${p.turretShots}`,
        ]
      : [];
    return [
      '== POLICE',
      `WANTED ${p.level}${p.level === 4 ? ' ALL OUT' : ''}  WRECKED ${Math.round(p.destroyed * 100)}%${next ? ` NEXT AT ${Math.round(next * 100)}%` : ''}`,
      `WAVE ${p.sent}/${p.waveTotal || 'ENDLESS'}  IN PLAY ${p.inPlay}/${p.waveAtOnce}  NEXT CAR ${f1(Math.max(0, p.dispatch))}S`,
      `CRUISERS ${cruisers.filter((v) => !v.deployed).length} EN ROUTE ${cruisers.filter((v) => v.deployed).length} PARKED`,
      `OFFICERS ${armed.length} ARMED ${cops.length - armed.length} PANICKED`,
      `FEAR ${armed.map((c) => Math.round(c.fear)).join(' ') || '-'} /${PoliceTuning.panicKills}`,
      `SHOTS ${p.shotsFired} HIT ${p.shotsHit}  HP LOST ${f1(p.hpLost)}`,
      ...swatLines,
      ...this.armyLines(),
    ];
  }

  private armyLines(): string[] {
    const a = this.s.army;
    if (!a.lines.length && !a.waves) return [];
    const n = a.counts;
    const next = a.lines.find((l) => !l.broken);
    return [
      '== ARMY',
      `LINES ${n.lines}/${a.lines.length} LEFT${next ? `  NEXT AT ${next.def.x} (${Math.round(next.def.x - this.s.monster.x)} PX)${next.engaged ? ' ENGAGED' : ''}` : ''}`,
      `SOLDIERS ${n.soldiers}  TANKS ${n.tanks}  ARMOUR ${next ? next.tanks.map((v) => `${v.hits}/${this.s.traffic.tankStomps}`).join(' ') : '-'}`,
      ...(a.waves ? [`APCS ${a.apcs.size} (SENT ${a.apcSent})  SQUADS ${n.squads}  ROLLING TANKS ${a.rolling.size} (SENT ${a.tanksSent})  CANNON ${a.cannonShots}`] : []),
      `SHOTS ${a.shots}  SHELLS/ROCKETS ${this.s.projectiles.fired} HIT ${this.s.projectiles.hits} IN AIR ${this.s.projectiles.inFlight}  HP LOST ${f1(a.hpLost)}`,
    ];
  }

  // ------------------------------------------------------------ page 2

  private world(): string[] {
    const { scene, def, crowd, traffic, combo, props } = this.s;
    const reg = scene.registry;
    const standing = this.s.destruction.buildings.reduce((n, k) => n + k.floors.length, 0);
    const people = crowd.all;
    const count = (mode: string) => people.filter((c) => c.mode === mode).length;
    const cars = traffic.all;
    const mx = this.s.monster.x;
    const next = this.s
      .interactables()
      .filter((i) => !i.spent)
      .sort((a, b) => Math.abs(a.x - mx) - Math.abs(b.x - mx))[0];
    const pieces = props.props.filter((p) => p.kind in CENTERPIECE_SPEC);
    const priv = combo as unknown as { timer: number };
    return [
      `== LEVEL ${def.id}: ${def.name}`,
      `WRECKED ${Math.round((reg.get('cityDestroyed') ?? 0) * 100)}%/${Math.round((def.winRatio ?? LevelTuning.winRatio) * 100)}%${def.finale ? ' (FINALE)' : ''}`,
      `STOREYS ${standing}/${this.s.storeys()}  STREET ${def.width}`,
      `KILLED ${reg.get('kills') ?? 0}  EATEN ${reg.get('eaten') ?? 0}`,
      `COMBO ${combo.count}  ${f1(Math.max(0, priv.timer))}S LEFT`,
      '',
      '== STREET',
      `PEOPLE ${people.length}  CALM ${count('walk') + count('idle')}  PANIC ${count('panic')}`,
      `INSIDE ${count('inside')}  HELD ${count('held')}  FLYING ${count('falling') + count('thrown')}`,
      `STUCK ${count('stuck')}  COPS ${count('cop')}`,
      `CARS ${cars.filter((v) => v.mode === 'drive').length}  WRECKS ${cars.filter((v) => v.mode === 'flat' || v.mode === 'wreck').length}  BUS ${cars.some((v) => v.isBus && v.mode === 'drive') ? 'YES' : 'NO'}`,
      next ? `NEXT ${kindOf(next)} ${Math.round(next.x - mx)} PX` : 'NO MINI-GAMES LEFT',
      ...pieces.map((p) => `${p.kind.toUpperCase()} STAGE ${p.stage}/${CENTERPIECE_SPEC[p.kind as keyof typeof CENTERPIECE_SPEC].stages} HITS ${p.hits}`),
    ];
  }

  private perf(): string[] {
    const { scene, fxLayer, decalLayer, destruction, street } = this.s;
    let stains = 0;
    for (const b of destruction.buildings) for (const f of b.floors) for (const row of f.tiles) for (const t of row) stains += t.stains.length;
    const marks = (street as unknown as { marks: unknown[] }).marks.length;
    return [
      '== PERFORMANCE',
      `FPS ${Math.round(scene.game.loop.actualFps)}`,
      `PARTICLES ${fxLayer.alive}  DECALS ${decalLayer.alive}`,
      `STAINS ${stains}  STREET MARKS ${marks}`,
      `TWEENS ${scene.tweens.getTweens().length}  CHUNKS ${destruction.chunks.length}`,
      `OBJECTS ${scene.children.length}`,
    ];
  }

  private cheats(): string[] {
    return ['== CHEATS (NUMPAD, OR COMMA + 1-8)', '1 GOD  2 KILL ALL  3 WIN MINI', '4 SUPER  5 MEGA  6 QUIRK', '7 WIN LEVEL  8 WANTED +1', 'PERIOD KEY: PAGE 1/2/OFF'];
  }
}
