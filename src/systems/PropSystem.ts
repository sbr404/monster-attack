import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CENTERPIECE_DEBRIS, CENTERPIECE_SIZE, CENTERPIECE_SPEC, type CenterpieceKind } from '../assets/art/centerpiece';
import { CLUTTER_DEBRIS, type ClutterKind } from '../assets/art/clutter';
import { FORT_KINDS, type FortKind } from '../assets/art/army';
import { SIREN_GLOW, makeSirenGlow } from '../assets/art/police';
import { HOSPITAL_H, HOSPITAL_VAULT, HOSPITAL_W } from '../assets/art/hospital';
import { ArmyTuning, CenterpieceTuning as CT, Depth, GROUND_Y, PropTuning as T, Score, World } from '../config/game';
import type { LevelDef } from '../config/levels';
import { Palette as P } from '../config/palette';
import type { CameraFx } from './CameraFx';
import type { CrowdSystem } from './CrowdSystem';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { GameEvents } from './GameEvents';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { TrafficSystem } from './TrafficSystem';
import type { Vehicle } from '../entities/Vehicle';
import { News } from './News';

/** Hit box of each kind: width, and height above the street (px). */
const SIZE: Record<PropKind, { w: number; h: number }> = {
  ...CENTERPIECE_SIZE,
  pine: { w: 12, h: 37 },
  fence: { w: 16, h: 10 },
  postbox: { w: 7, h: 11 },
  lamp: { w: 6, h: 36 },
  mailbox: { w: 7, h: 8 },
  trash: { w: 8, h: 9 },
  hydrant: { w: 6, h: 8 },
  bench: { w: 12, h: 6 },
  sandbags: { w: 16, h: 8 },
  gabion: { w: 12, h: 16 },
  bunker: { w: 136, h: 26 },
};

/** Fortifications (the army's lines): hits per damage stage; a gabion blocks her way while it stands. */
const isFort = (k: PropKind): k is FortKind => (FORT_KINDS as readonly string[]).includes(k);
const FORT_DEBRIS: Record<FortKind, number[]> = {
  sandbags: [P.sand, P.concrete, P.white],
  gabion: [P.gray, P.concrete, P.concreteDark, P.silver],
  bunker: [P.concrete, P.concreteDark, P.sand, P.white, P.silver],
};

/** Street clutter, or a level's centerpiece (a statue on the square, …). */
export type PropKind = ClutterKind | CenterpieceKind | FortKind;
const isCenter = (k: PropKind): k is CenterpieceKind => k in CENTERPIECE_SIZE;

export interface Prop {
  kind: PropKind;
  x: number;
  sprite: Phaser.GameObjects.Image;
  broken: boolean;
  /** Seconds since it broke. */
  age: number;
  /** A toppled pine: the fallen tree. */
  log?: Phaser.GameObjects.Image;
  /** The chemical plant: its green glow, washed over the street around it. */
  glow?: Phaser.GameObjects.Image;
  /** A big centerpiece (`stages` > 1, the chemical plant): damage stage, hits taken in it, seconds until the next hit counts. */
  stage: number;
  hits: number;
  cool: number;
}

const sheet = (kind: PropKind) => (isCenter(kind) ? CENTERPIECE_SPEC[kind].sheet : kind === 'bunker' ? 'bunker' : isFort(kind) ? 'fort' : 'clutter');
const stagesOf = (kind: PropKind) => (isCenter(kind) ? CENTERPIECE_SPEC[kind].stages : isFort(kind) ? 2 : 1);
const frameAt = (kind: PropKind, stage: number) => Assets.frame(sheet(kind), `${kind}_${stage}`);
const frame = (kind: PropKind, broken: boolean) => frameAt(kind, broken ? stagesOf(kind) : 0);

/**
 * Breakable stuff on the sidewalk (pines, fences, lamps, mailboxes, trash cans, hydrants,
 * benches) and the parked hot dog carts. Anything the giant walks into, punches, stomps or
 * throws a car at goes over with debris, a word and a few points.
 */
export class PropSystem {
  readonly props: Prop[] = [];

  constructor(
    private scene: Phaser.Scene,
    private fx: Effects,
    private popups: Popups,
    private cam: CameraFx,
    private events: GameEvents,
    private crowd: CrowdSystem,
    private traffic: TrafficSystem,
    destruction: DestructionSystem,
    def: LevelDef,
  ) {
    const rnd = new Phaser.Math.RandomDataGenerator([`${def.seed}-clutter`]);
    const doors = destruction.buildings.map((b) => b.doorX);
    const taken: [number, number][] = [];
    const free = (x0: number, x1: number) =>
      x0 > 140 &&
      x1 < World.width - 30 &&
      doors.every((d) => d < x0 - T.clearDoor || d > x1 + T.clearDoor) &&
      def.subway.every((e) => e < x0 - T.clearSubway || e > x1 + T.clearSubway) &&
      taken.every(([a, b]) => b < x0 - T.gap || a > x1 + T.gap);

    const L = def.layout;
    if (L) {
      for (const p of L.props) for (let k = 0; k < (p.run ?? 1); k++) this.add(p.kind, p.x + k * SIZE[p.kind].w);
      for (const c of L.centerpieces ?? []) this.add(c.kind, c.x);
      for (const g of L.crowds) for (let k = 0; k < g.n; k++) crowd.spawn(g.x + rnd.between(-(g.spread ?? 24), g.spread ?? 24));
    }
    for (const spec of L ? [] : def.clutter) {
      const n = Math.round(World.width / spec.every);
      for (let i = 0; i < n; i++) {
        const run = spec.run ? rnd.between(spec.run[0], spec.run[1]) : 1;
        const w = SIZE[spec.kind].w;
        for (let tries = 0; tries < 8; tries++) {
          const x = Math.round((i + rnd.frac()) * spec.every);
          const x1 = x + (run - 1) * w;
          if (!free(x - w / 2, x1 + w / 2)) continue;
          taken.push([x - w / 2, x1 + w / 2]);
          for (let k = 0; k < run; k++) this.add(spec.kind, x + k * w);
          break;
        }
      }
    }

    // hot dog carts, parked at the kerb with their vendor
    for (let i = 0; i < def.hotdogs; i++) {
      const x = Math.round(((i + 0.3 + rnd.frac() * 0.4) * World.width) / def.hotdogs);
      if (def.subway.some((e) => Math.abs(e - x) < T.clearSubway + 16)) continue;
      traffic.spawn('hotdog', x, rnd.frac() < 0.5 ? -1 : 1);
      crowd.spawn(x + 14);
    }
    // ice cream trucks, mobbed by a queue
    const trucks = L ? L.icecream : Array.from({ length: def.icecream }, (_, i) => Math.round(((i + 0.45 + rnd.frac() * 0.3) * World.width) / def.icecream));
    for (const x of trucks) {
      if (def.subway.some((e) => Math.abs(e - x) < T.clearSubway + 20)) continue;
      traffic.spawn('icecream', x, rnd.frac() < 0.5 ? -1 : 1);
      const n = rnd.between(T.icecreamCrowd[0], T.icecreamCrowd[1]);
      for (let k = 0; k < n; k++) crowd.spawn(x + rnd.between(-30, 30));
    }
  }

  private add(kind: PropKind, x: number): Prop {
    const sprite = this.scene.add.image(x, GROUND_Y + 1, sheet(kind), frame(kind, false)).setOrigin(0.5, 1).setDepth(Depth.props);
    const p: Prop = { kind, x, sprite, broken: false, age: 0, stage: 0, hits: 0, cool: 0 };
    if (kind === 'chemplant') {
      // a toxic green glow behind it (the police lights' smooth gradient, tinted)
      p.glow = this.scene.add.image(x + CT.glow.dx, GROUND_Y - CT.glow.y, makeSirenGlow(this.scene)).setScale(CT.glow.scale / SIREN_GLOW.res).setTint(P.monster).setAlpha(CT.glow.alpha).setDepth(Depth.props - 0.5);
    }
    this.props.push(p);
    return p;
  }

  /** The plant glow's pulse clock (s). */
  private glowT = 0;

  /** Set while `rip` knocks a statue over, so `knock` doesn't drop a second one. */
  private ripping = false;

  /** An intact statue whose plinth is within [x0, x1], else null. */
  statueIn(x0: number, x1: number): Prop | null {
    return this.props.find((p) => p.kind === 'statue' && !p.broken && p.x + SIZE.statue.w / 2 > x0 && p.x - SIZE.statue.w / 2 < x1) ?? null;
  }

  /** She rips the statue off its plinth (which crumbles): the loose statue, standing where it stood, for her to take. */
  rip(p: Prop, dir: number): Vehicle {
    this.ripping = true;
    this.knock(p, dir);
    this.ripping = false;
    this.popups.word('crunch', p.x, GROUND_Y - 40);
    return this.loose(p.x, dir);
  }

  /** The statue on its own (a `Vehicle` of model 'statue': held, squeezed, thrown like a car). */
  private loose(x: number, dir: number): Vehicle {
    const v = this.traffic.spawn('statue', x, dir);
    v.y += 8; // its feet on the street, not on the road like a car's wheels
    v.body.reset(v.x, v.y);
    return v;
  }

  /** A fortification (an army line's sandbags or gabion wall). */
  addFort(kind: FortKind, x: number): Prop {
    return this.add(kind, x);
  }

  /** A standing gabion (or bunker) in her way across [x0, x1] (her feet below its top), else null. Mega and Giga go straight through. */
  wall(x0: number, x1: number, feet: number): Prop | null {
    for (const p of this.props) {
      if (p.broken || (p.kind !== 'gabion' && p.kind !== 'bunker')) continue;
      const s = SIZE[p.kind];
      if (p.x + s.w / 2 <= x0 || p.x - s.w / 2 >= x1 || feet < GROUND_Y - s.h + 3) continue;
      return p;
    }
    return null;
  }

  /** Gone without a fight (the army pulling its lines out): it fades away, no debris, no points. */
  vanish(p: Prop) {
    const i = this.props.indexOf(p);
    if (i >= 0) this.props.splice(i, 1);
    const objs = [p.sprite, p.log, p.glow].filter((o): o is Phaser.GameObjects.Image => !!o);
    this.scene.tweens.add({ targets: objs, alpha: 0, duration: 600, onComplete: () => objs.forEach((o) => o.destroy()) });
  }

  /** Knock a prop down outright (Mega walking through a gabion). */
  smash(p: Prop, dir: number) {
    if (!p.broken) this.knock(p, dir);
  }

  /** The hospital's isotope vault (world px): the radiology wing, `HOSPITAL_VAULT` in the sheet's cell. */
  vault(p: { x: number }): { x: number; y: number } {
    return { x: p.x - HOSPITAL_W / 2 + HOSPITAL_VAULT.x, y: GROUND_Y + 1 - HOSPITAL_H + HOSPITAL_VAULT.y };
  }

  /** Half-width of a prop's hit box. */
  halfWidth(p: Prop): number {
    return SIZE[p.kind].w / 2;
  }

  /** A staged centerpiece takes one hit (at most every `CT.hitCooldown` s); true once it has given way. */
  private wear(p: Prop, dir: number): boolean {
    if (p.cool > 0) return false;
    p.cool = CT.hitCooldown;
    p.hits++;
    const s = SIZE[p.kind];
    p.sprite.setTint(P.white).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(60, () => p.sprite.clearTint());
    const fort = isFort(p.kind);
    this.fx.debris(p.x - dir * s.w * 0.3, GROUND_Y - s.h * 0.4, fort ? FORT_DEBRIS[p.kind as FortKind] : CENTERPIECE_DEBRIS[p.kind as CenterpieceKind], 5, 90, dir * 0.4);
    if (fort) {
      this.fx.dust(p.x, GROUND_Y - s.h / 2, 3, 4, 10);
      this.popups.text(`${p.stage * ArmyTuning.fortHits[p.kind as FortKind] + p.hits}/${2 * ArmyTuning.fortHits[p.kind as FortKind]}`, p.x, GROUND_Y - s.h - 10, P.yellow, 1, 10);
    }
    if (p.hits < (fort ? ArmyTuning.fortHits[p.kind as FortKind] : CT.hitsPerStage)) return false;
    p.hits = 0;
    p.stage++;
    if (p.stage >= stagesOf(p.kind)) return true;
    p.sprite.setFrame(frameAt(p.kind, p.stage));
    if (fort) {
      this.fx.debris(p.x, GROUND_Y - s.h / 2, FORT_DEBRIS[p.kind as FortKind], 12, 120, dir * 0.4);
      this.cam.shake(0.15);
      this.popups.word(p.kind === 'sandbags' ? 'snap' : 'clang', p.x, GROUND_Y - s.h - 8);
      return false;
    }
    this.events.emitT('score', Score.prop * 10, p.x, GROUND_Y - s.h - 6);
    this.events.emitT('quake', p.x, GROUND_Y - 20, 140);
    if (p.kind === 'stadium') {
      // cracked, then the left floodlight mast and half the roof come down; the crowd inside screams
      const left = p.stage === 2 ? p.x - 80 : p.x;
      this.fx.debris(left, GROUND_Y - 70, CENTERPIECE_DEBRIS.stadium, p.stage === 2 ? 40 : 24, 170, dir * 0.4);
      this.fx.dust(left, GROUND_Y - 10, p.stage === 2 ? 20 : 10);
      if (p.stage === 2) this.fx.sparks(p.x - 94, GROUND_Y - 100, 24);
      this.cam.shake(p.stage === 2 ? 0.45 : 0.25);
      this.popups.word(p.stage === 2 ? 'collapse' : 'clang', left, GROUND_Y - s.h - 8);
      this.popups.squeal('AAAAAAAH!', p.x, GROUND_Y - 60);
    } else if (p.kind === 'hospital') {
      // cracked (glass rains), then the radiology wing caves in: the isotope vault glows through
      const v = this.vault(p);
      const at = p.stage === 2 ? v.x : p.x - 20;
      this.fx.debris(at, GROUND_Y - 60, CENTERPIECE_DEBRIS.hospital, p.stage === 2 ? 36 : 22, 160, dir * 0.4);
      this.fx.dust(at, GROUND_Y - 8, p.stage === 2 ? 18 : 10);
      this.cam.shake(p.stage === 2 ? 0.45 : 0.25);
      this.popups.word(p.stage === 2 ? 'collapse' : 'crunch', at, GROUND_Y - s.h - 8);
      this.popups.squeal(p.stage === 2 ? 'NOT RADIOLOGY!' : 'NURSE!', p.x - 20, GROUND_Y - 70);
      if (p.stage === 2 && !p.glow) {
        p.glow = this.scene.add.image(v.x, v.y, makeSirenGlow(this.scene)).setScale(CT.vaultGlow.scale / SIREN_GLOW.res).setTint(P.monsterLight).setAlpha(CT.vaultGlow.alpha).setDepth(Depth.props + 0.5);
      }
    } else if (p.stage === 1) {
      // dented: the pipes spring leaks
      this.fx.debris(p.x, GROUND_Y - s.h / 2, CENTERPIECE_DEBRIS[p.kind as CenterpieceKind], 20, 140, dir * 0.4);
      this.fx.goo(p.x + 8, GROUND_Y - 58, 30, 90, 0, 0.6);
      this.cam.shake(0.25);
      this.popups.word('clang', p.x, GROUND_Y - s.h - 8);
    } else {
      // cracked: the stack comes down, the tanks spray
      this.fx.debris(p.x - 40, GROUND_Y - 70, [P.white, P.blood, P.gray], 34, 170, -0.5);
      this.fx.dust(p.x - 40, GROUND_Y - 10, 16);
      this.fx.goo(p.x + 14, GROUND_Y - 74, 50, 150, 0.3, 1);
      this.cam.shake(0.4);
      this.popups.word('collapse', p.x - 30, GROUND_Y - s.h - 8);
    }
    return false;
  }

  // ------------------------------------------------------------ getting hit

  /**
   * Everything standing in [x0, x1] goes over, away from `from`. `delay` (ms by x) staggers a blast. A `soft` hit
   * (just walking into it) doesn't hurt the big staged centerpieces.
   */
  hitRange(x0: number, x1: number, from: number, delay?: (x: number) => number, soft = false): number {
    let n = 0;
    for (const p of this.props) {
      if (p.broken) continue;
      const w = SIZE[p.kind].w / 2;
      if (p.x + w < x0 || p.x - w > x1) continue;
      // walking into a centerpiece does nothing: it has to be attacked
      if (soft && isCenter(p.kind)) continue;
      const dir = Math.sign(p.x - from) || 1;
      if (stagesOf(p.kind) > 1) {
        if (!soft && this.wear(p, dir)) this.knock(p, dir);
        continue;
      }
      n++;
      if (delay) {
        p.broken = true; // claimed now, knocked over when the blast gets there
        this.scene.time.delayedCall(delay(p.x), () => this.knock(p, dir));
      } else this.knock(p, dir);
    }
    return n;
  }

  /** A punch (or anything box-shaped): props whose hit box overlaps the rect. */
  hitRect(x: number, y: number, w: number, h: number, from: number): number {
    let n = 0;
    for (const p of this.props) {
      if (p.broken) continue;
      const s = SIZE[p.kind];
      if (p.x + s.w / 2 < x || p.x - s.w / 2 > x + w || GROUND_Y < y || GROUND_Y - s.h > y + h) continue;
      const dir = Math.sign(p.x - from) || 1;
      if (stagesOf(p.kind) > 1) {
        if (this.wear(p, dir)) this.knock(p, dir);
        n++;
        continue;
      }
      n++;
      this.knock(p, dir);
    }
    return n;
  }

  /** Down it goes: wreck frame, debris, a word, a few points. */
  private knock(p: Prop, dir: number) {
    p.broken = true;
    p.age = 0;
    // (a bunker has no broken frame: it bursts and is gone)
    if (p.kind === 'bunker') this.scene.tweens.add({ targets: p.sprite, alpha: 0, duration: 300, onComplete: () => p.sprite.setVisible(false) });
    else p.sprite.setFrame(frame(p.kind, true));
    const s = SIZE[p.kind];
    const midY = GROUND_Y - s.h / 2;
    if (p.kind === 'chemplant') {
      // burst: the tanks split and the goo gets out (the glow flares, then dies)
      if (p.glow) this.scene.tweens.add({ targets: p.glow, alpha: { from: 1, to: 0 }, duration: 1600, ease: 'Quad.easeIn' });
      this.fx.debris(p.x, midY, CENTERPIECE_DEBRIS.chemplant, 50, 220, dir * 0.3);
      this.fx.goo(p.x, GROUND_Y - 50, 120, 220, 0, 1.1);
      this.fx.dust(p.x, GROUND_Y - 4, 24);
      this.cam.shake(0.7);
      this.popups.word('collapse', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.chemplant, p.x, GROUND_Y - s.h - 6);
      this.events.emitT('quake', p.x, GROUND_Y - 20, 400);
      this.events.emitT('flood', p.x);
      return;
    }
    if (p.kind === 'hospital') {
      // down it comes: the patients run for it, the isotope flask tumbles out (GameScene)
      if (p.glow) this.scene.tweens.add({ targets: p.glow, alpha: { from: 1, to: 0 }, duration: 1400, ease: 'Quad.easeIn' });
      this.fx.debris(p.x, midY, CENTERPIECE_DEBRIS.hospital, 60, 220, dir * 0.3);
      this.fx.dust(p.x, GROUND_Y - 4, 28);
      this.cam.shake(0.7);
      this.popups.word('collapse', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.chemplant, p.x, GROUND_Y - s.h - 6);
      this.events.emitT('quake', p.x, GROUND_Y - 20, 400);
      this.events.emitT('hospital', p.x);
      return;
    }
    if (p.kind === 'stadium') {
      // the gate bursts: out come the fans (`systems/Stampede`)
      this.fx.debris(p.x, GROUND_Y - 30, CENTERPIECE_DEBRIS.stadium, 60, 230, 0);
      this.fx.dust(p.x, GROUND_Y - 4, 30);
      this.cam.shake(0.8);
      this.popups.word('collapse', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.stadium, p.x, GROUND_Y - s.h - 6);
      this.events.emitT('stampede', p.x);
      return;
    }
    if (p.kind === 'bunker') {
      // the whole line's cover blown open: concrete, sand and wire everywhere
      for (let k = -2; k <= 2; k++) this.fx.debris(p.x + k * 26, midY, FORT_DEBRIS.bunker, 14, 170, dir * 0.6);
      this.fx.dust(p.x, GROUND_Y - 4, 24, 60, 20);
    }
    if (isFort(p.kind)) {
      // down: a heap of sand or stones and torn wire
      this.fx.debris(p.x, midY, FORT_DEBRIS[p.kind], 22, 150, dir * 0.6);
      this.fx.dust(p.x, GROUND_Y - 4, 10);
      this.cam.shake(0.25);
      this.popups.word('crunch', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.prop * 5, p.x, GROUND_Y - s.h - 6);
      return;
    }
    if (p.kind === 'statue') {
      // knocked off its plinth: the plinth crumbles, the statue lands beside it, ready to be picked up
      this.fx.debris(p.x, GROUND_Y - 10, CENTERPIECE_DEBRIS.statue, 24, 150, dir * 0.6);
      this.fx.dust(p.x, GROUND_Y - 4, 14);
      this.cam.shake(0.3);
      this.popups.word('collapse', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.prop * 20, p.x, GROUND_Y - s.h - 6);
      News.breaking(this.scene.registry, 'statue');
      if (!this.ripping) this.loose(p.x + dir * 22, dir);
      return;
    }
    if (isCenter(p.kind)) {
      // the town's pride: down in a heap of bronze and stone
      this.fx.debris(p.x, midY, CENTERPIECE_DEBRIS[p.kind], 30, 160, dir * 0.6);
      this.fx.dust(p.x, GROUND_Y - 4, 14);
      this.cam.shake(0.3);
      this.popups.word('collapse', p.x, GROUND_Y - s.h - 8);
      this.events.emitT('score', Score.prop * 20, p.x, GROUND_Y - s.h - 6);
      return;
    }
    this.fx.debris(p.x, midY, CLUTTER_DEBRIS[p.kind], p.kind === 'fence' ? 6 : 9, 110, dir * 0.5);
    this.cam.shake(0.06);
    this.events.emitT('score', p.kind === 'pine' ? Score.prop * 3 : Score.prop, p.x, GROUND_Y - s.h - 6);
    switch (p.kind) {
      case 'pine':
        this.timber(p, dir);
        break;
      case 'lamp':
        this.fx.sparks(p.x + dir * 4, GROUND_Y - 33, 16);
        this.fx.sfx?.play('zap', { x: p.x, vol: 0.5 });
        this.popups.word('clang', p.x, GROUND_Y - 40);
        break;
      case 'postbox':
      case 'mailbox':
        // the mail goes everywhere
        this.fx.letters(p.x, GROUND_Y - s.h + 3, 26, dir);
        this.popups.word('clang', p.x, GROUND_Y - s.h - 8);
        break;
      case 'trash':
        this.fx.debris(p.x, GROUND_Y - s.h, [P.monsterDark, P.sand, P.white, P.gray, P.orange], 18, 170, dir * 0.6);
        this.popups.word('clang', p.x, GROUND_Y - s.h - 8);
        break;
      case 'hydrant':
        this.fx.water(p.x, GROUND_Y - 4, T.gushMs);
        this.popups.word('gush', p.x, GROUND_Y - 30);
        break;
      default:
        this.popups.word('snap', p.x, GROUND_Y - s.h - 8);
    }
  }

  /** The pine keels over along the street and flattens whoever is under it. */
  private timber(p: Prop, dir: number) {
    this.popups.word('timber', p.x, GROUND_Y - 46);
    const log = this.scene.add.image(p.x, GROUND_Y + 1, 'clutter', frame('pine', false)).setOrigin(0.5, 1).setDepth(Depth.props + 0.5);
    p.log = log;
    this.scene.tweens.add({
      targets: log,
      angle: dir * 90,
      duration: T.timberTime * 1000,
      ease: 'Quad.easeIn',
      onComplete: () => {
        const a = Math.min(p.x, p.x + dir * T.timberLength);
        this.fx.dustWave(p.x + (dir * T.timberLength) / 2, GROUND_Y, T.timberLength, 10);
        this.fx.debris(p.x + dir * T.timberLength * 0.7, GROUND_Y - 6, CLUTTER_DEBRIS.pine, 8, 90, dir * 0.3);
        this.fx.sfx?.play('land', { x: p.x });
        this.cam.shake(0.25);
        for (const c of this.crowd.inRect(a, GROUND_Y - 12, T.timberLength, 14, false)) this.crowd.squish(c);
        for (const v of this.traffic.inRect(a, GROUND_Y - 14, T.timberLength, 16, ['drive', 'wreck'])) this.traffic.stomp(v, a, a + T.timberLength);
        // ...and knocks over whatever else it lands on
        this.hitRange(a + 8, a + T.timberLength, p.x);
      },
    });
  }

  // ------------------------------------------------------------ update

  update(dt: number) {
    // cars flying through the clutter
    for (const v of this.traffic.all) {
      if (v.mode !== 'thrown') continue;
      const b = v.bounds();
      this.hitRect(b.x, b.y, b.w, b.h, v.x - v.flightDir);
    }
    // wrecks fade away after a while (a big centerpiece's ruin stays); a damaged plant leaks
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      p.cool = Math.max(0, p.cool - dt);
      if (p.glow && !p.broken && p.kind === 'chemplant') {
        this.glowT += dt;
        p.glow.setAlpha(CT.glow.alpha + Math.sin(this.glowT * Math.PI * 2 / CT.glow.pulse) * CT.glow.flicker + p.stage * 0.05);
      }
      if (p.kind === 'chemplant' && !p.broken && p.stage > 0 && Math.random() < dt * CT.leaks * p.stage) {
        this.fx.goo(p.x + Phaser.Math.Between(-40, 50), GROUND_Y - Phaser.Math.Between(20, 70), 3, 40, 0, 0.3);
      }
      if (!p.broken || stagesOf(p.kind) > 1) continue;
      p.age += dt;
      if (p.age < T.life) continue;
      const a = 1 - (p.age - T.life) / 1.5;
      p.sprite.setAlpha(a);
      p.log?.setAlpha(a);
      if (a <= 0) {
        p.sprite.destroy();
        p.log?.destroy();
        this.props.splice(i, 1);
      }
    }
  }
}
