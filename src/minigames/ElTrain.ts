import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { EL_END, EL_GRIPS, EL_SIDE } from '../assets/art/eltrain';
import { Depth, GAME_HEIGHT, GAME_WIDTH, Score } from '../config/game';
import { ElTrainTuning as T } from '../config/minigames';
import { Palette as P, hex } from '../config/palette';
import type { ElStation } from '../entities/ElStation';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';

type Phase = 'reach' | 'car' | 'swap' | 'finale' | 'end';

/** A rider in a side car: position along the floor (car px), hop height, speeds, HP, how squashed. */
interface Rider {
  s: Phaser.GameObjects.Sprite;
  u: number;
  h: number;
  vu: number;
  vh: number;
  hp: number;
  squash: number;
  /** When the fingertip last knocked them (s). */
  knocked: number;
}

/** A rider clinging on in the finale car (end view), then falling into her mouth. */
interface Clinger {
  s: Phaser.GameObjects.Sprite;
  gx: number;
  gy: number;
  grip: number;
  falling: boolean;
  vy: number;
}

/** Layout (view pixels): the side car's centre; the end car's centre; her mouth. */
const SIDE_C = { x: 8 + EL_SIDE.w / 2, y: 118 };
const END_C = { x: GAME_WIDTH / 2, y: 74 };
const MOUTH_Y = 182;
/** The hand sheet (121x67 frames, pointing right): the finger's rows and where the fingertip starts. */
const HAND = { w: 121, h: 67, fingerY: 18.5, tipW: 18 };
/** Depths: night, her face, the car, its riders, the pool, the finger. */
const D = { sky: Depth.monster + 3, face: Depth.monster + 3.5, car: Depth.monster + 5, rig: Depth.monster + 8, maw: Depth.monster + 3.6, fall: Depth.monster + 7 };

const randIn = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const POOL_KEY = 'elPool';

/**
 * El Train: the train stopped on the elevated track gets the finger. Two cars cut open from the
 * side: A / D tilt the car (the riders slide and pile up), F shoves her finger in through the open
 * end (it keeps sliding back out); riders it pins against the far wall or the pile get squeezed
 * until they burst, and the blood pools and sloshes with the tilt. Then the last car, seen end-on
 * with its floor torn out, hangs over her open mouth: WASD shakes it until the riders let go and
 * drop in. Eat them all before the clock runs out; the win squeezes the whole train.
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
  private tip!: Phaser.GameObjects.Image;
  private shaft!: Phaser.GameObjects.Image;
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
  /** The fingertip's left edge (car px) and its speed into the car (px/s). */
  private tipU: number = EL_SIDE.right + 14;
  private tipV = 0;
  private stains = 0;

  // finale
  private endCar: Phaser.GameObjects.Container | null = null;
  private maw: Phaser.GameObjects.Image | null = null;
  private mouthX = GAME_WIDTH / 2;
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
    this.add(scene.add.rectangle(this.wx(GAME_WIDTH / 2), GAME_HEIGHT / 2, GAME_WIDTH + 40, GAME_HEIGHT + 40, P.night).setDepth(D.sky));
    let x = -10;
    while (x < GAME_WIDTH + 10) {
      const w = 20 + Math.round(Math.random() * 30);
      const h = 30 + Math.round(Math.random() * 70);
      this.add(scene.add.rectangle(this.wx(x + w / 2), GAME_HEIGHT - h / 2, w, h, Math.random() < 0.5 ? P.navy : P.slate).setDepth(D.sky + 0.05));
      for (let i = 0; i < 3; i++) {
        if (Math.random() < 0.6) this.add(scene.add.rectangle(this.wx(Math.round(x + 4 + Math.random() * (w - 8))), Math.round(GAME_HEIGHT - h + 6 + Math.random() * (h - 12)), 2, 2, P.yellow).setDepth(D.sky + 0.06));
      }
      x += w + 2;
    }
    for (let i = 0; i < 30; i++) {
      this.add(scene.add.rectangle(this.wx(Math.round(Math.random() * GAME_WIDTH)), Math.round(Math.random() * 110), 1, 1, Math.random() < 0.5 ? P.white : P.yellow).setDepth(D.sky + 0.02));
    }
  }

  /** Her hand from the side (light or dark), mirrored to point left, cut into fingertip, finger and hand. */
  private handTexture(): string {
    const { scene, monster } = this.h;
    const tone = monster.def.skin === 'dark' ? 1 : 0;
    const key = `elHand${tone}`;
    if (scene.textures.exists(key)) return key;
    const tex = scene.textures.createCanvas(key, HAND.w, HAND.h)!;
    const ctx = tex.getContext();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(HAND.w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(scene.textures.get('sideHand').getSourceImage() as CanvasImageSource, tone * HAND.w, 0, HAND.w, HAND.h, 0, 0, HAND.w, HAND.h);
    tex.add('tip', 0, 0, 0, HAND.tipW, HAND.h);
    tex.add('shaft', 0, HAND.tipW, 0, 1, HAND.h);
    tex.add('hand', 0, HAND.tipW + 1, 0, HAND.w - HAND.tipW - 1, HAND.h);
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

  /** A side car rolls in from the right, full of riders. */
  private buildCar() {
    const { scene } = this.h;
    const car = this.add(scene.add.container(this.wx(GAME_WIDTH + EL_SIDE.w / 2 + 40), SIDE_C.y).setDepth(D.car));
    this.car = car;
    car.add(scene.add.image(-EL_SIDE.w / 2, -EL_SIDE.h / 2, 'elSide', Assets.frame('elSide', 'main')).setOrigin(0));
    // the blood pool on the floor (drawn in front of their feet)
    if (!scene.textures.exists(POOL_KEY)) scene.textures.createCanvas(POOL_KEY, this.level.length * 2, 12);
    this.poolTex = scene.textures.get(POOL_KEY) as Phaser.Textures.CanvasTexture;
    this.level.fill(0);
    this.pool = scene.add.image(this.lu(EL_SIDE.left), this.lv(EL_SIDE.floor - 12), POOL_KEY).setOrigin(0);
    this.drawPool();
    const n = Math.round(randIn(T.riders));
    this.riders = [];
    for (let i = 0; i < n; i++) {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      const u = EL_SIDE.left + 12 + Math.random() * (EL_SIDE.right - EL_SIDE.left - 30);
      const s = scene.add.sprite(this.lu(u), this.lv(EL_SIDE.floor), `civ${v}`).setOrigin(0.5, 1).setScale(2).play(`civ${v}_panic`);
      s.anims.setProgress(Math.random());
      this.riders.push({ s, u, h: 0, vu: 0, vh: 0, hp: T.hp, squash: 0, knocked: -9 });
    }
    car.add(this.riders.map((r) => r.s));
    car.add(this.pool);
    this.carTotal = n;
    this.carSquished = 0;
    this.tilt = 0;
    this.tiltVel = 0;
    scene.tweens.add({ targets: car, x: this.wx(SIDE_C.x), duration: T.roll * 1000, ease: 'Quad.Out' });
    this.h.sfx.play('rumble', { x: car.x, vol: 0.6 });
  }

  /** The hand and finger: rides the car's tilt, outside its open right end. */
  private buildRig() {
    const { scene } = this.h;
    const key = this.handTexture();
    const rig = this.add(scene.add.container(this.wx(SIDE_C.x), SIDE_C.y).setDepth(D.rig));
    this.rig = rig;
    this.tip = scene.add.image(0, 0, key, 'tip').setOrigin(0).setScale(2);
    this.shaft = scene.add.image(0, 0, key, 'shaft').setOrigin(0).setScale(2);
    this.hand = scene.add.image(0, 0, key, 'hand').setOrigin(0).setScale(2);
    rig.add([this.shaft, this.hand, this.tip]);
    this.tipU = EL_SIDE.right + 60;
    this.tipV = 0;
    this.placeFinger();
  }

  private placeFinger() {
    const y = Math.round(this.lv(EL_SIDE.floor - 12) - HAND.fingerY * 2);
    const tip = Math.round(this.tipU);
    // the hand stops at the car's end; past that the finger reaches in on its own
    const handU = Math.max(EL_SIDE.right + 8, tip + HAND.tipW * 2 + 8);
    const len = handU - tip - HAND.tipW * 2;
    this.tip.setPosition(this.lu(tip), y);
    this.shaft.setPosition(this.lu(tip + HAND.tipW * 2), y).setScale(Math.max(1, len), 2);
    this.hand.setPosition(this.lu(handU), y);
  }

  // ------------------------------------------------------------------ loop

  protected update(dt: number) {
    this.phaseTime += dt;
    if (this.phase === 'car' || this.phase === 'swap' || this.phase === 'finale') {
      this.timeLeft -= dt;
      this.drawClock();
      if (this.hint && this.phaseTime > T.hintTime) {
        this.showHint(null);
        this.hint = false;
      }
      if (this.timeLeft <= 0) return this.lose();
    }
    switch (this.phase) {
      case 'reach':
        if (this.phaseTime > T.reach) {
          this.h.monster.setVisible(false);
          this.backdrop();
          this.buildCar();
          this.buildRig();
          this.hookParticles();
          this.go('car');
          this.showHint('A / D TILT   F SHOVE YOUR FINGER IN');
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
        if (this.phaseTime > T.outro) this.done = true;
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
    this.showClock(`CAR ${this.carNo + 1}/3  LEFT ${left}   ${s}`, s <= 10);
  }

  // ------------------------------------------------------------------ side cars

  private updateCar(dt: number, live: boolean) {
    const { input } = this.h;
    const car = this.car;
    if (!car || !this.rig) return;
    // tilt: A / D lean the car on a spring (it sloshes back)
    const target = live ? (input.down('left') ? -T.tilt : 0) + (input.down('right') ? T.tilt : 0) : 0;
    const was = this.tiltVel;
    this.tiltVel += ((target - this.tilt) * T.tiltStiff - this.tiltVel * T.tiltDamp) * dt;
    this.tilt += this.tiltVel * dt;
    car.rotation = this.tilt;
    this.rig.setPosition(car.x, car.y).setRotation(this.tilt);
    const jerk = Math.abs(this.tiltVel - was) / Math.max(dt, 1e-3);
    // the finger: F shoves it in, it always slides back out
    const pressed = live && input.pressed('mini');
    if (pressed) this.tipV = Math.min(T.maxSpeed, Math.max(0, this.tipV) + T.push);
    this.tipV -= T.pull * dt;
    this.tipU -= this.tipV * dt;
    const rest = EL_SIDE.right + 14;
    if (this.tipU > rest) {
      this.tipU = rest;
      this.tipV = Math.max(0, this.tipV);
    }
    this.moveRiders(dt, jerk, pressed);
    this.placeFinger();
    this.flowPool(dt);
    this.drawPool();
    if (live && this.carDone()) this.nextCar();
  }

  private moveRiders(dt: number, jerk: number, pressed: boolean) {
    const g = T.gravity;
    const along = g * Math.sin(this.tilt);
    const down = g * Math.cos(this.tilt);
    const rs = this.riders;
    for (const r of rs) {
      if (r.h > 0 || r.vh > 0) {
        r.vh -= down * dt;
        r.h += r.vh * dt;
        if (r.h <= 0) {
          r.h = 0;
          r.vh = 0;
        }
      } else if (jerk > 25 && Math.random() < 0.2) {
        r.vh = T.hop * (0.5 + Math.random());
      }
      r.vu += along * dt;
      if (r.h === 0) r.vu -= Math.sign(r.vu) * Math.min(Math.abs(r.vu), T.friction * dt);
      r.vu = Phaser.Math.Clamp(r.vu, -220, 220);
      r.u += r.vu * dt;
    }
    if (!rs.length) return;
    // keep them apart, between the far wall and the fingertip (or the near wall)
    const half = 6;
    const uL = EL_SIDE.left + half;
    const uR = Math.min(this.tipU, EL_SIDE.right) - half;
    rs.sort((a, b) => a.u - b.u);
    const n = rs.length;
    const fingerIn = this.tipU < EL_SIDE.right;
    for (let i = n - 1; i >= 0; i--) {
      const cap = i === n - 1 ? uR : rs[i + 1].u - T.space;
      if (rs[i].u > cap) {
        // shoved by the fingertip (or by the one it shoved)
        if (fingerIn && this.tipV > 30) {
          // a fresh hit (not already moving with the finger) knocks them about
          if (i === n - 1 && this.time > rs[i].knocked + 0.3 && rs[i].vu > -this.tipV + 40) {
            rs[i].knocked = this.time;
            rs[i].hp -= (T.knock * this.tipV) / T.maxSpeed;
            if (rs[i].h === 0) rs[i].vh = T.hop * 0.6;
          }
          rs[i].vu = Math.min(rs[i].vu, -this.tipV);
        } else rs[i].vu = Math.min(rs[i].vu, 0);
        rs[i].u = cap;
      }
    }
    if (rs[0].u < uL) {
      // the pile doesn't fit between the wall and the finger: squeeze
      let space = n > 1 ? (uR - uL) / (n - 1) : uR - uL;
      const least = n > 1 ? T.squeezed : -4;
      if (space < least) {
        this.tipU = (n > 1 ? uL + (n - 1) * T.squeezed : uL - 4) + half;
        this.tipV = Math.min(this.tipV, 0);
        space = least;
      }
      const squash = n > 1 ? Phaser.Math.Clamp(1 - space / T.space, 0, 1) : 1;
      rs.forEach((r, i) => {
        r.u = uL + i * Math.max(space, 0);
        r.vu = 0;
        // the ones right at the fingertip take the most
        const w = Math.pow(T.falloff, n - 1 - i);
        r.squash = squash * (0.4 + 0.6 * w);
        r.hp -= w * (T.crush * squash * dt + (pressed ? T.pressHit * (0.5 + squash) : 0));
      });
      if (pressed && Math.random() < 0.4) this.h.popups.squeal(Math.random() < 0.5 ? 'SQUEEZE!' : 'EEK!', this.world(rs[n - 1].u, EL_SIDE.floor - 30).x, this.world(rs[n - 1].u, EL_SIDE.floor - 30).y);
    } else {
      for (let i = 0; i < n; i++) {
        const floor = i === 0 ? uL : rs[i - 1].u + T.space;
        if (rs[i].u < floor) {
          rs[i].u = floor;
          rs[i].vu = Math.max(rs[i].vu, 0);
        }
        rs[i].squash = Math.max(0, rs[i].squash - dt * 3);
      }
    }
    for (const r of [...rs]) {
      if (r.hp <= 0) {
        this.burst(r);
        continue;
      }
      r.s
        .setPosition(Math.round(this.lu(r.u)), Math.round(this.lv(EL_SIDE.floor - r.h)))
        .setScale(2 * (1 - r.squash * 0.45), 2 * (1 + r.squash * 0.15))
        .setFlipX(r.vu < -5 ? true : r.vu > 5 ? false : r.s.flipX);
    }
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

  private burst(r: Rider) {
    const { fx, popups, events, cam, hitStop } = this.h;
    const p = this.world(r.u, EL_SIDE.floor - 10);
    fx.blood(p.x, p.y, 50, 210, 0, 1.3);
    fx.gibs(p.x, p.y, (Math.random() * 5) | 0, 0, 150);
    popups.word('squish', p.x, p.y - 22);
    events.emitT('kill', 1, false);
    events.emitT('score', Score.squish * 2, p.x, p.y - 12);
    cam.shake(0.3);
    hitStop.trigger(3);
    const c = Math.floor((r.u - EL_SIDE.left) / 2);
    for (let i = -3; i <= 3; i++) {
      const k = c + i;
      if (k >= 0 && k < this.level.length) this.level[k] = Math.min(T.poolMax, this.level[k] + T.burstPool / 7);
    }
    r.s.destroy();
    this.riders.splice(this.riders.indexOf(r), 1);
    this.carSquished++;
  }

  private carDone(): boolean {
    if (!this.riders.length) return true;
    const deep = this.tipU <= EL_SIDE.left + 6 + (this.riders.length - 1) * T.squeezed + 20;
    return deep && this.carSquished >= Math.ceil(this.carTotal * T.clearShare);
  }

  /** This car's done: the stragglers pop, the finger pulls out, the car rolls on, the next one comes. */
  private nextCar() {
    const { scene, sfx } = this.h;
    this.go('swap');
    for (const r of [...this.riders]) this.burst(r);
    this.banner(this.carNo === 0 ? 'NEXT CAR!' : 'LAST CAR!', 0.6);
    sfx.play('crunch', { x: this.car!.x });
    scene.tweens.add({ targets: this, tipU: EL_SIDE.right + 60, duration: 300, ease: 'Quad.In' });
    this.tipV = 0;
    const car = this.car!;
    scene.time.delayedCall(450, () => {
      if (this.phase !== 'swap') return;
      scene.tweens.add({
        targets: car,
        x: this.wx(-EL_SIDE.w / 2 - 40),
        duration: T.roll * 1000,
        ease: 'Quad.In',
        onComplete: () => {
          if (this.phase !== 'swap') return;
          this.h.fx.release(this.wx(-40), -200, this.wx(GAME_WIDTH + 40), GAME_HEIGHT + 100, 0.3);
          car.destroy();
          this.car = null;
          this.carNo++;
          if (this.carNo < 2) {
            this.buildCar();
            this.go('car');
          } else this.buildFinale();
        },
      });
    });
  }

  // ------------------------------------------------------------------ blood

  /** While a car is on screen, blood lands on its floor (into the pool) and sticks to its walls. */
  private hookParticles() {
    const { fx, destruction } = this.h;
    fx.fx.floorAt = (x, y) => this.floorAt(x, y);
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
    if (!this.car) return null;
    const p = this.local(x, y);
    if (p.u < EL_SIDE.left || p.u > EL_SIDE.right || p.v > EL_SIDE.floor + 2) return null;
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

  private stain(x: number, y: number, tint: number): boolean {
    if (!this.car || this.stains > 600 || Math.random() < 0.3) return false;
    const p = this.local(x, y);
    if (p.u < 2 || p.u > EL_SIDE.w - 2 || p.v < 3 || p.v > EL_SIDE.floor - 1) return false;
    this.stains++;
    const big = Math.random() < 0.3;
    const img = this.h.scene.add.image(Math.round(this.lu(p.u)), Math.round(this.lv(p.v)), 'particles', Assets.frame('particles', big ? 'px2' : 'px1')).setTint(tint);
    // over the walls, behind the riders
    this.car.addAt(img, 1);
    return true;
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
  private buildFinale() {
    const { scene, monster } = this.h;
    this.rig?.setVisible(false);
    this.go('finale');
    const faceKey = `face_${monster.def.id}`;
    if (scene.textures.exists(faceKey)) {
      const tex = scene.textures.get(faceKey).getSourceImage() as HTMLImageElement;
      const m = monster.def.faceMouth ?? { x: Math.round(tex.width / 2), y: Math.round(tex.height * 0.75) };
      const face = this.add(scene.add.image(this.wx(GAME_WIDTH / 2), MOUTH_Y - m.y * 3, faceKey).setOrigin(0.5, 0).setScale(3).setDepth(D.face));
      this.mouthX = this.wx(GAME_WIDTH / 2 + (m.x - tex.width / 2) * 3);
      face.y = Math.round(face.y);
    } else this.mouthX = this.wx(GAME_WIDTH / 2);
    this.maw = this.add(scene.add.image(this.mouthX, MOUTH_Y, 'elMaw', Assets.frame('elMaw', 'open')).setDepth(D.maw));
    const car = this.add(scene.add.container(this.wx(END_C.x), -80).setDepth(D.car));
    this.endCar = car;
    car.add(scene.add.image(0, 0, 'elEnd', Assets.frame('elEnd', 'main')));
    const n = Math.round(randIn(T.finale));
    const spots = Phaser.Utils.Array.Shuffle([...EL_GRIPS]).slice(0, n);
    this.clingers = spots.map((g) => {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      const hang = g.kind === 'strap';
      const s = scene.add
        .sprite(g.x - EL_END.w / 2, g.y - EL_END.h / 2, `civ${v}`)
        .setOrigin(0.5, hang ? 0.1 : 1)
        .setScale(2)
        .play(`civ${v}_${hang ? 'held' : 'panic'}`);
      car.add(s);
      return { s, gx: g.x - EL_END.w / 2, gy: g.y - EL_END.h / 2, grip: T.grip[g.kind] * (0.8 + Math.random() * 0.4), falling: false, vy: 0 };
    });
    this.finaleTotal = n;
    this.eaten = 0;
    scene.tweens.add({ targets: car, y: END_C.y, duration: T.roll * 1000, ease: 'Back.Out' });
    this.showHint('W A S D: SHAKE THEM LOOSE!');
    this.hint = true;
    this.banner('DINNER TIME!', 0.7);
  }

  private updateFinale(dt: number) {
    const { input } = this.h;
    const car = this.endCar;
    if (!car) return;
    const live = this.phaseTime > T.roll;
    const sh = this.shake;
    if (live) {
      if (input.pressed('left')) sh.vx -= T.jolt;
      if (input.pressed('right')) sh.vx += T.jolt;
      if (input.pressed('up')) sh.vy -= T.jolt;
      if (input.pressed('down')) sh.vy += T.jolt;
    }
    sh.vx += (-sh.x * T.shakeStiff - sh.vx * T.shakeDamp) * dt;
    sh.vy += (-sh.y * T.shakeStiff - sh.vy * T.shakeDamp) * dt;
    sh.x += sh.vx * dt;
    sh.y += sh.vy * dt;
    if (live) car.setPosition(Math.round(this.wx(END_C.x) + sh.x), Math.round(END_C.y + sh.y)).setRotation(sh.vx * 0.0006);
    const energy = Math.min(1.5, Math.hypot(sh.vx, sh.vy) / T.jolt);
    for (const c of [...this.clingers]) {
      if (c.falling) {
        this.fall(c, dt);
        continue;
      }
      // they swing against the shake, and slip
      c.s.setPosition(Math.round(c.gx - sh.vx * 0.03), Math.round(c.gy - sh.vy * 0.02));
      if (!live) continue;
      c.grip -= energy * T.gripLoss * dt;
      if (energy > 0.6 && Math.random() < dt * 3) this.h.popups.squeal(Math.random() < 0.5 ? 'HOLD ON!' : 'NOOO!', car.x + c.gx, car.y + c.gy - 20);
      if (c.grip <= 0) this.letGo(c);
    }
    if (this.eaten >= this.finaleTotal) this.win();
  }

  /** Lost their grip: out through the floor. */
  private letGo(c: Clinger) {
    const car = this.endCar!;
    const cs = Math.cos(car.rotation);
    const sn = Math.sin(car.rotation);
    const p = { x: car.x + c.s.x * cs - c.s.y * sn, y: car.y + c.s.x * sn + c.s.y * cs };
    car.remove(c.s);
    this.add(c.s);
    c.s.setPosition(Math.round(p.x), Math.round(p.y)).setDepth(D.fall).setOrigin(0.5, 0.5);
    c.s.play(`${c.s.texture.key}_held`);
    c.falling = true;
    c.vy = 20;
    this.h.popups.squeal('AAAH!', p.x, p.y - 16);
  }

  private fall(c: Clinger, dt: number) {
    c.vy += 520 * dt;
    const x = c.s.x + (this.mouthX - c.s.x) * Math.min(1, dt * 4);
    const y = c.s.y + c.vy * dt;
    c.s.setPosition(Math.round(x), Math.round(y)).setFlipY(Math.floor(this.time * 8) % 2 === 0);
    if (y >= MOUTH_Y - 6) this.gulp(c);
  }

  private gulp(c: Clinger) {
    const { scene, fx, popups, events, monster } = this.h;
    c.s.destroy();
    this.clingers.splice(this.clingers.indexOf(c), 1);
    this.eaten++;
    this.maw?.setFrame(Assets.frame('elMaw', 'gulp'));
    scene.time.delayedCall(140, () => this.maw?.active && this.maw.setFrame(Assets.frame('elMaw', 'open')));
    fx.blood(this.mouthX, MOUTH_Y - 4, 8, 90, 0, 1);
    popups.word('eat', this.mouthX, MOUTH_Y - 30);
    events.emitT('kill', 1, true);
    events.emitT('score', Score.eat, this.mouthX, MOUTH_Y - 20);
    monster.heal(T.gulpHeal);
    popups.text(`+${T.gulpHeal} HP`, this.mouthX + 20, MOUTH_Y - 16, P.monsterLight);
    this.h.cam.shake(0.2);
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
    this.banner('ALL EATEN!', 1, true);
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

  /** Back on the street: she grabs the whole train and wrings it out. */
  private squeezeTrain() {
    const { scene, monster, fx, cam, hitStop, events, popups } = this.h;
    this.backToStreet();
    monster.faceToward(this.station.x);
    monster.scriptPose('squeeze', 1.6);
    const train = this.station.train;
    const hand = monster.point('squeeze');
    scene.tweens.add({
      targets: train,
      x: hand.x,
      y: hand.y + 10,
      scaleX: 0.4,
      scaleY: 0.8,
      duration: 350,
      ease: 'Quad.In',
      onComplete: () => {
        scene.tweens.add({ targets: train, scaleX: 0.12, scaleY: 0.5, duration: 250, onComplete: () => train.setVisible(false) });
        const p = monster.point('squeeze');
        fx.blood(p.x, p.y, 160, 320, 0, 1.8);
        fx.bloodFountain(p.x, p.y, 1400);
        for (let i = 0; i < 4; i++) fx.gibs(p.x, p.y, (Math.random() * 5) | 0, Math.random() * 2 - 1, 240);
        fx.metal(p.x, p.y, [P.silver, P.navy, P.gray], 24, 200, 0);
        fx.glass(p.x, p.y, 16);
        cam.shake(1);
        cam.wobble(0.08);
        hitStop.trigger(4);
        events.emitT('kill', T.trainKills, false);
        events.emitT('score', T.bonus, p.x, p.y - 30);
        popups.comment('SQUEEZED!', p.x, p.y - 40);
        this.victory();
        scene.time.delayedCall(1700, () => monster.victoryPose(1.4));
      },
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
    this.pool = null;
    this.riders = [];
    this.clingers = [];
    this.h.fx.release(this.wx(-60), -1000, this.wx(GAME_WIDTH + 60), GAME_HEIGHT + 100);
  }

  finish() {
    if (this.set.length) this.clearSet();
    this.unhookParticles();
    this.h.monster.setVisible(true);
  }
}
