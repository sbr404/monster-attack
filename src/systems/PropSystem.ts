import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CENTERPIECE_DEBRIS, CENTERPIECE_SIZE, type CenterpieceKind } from '../assets/art/centerpiece';
import { CLUTTER_DEBRIS, type ClutterKind } from '../assets/art/clutter';
import { Depth, GROUND_Y, PropTuning as T, Score, World } from '../config/game';
import type { LevelDef } from '../config/levels';
import { Palette as P } from '../config/palette';
import type { CameraFx } from './CameraFx';
import type { CrowdSystem } from './CrowdSystem';
import type { DestructionSystem } from './destruction/DestructionSystem';
import type { GameEvents } from './GameEvents';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';
import type { TrafficSystem } from './TrafficSystem';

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
};

/** A piece of street clutter. */
/** Street clutter, or a level's centerpiece (a statue on the square, …). */
export type PropKind = ClutterKind | CenterpieceKind;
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
}

const sheet = (kind: PropKind) => (isCenter(kind) ? 'centerpiece' : 'clutter');
const frame = (kind: PropKind, broken: boolean) => Assets.frame(sheet(kind), `${kind}_${broken ? 1 : 0}`);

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

  private add(kind: PropKind, x: number) {
    const sprite = this.scene.add.image(x, GROUND_Y + 1, sheet(kind), frame(kind, false)).setOrigin(0.5, 1).setDepth(Depth.props);
    this.props.push({ kind, x, sprite, broken: false, age: 0 });
  }

  // ------------------------------------------------------------ getting hit

  /** Everything standing in [x0, x1] goes over, away from `from`. `delay` (ms by x) staggers a blast. */
  hitRange(x0: number, x1: number, from: number, delay?: (x: number) => number): number {
    let n = 0;
    for (const p of this.props) {
      if (p.broken) continue;
      const w = SIZE[p.kind].w / 2;
      if (p.x + w < x0 || p.x - w > x1) continue;
      n++;
      const dir = Math.sign(p.x - from) || 1;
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
      n++;
      this.knock(p, Math.sign(p.x - from) || 1);
    }
    return n;
  }

  /** Down it goes: wreck frame, debris, a word, a few points. */
  private knock(p: Prop, dir: number) {
    p.broken = true;
    p.age = 0;
    p.sprite.setFrame(frame(p.kind, true));
    const s = SIZE[p.kind];
    const midY = GROUND_Y - s.h / 2;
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
    // wrecks fade away after a while
    for (let i = this.props.length - 1; i >= 0; i--) {
      const p = this.props[i];
      if (!p.broken) continue;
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
