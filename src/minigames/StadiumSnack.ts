import type * as Phaser from 'phaser';
import { showFace } from '../systems/Cutscene';
import { CIVILIAN_VARIANTS, COP_VARIANT, SWAT_VARIANT } from '../assets/art/civilian';
import { STOMACH, inStomach } from '../assets/art/stomach';
import { Assets } from '../assets/AssetLoader';
import { Depth, GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { StomachTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { CamFocus } from '../systems/CameraFx';
import { GroundMode } from '../systems/particles/ParticleSystem';
import { MiniGame } from './MiniGame';
import { SnackStands } from './SnackStands';

const S = 2;
const N = STOMACH.size;
const ACID_KEY = 'stomachAcid';
/** Top-left of the stomach in the view: the right half (the stadium is on the left). */
const SX = GAME_WIDTH / 2;
/** The whole set is shot `T.setLift` px above the street, away from what's lying or spraying there. */
const LIFT = T.setLift;
const SY = Math.round(GAME_HEIGHT / 2 - 48.5 * S) - LIFT;
const D = { bg: Depth.monster + 3, stomach: Depth.monster + 4, tiny: Depth.monster + 5, acid: Depth.monster + 6, bone: Depth.monster + 7 };
/** The area-by-height table's step (px). */
const STEP = 0.25;
const LOOKS = [...CIVILIAN_VARIANTS.map((_, i) => i), COP_VARIANT, SWAT_VARIANT];
const BITS = ['skull', 'bone', 'bone', 'eyeball', 'gibArm', 'gibLeg'] as const;
const GIBS = ['gibHead', 'gibArm', 'gibLeg', 'gibTorso'] as const;
/** The gullet's blood, darker than usual so it reads against the stomach's pinks. */
const GORE = [P.bloodDark, P.bloodDark, P.brickDark, P.blood];

interface Body {
  x: number;
  y: number;
  px: number;
  py: number;
  sprite: Phaser.GameObjects.Image;
  r: number;
  /** A skull, bone or gib: sinks, piles and fades after `T.boneLife`. */
  bone: boolean;
  /** Tumbling in (quarter turns and their speed) until it hits the acid or the pile. */
  air: boolean;
  spin: number;
  spinV: number;
  age: number;
  /** Seconds alive and high and dry above the acid (climbs out at `T.escapeAfter`). */
  dry: number;
  /** 0..1 digested; dead at 1. */
  digest: number;
  dead: boolean;
  /** Seconds dead (pops into bones at `T.boneTime`); a bone's age. */
  deadT: number;
  wet: boolean;
  phase: number;
}

/**
 * Stadium Snack, step 1 (prototype): a side view of her stomach. Mash A to feed gulps of tinies down
 * the gullet, mash F to raise the acid; the more undigested tinies inside, the faster it drains.
 * The acid sloshes with her movement (a tilting surface plus ripples), live tinies float and
 * dissolve, the dead sink, pile up and pop into skulls and bones. Physics: a small verlet solver
 * against the wall polygon (`STOMACH.wall`), no physics engine.
 */
export class StadiumSnack extends MiniGame {
  override readonly music = 'snack';
  readonly title = 'STADIUM SNACK!';
  readonly focus: CamFocus;
  private vx: number;
  private objs: Phaser.GameObjects.GameObject[] = [];
  private stomach!: Phaser.GameObjects.Image;
  private acidImg!: Phaser.GameObjects.Image;
  private acidTex!: Phaser.Textures.CanvasTexture;
  private img!: ImageData;
  /** Inside the wall, per PNG pixel. */
  private mask = new Uint8Array(N * N);
  /** Area (px²) of the inside below y, per `STEP`. */
  private areaBelow: number[] = [];
  private volume = 0;
  private level = 0;
  private volMin = 0;
  private volMax = 0;
  /** Surface slope (dy/dx) and its speed; ripples per column. */
  private slope = 0;
  private slopeV = 0;
  private wave = new Float32Array(N);
  private waveV = new Float32Array(N);
  private bodies: Body[] = [];
  private queued = 0;
  private fed = 0;
  private dropIn = 0;
  private digested = 0;
  /** Set when it ends: won (digested enough) or lost. */
  won = false;
  private escaped = 0;
  /** The reflux meter (0..1): each acid press fills it; full, the acid is locked for `T.refluxLock` s, then it's empty again. */
  private reflux = 0;
  private refluxLock = 0;
  private stands!: SnackStands;
  private left = T.time;
  private ending = -1;
  /** The stomach's offset now (view px, unrounded) and the inertial push on its contents (px/s²). */
  private ox = 0;
  private oy = 0;
  private ax = 0;
  private ay = 0;
  private splashSfx = 0;

  /** `finale`: level 4's ending; won, its BUUURP and jingle, lost, no ending of its own; the level's outro follows. */
  constructor(
    x: number,
    readonly finale = false,
  ) {
    super();
    this.vx = Math.round(x - GAME_WIDTH / 2);
    this.focus = { x, y: GAME_HEIGHT / 2 - LIFT, zoom: 1, tilt: 0, lens: 0.2 };
  }

  // ------------------------------------------------------------------ set-up

  protected start() {
    const { scene, monster } = this.h;
    // the set is shot over the street (rooftops, debris resting there): nothing of it may show through
    for (const ps of [this.h.fx.fx, this.h.fx.decals]) ps.clearRect(this.vx - 60, -LIFT - 60, this.vx + GAME_WIDTH + 60, GAME_HEIGHT - LIFT + 60);
    monster.setVisible(false);
    // a cut up to the set, above the street
    this.h.cam.snap();
    this.add(scene.add.rectangle(this.vx - 40, -40 - LIFT, GAME_WIDTH + 80, GAME_HEIGHT + 80, P.ink).setOrigin(0).setDepth(D.bg));
    this.stomach = this.add(scene.add.image(0, 0, 'stomach').setOrigin(0).setScale(S).setDepth(D.stomach));
    this.acidTex = (scene.textures.exists(ACID_KEY) ? scene.textures.get(ACID_KEY) : scene.textures.createCanvas(ACID_KEY, N, N)) as Phaser.Textures.CanvasTexture;
    this.img = this.acidTex.getContext().createImageData(N, N);
    this.acidImg = this.add(scene.add.image(0, 0, ACID_KEY).setOrigin(0).setScale(S).setDepth(D.acid));
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) this.mask[y * N + x] = inStomach(x + 0.5, y + 0.5) ? 1 : 0;
    this.buildAreaTable();
    // no floor: the acid can drain away completely (it starts from the old minimum line plus `acidStart`)
    this.volMin = 0;
    this.volMax = this.areaAt(T.acidTop);
    this.volume = Math.min(this.volMax, this.areaAt(STOMACH.acidMin) + T.acidStart);
    this.level = this.levelOf(this.volume);
    this.stands = new SnackStands(this.h, this.vx, -LIFT, (n) => this.swallow(n));
    this.add(scene.add.rectangle(this.vx + GAME_WIDTH / 2 - 1, -LIFT, 2, GAME_HEIGHT, P.ink).setOrigin(0).setDepth(Depth.monster + 10));
    this.showHint(`WASD: HAND   E: GRAB   SPACE: ACID\nDEVOUR AND DIGEST ${T.goal} FANS TO WIN`);
    this.hookParticles();
    this.place();
    this.drawAcid();
  }

  private add<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.objs.push(o);
    return o;
  }

  /** Width of the inside at height y (sum of the wall's spans). */
  private widthAt(y: number): number {
    const w = STOMACH.wall;
    const xs: number[] = [];
    for (let i = 0, j = w.length - 2; i < w.length; j = i, i += 2) {
      const yi = w[i + 1];
      const yj = w[j + 1];
      if (yi > y !== yj > y) xs.push(((w[j] - w[i]) * (y - yi)) / (yj - yi) + w[i]);
    }
    xs.sort((a, b) => a - b);
    let s = 0;
    for (let k = 0; k + 1 < xs.length; k += 2) s += xs[k + 1] - xs[k];
    return s;
  }

  private buildAreaTable() {
    const rows = Math.ceil(N / STEP);
    const a = new Array<number>(rows + 1).fill(0);
    for (let k = rows - 1; k >= 0; k--) a[k] = a[k + 1] + this.widthAt((k + 0.5) * STEP) * STEP;
    this.areaBelow = a;
  }

  private areaAt(y: number) {
    return this.areaBelow[Math.max(0, Math.min(this.areaBelow.length - 1, Math.round(y / STEP)))];
  }

  /** The acid's (mean) surface height for a volume. */
  private levelOf(v: number): number {
    const a = this.areaBelow;
    let lo = 0;
    let hi = a.length - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (a[m] > v) lo = m;
      else hi = m;
    }
    return hi * STEP;
  }

  /** The surface's y at column x (PNG px). */
  private surface(x: number) {
    const c = Math.max(0, Math.min(N - 1, x | 0));
    return this.level + this.slope * (x - 56) + this.wave[c];
  }

  // ------------------------------------------------------------------ the loop

  protected update(dt: number) {
    const { input } = this.h;
    dt = Math.min(dt, 1 / 30);
    if (this.ending < 0) {
      this.stands.update(dt, input.axisX(), input.axisY(), input.pressed('eat'));
      this.updateReflux(dt, input.pressed('jump') || input.pressed('mini'));
      if (!this.sandbox) this.left -= dt;
      if (this.digested >= T.goal) this.end(true);
      else if (!this.sandbox && (this.escaped >= T.escapeMax || this.left <= 0)) this.end(false);
    } else {
      this.ending -= dt;
      if (this.ending <= 0) this.done = true;
    }
    this.feed(dt);
    this.sway(dt);
    const morsels = this.bodies.length; // every morsel in her stomach: live, digested, skulls and bones
    this.volume = Math.max(this.volMin, this.volume - (T.drainBase + T.drainPer * morsels) * dt);
    const wet = this.bodies.reduce((n, b) => n + (b.wet ? b.r * b.r : 0), 0);
    this.level = this.levelOf(this.volume + wet * Math.PI * T.displace);
    this.slosh(dt);
    const steps = Math.max(1, Math.ceil(dt * 120));
    for (let s = 0; s < steps; s++) this.step(dt / steps);
    this.digestAll(dt);
    this.splashSfx = Math.max(0, this.splashSfx - dt);
    this.place();
    this.drawAcid();
    const tally = `DIGESTED ${Math.min(this.digested, T.goal)}/${T.goal}   UNDIGESTED ${this.escaped}/${T.escapeMax}`;
    const sb = this.sandbox;
    const shown = sb ? `DIGESTED ${Math.min(this.digested, T.goal)}/${T.goal}` : tally;
    this.showClock(this.ending < 0 && !sb ? `${tally}   ${Math.ceil(this.left)}` : shown, !sb && this.ending < 0 && (this.left < 10 || this.escaped >= T.escapeMax * 0.7));
  }

  private end(won: boolean) {
    this.showHint(null);
    this.won = won;
    if (this.finale && !won) {
      // lost as the finale: an annoyed line here, then back to the street (FUMBLE!, her facepalm, the level still won)
      showFace(this.h.scene, this.h.monster.def, 'snackLost', 'angry', T.finaleLine);
      this.ending = T.finaleLine + T.finaleCut;
      return;
    }
    if (won) {
      this.ending = 1.6;
      this.banner('BUUURP!', 0.7, true);
      this.h.sfx.play('burp', { vol: 1 });
      this.h.cam.shake(0.4);
      this.victory();
      // the finale: a satisfied line before the street
      if (this.finale && showFace(this.h.scene, this.h.monster.def, 'snackWon', 'happy', T.finaleLine)) this.ending = Math.max(this.ending, T.finaleLine + T.finaleCut);
    } else {
      this.banner(this.escaped >= T.escapeMax ? 'INDIGESTION!' : 'TOO SLOW!', 0.7, true);
      this.ending = Math.max(1.6, this.defeat());
    }
  }

  /** Acid on demand, rationed by the reflux meter. */
  private updateReflux(dt: number, press: boolean) {
    const { sfx, popups } = this.h;
    if (this.refluxLock > 0) {
      this.refluxLock -= dt;
      if (this.refluxLock <= 0) this.reflux = 0;
      else if (press) sfx.play('miss', { vol: 0.4 });
    } else {
      this.reflux = Math.max(0, this.reflux - T.refluxDecay * dt);
      if (press) {
        this.volume = Math.min(this.volMax, this.volume + T.acidPerMash);
        sfx.play('glug', { vol: 0.5 });
        this.slopeV += (Math.random() - 0.5) * 0.4;
        this.reflux = Math.min(1, this.reflux + T.refluxPerMash);
        if (this.reflux >= 1) {
          this.refluxLock = T.refluxLock;
          sfx.play('burp', { vol: 0.6 });
          this.h.cam.shake(0.2);
          popups.text('REFLUX!', this.vx + GAME_WIDTH * 0.75, 30 - LIFT, P.bloodLight, 1, 10);
        }
      }
    }
    this.h.scene.registry.set('miniMeter', { label: 'REFLUX', value: this.reflux, locked: this.refluxLock > 0 });
  }

  /** A bitten handful goes down the gullet. */
  private swallow(n: number) {
    if (this.ending >= 0 && this.ending < 0.5) return;
    this.queued += n;
    this.h.sfx.play('gulp', { vol: 0.7 });
  }

  /** A live one too long out of the acid climbs back up the gullet and gets away. */
  private escape(b: Body, i: number) {
    this.bodies.splice(i, 1);
    this.escaped++;
    const e = STOMACH.entry;
    const bx = this.vx + SX + Math.round(this.ox);
    const by = SY + Math.round(this.oy);
    b.sprite.setFrame(Assets.frame(b.sprite.texture.key, 'panic0'));
    this.h.scene.tweens.add({ targets: b.sprite, x: bx + e.x * S, y: by + e.y * S, alpha: 0, duration: 500, onComplete: () => b.sprite.destroy() });
    this.h.popups.text('UNDIGESTED!', bx + e.x * S, by + e.y * S - 8, P.yellow, 1, 8);
  }

  /** Queued tinies come tumbling down the gullet in uneven clumps, blood and bits spraying with them. */
  private feed(dt: number) {
    if (this.queued <= 0) return;
    this.dropIn -= dt;
    if (this.dropIn > 0) return;
    const n = Math.min(this.queued, 1 + ((Math.random() * T.clump) | 0));
    this.dropIn = (n / T.dropRate) * (0.4 + Math.random() * 1.2);
    for (let k = 0; k < n; k++) {
      this.queued--;
      const sheet = `civ${LOOKS[(Math.random() * LOOKS.length) | 0]}`;
      const b = this.drop(this.h.scene.add.sprite(0, 0, sheet, Assets.frame(sheet, 'fall')).setFlipX(Math.random() < 0.5), T.radius, false, 1);
      b.spin = Math.random() * 4;
      b.spinV = (Math.random() < 0.5 ? -1 : 1) * T.tumble * (0.5 + Math.random());
      if (++this.fed % T.goreEvery === 0) this.gore();
    }
  }

  /** A body enters through the gullet's mouth, scattered in place, direction and speed. */
  private drop(img: Phaser.GameObjects.Image, r: number, bone: boolean, speed: number): Body {
    const e = STOMACH.entry;
    const l = Math.hypot(e.dx, e.dy);
    const a = Math.atan2(e.dy, e.dx) + (Math.random() - 0.5) * T.entryAngle;
    const sp = T.entrySpeed * speed * (1 + (Math.random() - 0.5) * 2 * T.entryScatter);
    const off = (Math.random() - 0.5) * T.entryWidth;
    return this.spawn(img, e.x - (e.dy / l) * off, e.y + (e.dx / l) * off, Math.cos(a) * sp, Math.sin(a) * sp, r, bone);
  }

  private spawn(img: Phaser.GameObjects.Image, x: number, y: number, vx: number, vy: number, r: number, bone: boolean): Body {
    this.add(img.setDepth(bone ? D.bone : D.tiny));
    const step = 1 / 120;
    const b: Body = { x, y, px: x - vx * step, py: y - vy * step, sprite: img, r, bone, air: !bone, spin: 0, spinV: 0, age: 0, dry: 0, digest: bone ? 1 : 0, dead: bone, deadT: 0, wet: false, phase: Math.random() };
    this.bodies.push(b);
    return b;
  }

  /** A jet of blood out of the gullet (particles landing in the acid) and, now and then, a gib that sinks with the rest. */
  private gore() {
    const e = STOMACH.entry;
    const x = this.vx + SX + Math.round(this.ox) + e.x * S;
    const y = SY + Math.round(this.oy) + e.y * S;
    const a = Math.atan2(e.dx, -e.dy);
    this.h.fx.bloodJet(x, y, T.goreDrops, T.gorePower, a, 0.45, GORE);
    this.h.fx.bloodJet(x, y, T.goreDrops >> 1, T.gorePower * 0.6, a, 0.8, GORE);
    if (Math.random() < T.gibChance) {
      const g = GIBS[(Math.random() * GIBS.length) | 0];
      this.drop(this.h.scene.add.image(0, 0, 'particles', Assets.frame('particles', g)).setAngle(((Math.random() * 4) | 0) * 90), T.boneRadius, true, 1.3);
    }
  }

  /** Blood drops land on the acid surface and vanish into it (with a ripple); none stick to the street behind. */
  private hookParticles() {
    const { fx, destruction } = this.h;
    const bx = () => this.vx + SX + Math.round(this.ox);
    const by = () => SY + Math.round(this.oy);
    const left = (x: number) => x < this.vx + GAME_WIDTH / 2;
    // only particles emitted on the set; the street's (a stomp, a squish as it starts) keep their own floor, far below
    const onSet = (x: number, y: number) => y < GAME_HEIGHT - LIFT + 20 && x > this.vx - 20 && x < this.vx + GAME_WIDTH + 20;
    fx.fx.floorAt = (x, y, g) =>
      (g !== GroundMode.Splat && g !== GroundMode.Bounce) || !onSet(x, y) ? null : left(x) ? this.stands.floorAt(y) : by() + this.surface((x - bx()) / S) * S;
    fx.fx.onSplat = (x, y, tint) => {
      if (!onSet(x, y)) return false;
      if (left(x)) {
        this.stands.stain(x, y, tint);
        return true;
      }
      const c = Math.max(1, Math.min(N - 2, ((x - bx()) / S) | 0));
      this.waveV[c] += T.splash * 6;
      return true;
    };
    destruction.stainScreen = () => true;
  }

  private unhookParticles() {
    const { fx, destruction } = this.h;
    fx.fx.floorAt = null;
    fx.fx.onSplat = null;
    destruction.stainScreen = null;
  }

  /** Her movement rocks the stomach: a whole-pixel offset for the picture, the acceleration for the physics. */
  private sway(_dt: number) {
    const w = (Math.PI * 2) / T.swayPeriod;
    const t = this.time;
    // semi-rhythmic: the stride wanders a little
    const ph = w * t + 0.6 * Math.sin(t * 0.7);
    this.ox = T.swayX * Math.sin(ph);
    this.oy = T.swayY * Math.sin(2 * ph + 0.5);
    // the push on the contents is opposite to the stomach's acceleration (PNG px: view px / S)
    this.ax = ((T.swayX * w * w) / S) * Math.sin(ph) * T.inertia;
    this.ay = ((T.swayY * 4 * w * w) / S) * Math.sin(2 * ph + 0.5) * T.inertia;
  }

  /** The surface: tilts toward where the push piles it (overshooting: sloshing), plus ripples. */
  private slosh(dt: number) {
    const target = -this.ax / Math.max(20, T.gravity + this.ay);
    this.slopeV += (T.tiltK * (target - this.slope) - T.tiltDamp * this.slopeV) * dt;
    this.slope += this.slopeV * dt;
    this.slope = Math.max(-0.8, Math.min(0.8, this.slope));
    const h = this.wave;
    const v = this.waveV;
    const sub = 3;
    const d = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (let i = 1; i < N - 1; i++) v[i] += (T.waveK * (h[i - 1] + h[i + 1] - 2 * h[i]) - T.waveDamp * v[i] - 8 * h[i]) * d;
      let mean = 0;
      for (let i = 1; i < N - 1; i++) {
        h[i] += v[i] * d;
        mean += h[i];
      }
      mean /= N - 2;
      for (let i = 1; i < N - 1; i++) h[i] -= mean;
    }
  }

  // ------------------------------------------------------------------ physics

  private step(dt: number) {
    const g = T.gravity;
    for (const b of this.bodies) {
      const r = b.r;
      const ys = this.surface(b.x);
      const depth = b.y - ys;
      const wet = depth > -r;
      if (wet && !b.wet && b.y - b.py > 0.15) this.splash(b.x, b.y - b.py);
      b.wet = wet;
      let ax = this.ax;
      let ay = g + this.ay;
      if (!b.dead) {
        ax += (Math.random() - 0.5) * T.wriggle;
        ay += (Math.random() - 0.5) * T.wriggle;
      }
      let vx = b.x - b.px;
      let vy = b.y - b.py;
      if (wet) {
        if (b.dead) ay *= b.bone ? T.boneSink : T.sink;
        else ay -= Math.min(T.lift * (depth + r * 0.3), T.liftMax * g);
        const k = Math.max(0, 1 - T.drag * dt);
        vx *= k;
        vy *= k;
        ax *= 0.6;
      }
      const cap = T.maxSpeed * dt;
      const sp = Math.hypot(vx, vy);
      if (sp > cap) {
        vx *= cap / sp;
        vy *= cap / sp;
      }
      b.age += dt;
      if (b.air) {
        b.spin += b.spinV * dt;
        if (wet || (b.age > 0.4 && sp < 6 * dt)) b.air = false;
      }
      b.px = b.x;
      b.py = b.y;
      b.x += vx + ax * dt * dt;
      b.y += vy + ay * dt * dt;
    }
    for (let p = 0; p < T.passes; p++) {
      this.collide();
      for (const b of this.bodies) this.wall(b, b.r);
    }
  }

  private collide() {
    const bs = this.bodies;
    const k = 1 - T.overlap;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i];
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j];
        const rr = (a.r + b.r) * k;
        const dx = b.x - a.x;
        if (dx > rr || dx < -rr) continue;
        const dy = b.y - a.y;
        const l2 = dx * dx + dy * dy;
        if (l2 >= rr * rr) continue;
        const l = Math.sqrt(l2) || 0.01;
        // the dead are heavier: the living get pushed up on top of the pile
        const wa = a.dead === b.dead ? 0.5 : a.dead ? 0.2 : 0.8;
        const push = (rr - l) / l;
        const nx = l2 ? dx : 0.01;
        const ny = l2 ? dy : 0;
        a.x -= nx * push * wa;
        a.y -= ny * push * wa;
        b.x += nx * push * (1 - wa);
        b.y += ny * push * (1 - wa);
      }
    }
  }

  /** Keep a body inside the wall, `r` off it. */
  private wall(b: Body, r: number) {
    const w = STOMACH.wall;
    let best = Infinity;
    let cx = 0;
    let cy = 0;
    for (let i = 0, j = w.length - 2; i < w.length; j = i, i += 2) {
      const x0 = w[j];
      const y0 = w[j + 1];
      const ex = w[i] - x0;
      const ey = w[i + 1] - y0;
      const t = Math.max(0, Math.min(1, ((b.x - x0) * ex + (b.y - y0) * ey) / (ex * ex + ey * ey)));
      const qx = x0 + ex * t;
      const qy = y0 + ey * t;
      const d = (b.x - qx) ** 2 + (b.y - qy) ** 2;
      if (d < best) {
        best = d;
        cx = qx;
        cy = qy;
      }
    }
    const inside = inStomach(b.x, b.y);
    const dist = Math.sqrt(best);
    if (inside && dist >= r) return;
    let nx = b.x - cx;
    let ny = b.y - cy;
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    if (!inside) {
      nx = -nx;
      ny = -ny;
    }
    b.x = cx + nx * r;
    b.y = cy + ny * r;
  }

  /** Something lands in the acid: a dip and a ring of ripples. */
  private splash(x: number, vy: number) {
    const c = Math.max(1, Math.min(N - 2, x | 0));
    this.waveV[c] += T.splash * 40 * Math.min(1, vy * 2);
    if (this.splashSfx <= 0) {
      this.h.sfx.play('splat', { vol: 0.25 });
      this.splashSfx = 0.12;
    }
  }

  // ------------------------------------------------------------------ digestion

  private digestAll(dt: number) {
    for (let i = this.bodies.length - 1; i >= 0; i--) {
      const b = this.bodies[i];
      if (b.bone) {
        b.deadT += dt;
        b.sprite.setAlpha(Math.min(1, (T.boneLife - b.deadT) / 1.5));
        if (b.deadT >= T.boneLife) {
          b.sprite.destroy();
          this.bodies.splice(i, 1);
        }
        continue;
      }
      if (!b.dead) {
        b.dry = b.wet || b.air ? 0 : b.dry + dt;
        if (b.dry >= T.escapeAfter && this.ending < 0) {
          this.escape(b, i);
          continue;
        }
        if (b.wet) b.digest += dt / T.dissolve;
        if (b.digest >= 1) {
          b.dead = true;
          b.sprite.setFrame(Assets.frame(b.sprite.texture.key, 'flat')).setTint(P.monster);
          this.digested++;
        } else if (b.digest > 0.5) b.sprite.setTint(P.monsterLight);
      } else {
        b.deadT += dt;
        if (b.deadT >= T.boneTime) {
          this.popBones(b);
          b.sprite.destroy();
          this.bodies.splice(i, 1);
        }
      }
    }
  }

  /** Very cartoonish: the body goes POP into a skull and two or three bones and bits, which sink and pile at the bottom. */
  private popBones(b: Body) {
    const { scene } = this.h;
    const n = 2 + ((Math.random() * 2) | 0);
    for (let k = 0; k <= n; k++) {
      const f = k === 0 ? 'skull' : BITS[1 + ((Math.random() * (BITS.length - 1)) | 0)];
      const img = scene.add.image(0, 0, 'particles', Assets.frame('particles', f)).setAngle(((Math.random() * 4) | 0) * 90);
      this.spawn(img, b.x + (Math.random() - 0.5) * 2, b.y + (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 20, -Math.random() * 10, T.boneRadius, true);
    }
    // too many on the floor: the oldest start fading
    const bones = this.bodies.filter((o) => o.bone);
    for (let k = 0; bones.length - k > T.boneMax; k++) bones[k].deadT = Math.max(bones[k].deadT, T.boneLife - 1.5);
    if (Math.random() < 0.4) this.h.sfx.play('puff', { vol: 0.3 });
  }

  // ------------------------------------------------------------------ drawing

  /** Everything to whole view pixels, the stomach rocking under it. */
  private place() {
    const bx = this.vx + SX + Math.round(this.ox);
    const by = SY + Math.round(this.oy);
    this.stomach.setPosition(bx, by);
    this.acidImg.setPosition(bx, by);
    const flick = Math.floor(this.time * 7);
    for (const b of this.bodies) {
      if (!b.dead) {
        const odd = (flick + (b.phase * 4) | 0) % 2;
        // tumbling in, then flailing in the acid (the grabbed pose), scrambling on the dry heap
        const f = b.air ? (odd ? 'held0' : 'fall') : b.wet ? (odd ? 'held0' : 'held1') : odd ? 'panic0' : 'panic1';
        b.sprite.setFrame(Assets.frame(b.sprite.texture.key, f)).setAngle(b.air ? Math.floor(b.spin) * 90 : 0);
      }
      b.sprite.setPosition(bx + Math.round(b.x * S), by + Math.round(b.y * S) - (b.dead && !b.bone ? 2 : 0));
    }
  }

  private drawAcid() {
    const d = this.img.data;
    d.fill(0);
    const body = P.monster;
    const lite = P.monsterLight;
    const bubble = Math.floor(this.time * 6);
    for (let x = 0; x < N; x++) {
      const top = this.surface(x + 0.5);
      for (let y = Math.max(0, Math.floor(top)); y < N; y++) {
        if (!this.mask[y * N + x]) continue;
        const k = (y * N + x) * 4;
        const edge = y + 0.5 - top < 1;
        const fizz = !edge && ((x * 7 + y * 13 + bubble) % 53 === 0);
        const c = edge || fizz ? lite : body;
        d[k] = (c >> 16) & 255;
        d[k + 1] = (c >> 8) & 255;
        d[k + 2] = c & 255;
        d[k + 3] = edge ? 255 : 170;
      }
    }
    this.acidTex.getContext().putImageData(this.img, 0, 0);
    this.acidTex.refresh();
  }

  cheatWin() {
    if (this.ending < 0) this.end(true);
  }

  finish() {
    for (const o of this.objs) o.destroy();
    this.objs = [];
    this.bodies = [];
    this.stands.destroy();
    this.h.scene.registry.set('miniMeter', null);
    this.unhookParticles();
    this.h.monster.setVisible(true);
  }
}
