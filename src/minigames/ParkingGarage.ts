import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { GARAGE_RINGS } from '../assets/art/garage';
import { CAR_MODELS, VEHICLE_COLORS, type CarModel } from '../assets/art/vehicles';
import { Depth, FLOOR_HEIGHT, GAME_HEIGHT, Score, TILE } from '../config/game';
import { GarageTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { Garage } from '../entities/Garage';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';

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
 * Parking garage: a close-up of the top deck, a fist hovering over each half. The beat
 * alternates left / right: hit A or D on it (PERFECT 2 damage, GOOD 1; off the beat or the
 * wrong key 0.5 and a short lock). Every `floorHp` the deck pancakes onto the one below
 * (the cars on it crunch, the camera steps down) and the beat speeds up. Down to the
 * ground floor: A+D together for the final slam, the garage implodes and its cars rain
 * on the street. Out of time: it stays.
 */
export class ParkingGarage extends MiniGame {
  readonly title = 'NO PARKING!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;

  private fists: Fist[] = [];
  private custom = false;
  private fistKey = '';
  private pads: Record<Side, Phaser.GameObjects.Image> | null = null;
  private ring: Phaser.GameObjects.Image | null = null;
  private clock: Phaser.GameObjects.BitmapText | null = null;
  private hint: Phaser.GameObjects.BitmapText | null = null;

  private cars: Parked[] = [];
  /** Crushed cars from the decks above, lying on this one (scenery; launched at the end). */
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
  }

  private get b() {
    return this.garage.building;
  }

  private get deckY() {
    return Math.round(this.b.topY());
  }

  private focusOn(deckY: number): CamFocus {
    return { x: this.garage.x, y: deckY - T.focusLift, zoom: T.zoom, tilt: T.tilt, lens: T.lens };
  }

  private fistX(side: Side) {
    return Math.round(this.garage.x + side * (this.b.width / 2) * T.spread);
  }

  private get hoverY() {
    return this.deckY - T.hover;
  }

  // ------------------------------------------------------------------ set-up

  protected start() {
    const { scene, monster } = this.h;
    // in the close-up she's two fists over the deck
    monster.setVisible(false);
    this.fistKey = `fist_${monster.def.skin}`;
    const own = `fist_${monster.def.id}`;
    this.custom = scene.textures.exists(own) && scene.textures.exists(`arm_${monster.def.id}`);
    for (const side of [-1, 1] as Side[]) {
      const x = this.fistX(side);
      const shadow = scene.add.image(x, this.deckY + 2, this.fistKey, Assets.frame(this.fistKey, 'shadow')).setOrigin(0.5, 1).setAlpha(0.35).setDepth(Depth.props + 2);
      const img = this.custom
        ? scene.add.image(x, this.hoverY - 80, own)
        : scene.add.image(x, this.hoverY - 80, this.fistKey, Assets.frame(this.fistKey, 'fist'));
      img.setOrigin(0.5, 1).setDepth(Depth.popups - 1).setFlipX(side < 0);
      const arm = this.custom ? scene.add.image(x, 0, `arm_${monster.def.id}`).setOrigin(0.5).setDepth(Depth.popups - 2).setFlipX(side < 0) : null;
      scene.tweens.add({ targets: img, y: this.hoverY, duration: 500, delay: side < 0 ? 0 : 120, ease: 'Back.Out' });
      this.fists.push({ side, img, arm, shadow, t: 0 });
    }
    const py = this.deckY + 26;
    this.pads = {
      [-1]: scene.add.image(this.fistX(-1), py, 'garage', Assets.frame('garage', 'padA')).setDepth(Depth.popups),
      [1]: scene.add.image(this.fistX(1), py, 'garage', Assets.frame('garage', 'padD')).setDepth(Depth.popups),
    } as Record<Side, Phaser.GameObjects.Image>;
    this.ring = scene.add.image(0, py, 'garage', Assets.frame('garage', 'ring0')).setDepth(Depth.popups).setVisible(false);
    this.clock = scene.add.bitmapText(this.garage.x, py - 6, 'font', '').setOrigin(0.5).setDepth(Depth.popups);
    this.hint = scene.add.bitmapText(this.garage.x, this.deckY + 13, 'font', 'A / D ON THE BEAT').setOrigin(0.5).setLetterSpacing(-1).setTint(P.yellow).setDepth(Depth.popups);
    this.stockDeck();
    News.breaking(scene.registry, 'garage-start');
  }

  /** Park a few cars on the (new) top deck and let some people loose between them. */
  private stockDeck() {
    const { scene } = this.h;
    const y = this.deckY;
    const room = this.b.width - 8;
    const n = Math.min(Math.round(randIn(T.cars)), Math.floor(room / 34));
    for (let i = 0; i < n; i++) {
      const model = CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0];
      const x = Math.round(this.b.x + 4 + (room * (i + 0.5)) / n + (Math.random() * 6 - 3));
      const img = scene.add
        .image(x, y + 1, 'vehicles', Assets.frame('vehicles', `${model}_drive0`))
        .setOrigin(0.5, 1)
        .setFlipX(Math.random() < 0.5)
        .setDepth(Depth.props + 1);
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
      .setDepth(Depth.props + 3)
      .setFlipX(dir < 0)
      .play(`civ${v}_panic`);
    this.tinies.push({ sprite, dir, speed: randIn(T.tinySpeed), turn: 0.5 + Math.random() * 1.5 });
  }

  // ------------------------------------------------------------------ loop

  protected update(dt: number) {
    this.phaseTime += dt;
    this.updateFists(dt);
    this.updateTinies(dt);
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('pound');
        break;
      case 'pound':
        if (this.hint && this.phaseTime > T.hintTime) {
          this.hint.destroy();
          this.hint = null;
        }
        this.pound(dt);
        break;
      case 'slam':
        this.slamPrompt(dt);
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

  /** The beat: the metronome, the pads and ring, judging presses, the clock. */
  private pound(dt: number) {
    const { input, sfx } = this.h;
    this.timeLeft -= dt;
    this.clock?.setText(String(Math.max(0, Math.ceil(this.timeLeft)))).setTint(this.timeLeft < 5 ? P.bloodLight : P.white);
    if (this.timeLeft <= 0) return this.timeUp();
    this.lock = Math.max(0, this.lock - dt);
    if (this.pause > 0) {
      this.pause -= dt;
      this.showBeat(false);
      return;
    }
    this.t += dt;
    const w = this.gap * T.window;
    if (this.t >= this.beatAt && this.ticked < this.beat) {
      this.ticked = this.beat;
      sfx.play('tick', { rate: this.side === -1 ? 1 : 1.2 });
    }
    // the window closed: on to the next beat (a miss costs nothing but time)
    if (this.t > this.beatAt + w) {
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

  private showBeat(on: boolean) {
    const pads = this.pads!;
    const w = this.gap * T.window;
    const lit = on && !this.beatHit && Math.abs(this.t - this.beatAt) <= w;
    for (const s of [-1, 1] as Side[]) pads[s].setFrame(Assets.frame('garage', `pad${s < 0 ? 'A' : 'D'}${lit && s === this.side ? 'Lit' : ''}`));
    const ring = this.ring!;
    const k = (this.beatAt - this.t) / this.gap;
    ring.setVisible(on && !this.beatHit && k > -0.05 && k <= 1);
    ring.setX(this.fistX(this.side)).setFrame(Assets.frame('garage', `ring${Phaser.Math.Clamp(Math.floor((1 - k) * GARAGE_RINGS), 0, GARAGE_RINGS - 1)}`));
  }

  private press(side: Side) {
    if (this.lock > 0 || this.pause > 0) return;
    const { popups } = this.h;
    const d = Math.abs(this.t - this.beatAt);
    const w = this.gap * T.window;
    const x = this.fistX(side);
    if (side === this.side && !this.beatHit && d <= w) {
      const perfect = d <= w * T.perfect;
      this.beatHit = true;
      popups.word(perfect ? 'perfect' : 'good', x, this.deckY - 46, perfect ? P.yellow : P.white);
      this.slam(side, perfect ? T.perfectHit : T.goodHit, perfect ? 0.35 : 0.25);
      this.nextBeat();
    } else {
      this.lock = T.sloppyLock;
      this.slam(side, T.sloppyHit, 0.12);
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
      } else if (this.phase === 'pound' || this.phase === 'intro') {
        if (this.phaseTime > 0.6 || this.phase === 'pound') f.img.y = this.hoverY + (Math.floor(now / 260 + (f.side < 0 ? 0 : 1)) % 2);
      }
      f.shadow.setPosition(x, this.deckY + 2);
      const h = Phaser.Math.Clamp((this.deckY - f.img.y) / (T.hover + 30), 0, 1);
      const sw = this.custom ? f.img.width / 28 : 1;
      f.shadow.setScale((1.1 - 0.4 * h) * sw * f.img.scaleX, 1).setAlpha((0.5 - 0.25 * h) * f.img.alpha);
      if (f.arm) {
        const s = f.img.scaleX;
        f.arm
          .setScale(s)
          .setPosition(Math.round(f.img.x + f.side * T.armOffset[0] * s), Math.round(f.img.y - f.img.height * s + T.armOffset[1] * s))
          .setAlpha(f.img.alpha)
          .setVisible(f.img.visible);
      }
    }
  }

  /** One fist comes down on its half of the deck. */
  private slam(side: Side, damage: number, shake: number) {
    const f = this.fists.find((k) => k.side === side)!;
    f.t = 0.0001;
    this.h.scene.time.delayedCall(T.downTime * 1000, () => {
      if (this.done || this.phase !== 'pound') return;
      this.impact(this.fistX(side), shake, damage >= T.perfectHit);
      this.dmg += damage;
      if (this.dmg >= T.floorHp) this.pancake();
    });
  }

  /** Whatever is under the fist: people, cars, the concrete. */
  private impact(x: number, shake: number, big: boolean) {
    const { fx, sfx, cam, hitStop, events, popups } = this.h;
    const y = this.deckY;
    sfx.play('punch', { x, rate: big ? 0.9 : 1.1 });
    cam.shake(shake);
    if (big) hitStop.trigger(2);
    fx.dust(x, y, big ? 8 : 4, 12, 14);
    fx.debris(x, y - 1, [P.concrete, P.concreteDark, P.gray], big ? 6 : 3, 120);
    this.crack(x);
    const hit = this.tinies.filter((t) => Math.abs(t.sprite.x - x) <= T.reach);
    for (const t of hit) this.squishTiny(t);
    if (hit.length) {
      events.emitT('kill', hit.length, false);
      events.emitT('score', Score.squish * 2 * hit.length, x, y - 20);
      popups.word('squish', x, y - 16, P.yellow);
    }
    for (const c of this.cars) if (!c.crushed && Math.abs(c.img.x - x) <= T.reach + 6) this.crushCar(c);
  }

  /** Crack a deck tile or two near x (looks only: the deck goes when the beat says so). */
  private crack(x: number) {
    const b = this.b;
    const top = b.floors[b.floors.length - 1];
    if (!top) return;
    const col = Phaser.Math.Clamp(Math.floor((x - b.x) / TILE) + Phaser.Math.Between(-1, 1), 0, b.cols - 1);
    for (const row of top.tiles) {
      const t = row[col];
      if (t.state >= 2 || Math.random() < 0.4) continue;
      t.state++;
      b.refreshTile(t);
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
    c.img.setFrame(Assets.frame('vehicles', `${c.model}_flat`));
    const col = VEHICLE_COLORS[c.model];
    fx.metal(c.img.x, this.deckY - 4, [col.body, col.dark, col.light], 12, 130, 1);
    fx.glass(c.img.x, this.deckY - 5, 6);
    popups.word('crunch', c.img.x, this.deckY - 22, P.white);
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
    const { scene, destruction, events, popups, cam, sfx } = this.h;
    const b = this.b;
    this.dmg = 0;
    this.decks++;
    const n = this.tinies.length;
    for (const t of [...this.tinies]) this.squishTiny(t);
    if (n) events.emitT('kill', n, false);
    if (this.decks === 1) this.garage.dropSign();
    destruction.collapseFloor(b, b.floors.length - 1);
    sfx.play('crumble', { x: this.garage.x });
    const y = this.deckY;
    // the cars come down with it, flattened
    for (const c of this.cars) {
      if (!c.crushed) this.crushCar(c);
      this.wrecks.push(c.img);
      scene.tweens.add({ targets: c.img, y: y + 1, duration: 260, ease: 'Quad.In' });
    }
    for (const w of this.wrecks) if (!this.cars.some((c) => c.img === w)) scene.tweens.add({ targets: w, y: y + 1, duration: 260, ease: 'Quad.In' });
    this.cars = [];
    popups.text(`DECK ${this.decks} DOWN!`, this.garage.x, y - 40, P.yellow, 1, 12);
    cam.focus(this.focusOn(y));
    for (const f of this.fists) f.shadow.setY(y + 2);
    this.gap = Math.max(T.minGap, this.gap * T.accel);
    this.pause = T.floorPause;
    // restart the beat on the left after the pause
    this.t = 0;
    this.beat = 0;
    this.ticked = -1;
    this.beatAt = this.gap;
    this.beatHit = false;
    for (const p of [this.pads![-1], this.pads![1], this.ring!, this.clock!]) p.y += FLOOR_HEIGHT;
    this.hint?.setY(this.hint.y + FLOOR_HEIGHT);
    if (b.floors.length <= 1) {
      this.go('slam');
      this.banner('BOTH FISTS!', 0.8);
      this.showBeat(false);
      this.hint?.destroy();
      this.hint = scene.add.bitmapText(this.garage.x, y + 13, 'font', 'A + D: SLAM!').setOrigin(0.5).setLetterSpacing(-1).setTint(P.yellow).setDepth(Depth.popups);
      this.h.sfx.play('power', { x: this.garage.x });
    } else {
      scene.time.delayedCall(T.floorPause * 500, () => this.stockDeck());
    }
  }

  /** Both fists up high, swelling: A and D together (or wait) for the last slam. */
  private slamPrompt(_dt: number) {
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

  /** The payoff: both fists through the roof, the garage folds and spits its cars out over the street. */
  private implode() {
    const { scene, fx, sfx, cam, hitStop, events, destruction, popups, traffic } = this.h;
    this.go('finale');
    this.won = true;
    this.showBeat(false);
    this.hint?.destroy();
    this.hint = null;
    this.clock?.setVisible(false);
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
      scene.cameras.main.flash(140, 255, 255, 255);
      const n = this.tinies.length;
      for (const t of [...this.tinies]) this.squishTiny(t);
      for (const c of this.cars) if (!c.crushed) this.crushCar(c);
      for (let i = 0; i < 10; i++) {
        const px = b.x + Math.random() * b.width;
        fx.debris(px, y - 2, [P.concrete, P.concreteDark, P.gray, P.steel], 10, 260, px < x ? -0.5 : 0.5);
        fx.glass(px, y - 4, 6);
      }
      fx.dustWave(x, y, b.width + 40, 60);
      // every car in the place comes flying out
      for (const img of [...this.wrecks, ...this.cars.map((c) => c.img)]) img.destroy();
      this.wrecks = [];
      this.cars = [];
      for (let i = 0; i < T.wrecks; i++) {
        const dir = i % 2 === 0 ? -1 : 1;
        const v = traffic.spawn(CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0], b.x + 6 + Math.random() * (b.width - 12), dir);
        v.setPosition(v.x, y - 6 - Math.random() * 12);
        traffic.fling(v, dir * randIn(T.wreckVx), randIn(T.wreckVy));
      }
      const kills = n + T.baseKills;
      events.emitT('kill', kills, false);
      events.emitT('score', T.bonus, x, y - 40);
      popups.text(`${T.wrecks} CARS AIRBORNE!`, x, y - 44, P.yellow, 1, 16);
      events.emitT('quake', x, y, 300);
      this.banner('NO PARKING!', 1, true);
      sfx.play('fanfare');
      News.breaking(scene.registry, 'garage-win');
      b.doomed = true;
      destruction.levelBuilding(b, 110);
      for (const f of this.fists) scene.tweens.add({ targets: f.img, y: GAME_HEIGHT + 260, alpha: 0, delay: 250, duration: 900, ease: 'Quad.In' });
    });
    this.pullBack(900);
  }

  /** The clock ran out: one sulky thump and the garage stays. */
  private timeUp() {
    const { scene } = this.h;
    this.go('finale');
    this.showBeat(false);
    this.clock?.setVisible(false);
    this.banner("TIME'S UP!", 0.4);
    News.breaking(scene.registry, 'garage-fail');
    this.h.sfx.play('miss');
    for (const f of this.fists) scene.tweens.add({ targets: f.img, y: f.img.y - 120, alpha: 0, delay: 500, duration: 700, ease: 'Quad.In' });
    this.pullBack(1300);
  }

  /** Back to the street: she reappears (and poses if she won). */
  private pullBack(delayMs: number) {
    const { scene, cam, monster } = this.h;
    scene.time.delayedCall(delayMs, () => {
      cam.focus({ x: this.garage.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
      this.clearSet();
      monster.setVisible(true);
      if (this.won) {
        monster.victoryPose(T.poseTime);
        this.victory();
      } else this.defeat();
    });
  }

  /** Strike the fists, pads, people and cars (the decks' cars only exist in the close-up). */
  private clearSet() {
    for (const f of this.fists) {
      f.img.destroy();
      f.arm?.destroy();
      f.shadow.destroy();
    }
    this.fists = [];
    if (this.pads) for (const s of [-1, 1] as Side[]) this.pads[s].destroy();
    this.pads = null;
    this.ring?.destroy();
    this.ring = null;
    this.clock?.destroy();
    this.clock = null;
    this.hint?.destroy();
    this.hint = null;
    for (const t of this.tinies) t.sprite.destroy();
    this.tinies = [];
    for (const c of this.cars) c.img.destroy();
    for (const w of this.wrecks) w.destroy();
    this.cars = [];
    this.wrecks = [];
  }

  finish() {
    this.clearSet();
    this.h.monster.setVisible(true);
  }
}
