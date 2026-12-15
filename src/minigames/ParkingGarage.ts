import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { GARAGE_RINGS } from '../assets/art/garage';
import { CAR_MODELS, VEHICLE_COLORS, carFrame, type CarModel } from '../assets/art/vehicles';
import { Depth, GAME_HEIGHT, GROUND_Y, Score, TILE } from '../config/game';
import { GarageTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { Building } from '../entities/Building';
import type { Garage } from '../entities/Garage';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';
import { STAGE_DEPTH } from './SkyBarStage';

type Phase = 'intro' | 'pound' | 'slam' | 'finale';
/** -1 = left fist (A), 1 = right fist (D). */
type Side = -1 | 1;

interface Fist {
  side: Side;
  img: Phaser.GameObjects.Image;
  arm: Phaser.GameObjects.Image | null;
  shadow: Phaser.GameObjects.Image;
  /** 0 hovering, >0 seconds into a slam (down, then rising). */
  t: number;
}

interface Parked {
  img: Phaser.GameObjects.Image;
  model: CarModel;
  crushed: boolean;
}

interface Tiny {
  sprite: Phaser.GameObjects.Sprite;
  dir: number;
  speed: number;
  /** Seconds until they lose their nerve and turn around. */
  turn: number;
}

const randIn = ([a, b]: [number, number]) => a + Math.random() * (b - a);

/**
 * Parking garage: a close-up of the top deck (shot on a set: a garage almost as wide as the
 * view, in front of the real one), a fist hovering over each half. The beat alternates left /
 * right: hit A or D on it (PERFECT 2 damage, GOOD 1; off the beat or the wrong key 0.5 and a
 * short lock). Every `floorHp` the deck pancakes onto the one below (the cars on it crunch,
 * the camera steps down) and the beat speeds up. Down to the ground floor: A+D together for
 * the final slam, the garage implodes and its cars rain on the street. Out of time: it stays
 * (as many decks down as were flattened).
 */
export class ParkingGarage extends MiniGame {
  readonly title = 'NO PARKING!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;

  /** The set: the close-up's garage. */
  private set!: Building;
  /** The real street behind it, hidden while the set stands. */
  private hidden: Phaser.GameObjects.GameObject[] = [];

  private fists: Fist[] = [];
  private face: Phaser.GameObjects.Image | null = null;
  private faceOffset = 0;
  private custom = false;
  private fistKey = '';
  private hint = false;

  private cars: Parked[] = [];
  /** Crushed cars from the decks above, lying on this one (scenery; gone with the set). */
  private wrecks: Phaser.GameObjects.Image[] = [];
  private tinies: Tiny[] = [];
  private trickle = 0;

  /** The beat: index (even = A, odd = D), when it falls (s on the beat clock), already hit. */
  private beat = 0;
  private beatAt = 0;
  private beatHit = false;
  private ticked = -1;
  private t = 0;
  private gap = T.firstGap;
  private lock = 0;
  /** A hit pad stays lit until then (scene time, ms). */
  private flashSide: Side = -1;
  private flashUntil = 0;
  private pause = 0;
  private dmg = 0;
  private timeLeft = T.time;
  private decks = 0;
  private won = false;
  /** Slam prompt: when each key was last pressed (phase time). */
  private slamL = -9;
  private slamR = -9;

  constructor(private garage: Garage) {
    super();
    this.focus = this.focusOn(garage.building.topY());
    this.clearRadius = (T.stageCols * TILE) / 2 + 20;
  }

  private get b() {
    return this.set;
  }

  private get deckY() {
    return Math.round(this.set ? this.set.topY() : this.garage.building.topY());
  }

  private focusOn(deckY: number): CamFocus {
    return { x: this.garage.x, y: deckY - T.focusLift, zoom: T.zoom, tilt: T.tilt, lens: T.lens };
  }

  private fistX(side: Side) {
    return Math.round(this.garage.x + side * ((T.stageCols * TILE) / 2) * T.spread);
  }

  private get hoverY() {
    return this.deckY - T.hover;
  }

  /** The hit window (± s) at the current tempo. */
  private get window() {
    return Math.max(T.minWindow, this.gap * T.window);
  }

  // ------------------------------------------------------------------ set-up

  protected start() {
    const { scene, monster, destruction } = this.h;
    const real = this.garage.building;
    // the set: the same garage, nearly as wide as the view, in front of the real one (hidden meanwhile)
    const w = T.stageCols * TILE;
    this.set = destruction.addStage(Math.round(this.garage.x - w / 2), T.stageCols, real.floors.length, 'garage', Math.floor(Math.random() * 1e6), STAGE_DEPTH);
    for (const f of real.floors) if (f.blitter.visible) this.hide(f.blitter);
    this.garage.signAt(this.set.right - 2, this.set.topY() + 2);
    // in the close-up she's a face behind the top deck and two fists over it
    monster.setVisible(false);
    this.face = this.backdropFace(this.garage.x, this.deckY, T.faceDrop);
    this.faceOffset = this.face.y - this.deckY;
    this.fistKey = `fist_${monster.def.skin}`;
    const own = `fist_${monster.def.id}`;
    this.custom = scene.textures.exists(own) && scene.textures.exists(`arm_${monster.def.id}`);
    for (const side of [-1, 1] as Side[]) {
      const x = this.fistX(side);
      const shadow = scene.add.image(x, this.deckY + 2, this.fistKey, Assets.frame(this.fistKey, 'shadow')).setOrigin(0.5, 1).setAlpha(0.35).setDepth(Depth.props + 2);
      const img = this.custom
        ? scene.add.image(x, this.hoverY - 80, own)
        : scene.add.image(x, this.hoverY - 80, this.fistKey, Assets.frame(this.fistKey, 'fist'));
      // the art is her left fist: mirrored for the right
      img.setOrigin(0.5, 1).setDepth(Depth.popups - 1).setFlipX(side > 0);
      const arm = this.custom ? scene.add.image(x, 0, `arm_${monster.def.id}`).setOrigin(0.5).setDepth(Depth.popups - 2).setFlipX(side > 0) : null;
      scene.tweens.add({ targets: img, y: this.hoverY, duration: 500, delay: side < 0 ? 0 : 120, ease: 'Back.Out' });
      this.fists.push({ side, img, arm, shadow, t: 0 });
    }
    this.showHint('A / D ON THE BEAT');
    this.hint = true;
    this.drawClock();
    this.stockDeck();
    News.breaking(scene.registry, 'garage-start');
  }

  private hide(o: Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown }) {
    o.setVisible(false);
    this.hidden.push(o);
  }

  /** Park cars on the (new) top deck and let some people loose between them. */
  private stockDeck() {
    const { scene } = this.h;
    const y = this.deckY;
    const room = this.b.width - 12;
    const n = Math.min(Math.round(randIn(T.cars)), Math.floor(room / 36));
    for (let i = 0; i < n; i++) {
      const model = CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0];
      const x = Math.round(this.b.x + 6 + (room * (i + 0.5)) / n + (Math.random() * 8 - 4));
      const img = scene.add
        .image(x, y + 1, 'vehicles', Assets.frame('vehicles', carFrame(model, 'drive')))
        .setOrigin(0.5, 1)
        .setFlipX(Math.random() < 0.5)
        .setDepth(STAGE_DEPTH + 0.1);
      this.cars.push({ img, model, crushed: false });
    }
    const people = Math.round(randIn(T.tinies));
    for (let i = 0; i < people; i++) this.addTiny(this.b.x + 6 + Math.random() * (this.b.width - 12));
    this.trickle = T.trickle;
  }

  private addTiny(x: number) {
    const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
    const dir = Math.random() < 0.5 ? -1 : 1;
    const sprite = this.h.scene.add
      .sprite(Math.round(x), this.deckY, `civ${v}`)
      .setOrigin(0.5, 1)
      .setDepth(STAGE_DEPTH + 0.2)
      .setFlipX(dir < 0)
      .play(`civ${v}_panic`);
    this.tinies.push({ sprite, dir, speed: randIn(T.tinySpeed), turn: 0.5 + Math.random() * 1.5 });
  }

  // ------------------------------------------------------------------ loop

  protected update(dt: number) {
    this.phaseTime += dt;
    // the face sinks with the top deck as the decks pancake
    if (this.face) this.face.y = Math.round(this.deckY + this.faceOffset);
    this.updateFists(dt);
    this.updateTinies(dt);
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('pound');
        break;
      case 'pound':
        if (this.hint && this.phaseTime > T.hintTime) {
          this.showHint(null);
          this.hint = false;
        }
        this.pound(dt);
        break;
      case 'slam':
        this.slamPrompt();
        break;
      case 'finale':
        if (this.phaseTime > T.outro) this.done = true;
        break;
    }
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
    if (p === 'pound') {
      this.t = 0;
      this.beatAt = this.gap;
    }
  }

  private drawClock() {
    const s = Math.max(0, Math.ceil(this.timeLeft));
    this.showClock(`${s}`, s <= 5);
  }

  /** The beat: the metronome, the pads and ring, judging presses, the clock. */
  private pound(dt: number) {
    const { input, sfx } = this.h;
    this.timeLeft -= dt;
    this.drawClock();
    if (this.timeLeft <= 0) return this.timeUp();
    this.lock = Math.max(0, this.lock - dt);
    if (this.pause > 0) {
      this.pause -= dt;
      this.showBeat(false);
      return;
    }
    this.t += dt;
    if (this.t >= this.beatAt && this.ticked < this.beat) {
      this.ticked = this.beat;
      sfx.play('tick', { rate: this.side === -1 ? 1 : 1.2 });
    }
    // the window closed: on to the next beat (a miss costs nothing but time)
    if (this.t > this.beatAt + this.window) {
      if (!this.beatHit) this.h.popups.text('MISS', this.fistX(this.side), this.deckY - 8, P.silver, 1, 8);
      this.nextBeat();
    }
    this.showBeat(true);
    if (input.pressed('left')) this.press(-1);
    if (input.pressed('right')) this.press(1);
  }

  /** The side whose turn it is. */
  private get side(): Side {
    return this.beat % 2 === 0 ? -1 : 1;
  }

  private nextBeat() {
    this.beat++;
    this.beatAt += this.gap;
    this.beatHit = false;
  }

  /**
   * The pads: the ring closes in on the next beat's pad over the whole gap (starting right after
   * the previous beat), the pad flashes on its tick, and on a hit.
   */
  private showBeat(on: boolean) {
    const flash = this.h.scene.time.now < this.flashUntil ? this.flashSide : 0;
    if (!on) return this.showPads({ lit: flash, ringSide: this.side, ring: -1 });
    // this beat's tick has gone by (its window may still be open): the ring is already on the next one
    const past = this.beatHit || this.t > this.beatAt + T.ringLinger;
    const at = past ? this.beatAt + this.gap : this.beatAt;
    const side: Side = past ? (-this.side as Side) : this.side;
    const k = (at - this.t) / this.gap;
    const ring = k <= 1 ? Phaser.Math.Clamp(Math.floor((1 - k) * GARAGE_RINGS), 0, GARAGE_RINGS - 1) : -1;
    const onTick = !this.beatHit && Math.abs(this.t - this.beatAt) <= T.tickFlash;
    this.showPads({ lit: flash || (onTick ? this.side : 0), ringSide: side, ring });
  }

  private press(side: Side) {
    if (this.lock > 0 || this.pause > 0) return;
    const w = this.window;
    // a little early for the next beat (this one slipped by): that one counts
    if (side !== this.side && !this.beatHit && Math.abs(this.t - (this.beatAt + this.gap)) <= w) this.nextBeat();
    const d = Math.abs(this.t - this.beatAt);
    if (side === this.side && !this.beatHit && d <= w) {
      const perfect = d <= w * T.perfect;
      this.beatHit = true;
      this.showJudge(perfect);
      this.flashSide = side;
      this.flashUntil = this.h.scene.time.now + T.tickFlash * 1000 * 2;
      this.slam(side, perfect ? T.perfectHit : T.goodHit, perfect ? T.perfectBoost : 1);
      this.nextBeat();
    } else {
      this.lock = T.sloppyLock;
      this.slam(side, T.sloppyHit, 0.5);
    }
  }

  // ------------------------------------------------------------------ fists

  private updateFists(dt: number) {
    const now = this.h.scene.time.now;
    for (const f of this.fists) {
      const x = this.fistX(f.side);
      f.img.x = x;
      if (f.t > 0) {
        f.t += dt;
        const k = f.t < T.downTime ? f.t / T.downTime : Math.max(0, 1 - (f.t - T.downTime) / T.riseTime);
        f.img.y = Math.round(this.hoverY + (this.deckY + 2 - this.hoverY) * k);
        if (f.t > T.downTime + T.riseTime) f.t = 0;
      } else if (this.phase === 'pound' || (this.phase === 'intro' && this.phaseTime > 0.6)) {
        f.img.y = this.hoverY + (Math.floor(now / 260 + (f.side < 0 ? 0 : 1)) % 2);
      }
      f.shadow.setPosition(x, this.deckY + 2);
      const h = Phaser.Math.Clamp((this.deckY - f.img.y) / (T.hover + 30), 0, 1);
      const sw = this.custom ? f.img.width / 28 : 1;
      f.shadow.setScale((1.1 - 0.4 * h) * sw * f.img.scaleX, 1).setAlpha((0.5 - 0.25 * h) * f.img.alpha);
      if (f.arm) {
        const s = f.img.scaleX;
        f.arm
          .setScale(s, f.img.scaleY)
          .setPosition(Math.round(f.img.x - f.side * T.armOffset[0] * s), Math.round(f.img.y - f.img.height * f.img.scaleY + T.armOffset[1] * s))
          .setAlpha(f.img.alpha)
          .setVisible(f.img.visible);
      }
    }
  }

  /** One fist comes down on its half of the deck; `boost` scales the impact (PERFECT > 1, sloppy < 1). */
  private slam(side: Side, damage: number, boost: number) {
    const f = this.fists.find((k) => k.side === side)!;
    f.t = 0.0001;
    this.h.scene.time.delayedCall(T.downTime * 1000, () => {
      if (this.done || this.phase !== 'pound') return;
      this.impact(f, boost);
      this.dmg += damage;
      if (this.dmg >= T.floorHp) this.pancake();
    });
  }

  /** Whatever is under the fist: people, cars, the concrete. And a lot of noise about it. */
  private impact(f: Fist, boost: number) {
    const { fx, sfx, cam, hitStop, events, popups, scene } = this.h;
    const x = this.fistX(f.side);
    const y = this.deckY;
    const big = boost > 1;
    sfx.play('punch', { x, rate: big ? 0.85 : 1.1 });
    if (big) sfx.play('stomp', { x, vol: 0.6 });
    cam.shake(T.shake * boost);
    cam.wobble(-f.side * T.wobble * boost);
    if (big) {
      hitStop.trigger(3);
      cam.lensHit(0.5);
    }
    // the comic star, the sparks and grit along the deck, the dust
    const star = scene.add
      .image(x, y - 4, 'garage', Assets.frame('garage', 'smack'))
      .setDepth(Depth.popups - 3)
      .setScale(T.smackScale * boost * 0.6)
      .setAngle(Math.random() * 40 - 20);
    scene.tweens.add({ targets: star, scale: T.smackScale * boost, alpha: 0, duration: 180, ease: 'Quad.Out', onComplete: () => star.destroy() });
    fx.smack(x, y, boost);
    fx.dust(x, y, Math.round(6 * boost), 14, 16);
    fx.debris(x, y - 1, [P.concrete, P.concreteDark, P.gray], Math.round(4 * boost), 140);
    if (boost >= 1) popups.word('punch', x + f.side * 14, y - 30);
    // the fist squashes on the concrete
    scene.tweens.add({ targets: f.img, scaleX: 1.18, scaleY: 0.82, duration: 50, yoyo: true, ease: 'Quad.Out' });
    this.crack(x);
    const hit = this.tinies.filter((t) => Math.abs(t.sprite.x - x) <= T.reach);
    for (const t of hit) this.squishTiny(t);
    if (hit.length) {
      events.emitT('kill', hit.length, false);
      events.emitT('score', Score.squish * 2 * hit.length, x, y - 20);
      popups.word('squish', x, y - 16);
    }
    for (const c of this.cars) if (!c.crushed && Math.abs(c.img.x - x) <= T.reach + 8) this.crushCar(c);
  }

  /** Crack a deck tile or two near x (looks only: the deck goes when the beat says so). */
  private crack(x: number) {
    const b = this.b;
    const top = b.floors[b.floors.length - 1];
    if (!top) return;
    for (let k = 0; k < 2; k++) {
      const col = Phaser.Math.Clamp(Math.floor((x - b.x) / TILE) + Phaser.Math.Between(-2, 2), 0, b.cols - 1);
      for (const row of top.tiles) {
        const t = row[col];
        if (t.state >= 2 || Math.random() < 0.4) continue;
        t.state++;
        b.refreshTile(t);
      }
    }
  }

  private squishTiny(t: Tiny) {
    const { fx, sfx } = this.h;
    const x = t.sprite.x;
    const y = this.deckY;
    fx.squish(x, y);
    fx.blood(x, y - 2, 36, 170, 0, 1.3);
    fx.gibs(x, y - 3, (Math.random() * 5) | 0, 0, 120);
    sfx.play('splat', { x, rate: 0.9 + Math.random() * 0.3 });
    t.sprite.destroy();
    this.tinies.splice(this.tinies.indexOf(t), 1);
  }

  private crushCar(c: Parked) {
    const { fx, popups, events } = this.h;
    c.crushed = true;
    c.img.setFrame(Assets.frame('vehicles', carFrame(c.model, 'flat')));
    const col = VEHICLE_COLORS[c.model];
    fx.metal(c.img.x, this.deckY - 4, [col.body, col.dark, col.light], 12, 130, 1);
    fx.glass(c.img.x, this.deckY - 5, 6);
    popups.word('crunch', c.img.x, this.deckY - 22);
    events.emitT('score', Score.carCrush, c.img.x, this.deckY - 14);
    events.emitT('wrecked', c.img.x);
  }

  // ------------------------------------------------------------------ people

  private updateTinies(dt: number) {
    if (this.phase === 'pound' && this.pause <= 0) {
      this.trickle -= dt;
      if (this.trickle <= 0 && this.tinies.length < T.maxTinies) {
        this.trickle = T.trickle;
        // out of the stairwell at one end of the deck
        this.addTiny(Math.random() < 0.5 ? this.b.x + 5 : this.b.right - 5);
      }
    }
    const x0 = this.b.x + 4;
    const x1 = this.b.right - 4;
    for (const t of this.tinies) {
      t.turn -= dt;
      if (t.turn <= 0) {
        t.turn = 0.6 + Math.random() * 1.4;
        if (Math.random() < 0.5) t.dir = -t.dir;
      }
      t.sprite.x += t.dir * t.speed * dt;
      if (t.sprite.x < x0 || t.sprite.x > x1) {
        t.sprite.x = Phaser.Math.Clamp(t.sprite.x, x0, x1);
        t.dir = -t.dir;
      }
      t.sprite.setY(this.deckY).setFlipX(t.dir < 0);
    }
  }

  // ------------------------------------------------------------------ decks

  /** The deck gives: everything on it crunches down onto the next one. */
  private pancake() {
    const { scene, destruction, events, popups, cam, sfx, fx } = this.h;
    const b = this.b;
    this.dmg = 0;
    this.decks++;
    const n = this.tinies.length;
    for (const t of [...this.tinies]) this.squishTiny(t);
    if (n) events.emitT('kill', n, false);
    const oldY = this.deckY;
    destruction.collapseFloor(b, b.floors.length - 1);
    sfx.play('crumble', { x: this.garage.x });
    const y = this.deckY;
    // whatever was lying up there (gore, splats) falls with it, out to the edges of the view
    fx.release(b.x - 40, oldY - 200, b.right + 40, y - 3);
    this.garage.signAt(this.set.right - 2, y + 2);
    // the cars come down with it, flattened
    for (const c of this.cars) {
      if (!c.crushed) this.crushCar(c);
      this.wrecks.push(c.img);
    }
    for (const w of this.wrecks) scene.tweens.add({ targets: w, y: y + 1, duration: 260, ease: 'Quad.In' });
    this.cars = [];
    popups.comment(`DECK ${this.decks} DOWN!`, this.garage.x, y - 40);
    cam.focus(this.focusOn(y));
    cam.wobble(0.06 * (Math.random() < 0.5 ? -1 : 1));
    this.gap = Math.max(T.minGap, this.gap * T.accel);
    this.pause = T.floorPause;
    // restart the beat on the left after the pause
    this.t = 0;
    this.beat = 0;
    this.ticked = -1;
    this.beatAt = this.gap;
    this.beatHit = false;
    if (b.floors.length <= 1) {
      this.go('slam');
      this.banner('BOTH FISTS!', 0.8);
      this.showBeat(false);
      this.showHint('A + D: SLAM!');
      this.hint = true;
      sfx.play('power', { x: this.garage.x });
    } else {
      scene.time.delayedCall(T.floorPause * 500, () => this.stockDeck());
    }
  }

  /** Both fists up high, swelling: A and D together (or wait) for the last slam. */
  private slamPrompt() {
    const { input, cam } = this.h;
    const k = Math.min(1, this.phaseTime / 0.8);
    for (const f of this.fists) {
      f.t = 0;
      f.img.setScale(1 + 0.3 * k);
      f.img.y = Math.round(this.hoverY - 16 * k);
    }
    cam.shake(0.03 + 0.12 * k);
    if (input.pressed('left')) this.slamL = this.phaseTime;
    if (input.pressed('right')) this.slamR = this.phaseTime;
    const both = Math.abs(this.slamL - this.slamR) < 0.25 && this.slamL > 0.3 && this.slamR > 0.3;
    if (both || this.phaseTime > T.slamTimeout) this.implode();
  }

  // ------------------------------------------------------------------ endings

  cheatWin() {
    if (this.phase === 'finale') return;
    this.implode();
  }

  private endHud() {
    this.showHint(null);
    this.hint = false;
    this.showClock(null);
    this.showPads(null);
  }

  /** The payoff: both fists through the roof, the garage folds and spits its cars out over the street. */
  private implode() {
    const { scene, fx, sfx, cam, hitStop, events, destruction, popups, traffic } = this.h;
    this.go('finale');
    this.won = true;
    this.endHud();
    const b = this.b;
    const x = this.garage.x;
    for (const f of this.fists) scene.tweens.add({ targets: f.img, y: this.deckY + 4, duration: 70 });
    scene.time.delayedCall(70, () => {
      const y = this.deckY;
      sfx.play('boom', { x });
      sfx.play('rumble', { x });
      hitStop.trigger(8);
      cam.shake(1);
      cam.lensHit(1);
      cam.wobble(0.1);
      scene.cameras.main.flash(140, 255, 255, 255);
      for (const side of [-1, 1] as Side[]) fx.smack(this.fistX(side), y, 2.2);
      const n = this.tinies.length;
      for (const t of [...this.tinies]) this.squishTiny(t);
      for (const c of this.cars) if (!c.crushed) this.crushCar(c);
      for (let i = 0; i < 12; i++) {
        const px = b.x + Math.random() * b.width;
        fx.debris(px, y - 2, [P.concrete, P.concreteDark, P.gray, P.steel], 10, 260, px < x ? -0.5 : 0.5);
        fx.glass(px, y - 4, 6);
      }
      fx.dustWave(x, y, b.width + 40, 70);
      // every car in the place comes flying out
      for (const img of [...this.wrecks, ...this.cars.map((c) => c.img)]) img.destroy();
      this.wrecks = [];
      this.cars = [];
      for (let i = 0; i < T.wrecks; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const v = traffic.spawn(CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0], b.x + 8 + Math.random() * (b.width - 16), dir);
        v.setPosition(v.x, y - 6 - Math.random() * 12);
        traffic.fling(v, dir * randIn(T.wreckVx), randIn(T.wreckVy));
      }
      const kills = n + T.baseKills;
      events.emitT('kill', kills, false);
      events.emitT('score', T.bonus, x, y - 40);
      popups.comment(`${T.wrecks} CARS AIRBORNE!`, x, y - 44);
      events.emitT('quake', x, y, 300);
      this.banner('NO PARKING!', 1, true);
      sfx.play('fanfare');
      News.breaking(scene.registry, 'garage-win');
      this.garage.dropSign();
      // the set folds, and the real garage behind it with it
      destruction.levelBuilding(b, 110);
      const real = this.garage.building;
      real.doomed = true;
      destruction.levelBuilding(real, 110);
      for (const f of this.fists) scene.tweens.add({ targets: f.img, y: GAME_HEIGHT + 260, alpha: 0, delay: 250, duration: 900, ease: 'Quad.In' });
    });
    this.pullBack(900);
  }

  /** The clock ran out: the fists give up and the garage stays (minus the decks already flattened). */
  private timeUp() {
    const { scene } = this.h;
    this.go('finale');
    this.endHud();
    this.banner("TIME'S UP!", 0.4);
    News.breaking(scene.registry, 'garage-fail');
    this.h.sfx.play('miss');
    for (const f of this.fists) scene.tweens.add({ targets: f.img, y: f.img.y - 120, alpha: 0, delay: 500, duration: 700, ease: 'Quad.In' });
    this.pullBack(1300);
  }

  /** Back to the street: strike the set, she reappears (and poses if she won). */
  private pullBack(delayMs: number) {
    const { scene, cam, monster, destruction } = this.h;
    scene.time.delayedCall(delayMs, () => {
      cam.focus({ x: this.garage.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
      this.clearSet();
      monster.setVisible(true);
      if (this.won) {
        monster.victoryPose(T.poseTime);
        this.victory();
      } else {
        // the real garage loses the decks the set lost
        const real = this.garage.building;
        this.garage.signAt(null);
        const drop = Math.min(this.decks, real.floors.length - 1);
        for (let i = 0; i < drop; i++) scene.time.delayedCall(250 + i * 220, () => real.floors.length > 1 && destruction.collapseFloor(real, real.floors.length - 1, true));
        this.defeat();
      }
    });
  }

  /** Strike the set: fists, people, cars, its building; give the street back. */
  private clearSet() {
    this.face?.destroy();
    this.face = null;
    for (const f of this.fists) {
      f.img.destroy();
      f.arm?.destroy();
      f.shadow.destroy();
    }
    this.fists = [];
    this.endHud();
    for (const t of this.tinies) t.sprite.destroy();
    this.tinies = [];
    for (const c of this.cars) c.img.destroy();
    for (const w of this.wrecks) w.destroy();
    this.cars = [];
    this.wrecks = [];
    if (this.set) {
      // anything resting on what's left of the set falls to the street
      this.h.fx.release(this.set.x - 2, -1000, this.set.right + 2, GROUND_Y - 3);
      this.h.destruction.removeStage(this.set);
    }
    for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    this.hidden = [];
  }

  finish() {
    this.clearSet();
    this.h.monster.setVisible(true);
  }
}
