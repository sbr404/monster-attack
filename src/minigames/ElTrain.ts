import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { GroundMode } from '../systems/particles/ParticleSystem';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { EL_BENCHES, EL_BREAKS, EL_CLOTH_FRAMES, EL_GORE_FRAMES, EL_RAIL_POLE, EL_RAILS, EL_POV, EL_POV_GRIPS, EL_RIDER_CELL, EL_RIDER_COUNT, EL_SIDE, type ElBreak } from '../assets/art/eltrain';
import { Depth, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, Score } from '../config/game';
import { ElTrainTuning as T } from '../config/minigames';
import { Palette as P, hex } from '../config/palette';
import type { ElStation } from '../entities/ElStation';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame, miniFace } from './MiniGame';
import { reactionFace } from '../systems/Reactions';
import type { ReactionMood } from '../config/characters';

type Phase = 'reach' | 'car' | 'swap' | 'finale' | 'end';

/** A rider in a side car. */
interface Rider {
  s: Phaser.GameObjects.Image;
  /** Gore colours (a civilian variant) and a bob phase. */
  v: number;
  ph: number;
  /** Position along the floor (car px). */
  u: number;
  /** 0 behind the finger's path (back wall), 1 in its path, 2 in front of it (front wall). */
  lane: 0 | 1 | 2;
  /** Standing on someone's shoulders (drops when that one goes). */
  on: Rider | null;
  /** Height above where they stand (falling off shoulders) and fall speed. */
  h: number;
  vh: number;
  hp: number;
  squash: number;
  /** Rubbed along since the last smear (px). */
  smear: number;
  /** How far the finger has moved them (px): they pop at `popAfter`. */
  moved: number;
  /** Running back and forth in a panic (car px/s, signed) while the finger pulls back. */
  run?: number;
}

/** A scrap of someone's clothes stuck to the finger (hand-art px, where it sits). */
interface Scrap {
  img: Phaser.GameObjects.Image;
  x: number;
  y: number;
}

/** Colours of the scraps: shirts and trousers, plus the riders' coats. */
const SCRAP_COLORS = [...CIVILIAN_VARIANTS.flatMap((v) => [v.shirt, v.pants]), P.glassDark, P.gray, P.orange, P.monster];

/** A rider clinging on in the finale car (seen from inside), then tumbling into her mouth. */
interface Clinger {
  s: Phaser.GameObjects.Image;
  /** Where they hang on (relative to the view's centre) and how big they're drawn there. */
  gx: number;
  gy: number;
  scale: number;
  grip: number;
  falling: boolean;
  /** The tumble: progress 0..1, where it started (world), spin, and whether it's out of the car yet. */
  t: number;
  x0: number;
  y0: number;
  spin: number;
  inside: boolean;
}

/** Layout (view pixels): the side car's centre; the finale view's centre; the top of her face (2x) seen through the car's end. */
const SIDE_C = { x: 6 + EL_SIDE.w / 2, y: 110 };
const POV_C = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };
/** The set sits `ElTrainTuning.lift` px above the street; these are its world y's. */
const LIFT = T.lift;
const SIDE_Y = SIDE_C.y - LIFT;
const POV_Y = POV_C.y - LIFT;
/** Low enough that the face's bottom edge stays under the car floor, even shaken. */
const FACE_TOP = 86 - LIFT;
/** The hand sheet (121x67 frames, pointing right), drawn 3x: the finger's centre row. */
const HAND = { w: 121, h: 67, fingerY: 18.5, scale: 3 };
/** The finger's centre line in the car (car px), the fingertip's resting place outside, and how far in it goes. */
const FINGER_V = EL_SIDE.floor - 14;
const TIP_REST = EL_SIDE.right + 16;
/** The fingertip far enough out that the whole hand is off the right of the screen (between cars). */
const TIP_OUT = GAME_WIDTH - SIDE_C.x + EL_SIDE.w / 2 + 8;
const TIP_MIN = EL_SIDE.left + 4;
/** How much higher each lane stands (back riders a little up the floor), and a shoulder ride. */
const LANE_LIFT = [3, 1, 0];
const SHOULDERS = 10;
/** Rider art (`elRiders<n>`): shrink factor and figure height in the side cars. */
const SIDE_N = 4;
const SIDE_H = 31;
/** Depths: night, her face, the car, the finger, riders in front of it. */
const D = { black: Depth.monster + 12, portrait: Depth.monster + 11, sky: Depth.monster + 3, face: Depth.monster + 3.5, car: Depth.monster + 5, rig: Depth.monster + 8, front: Depth.monster + 8.5, maw: Depth.monster + 3.6 };

/** Where loose bits land in here: below the bottom of the picture, so they fall out of it. */
const OFF = GAME_HEIGHT + 60;

const randIn = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const POOL_KEY = 'elPool';

/**
 * El Train: the train stopped on the elevated track gets the finger. Two cars cut open from the
 * side, packed with about 60 riders in three layers: A pushes her (3x) finger in through the open
 * end (the crowd resists), D pulls it out, and the car tilts with the motion. The finger shoves the
 * riders in its path ahead, drags the ones beside it along and grinds them against the walls; anyone
 * it has moved far enough bursts in a fountain and lies flattened; the blood pools and sloshes with
 * the tilt. Between cars she crunches the car up and drops it. Then, across black, the last car
 * seen from inside, looking out of its torn-open end at her open mouth below: WASD shakes it until
 * the riders let go and tumble in. Eat them all before the clock runs out; the win implodes the
 * train car by car, brings the buildings behind down and drops the wreck on a crowd.
 */
export class ElTrain extends MiniGame {
  readonly title = 'END OF THE LINE!';
  readonly focus: CamFocus;
  private phase: Phase = 'reach';
  private phaseTime = 0;
  private vx: number;
  private timeLeft = T.time;
  private hint = false;
  private won = false;

  private set: Phaser.GameObjects.GameObject[] = [];
  private car: Phaser.GameObjects.Container | null = null;
  private rig: Phaser.GameObjects.Container | null = null;
  /** Riders between the finger and the camera ride along in this. */
  private front: Phaser.GameObjects.Container | null = null;
  private hand!: Phaser.GameObjects.Image;
  private pool: Phaser.GameObjects.Image | null = null;
  private poolTex: Phaser.Textures.CanvasTexture | null = null;
  private level = new Float32Array(Math.ceil((EL_SIDE.right - EL_SIDE.left) / 2));

  /** Which car (0, 1 = side cars, 2 = the finale). */
  private carNo = 0;
  private riders: Rider[] = [];
  private carTotal = 0;
  private carSquished = 0;
  private tilt = 0;
  private tiltVel = 0;
  /** The fingertip's left edge (car px) and its speed into the car (px/s); what it's pushing against. */
  private tipU: number = TIP_REST;
  private tipV = 0;
  /** Where the finger was last licked clean (car px): it gets bloody again going deeper than that. */
  private cleanAt = TIP_REST;
  /** The clean hand sliding back in for the next car (no steering, no clamp until it's there). */
  private handBack = false;
  /** Seconds the riders keep running about since the finger last pulled back. */
  private runT = 0;
  private scraps: Scrap[] = [];
  /** The finger's top / bottom pixel row per column of the hand art (scraps, drips, the lick), worked out once. */
  private topside: number[] | null = null;
  /** The lick (easter egg): seconds into it, and its tongue (body, tip). */
  private lickT = -1;
  private tongue: Phaser.GameObjects.Image[] = [];
  private lickStage = 0;
  private load = 0;
  private stains = 0;
  private patches = 0;
  /** This car's benches (behind the riders) and front railing (in front of them). */
  private benches: Phaser.GameObjects.Image[] = [];
  private rails: Phaser.GameObjects.Image[] = [];
  /** This car's fittings still in one piece (they break as the finger passes). */
  private fittings: ElBreak[] = [];

  // finale
  private endCar: Phaser.GameObjects.Container | null = null;
  private maw: Phaser.GameObjects.Image | null = null;
  private mouthX = GAME_WIDTH / 2;
  private mouthY = 150;
  private faceBox: Phaser.GameObjects.Container | null = null;
  private faceImg: Phaser.GameObjects.Image | null = null;
  private lipStains = 0;

  // her face in the corner, her running commentary, pop streaks
  /** The framed face in the HUD's lower left is up (registry `portrait`). */
  private portrait = false;
  /** The finger's lowest pixel row per column of the hand art (for the drips), worked out once. */
  private underside: number[] | null = null;
  /** How bloody the finger is in this car (0 clean, 1, 2). */
  private handBlood = 0;
  /** Scream bursts: when the last one went up. */
  private lastScream = -1;
  private portraitMouth = { x: 0, y: 0 };
  private lastLine = -99;
  private lastPop = -99;
  private streak = 0;
  private clingers: Clinger[] = [];
  private shake = { x: 0, y: 0, vx: 0, vy: 0 };
  private eaten = 0;
  private finaleTotal = 0;

  constructor(private station: ElStation) {
    super();
    this.vx = Math.round(station.x - GAME_WIDTH / 2);
    this.focus = { x: station.x, y: GAME_HEIGHT / 2, zoom: T.zoom, tilt: 0, lens: T.lens };
  }

  private wx(x: number) {
    return this.vx + x;
  }

  private add<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.set.push(o);
    return o;
  }

  // ------------------------------------------------------------------ set-up

  protected start() {
    const { monster, scene } = this.h;
    monster.faceToward(this.station.x);
    monster.scriptPose('reach', T.reach);
    News.breaking(scene.registry, 'eltrain-start');
  }

  /** The night behind the cars: sky, a far skyline, stars. */
  private backdrop() {
    const { scene } = this.h;
    this.add(scene.add.rectangle(this.wx(GAME_WIDTH / 2), GAME_HEIGHT / 2 - LIFT, GAME_WIDTH + 40, GAME_HEIGHT + 80, P.night).setDepth(D.sky));
    let x = -10;
    while (x < GAME_WIDTH + 10) {
      const w = 20 + Math.round(Math.random() * 30);
      const h = 30 + Math.round(Math.random() * 70);
      this.add(scene.add.rectangle(this.wx(x + w / 2), GAME_HEIGHT - LIFT - h / 2, w, h, Math.random() < 0.5 ? P.navy : P.slate).setDepth(D.sky + 0.05));
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.6) this.add(scene.add.rectangle(this.wx(Math.round(x + 4 + Math.random() * (w - 8))), Math.round(GAME_HEIGHT - LIFT - h + 6 + Math.random() * (h - 12)), 2, 2, P.yellow).setDepth(D.sky + 0.06));
      }
      x += w + 2;
    }
    for (let i = 0; i < 30; i++) {
      this.add(scene.add.rectangle(this.wx(Math.round(Math.random() * GAME_WIDTH)), Math.round(Math.random() * 110) - LIFT, 1, 1, Math.random() < 0.5 ? P.white : P.yellow).setDepth(D.sky + 0.02));
    }
  }

  /** Her hand from the side (her set in `side.png`; clean, a little or very bloody), mirrored to point left. */
  private handTexture(blood = 0): string {
    const { scene, monster } = this.h;
    const tone = monster.def.sideHand ?? (monster.def.skin === 'dark' ? 1 : 0);
    const key = `elHand${tone}_${blood}`;
    if (scene.textures.exists(key)) return key;
    const tex = scene.textures.createCanvas(key, HAND.w, HAND.h)!;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(HAND.w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(scene.textures.get('sideHand').getSourceImage() as CanvasImageSource, (tone * 3 + blood) * HAND.w, 0, HAND.w, HAND.h, 0, 0, HAND.w, HAND.h);
    tex.refresh();
    return key;
  }

  /** Car px → container-local. */
  private lu(u: number) {
    return u - EL_SIDE.w / 2;
  }

  private lv(v: number) {
    return v - EL_SIDE.h / 2;
  }

  /** A side car rolls in from the left, crammed with riders. */
  private buildCar() {
    const { scene } = this.h;
    // a clean finger for each car (she wipes it on the next one)
    this.handBlood = 0;
    this.cleanAt = TIP_REST;
    this.clearScraps();
    if (this.hand) this.hand.setTexture(this.handTexture(0));
    // in from the left: the finger waits on the right
    const x0 = this.wx(-EL_SIDE.w / 2 - 40);
    const car = this.add(scene.add.container(x0, SIDE_Y).setDepth(D.car));
    this.car = car;
    this.front?.destroy();
    this.front = this.add(scene.add.container(x0, SIDE_Y).setDepth(D.front));
    car.add(scene.add.image(-EL_SIDE.w / 2, -EL_SIDE.h / 2, 'elSide', Assets.frame('elSide', 'main')).setOrigin(0));
    const piece = (p: { x: number; y: number }, name: string) =>
      scene.add.image(this.lu(p.x), this.lv(p.y), 'elSide', Assets.frame('elSide', name)).setOrigin(0);
    this.benches = EL_BENCHES.map((b) => piece(b, 'bench'));
    car.add(this.benches);
    this.rails = EL_RAILS.map((r) => piece(r, 'rail'));
    // the blood pool on the floor (drawn in front of their feet)
    if (!scene.textures.exists(POOL_KEY)) scene.textures.createCanvas(POOL_KEY, this.level.length * 2, 12);
    this.poolTex = scene.textures.get(POOL_KEY) as Phaser.Textures.CanvasTexture;
    this.level.fill(0);
    this.pool = scene.add.image(this.lu(EL_SIDE.left), this.lv(EL_SIDE.floor - 11), POOL_KEY).setOrigin(0);
    this.drawPool();
    const n = Math.round(randIn(T.riders));
    const top = Math.round(n * T.stacked);
    const floor: Rider[] = [];
    const rs: Rider[] = [];
    for (let i = 0; i < n; i++) {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      const k = Math.random();
      let lane: 0 | 1 | 2 = k < T.lanes[0] ? 0 : k < T.lanes[0] + T.lanes[1] ? 1 : 2;
      let u = EL_SIDE.left + 7 + Math.random() * (EL_SIDE.right - EL_SIDE.left - 22);
      let on: Rider | null = null;
      if (i >= n - top && floor.length) {
        on = floor[(Math.random() * floor.length) | 0];
        lane = on.lane;
        u = on.u + (Math.random() * 6 - 3);
      }
      const s = scene.add.image(0, 0, `elRiders${SIDE_N}`, (Math.random() * EL_RIDER_COUNT) | 0).setOrigin(0.5, 1);
      s.setFlipX(Math.random() < 0.5);
      const r: Rider = { s, v, ph: Math.random() * 7, u, lane, on, h: 0, vh: 0, hp: T.hp, squash: 0, smear: 0, moved: 0 };
      rs.push(r);
      if (!on) floor.push(r);
    }
    // back to front: the back wall's riders, the finger's path, then (in front of the finger) the front wall's
    rs.sort((a, b) => a.lane - b.lane || (a.on ? 1 : 0) - (b.on ? 1 : 0));
    for (const r of rs) (r.lane === 2 ? this.front : car).add(r.s);
    this.front.add(this.rails);
    this.riders = rs;
    car.add(this.pool);
    this.carTotal = n;
    this.carSquished = 0;
    this.stains = 0;
    this.patches = 0;
    this.fittings = [...EL_BREAKS];
    this.tilt = 0;
    this.tiltVel = 0;
    this.placeRiders();
    scene.tweens.add({ targets: [car, this.front], x: this.wx(SIDE_C.x), duration: T.roll * 1000, ease: 'Quad.Out' });
    this.h.sfx.play('rumble', { x: car.x, vol: 0.6 });
  }

  /** The hand and finger, one piece, 3x: rides the car's tilt, in from its open right end. */
  private buildRig() {
    const { scene } = this.h;
    const rig = this.add(scene.add.container(this.wx(SIDE_C.x), SIDE_Y).setDepth(D.rig));
    this.rig = rig;
    // all three blood stages made (and the finger measured) up front: no hitch the first time it goes in
    this.handTexture(1);
    this.handTexture(2);
    this.hand = scene.add.image(0, 0, this.handTexture()).setOrigin(0).setScale(HAND.scale);
    rig.add(this.hand);
    this.measureFinger();
    this.tipU = TIP_REST + 40;
    this.tipV = 0;
    this.placeFinger();
  }

  private placeFinger() {
    // the deeper the finger has been into this car, the bloodier it gets (a third in, two thirds in)
    const k = (this.cleanAt - this.tipU) / (TIP_REST - TIP_MIN);
    const stage = k > T.bloodAt[1] ? 2 : k > T.bloodAt[0] ? 1 : 0;
    if (stage > this.handBlood && this.phase === 'car') {
      this.handBlood = stage;
      this.hand.setTexture(this.handTexture(stage));
    }
    this.hand.setPosition(Math.round(this.lu(this.tipU)), Math.round(this.lv(FINGER_V) - HAND.fingerY * HAND.scale) - 5);
    for (const sc of this.scraps) sc.img.setPosition(this.hand.x + sc.x * HAND.scale, this.hand.y + sc.y * HAND.scale);
  }

  /** Bits of someone's clothes stick to the finger (on its top or underside, near the tip). */
  private addScraps() {
    if (!this.rig) return;
    this.measureFinger();
    for (let i = 0; i < T.scraps && this.scraps.length < T.maxScraps; i++) {
      const x = Phaser.Math.Between(1, 34);
      const top = this.topside![x];
      const bot = this.underside![x];
      if (top < 0) continue;
      const y = Math.random() < 0.5 ? top + Math.random() * 1.5 : bot - Math.random() * 1.5;
      const c = SCRAP_COLORS[(Math.random() * SCRAP_COLORS.length) | 0];
      // a torn bit of cloth (`scraps.png`, white / grey shading), tinted to their clothes; now and then a gory bit as drawn
      const gore = Math.random() < T.goreScraps;
      const pick = <F extends readonly string[]>(fs: F) => fs[(Math.random() * fs.length) | 0];
      const img = this.h.scene.add
        .image(0, 0, 'elScraps', Assets.frame('elScraps', gore ? pick(EL_GORE_FRAMES) : pick(EL_CLOTH_FRAMES)))
        .setOrigin(0.5)
        .setFlipX(Math.random() < 0.5)
        .setAngle(Phaser.Math.Between(-30, 30));
      if (!gore) img.setTint(c);
      this.rig.add(img);
      this.scraps.push({ img, x, y });
    }
    this.placeFinger();
  }

  private clearScraps() {
    for (const sc of this.scraps) sc.img.destroy();
    this.scraps = [];
  }

  // ------------------------------------------------------------------ the lick (easter egg)

  /** E with a bloody finger: her tongue comes in from the right and slowly slides over it, licking it clean. */
  private startLick() {
    if (!this.rig || this.lickT >= 0 || (this.handBlood === 0 && !this.scraps.length)) return;
    const { scene } = this.h;
    this.measureFinger();
    this.lickT = 0;
    this.lickStage = this.handBlood;
    // Lunch Break's wiggling tongue tip, hanging down onto the finger
    this.tongue = [scene.add.image(0, 0, 'office', Assets.frame('office', 'tongue0')).setOrigin(0.5, 1).setScale(HAND.scale)];
    this.rig.add(this.tongue);
    this.buildPortrait('happy');
    this.h.sfx.play('splat', { x: this.rig.x, rate: 0.6, vol: 0.5 });
  }

  private updateLick(dt: number) {
    if (this.lickT < 0) return;
    if (!this.rig || this.phase !== 'car') {
      // cut off (the car's done): no tongue left hanging about
      for (const t of this.tongue) t.destroy();
      this.tongue = [];
      this.lickT = -1;
      return;
    }
    this.lickT += dt;
    const k = this.lickT / T.lickTime;
    // out along the finger to the tip and back: the tip's column in the hand art
    const far = 2;
    const near = 46;
    const there = k < 0.5 ? k * 2 : 2 - k * 2;
    const ease = there * there * (3 - 2 * there);
    const u = Math.round(near + (far - near) * ease);
    const top = this.topside![Math.max(0, Math.min(this.topside!.length - 1, u))];
    const tx = this.hand.x + u * HAND.scale;
    const ty = this.hand.y + (Math.max(0, top) + 1) * HAND.scale;
    const [tip] = this.tongue;
    const wiggle = Math.floor(this.lickT / 0.12) % 2;
    tip.setFrame(Assets.frame('office', wiggle ? 'tongue1' : 'tongue0')).setPosition(Math.round(tx), Math.round(ty + 2 * HAND.scale + T.lickDrop));
    // what it passes comes off
    for (const sc of [...this.scraps]) {
      if (sc.x < u) continue;
      sc.img.destroy();
      this.scraps.splice(this.scraps.indexOf(sc), 1);
    }
    if (k < 0.5) {
      const stage = u < 24 ? 0 : u < 36 ? Math.min(1, this.lickStage) : this.lickStage;
      if (stage < this.handBlood) {
        this.handBlood = stage;
        this.hand.setTexture(this.handTexture(stage));
      }
      if (Math.random() < dt * 8) {
        const w = this.rig!.getWorldTransformMatrix().transformPoint(tx, ty);
        this.h.popups.word('glug', w.x, w.y - 20);
      }
    }
    if (k >= 1) {
      // licked clean: it only gets bloody again going deeper than here
      for (const t of this.tongue) t.destroy();
      this.tongue = [];
      this.lickT = -1;
      this.handBlood = 0;
      this.hand.setTexture(this.handTexture(0));
      this.clearScraps();
      this.cleanAt = this.tipU;
      this.lickLine();
    }
  }

  /** The finger's outline in the hand art: its top and bottom row per column, out from the centre line. */
  private measureFinger() {
    if (this.underside) return;
    // one read of the whole hand picture (per-pixel lookups would hitch)
    const tex = this.h.scene.textures.get(this.hand.texture.key) as Phaser.Textures.CanvasTexture;
    const data = tex.getContext().getImageData(0, 0, HAND.w, HAND.h).data;
    const solid = (x: number, y: number) => data[(y * HAND.w + x) * 4 + 3] > 0;
    this.underside = [];
    this.topside = [];
    for (let x = 0; x <= HAND.w / 2; x++) {
      let lo = Math.round(HAND.fingerY);
      let hi = lo;
      if (!solid(x, lo)) lo = hi = -1;
      else {
        while (lo < HAND.h - 1 && solid(x, lo + 1)) lo++;
        while (hi > 0 && solid(x, hi - 1)) hi--;
      }
      this.underside.push(lo);
      this.topside.push(hi);
    }
  }

  /** A bloody finger drips: gore falls off its underside (more the bloodier it is) onto the car floor below. */
  private dripFinger(dt: number) {
    if (!this.rig?.visible || this.handBlood === 0) return;
    if (Math.random() > dt * T.drip[this.handBlood - 1]) return;
    // somewhere along the finger's underside (read from the hand art), from the tip back towards the knuckles
    this.measureFinger();
    const u = Phaser.Math.Between(2, T.dripLength);
    if (this.underside![u] < 0) return;
    const p = this.rig.getWorldTransformMatrix().transformPoint(this.hand.x + u * HAND.scale, this.hand.y + (this.underside![u] + 1) * HAND.scale);
    this.h.fx.blood(p.x, p.y, Phaser.Math.Between(2, 4), 14, 0, 0.1);
  }

  // ------------------------------------------------------------------ loop

  protected update(dt: number) {
    this.phaseTime += dt;
    if (this.phase === 'car' || this.phase === 'swap' || this.phase === 'finale') {
      if (!this.sandbox) this.timeLeft -= dt;
      this.drawClock();
      if (this.hint && this.phaseTime > T.hintTime) {
        this.showHint(null);
        this.hint = false;
      }
      if (this.timeLeft <= 0) return this.lose();
    }
    if (this.phase === 'car') {
      this.dripFinger(dt);
      if (this.h.input.pressed('eat') && this.phaseTime > T.roll) this.startLick();
    }
    this.updateLick(dt);
    switch (this.phase) {
      case 'reach':
        if (this.phaseTime > T.reach) {
          this.h.monster.setVisible(false);
          this.backdrop();
          // up above the street, out of its noise: the camera cuts straight there
          this.focus.y = GAME_HEIGHT / 2 - LIFT;
          this.h.cam.focus(this.focus);
          this.h.cam.snap();
          this.buildCar();
          this.buildRig();
          this.buildPortrait();
          this.hookParticles();
          this.go('car');
          this.showHint('A: FINGER IN   D: FINGER OUT');
          this.hint = true;
        }
        break;
      case 'car':
        this.updateCar(dt, this.phaseTime > T.roll);
        break;
      case 'swap':
        this.updateCar(dt, false);
        break;
      case 'finale':
        this.updateFinale(dt);
        break;
      case 'end':
        if (this.phaseTime > (this.won ? T.outroWin : T.outro)) this.done = true;
        break;
    }
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
  }

  private drawClock() {
    const s = Math.max(0, Math.ceil(this.timeLeft));
    const left = this.phase === 'finale' ? this.finaleTotal - this.eaten : this.riders.length;
    const tally = `CAR ${this.carNo + 1}/3  LEFT ${left}`;
    this.showClock(this.sandbox ? tally : `${tally}   ${s}`, !this.sandbox && s <= 10);
  }

  // ------------------------------------------------------------------ side cars

  private updateCar(dt: number, live: boolean) {
    const { input } = this.h;
    const car = this.car;
    if (!car || !this.rig) return;
    // the finger: A pushes it in (slower the more it's pushing), D pulls it out
    const dir = live && this.lickT < 0 && !this.handBack ? (input.down('left') ? 1 : 0) - (input.down('right') ? 1 : 0) : 0;
    if (dir < 0) this.runT = T.runFor;
    else this.runT = Math.max(0, this.runT - dt);
    const want = dir > 0 ? T.speed / (1 + T.resist * this.load) : dir < 0 ? -T.outSpeed : 0;
    this.tipV += (want - this.tipV) * Math.min(1, dt * 12);
    // the car rocks with it: counterclockwise going in, clockwise coming out
    const target = -this.tipV * T.tiltPerSpeed;
    this.tiltVel += ((target - this.tilt) * T.tiltStiff - this.tiltVel * T.tiltDamp) * dt;
    this.tilt += this.tiltVel * dt;
    car.rotation = this.tilt;
    this.front?.setPosition(car.x, car.y).setRotation(this.tilt);
    // the hand stays where the cars stop (it doesn't follow one rolling in or dropping away)
    this.rig.setPosition(this.wx(SIDE_C.x), SIDE_Y).setRotation(this.tilt);
    const was = this.tipU;
    if (this.phase === 'car' && !this.handBack) this.tipU = Phaser.Math.Clamp(this.tipU - this.tipV * dt, TIP_MIN, TIP_REST);
    this.moveRiders(dt, this.tipU - was, dir > 0);
    this.breakFittings();
    this.placeFinger();
    this.flowPool(dt);
    this.drawPool();
    if (live && this.carDone()) this.nextCar();
  }

  /**
   * The riders: the ones in the finger's path get shoved ahead of the tip (and now and then slip
   * aside); the ones it slides past are pinned to a wall and dragged along, rubbed raw; a pile
   * pushed into the far wall gets squeezed. `du` is how far the tip moved (negative = in).
   */
  private moveRiders(dt: number, du: number, pushing: boolean) {
    const rs = this.riders;
    const uL = EL_SIDE.left + 5;
    const slide = T.slide * Math.sin(this.tilt) * dt;
    let load = 0;
    // shoulders: anyone whose ride burst drops down
    for (const r of rs) {
      if (r.on && !rs.includes(r.on)) {
        r.on = null;
        r.h = SHOULDERS;
        r.vh = 0;
      }
      if (r.h > 0 || r.vh !== 0) {
        r.vh -= T.gravity * dt;
        r.h = Math.max(0, r.h + r.vh * dt);
        if (r.h === 0) r.vh = 0;
      }
    }
    // pinned to the walls alongside the finger: dragged and rubbed
    for (const r of rs) {
      if (r.lane === 1 || r.on) continue;
      if (r.u > this.tipU - 4) {
        load += T.rubLoad;
        const was = r.u;
        r.u = Math.max(uL, r.u + (du < 0 ? du * T.drag : du * T.dragOut));
        r.moved += Math.abs(r.u - was);
        // against the far wall they can't give way: the finger grinds them
        const rub = Math.abs(du - (r.u - was)) + (pushing && r.u <= uL + 2 ? T.grind * dt : 0);
        r.hp -= rub * T.rub;
        r.squash = Math.min(1, r.squash + rub * 0.05);
        r.smear += rub;
        if (r.smear > 3) {
          r.smear = 0;
          this.smearAt(r.u + (Math.random() * 6 - 3), EL_SIDE.floor - 6 - Math.random() * 16);
        }
      } else {
        r.u = Phaser.Math.Clamp(r.u + slide + this.runStep(r, dt, uL, Math.min(EL_SIDE.right - 8, this.tipU - 6)), uL, EL_SIDE.right - 8);
        r.squash = Math.max(0, r.squash - dt);
      }
    }
    // the finger's path: shoved ahead of the tip, piling up against the far wall
    const path = rs.filter((r) => r.lane === 1 && !r.on && r.h === 0).sort((a, b) => a.u - b.u);
    for (const r of path) r.u = Phaser.Math.Clamp(r.u + slide + this.runStep(r, dt, uL, this.tipU - 6), uL, EL_SIDE.right - 8);
    const n = path.length;
    let shoved = 0;
    for (let i = n - 1; i >= 0; i--) {
      const cap = i === n - 1 ? this.tipU - 5 : path[i + 1].u - T.space;
      if (path[i].u > cap) {
        path[i].moved += path[i].u - cap;
        path[i].u = cap;
        shoved++;
      } else break;
    }
    load += shoved;
    if (shoved && n && path[0].u < uL) {
      // the pile doesn't fit: squeeze it (worst at the fingertip), and it holds the finger back
      const k = n - shoved;
      const spaceFor = (this.tipU - 5 - uL) / Math.max(1, shoved - 1);
      let space = shoved > 1 ? spaceFor : 0;
      if (space < T.squeezed) {
        this.tipU = uL + 5 + (shoved - 1) * T.squeezed;
        space = T.squeezed;
      }
      const squash = Phaser.Math.Clamp(1 - space / T.space, 0.3, 1);
      for (let i = k; i < n; i++) {
        const w = Math.pow(T.falloff, n - 1 - i);
        const r = path[i];
        r.u = uL + (i - k) * space;
        r.squash = squash * (0.4 + 0.6 * w);
        if (du < 0) r.hp -= w * T.crush * squash * dt * 2;
        r.hp -= w * T.crush * squash * dt * 0.3;
      }
      if (du < 0 && Math.random() < dt * 3) {
        const p = this.world(path[n - 1].u, EL_SIDE.floor - 28);
        this.h.popups.squeal(Math.random() < 0.5 ? 'SQUEEZE!' : 'EEK!', p.x, p.y);
      }
    } else {
      for (const r of path) r.squash = Math.max(0, r.squash - dt * 2);
    }
    // shoved riders now and then slip aside, to a wall, and the finger slides past them
    for (let i = n - shoved; i < n; i++) {
      if (du < 0 && Math.random() < T.slip * dt) this.toLane(path[i], Math.random() < 0.55 ? 0 : 2);
    }
    this.load = load;
    for (const r of [...rs]) if (r.hp <= 0 || r.moved >= T.popAfter) this.burst(r);
    this.placeRiders();
  }

  /** While the finger pulls back, the riders run back and forth in a panic: how far this one moves this frame. */
  private runStep(r: Rider, dt: number, lo: number, hi: number): number {
    if (this.runT <= 0 || r.squash > 0.3) {
      r.run = 0;
      return 0;
    }
    if (!r.run || Math.random() < dt * T.runTurn) r.run = (Math.random() < 0.5 ? -1 : 1) * T.runSpeed * (0.7 + Math.random() * 0.6);
    // turn at the walls (and at the fingertip)
    if (r.u <= lo + 1) r.run = Math.abs(r.run);
    if (r.u >= hi - 1) r.run = -Math.abs(r.run);
    r.s.setFlipX(r.run < 0);
    return r.run * dt;
  }

  private toLane(r: Rider, lane: 0 | 2) {
    r.lane = lane;
    const from = r.s.parentContainer;
    from?.remove(r.s);
    if (lane === 2) this.front?.addAt(r.s, this.front.getIndex(this.rails[0]));
    else this.car?.addAt(r.s, this.under());
  }

  private placeRiders() {
    const t = this.time;
    for (const r of this.riders) {
      let base = r.on ? EL_SIDE.floor - LANE_LIFT[r.lane] - SHOULDERS : EL_SIDE.floor - LANE_LIFT[r.lane];
      // heads stay below the front railing's top edge (shoulder riders hunch down)
      base = Math.max(base, EL_RAILS[0].y + 1 + Math.ceil(r.s.displayHeight));
      const jig = r.squash > 0.2 ? Math.round(Math.sin(t * 60 + r.u) * r.squash) : 0;
      // panicking: a nervous hop
      const bob = Math.sin(t * 13 + r.ph) > 0.4 ? 1 : 0;
      const u = r.on ? r.on.u + (r.u - r.on.u) * 0.2 : r.u;
      r.s
        .setPosition(Math.round(this.lu(u)) + jig, Math.round(this.lv(base - r.h)) - bob)
        .setScale(1 - r.squash * 0.4, 1 - r.squash * 0.15);
    }
  }

  /** The finger (and the knuckles behind it) wrecks what it passes: windows burst, poles snap, seats split. */
  private breakFittings() {
    if (this.phase !== 'car') return;
    for (const f of [...this.fittings]) {
      if (this.tipU > f.x + f.w / 2) continue;
      this.fittings.splice(this.fittings.indexOf(f), 1);
      this.wreck(f, 1);
    }
  }

  /** One fitting comes apart: bits fly out of the car, and a patch shows what's left. */
  private wreck(f: ElBreak, power: number) {
    const { fx, cam } = this.h;
    const p = this.world(f.x + f.w / 2, f.y + f.h / 2);
    const out = Math.random() < 0.5 ? -1 : 1;
    if (f.kind === 'window') {
      fx.glass(p.x, p.y, Math.round(T.shards * power), out);
      fx.glass(p.x, p.y, Math.round(T.shards * power * 0.5), -out);
    } else if (f.kind === 'pole') {
      fx.debris(p.x, p.y, [P.white, P.silver, P.gray], Math.round(T.scrap * power), 170 * power, out);
      fx.sparks(p.x, p.y, 8);
    } else {
      fx.debris(p.x, p.y, [P.glassDark, P.glass, P.gray, P.ink], Math.round(T.scrap * power), 150 * power, out);
    }
    this.patch(f);
    cam.shake(0.15 * power);
  }

  /** The broken fitting's sprite over the car's art, above the stains, behind the riders. */
  private patch(f: ElBreak) {
    const img = this.h.scene.add.image(Math.round(this.lu(f.x)), Math.round(this.lv(f.y)), 'elBreaks', Assets.frame('elBreaks', f.kind)).setOrigin(0);
    if (f.kind === 'pole') {
      // the railing is in front of the riders: crop its pole off, the stump goes there too
      const rail = this.rails[f.at ?? 0];
      rail?.setCrop(0, 0, EL_RAIL_POLE, rail.height);
      this.front?.add(img);
      return;
    }
    if (f.kind === 'seat') this.benches[f.at ?? 0]?.setVisible(false);
    this.car?.addAt(img, this.under());
    this.patches++;
  }

  /** Index in the car just above its art, benches, stains and broken fittings (where back-lane riders go). */
  private under() {
    return 1 + this.benches.length + this.stains + this.patches;
  }

  /** A streak of blood on the wall where someone got rubbed along. */
  private smearAt(u: number, v: number) {
    const p = this.world(u, v);
    this.stain(p.x, p.y, Math.random() < 0.6 ? P.blood : P.bloodDark, true);
  }

  /** Car px → world. */
  private world(u: number, v: number) {
    const car = this.car!;
    const lx = this.lu(u);
    const ly = this.lv(v);
    const c = Math.cos(car.rotation);
    const s = Math.sin(car.rotation);
    return { x: car.x + lx * c - ly * s, y: car.y + lx * s + ly * c };
  }

  /** World → car px. */
  private local(x: number, y: number) {
    const car = this.car!;
    const dx = x - car.x;
    const dy = y - car.y;
    const c = Math.cos(car.rotation);
    const s = Math.sin(car.rotation);
    return { u: dx * c + dy * s + EL_SIDE.w / 2, v: -dx * s + dy * c + EL_SIDE.h / 2 };
  }

  /** Popped: a fountain of gore, and a flattened body left where they were. */
  private burst(r: Rider) {
    const { scene, fx, popups, events, cam, hitStop } = this.h;
    const p = this.world(r.u, EL_SIDE.floor - LANE_LIFT[r.lane] - SIDE_H / 2 - (r.on ? SHOULDERS : 0));
    // the gore sprays up and to the right (out of the car's open end, past the finger)
    const d = T.fountainDir;
    fx.blood(p.x, p.y, 70, 240, d * 0.6, 1.6);
    fx.bloodFountain(p.x, p.y, T.fountain, d);
    fx.gibs(p.x, p.y, (Math.random() * 5) | 0, d * 0.5, 170);
    fx.gibs(p.x, p.y, (Math.random() * 5) | 0, d, 170);
    // a comic scream (not too many at once)
    if (this.time - this.lastScream > T.screamGap) {
      this.lastScream = this.time;
      popups.scream(p.x + (Math.random() - 0.5) * 30, p.y - 46 - Math.random() * 14);
    } else popups.word('squish', p.x, p.y - 22);
    events.emitT('kill', 1, false);
    events.emitT('score', Score.squish * 2, p.x, p.y - 12);
    if (this.phase === 'car') this.popStreak();
    else cam.shake(0.35), hitStop.trigger(2);
    const c = Math.floor((r.u - EL_SIDE.left) / 2);
    for (let i = -3; i <= 3; i++) {
      const k = c + i;
      if (k >= 0 && k < this.level.length) this.level[k] = Math.min(T.poolMax, this.level[k] + T.burstPool / 7);
    }
    // what's left: flat on the floor where they stood
    const flat = scene.add
      .image(Math.round(this.lu(r.u)), Math.round(this.lv(EL_SIDE.floor - LANE_LIFT[r.lane])), r.s.texture.key, r.s.frame.name)
      .setOrigin(0.5, 1)
      .setScale(1.4, 0.16)
      .setFlipX(r.s.flipX)
      .setTint(P.bloodLight);
    const box = r.s.parentContainer;
    box?.addAt(flat, Math.max(1, box.getIndex(r.s)));
    r.s.destroy();
    this.riders.splice(this.riders.indexOf(r), 1);
    this.carSquished++;
    if (this.phase === 'car' && r.u > this.tipU - 30) this.addScraps();
  }

  private carDone(): boolean {
    if (!this.riders.length) return true;
    return this.tipU <= TIP_MIN + 3 && this.carSquished >= Math.ceil(this.carTotal * T.clearShare);
  }

  /** Her face in a comic frame in the HUD's lower left (the side cars), where her commentary comes from. */
  private buildPortrait(mood: ReactionMood = 'gloat') {
    const { scene, monster } = this.h;
    const key = reactionFace(scene.textures, monster.def, mood);
    if (!key) return;
    this.portrait = true;
    this.h.scene.registry.set('portrait', { key, mood });
    // the bubble's tail points at the panel's upper right (view px, as the panel sits on the HUD)
    this.portraitMouth = { x: this.wx(T.portraitMouth.x), y: T.portraitMouth.y - LIFT };
  }

  private dropPortrait() {
    if (!this.portrait) return;
    this.portrait = false;
    this.h.scene.registry.set('portrait', null);
  }

  /** A line of her commentary (`[id.train]`, now and then a laugh), out of the corner portrait or her mouth in the finale. */
  private comment(force = false) {
    const { monster, popups } = this.h;
    if (!force && this.time - this.lastLine < T.lineGap) return;
    this.lastLine = this.time;
    const pool = Math.random() < 0.3 ? monster.def.lines.laugh : monster.def.lines.train;
    const msg = pool[(Math.random() * pool.length) | 0];
    const at = this.phase === 'finale' || this.endCar ? { x: this.mouthX + 30, y: this.mouthY - 50 } : this.portrait ? this.portraitMouth : null;
    if (at) popups.say(msg, () => ({ ...at, dir: 1 }), 1500);
    else monster.sayText(msg, 1500);
  }

  /** Pops close together build a streak: more shake and colour split, a shout at each tier, her comment. */
  private popStreak() {
    this.streak = this.time - this.lastPop < T.streakGap ? this.streak + 1 : 1;
    this.lastPop = this.time;
    this.juice(0.35 + Math.min(this.streak, 12) * 0.07);
    const tier = T.streakTiers.indexOf(this.streak);
    if (tier >= 0) {
      this.banner(T.streakWords[tier], 0.4 + tier * 0.2);
      this.buildPortrait(Math.random() < 0.5 ? 'gloat' : 'happy');
      this.comment();
    } else if (Math.random() < T.lineChance) this.comment();
  }

  /**
   * This car's done: the stragglers pop, the finger pulls out, she crunches the car up in a few
   * squeezes and drops it; the next car rolls in from the left (or, after the second, a cut to black
   * and the finale).
   */
  private nextCar() {
    const { scene, sfx } = this.h;
    this.go('swap');
    for (const r of [...this.riders]) this.burst(r);
    for (const f of this.fittings) this.wreck(f, 0.6);
    this.fittings = [];
    const car = this.car!;
    const front = this.front!;
    this.blast(1);
    this.banner(this.carNo === 0 ? 'NEXT CAR!' : 'LAST CAR!', 0.6);
    this.comment(true);
    // the whole hand pulls out of the picture (she licks it clean off-screen before the next car)
    scene.tweens.add({ targets: this, tipU: TIP_OUT, duration: 450, ease: 'Quad.In', onUpdate: () => this.placeFinger() });
    this.tipV = 0;
    // the crunch: the car swaps to the crushed art (`crushed.png`: crushed0, then crushed1), jolting each squeeze
    const base = car.getAt(0) as Phaser.GameObjects.Image;
    let crushed: Phaser.GameObjects.Image | null = null;
    scene.time.delayedCall(350, () => {
      if (this.phase !== 'swap') return;
      base.setVisible(false);
      // the railing, broken poles and the blood pool go with the old art
      front.setVisible(false);
      this.pool?.setVisible(false);
      // on top of everything in the car (the stains can't follow the crumple)
      crushed = scene.add.image(this.lu(0), this.lv(0), 'elCrushed', Assets.frame('elCrushed', 'crushed0')).setOrigin(0);
      car.add(crushed);
    });
    for (let k = 1; k <= T.crunches; k++) {
      scene.time.delayedCall(350 + k * T.crunchGap * 1000, () => {
        if (this.phase !== 'swap') return;
        if (k >= T.crunches - 1) crushed?.setFrame(Assets.frame('elCrushed', 'crushed1'));
        car.setScale(1.06, 0.9);
        front.setScale(car.scaleX, car.scaleY);
        scene.tweens.add({ targets: [car, front], scaleX: 1, scaleY: 1, duration: 120, ease: 'Quad.Out' });
        this.blast(0.6);
        this.h.fx.bloodFountain(car.x + (Math.random() - 0.5) * 60 * (1 - (k / T.crunches) * (1 - T.crunchTo)), car.y - 10, 500);
        sfx.play('crunch', { x: car.x });
        this.juice(0.5 + k * 0.15);
      });
    }
    /* the old crunch (procedural): the car's art in slices, folded up a little more each squeeze
    const slices: Phaser.GameObjects.Image[] = [];
    const sw = EL_SIDE.w / T.slices;
    scene.time.delayedCall(350, () => {
      if (this.phase !== 'swap') return;
      base.setVisible(false);
      for (const img of [...this.benches, ...this.rails]) img.setVisible(false);
      for (let i = 0; i < T.slices; i++) {
        const img = scene.add
          .image(this.lu((i + 0.5) * sw), this.lv(EL_SIDE.h / 2), 'elSide', Assets.frame('elSide', 'main'))
          .setOrigin(((i + 0.5) * sw) / EL_SIDE.w, 0.5)
          .setCrop(i * sw, 0, sw, EL_SIDE.h);
        // blood-soaked: on top of everything in the car (the stains can't follow the folds)
        if (i % 3 !== 1) img.setTint(i % 2 ? P.bloodLight : P.pink);
        car.add(img);
        slices.push(img);
      }
    });
    for (let k = 1; k <= T.crunches; k++) {
      scene.time.delayedCall(350 + k * T.crunchGap * 1000, () => {
        if (this.phase !== 'swap') return;
        const squeeze = 1 - (k / T.crunches) * (1 - T.crunchTo);
        car.setScale(squeeze, 1 - (k / T.crunches) * 0.35);
        front.setScale(car.scaleX, car.scaleY);
        slices.forEach((img, i) => {
          img.setRotation((i % 2 ? 1 : -1) * 0.12 * k + (Math.random() - 0.5) * 0.1).setY(this.lv(EL_SIDE.h / 2) + ((i % 2 ? 1 : -1) * k * 3 + (Math.random() - 0.5) * 4));
        });
        this.blast(0.6);
        this.h.fx.bloodFountain(car.x + (Math.random() - 0.5) * 60 * squeeze, car.y - 10, 500);
        sfx.play('crunch', { x: car.x });
        this.juice(0.5 + k * 0.15);
      });
    }
    */
    const dropAt = 350 + (T.crunches + 1) * T.crunchGap * 1000;
    scene.time.delayedCall(dropAt, () => {
      if (this.phase !== 'swap') return;
      const last = this.carNo === 1;
      scene.tweens.add({
        targets: [car, front],
        y: GAME_HEIGHT + 120 - LIFT,
        rotation: 0.7,
        duration: 650,
        ease: 'Quad.In',
        onComplete: () => {
          if (this.phase !== 'swap') return;
          car.destroy();
          front.destroy();
          this.car = null;
          this.front = null;
          this.h.cam.shake(0.5);
          if (!last) {
            this.carNo++;
            this.buildCar();
            this.go('car');
            // ...and the clean hand slides back in as the car rolls up
            this.tipU = TIP_OUT;
            this.handBack = true;
            scene.tweens.add({
              targets: this,
              tipU: TIP_REST,
              delay: T.roll * 500,
              duration: T.roll * 600,
              ease: 'Quad.Out',
              onUpdate: () => this.placeFinger(),
              onComplete: () => (this.handBack = false),
            });
          }
        },
      });
      sfx.play('woosh', { x: car.x });
      // off-screen, she licks the finger clean: a slurp and a word from her corner
      if (!last)
        scene.time.delayedCall(250, () => {
          if (this.phase !== 'swap') return;
          sfx.play('slurp', { x: car.x });
          this.buildPortrait('happy');
          this.lickLine();
        });
      if (last) this.toBlack(() => {
        this.carNo++;
        this.buildFinale();
      });
    });
  }

  /** Her line for a finger licked clean (`[id.lick]`, else a laugh), from the corner portrait. */
  private lickLine() {
    const { monster, popups } = this.h;
    const pool = monster.def.lines.lick[0] === '...' ? monster.def.lines.laugh : monster.def.lines.lick;
    const at = this.portrait ? this.portraitMouth : null;
    const msg = pool[(Math.random() * pool.length) | 0];
    if (at) popups.say(msg, () => ({ ...at, dir: 1 }), 1600);
    else monster.sayText(msg, 1600);
  }

  /** Glass and metal blown out of the whole car. */
  private blast(power: number) {
    const car = this.car;
    if (!car) return;
    for (let u = EL_SIDE.left + 10; u < EL_SIDE.right; u += 24) {
      const p = this.world(u, 4 + Math.random() * 30);
      this.h.fx.glass(p.x, p.y, Math.round(T.blast * power), (Math.random() - 0.5) * 2);
      this.h.fx.debris(p.x, p.y, [P.silver, P.steel, P.white, P.navy], Math.round(T.blast * power), 220 * power, (Math.random() - 0.5) * 2);
    }
  }

  /** Shake, a rock of the camera and a beat of hit-stop, scaled 0..1+. */
  private juice(k: number) {
    const { cam, hitStop } = this.h;
    cam.shake(Math.min(1, 0.3 + k * 0.5));
    cam.wobble((Math.random() < 0.5 ? -1 : 1) * Math.min(0.08, 0.02 + k * 0.03));
    hitStop.trigger(Math.min(4, 2 + Math.round(k * 2)));
  }

  /** Cut across black: fades to black, runs `mid` under it, fades back. */
  private toBlack(mid: () => void) {
    const { scene } = this.h;
    const black = this.add(
      scene.add
        .image(this.wx(-20), -20 - LIFT, 'ui', Assets.frame('ui', 'hpFrame'))
        .setOrigin(0)
        .setDisplaySize(GAME_WIDTH + 40, GAME_HEIGHT + 40)
        .setTint(P.ink)
        .setTintMode(Phaser.TintModes.FILL)
        .setDepth(D.black)
        .setAlpha(0),
    );
    scene.tweens.add({
      targets: black,
      alpha: 1,
      duration: T.blackIn * 1000,
      ease: 'Quad.In',
      onComplete: () => {
        if (this.phase === 'end') return;
        this.dropPortrait();
        mid();
        this.h.sfx.play('rumble', { vol: 0.8 });
        scene.tweens.add({ targets: black, alpha: 0, delay: T.blackHold * 1000, duration: T.blackOut * 1000, ease: 'Quad.Out' });
      },
    });
  }

  // ------------------------------------------------------------------ blood

  /** While a car is on screen, blood lands on its floor (into the pool) and sticks to its walls. */
  private hookParticles() {
    const { fx, destruction } = this.h;
    fx.fx.floorAt = (x, y, g) => (g === GroundMode.Splat ? this.floorAt(x, y) : OFF);
    fx.fx.onSplat = (x, y) => this.catchDrop(x, y);
    destruction.stainScreen = (x, y, tint) => this.stain(x, y, tint);
  }

  private unhookParticles() {
    const { fx, destruction } = this.h;
    fx.fx.floorAt = null;
    fx.fx.onSplat = null;
    destruction.stainScreen = null;
  }

  private floorAt(x: number, y: number): number | null {
    if (!this.car) return OFF;
    const p = this.local(x, y);
    if (p.u < EL_SIDE.left || p.u > EL_SIDE.right || p.v > EL_SIDE.floor + 2) return OFF;
    return Math.round(this.world(p.u, EL_SIDE.floor).y);
  }

  private catchDrop(x: number, y: number): boolean {
    if (!this.car) return false;
    const p = this.local(x, y);
    if (p.u < EL_SIDE.left || p.u > EL_SIDE.right || Math.abs(p.v - EL_SIDE.floor) > 6) return false;
    const k = Phaser.Math.Clamp(Math.floor((p.u - EL_SIDE.left) / 2), 0, this.level.length - 1);
    this.level[k] = Math.min(T.poolMax, this.level[k] + T.drop);
    return true;
  }

  private stain(x: number, y: number, tint: number, sure = false): boolean {
    if (this.endCar) return this.stainPov(x, y, tint);
    if (!this.car || this.stains > 900 || (!sure && Math.random() < 0.3)) return false;
    const p = this.local(x, y);
    if (p.u < 2 || p.u > EL_SIDE.w - 2 || p.v < 3 || p.v > EL_SIDE.floor - 1) return false;
    this.stains++;
    const big = Math.random() < 0.3;
    const img = this.h.scene.add.image(Math.round(this.lu(p.u)), Math.round(this.lv(p.v)), 'particles', Assets.frame('particles', big ? 'px2' : 'px1')).setTint(tint);
    // over the walls and benches, behind the riders
    this.car.addAt(img, 1 + this.benches.length);
    return true;
  }

  /** Finale: blood sticks to the car's walls around us, or to her face through the hole. */
  private stainPov(x: number, y: number, tint: number): boolean {
    const car = this.endCar!;
    if (this.stains > 900 || Math.random() < 0.3) return false;
    const dx = (x - car.x) / car.scale;
    const dy = (y - car.y) / car.scale;
    const c = Math.cos(-car.rotation);
    const s = Math.sin(-car.rotation);
    const lx = dx * c - dy * s;
    const ly = dx * s + dy * c;
    const fx = Math.floor(lx + POV_C.x + EL_POV.pad);
    const fy = Math.floor(ly + POV_C.y + EL_POV.pad);
    const img = (big: boolean) => this.h.scene.add.image(0, 0, 'particles', Assets.frame('particles', big ? 'px2' : 'px1')).setTint(tint);
    if (fx >= 0 && fy >= 0 && fx < EL_POV.w && fy < EL_POV.h && (this.h.scene.textures.getPixelAlpha(fx, fy, 'elPov', Assets.frame('elPov', 'main')) ?? 0) > 128) {
      car.addAt(img(Math.random() < 0.3).setPosition(Math.round(lx), Math.round(ly)), 1);
      this.stains++;
      return true;
    }
    if (this.faceBox && this.onFace(x, y)) {
      this.faceBox.add(this.wipeOff(img(false).setPosition(Math.round(x), Math.round(y))));
      this.stains++;
      return true;
    }
    return false;
  }

  /** The pool's surface stays level in the world: it runs downhill along the tilted floor. */
  private flowPool(dt: number) {
    const lv = this.level;
    const slope = Math.tan(this.tilt) * 2;
    const steps = Math.max(1, Math.round(dt * 180));
    for (let s = 0; s < steps; s++) {
      for (let i = 0; i < lv.length - 1; i++) {
        let f = T.flow * (lv[i] - lv[i + 1] + slope);
        f = f > 0 ? Math.min(f, lv[i] * 0.5) : Math.max(f, -lv[i + 1] * 0.5);
        lv[i] -= f;
        lv[i + 1] += f;
      }
    }
  }

  private drawPool() {
    const tex = this.poolTex;
    if (!tex) return;
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, tex.width, tex.height);
    for (let i = 0; i < this.level.length; i++) {
      const h = Math.min(T.poolMax, Math.round(this.level[i]));
      if (h < 1) continue;
      ctx.fillStyle = hex(P.blood);
      ctx.fillRect(i * 2, 12 - h, 2, h);
      ctx.fillStyle = hex(P.bloodLight);
      ctx.fillRect(i * 2, 12 - h, 2, 1);
    }
    tex.refresh();
  }

  // ------------------------------------------------------------------ finale

  /** The last car, end-on and floor torn out, hangs over her open mouth. */
  /** The last car, from inside: the riders hang on, her face waits below the torn-open far end. */
  private buildFinale() {
    const { scene, monster } = this.h;
    this.rig?.setVisible(false);
    this.go('finale');
    const cx = this.wx(GAME_WIDTH / 2);
    const face = this.add(scene.add.container(0, 0).setDepth(D.face));
    this.faceBox = face;
    const mouth = monster.def.mouth;
    const mouthKey = `mouth_${monster.def.id}`;
    const face0 = miniFace(scene, monster.def);
    const faceKey = face0.key;
    if (mouth && scene.textures.exists(mouthKey)) {
      const half = mouth.size ?? 64;
      // `lift`: view px higher in the hole (El Train's finale only)
      const top = FACE_TOP - (mouth.lift ?? 0);
      const img = scene.add.image(Math.round(cx - half), top, mouthKey, 0).setOrigin(0).setScale(2);
      face.add(img);
      this.faceImg = img;
      this.mouthX = cx - half + mouth.x * 2;
      this.mouthY = top + mouth.y * 2;
    } else {
      if (scene.textures.exists(faceKey)) {
        const tex = scene.textures.get(faceKey).getSourceImage() as HTMLImageElement;
        const m = face0.mouth ?? { x: Math.round(tex.width / 2), y: Math.round(tex.height * 0.75) };
        // lifted so her mouth sits where a mouth sheet's would (a portrait's mouth is often lower down)
        const top = FACE_TOP - Math.max(0, m.y * 2 - T.povMouthY);
        const img = scene.add.image(Math.round(cx - tex.width), top, faceKey).setOrigin(0).setScale(2);
        face.add(img);
        this.faceImg = img;
        this.mouthX = cx - tex.width + m.x * 2;
        this.mouthY = top + m.y * 2;
      } else {
        this.mouthX = cx;
        this.mouthY = FACE_TOP + 94;
      }
      this.maw = scene.add.image(Math.round(this.mouthX), Math.round(this.mouthY), 'elMaw', Assets.frame('elMaw', 'open'));
      face.add(this.maw);
    }
    // the car around us: everything is placed relative to the view's centre, so the shake can rock it
    const car = this.add(scene.add.container(cx, POV_Y).setDepth(D.car));
    this.endCar = car;
    car.add(scene.add.image(-POV_C.x - EL_POV.pad, -POV_C.y - EL_POV.pad, 'elPov', Assets.frame('elPov', 'main')).setOrigin(0));
    const n = Math.min(EL_POV_GRIPS.length, Math.round(randIn(T.finale)));
    const pick = new Set(Phaser.Utils.Array.Shuffle([...EL_POV_GRIPS.keys()]).slice(0, n));
    this.clingers = [];
    EL_POV_GRIPS.forEach((g, i) => {
      if (!pick.has(i)) return;
      const s = scene.add
        .image(g.x - POV_C.x, g.y - POV_C.y, `elRiders${g.n}`, (Math.random() * EL_RIDER_COUNT) | 0)
        .setOrigin(0.5, 1)
        .setFlipX(g.x > POV_C.x);
      if (g.layer === 'far') s.setTint(P.silver);
      car.add(s);
      // `scale` here: the figure's height in view px
      const size = (EL_RIDER_CELL / g.n) | 0;
      this.clingers.push({ s, gx: g.x - POV_C.x, gy: g.y - POV_C.y, scale: size, grip: T.grip[g.layer] * (0.8 + Math.random() * 0.4), falling: false, t: 0, x0: 0, y0: 0, spin: 0, inside: false });
    });
    this.finaleTotal = this.clingers.length;
    this.eaten = 0;
    this.lipStains = 0;
    this.stains = 0;
    car.setScale(1.3);
    scene.tweens.add({ targets: car, scale: 1, duration: T.roll * 1000, ease: 'Quad.Out' });
    this.showHint('W A S D: SHAKE THEM LOOSE!');
    this.hint = true;
    this.banner('DINNER TIME!', 0.7);
  }

  private updateFinale(dt: number) {
    const { input, cam } = this.h;
    const car = this.endCar;
    if (!car) return;
    const live = this.phaseTime > T.roll;
    const sh = this.shake;
    if (live) {
      let hit = false;
      if (input.pressed('left')) (sh.vx -= T.jolt), (hit = true);
      if (input.pressed('right')) (sh.vx += T.jolt), (hit = true);
      if (input.pressed('up')) (sh.vy -= T.jolt), (hit = true);
      if (input.pressed('down')) (sh.vy += T.jolt), (hit = true);
      if (hit) {
        cam.wobble((Math.random() < 0.5 ? -1 : 1) * 0.03);
        cam.lensHit(0.25);
        this.h.sfx.play('crunch', { x: car.x, vol: 0.25 });
      }
    }
    sh.vx += (-sh.x * T.shakeStiff - sh.vx * T.shakeDamp) * dt;
    sh.vy += (-sh.y * T.shakeStiff - sh.vy * T.shakeDamp) * dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    if (live) {
      const lim = EL_POV.pad - 2;
      car.setPosition(Math.round(this.wx(POV_C.x) + Phaser.Math.Clamp(sh.x, -lim, lim)), Math.round(POV_Y + Phaser.Math.Clamp(sh.y, -lim, lim))).setRotation(sh.vx * 0.0003);
    }
    // nothing rests in mid-air in here (bits from the side cars still think their floor is there)
    this.h.fx.release(this.wx(-60), -400, this.wx(GAME_WIDTH + 60), GAME_HEIGHT + 20, 0.3, undefined, OFF);
    const energy = Math.min(1.5, Math.hypot(sh.vx, sh.vy) / T.jolt);
    for (const c of [...this.clingers]) {
      if (c.falling) {
        this.fall(c, dt);
        continue;
      }
      // they swing against the shake (the big near ones most), and slip
      const k = c.scale / 48;
      c.s.setPosition(Math.round(c.gx - sh.vx * 0.04 * k), Math.round(c.gy - sh.vy * 0.03 * k)).setRotation(-sh.vx * 0.0015);
      if (!live) continue;
      c.grip -= energy * T.gripLoss * dt;
      if (energy > 0.6 && Math.random() < dt * 1.5) {
        const p = this.povWorld(c.s.x, c.s.y - c.scale);
        this.h.popups.squeal(Math.random() < 0.5 ? 'HOLD ON!' : 'NOOO!', p.x, p.y);
      }
      if (c.grip <= 0) this.letGo(c);
    }
    if (this.eaten >= this.finaleTotal) this.win();
  }

  /** POV container px → world. */
  private povWorld(x: number, y: number) {
    const car = this.endCar!;
    const cs = Math.cos(car.rotation) * car.scale;
    const sn = Math.sin(car.rotation) * car.scale;
    return { x: car.x + x * cs - y * sn, y: car.y + x * sn + y * cs };
  }

  /** World → POV container px. */
  private povLocal(x: number, y: number) {
    const car = this.endCar!;
    const dx = (x - car.x) / car.scale;
    const dy = (y - car.y) / car.scale;
    const c = Math.cos(-car.rotation);
    const s = Math.sin(-car.rotation);
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  }

  /** Lost their grip: off they tumble, down the car and out of its end into her mouth. */
  private letGo(c: Clinger) {
    const car = this.endCar!;
    const p = this.povWorld(c.s.x, c.s.y - c.scale / 2);
    // behind everyone still hanging on (they're added back to front)
    const holding = this.clingers.filter((o) => !o.falling && o !== c).map((o) => car.getIndex(o.s));
    if (holding.length) car.moveTo(c.s, Math.min(...holding));
    const l = this.povLocal(p.x, p.y);
    c.s.setPosition(Math.round(l.x), Math.round(l.y)).setOrigin(0.5, 0.5).setRotation(0).clearTint();
    c.falling = true;
    c.t = 0;
    c.x0 = p.x;
    c.y0 = p.y;
    c.spin = (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 6);
    this.h.popups.squeal('AAAH!', p.x, p.y - c.scale / 2);
  }

  private fall(c: Clinger, dt: number) {
    c.t = Math.min(1, c.t + dt / (T.fallTime * (0.7 + c.scale / 200)));
    const e = c.t * c.t;
    const x = c.x0 + (this.mouthX - c.x0) * e;
    const y = c.y0 + (this.mouthY - c.y0) * e - Math.sin(Math.PI * c.t) * c.scale * 0.3;
    // shrinking with the distance, down to a mouthful
    const sc = 1 + (T.biteSize / c.scale - 1) * Math.sqrt(c.t);
    c.s.rotation += c.spin * dt;
    // out through the far end: now behind the car, in front of her face
    const h = EL_POV.hole;
    const vx = x - this.wx(0);
    const vy = y + LIFT;
    if (!c.inside && vx > h.x0 + 4 && vx < h.x1 - 4 && vy > h.y0 + 4 && vy < h.y1 - 4 && c.t > 0.3) {
      c.inside = true;
      this.endCar?.remove(c.s);
      this.add(c.s);
      c.s.setDepth(D.face + 0.2);
    }
    if (c.inside || !this.endCar) c.s.setPosition(Math.round(x), Math.round(y)).setScale(sc);
    else {
      const l = this.povLocal(x, y);
      c.s.setPosition(Math.round(l.x), Math.round(l.y)).setScale(sc / this.endCar.scale);
    }
    if (c.t >= 1) this.gulp(c);
  }

  /** Chomp. */
  private gulp(c: Clinger) {
    const { scene, fx, popups, events, monster } = this.h;
    c.s.destroy();
    this.clingers.splice(this.clingers.indexOf(c), 1);
    this.eaten++;
    const mx = this.mouthX;
    const my = this.mouthY;
    if (this.maw) this.maw.setFrame(Assets.frame('elMaw', 'gulp'));
    else this.faceImg?.setFrame(1);
    scene.time.delayedCall(T.chompTime * 1000, () => {
      if (this.maw?.active) this.maw.setFrame(Assets.frame('elMaw', 'open'));
      else if (this.faceImg?.active && !this.maw) this.faceImg.setFrame(0);
    });
    fx.blood(mx, my, 40, 200, 0, 1.4);
    fx.bloodFountain(mx, my - 4, 500);
    fx.gibs(mx, my, (Math.random() * 3) | 0, Math.random() * 2 - 1, 180);
    this.bloodyLips();
    popups.word('eat', mx, my - 40);
    events.emitT('kill', 1, true);
    events.emitT('score', Score.eat, mx, my - 30);
    monster.heal(T.gulpHeal);
    popups.text(`+${T.gulpHeal} HP`, mx + 30, my - 20, P.monsterLight);
    this.juice(0.6);
    if (this.eaten % 3 === 1) this.comment();
  }

  /** Each bite leaves her lips and chin bloodier. */
  private bloodyLips() {
    const face = this.faceBox;
    if (!face || this.lipStains > 400) return;
    for (let i = 0; i < T.lipStains; i++) {
      const a = Math.random() * Math.PI;
      const r = 6 + Math.random() * 18;
      const x = this.mouthX + Math.cos(a) * r * 1.3;
      const y = this.mouthY + Math.sin(a) * r * (Math.random() < 0.3 ? 1.6 : 0.8) - 2;
      if (!this.onFace(x, y)) continue;
      const big = Math.random() < 0.4;
      face.add(this.wipeOff(this.h.scene.add.image(Math.round(x), Math.round(y), 'particles', Assets.frame('particles', big ? 'px2' : 'px1')).setTint(Math.random() < 0.6 ? P.blood : P.bloodDark)));
      this.lipStains++;
    }
  }

  /** Blood on her face doesn't stay: it fades `faceStainLife` s later. */
  private wipeOff(img: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
    this.h.scene.tweens.add({
      targets: img,
      alpha: 0,
      delay: T.faceStainLife * 1000,
      duration: 150,
      onComplete: () => {
        img.destroy();
        this.lipStains = Math.max(0, this.lipStains - 1);
      },
    });
    return img;
  }

  /** Is this world point on her face (not the transparent around it)? */
  private onFace(x: number, y: number): boolean {
    const img = this.faceImg;
    if (!img) return false;
    const fx = Math.floor((x - img.x) / img.scaleX);
    const fy = Math.floor((y - img.y) / img.scaleY);
    if (fx < 0 || fy < 0 || fx >= img.frame.width || fy >= img.frame.height) return false;
    const a = this.h.scene.textures.getPixelAlpha(fx, fy, img.texture.key, img.frame.name);
    return (a ?? 0) > 128;
  }

  // ------------------------------------------------------------------ endings

  cheatWin() {
    if (this.phase !== 'end') this.win();
  }

  private endHud() {
    this.showHint(null);
    this.hint = false;
    this.showClock(null);
  }

  private win() {
    const { scene, sfx } = this.h;
    if (this.phase === 'end') return;
    this.go('end');
    this.won = true;
    this.endHud();
    this.banner('LUNCH ON THE GO', 1, true);
    sfx.play('fanfare');
    News.breaking(scene.registry, 'eltrain-win');
    scene.time.delayedCall(1100, () => this.squeezeTrain());
  }

  private lose() {
    const { scene, sfx } = this.h;
    this.go('end');
    this.endHud();
    this.banner('MISSED THE TRAIN!', 0.5);
    sfx.play('miss');
    News.breaking(scene.registry, 'eltrain-fail');
    scene.time.delayedCall(1000, () => {
      this.backToStreet();
      this.defeat();
      // it pulls out of the station
      scene.tweens.add({ targets: this.station.train, x: this.station.train.x + 500, duration: 1800, ease: 'Quad.In' });
    });
  }

  private backToStreet() {
    const { cam, monster } = this.h;
    cam.focus({ x: this.station.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
    this.clearSet();
    monster.setVisible(true);
  }

  /**
   * Back on the street: the cars implode one by one in fountains of gore, the buildings behind
   * come down, then she picks the wreckage up and drops it on the crowd below.
   */
  private squeezeTrain() {
    const { scene, monster, fx, events, popups, crowd, destruction } = this.h;
    this.backToStreet();
    monster.faceToward(this.station.x);
    monster.scriptPose('squeeze', T.implodeGap * 3 + 0.6);
    const st = this.station;
    const train = st.train;
    st.cars.forEach((car, i) => {
      scene.time.delayedCall(300 + i * T.implodeGap * 1000, () => {
        scene.tweens.add({
          targets: car,
          scaleX: 0.25,
          scaleY: 0.5,
          duration: 160,
          ease: 'Back.In',
          onComplete: () => {
            st.crush(car);
            const x = train.x + car.x;
            const y = train.y - 12;
            fx.blood(x, y, 120, 300, 0, 1.8);
            for (let k = 0; k < T.implodeFountains; k++) fx.bloodFountain(x + (k - (T.implodeFountains - 1) / 2) * 10, y, 1100 + k * 150);
            for (let k = 0; k < 3; k++) fx.gibs(x, y, (Math.random() * 5) | 0, Math.random() * 2 - 1, 240);
            fx.metal(x, y, [P.silver, P.navy, P.gray], 18, 200, 0);
            fx.glass(x, y, 14);
            popups.word('crunch', x, y - 20);
            events.emitT('kill', Math.round(T.trainKills / 3), false);
            events.emitT('score', Math.round(T.bonus / 3), x, y - 30);
            this.juice(1);
          },
        });
      });
    });
    // the buildings behind the track come down
    const after = 300 + 3 * T.implodeGap * 1000;
    scene.time.delayedCall(after, () => {
      for (const b of [...destruction.buildings]) {
        if (b.right > st.x - T.collapseReach && b.x < st.x + T.collapseReach) destruction.levelBuilding(b, 110);
      }
      this.h.cam.shake(1);
      this.h.cam.wobble(0.06);
      popups.comment('SQUEEZED!', st.x, st.deckY - 40);
      st.breakTrack();
      this.victory();
    });
    // a crowd gathers below to gawk; she picks the wreckage up and drops it on them
    const dropX = st.x + (monster.x < st.x ? 30 : -30);
    scene.time.delayedCall(after + 300, () => {
      for (let i = 0; i < T.gawkers; i++) crowd.spawn(dropX + (Math.random() - 0.5) * 90);
    });
    scene.time.delayedCall(after + 900, () => {
      monster.faceToward(dropX);
      monster.scriptPose('hold', 1.2);
      st.cars.forEach((car, i) => scene.tweens.add({ targets: car, x: (i - 1) * 12, y: -(i % 2) * 8, duration: 300 }));
      const hand = monster.point('hold');
      scene.tweens.add({ targets: train, x: hand.x, y: hand.y + 6, duration: 450, ease: 'Quad.Out' });
      this.comment(true);
    });
    scene.time.delayedCall(after + 1900, () => {
      monster.scriptPose('smash', 0.8);
      scene.tweens.add({
        targets: train,
        x: dropX,
        y: GROUND_Y + 2,
        rotation: 0.4,
        duration: 380,
        ease: 'Quad.In',
        onComplete: () => {
          for (const c of crowd.inRect(dropX - T.dropReach, GROUND_Y - 30, T.dropReach * 2, 40, false, false)) crowd.squish(c);
          fx.blood(dropX, GROUND_Y - 6, 140, 320, 0, 1.8);
          fx.bloodFountain(dropX - 14, GROUND_Y - 8, 900);
          fx.bloodFountain(dropX + 14, GROUND_Y - 8, 900);
          fx.metal(dropX, GROUND_Y - 8, [P.silver, P.navy, P.gray], 24, 220, 2);
          fx.debris(dropX, GROUND_Y - 4, [P.concrete, P.concreteDark], 14, 160);
          events.emitT('quake', dropX, GROUND_Y, 140);
          popups.word('crunch', dropX, GROUND_Y - 30);
          this.juice(1.2);
          scene.time.delayedCall(900, () => monster.victoryPose(1.4));
        },
      });
    });
  }

  private clearSet() {
    this.unhookParticles();
    for (const o of this.set) o.destroy();
    this.set = [];
    this.car = null;
    this.rig = null;
    this.endCar = null;
    this.maw = null;
    this.faceBox = null;
    this.faceImg = null;
    this.pool = null;
    this.riders = [];
    this.clingers = [];
    this.h.fx.release(this.wx(-60), -1000, this.wx(GAME_WIDTH + 60), GAME_HEIGHT + 100);
  }

  finish() {
    this.dropPortrait();
    if (this.set.length) this.clearSet();
    this.unhookParticles();
    this.h.monster.setVisible(true);
  }
}
