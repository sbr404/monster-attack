import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { FURNITURE, FURNITURE_KINDS, ROOM, type FurnitureKind } from '../assets/art/apartment';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GAME_HEIGHT, GAME_WIDTH, Score } from '../config/game';
import { ApartmentTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { Flat } from '../entities/Flat';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame, miniFace } from './MiniGame';

type Phase = 'intro' | 'hunt' | 'finale';

interface Piece {
  kind: FurnitureKind;
  sprite: Phaser.GameObjects.Image;
  x: number;
  w: number;
  h: number;
  hp: number;
  wrecked: boolean;
  cactus: boolean;
  /** The revealed cactus (once the piece hiding it is wrecked). */
  spiky: Phaser.GameObjects.Image | null;
  inside: Tiny[];
  /** Blood stuck on it (moves with its wiggle, goes when it's wrecked). */
  splats: Phaser.GameObjects.Image[];
  /** Seconds to the next wiggle; > 0 `wig` = wiggling now. */
  nextWiggle: number;
  wig: number;
}

interface Tiny {
  sprite: Phaser.GameObjects.Sprite;
  speed: number;
  /** Where they're running: a piece to hide in, or the door (null). */
  goal: Piece | null;
  hidden: boolean;
}

/** Layout of the shot (view pixels at zoom 1; the view is GAME_WIDTH x GAME_HEIGHT). */
const PAD = ROOM.pad;
const FLOOR_TOP = ROOM.floorTop;
const BASE = 176;
const LANE: [number, number] = [184, 194];
const HOLE = ROOM.hole;
/** Her face (2x portrait centre) and the hand (centre) relative to the hole's centre: eyes up top, the fist low (its lower half behind the wall). */
const FACE_Y = -6;
const HAND_Y = 64;
/** The fingertip (nail) on the hand sprite, from its centre at scale 1. */
const TIP = { x: 18, y: -29 };
const AIM_X: [number, number] = [14, GAME_WIDTH - 14];
const AIM_Y: [number, number] = [104, 196];
const BIG: FurnitureKind[] = ['sofa', 'wardrobe', 'fridge', 'bed'];
/** Depths: the night, her face, her hand, the room, its furniture, people, the finger. */
const D = { sky: Depth.monster + 3, face: Depth.monster + 3.2, hand: Depth.monster + 3.5, room: Depth.monster + 5, piece: Depth.monster + 6, tiny: Depth.monster + 7, finger: Depth.monster + 9 };

const randIn = ([a, b]: [number, number]) => a + Math.random() * (b - a);

/**
 * Apartment Squish: the camera is inside a tiny flat; her hand pokes in through a hole torn in
 * the back wall (her face peeking behind it). People hide in the furniture: a piece with someone
 * in it wiggles now and then. Steer the aim with the arrows, F pokes: a tiny under the fingertip
 * is squished; furniture gets wrecked (big pieces take two pokes) and squishes whoever was inside,
 * the rest bolt for another hiding place (or the door, when nothing is left). One piece hides a
 * cactus: poking it stuns the finger and hurts. Squish `goal` before the clock runs out.
 */
export class ApartmentSquish extends MiniGame {
  readonly title = 'KNOCK KNOCK!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;
  /** View origin in the world (top-left of the shot). */
  private vx: number;
  private readonly vy = 0;

  private set: Phaser.GameObjects.GameObject[] = [];
  private face: Phaser.GameObjects.Image | null = null;
  private hand!: Phaser.GameObjects.Image;
  /** The hand's rest spot (view, smoothed) and how far it's still raised (intro) / lifted away (finale). */
  private hx = HOLE.cx;
  private hy = HOLE.cy + HAND_Y;
  private lift = GAME_HEIGHT;
  private faceY = 0;
  private timers: Phaser.Time.TimerEvent[] = [];
  private finger!: Phaser.GameObjects.Image;
  private reticle!: Phaser.GameObjects.Image;
  private pieces: Piece[] = [];
  private tinies: Tiny[] = [];

  private aimX = GAME_WIDTH / 2;
  private aimY = 160;
  /** Poke progress (s, -1 = none) and where it's going. */
  private poke = -1;
  private pokeX = 0;
  private pokeY = 0;
  private resolved = false;
  private stun = 0;
  private timeLeft = T.time;
  private squished = 0;
  private won = false;
  private hint = false;

  constructor(private flat: Flat) {
    super();
    this.vx = Math.round(flat.x - GAME_WIDTH / 2);
    this.focus = { x: flat.x, y: GAME_HEIGHT / 2, zoom: T.zoom, tilt: 0, lens: T.lens };
  }

  /** View coordinates → world. */
  private wx(x: number) {
    return this.vx + x;
  }

  private wy(y: number) {
    return this.vy + y;
  }

  // ------------------------------------------------------------------ set-up

  protected start() {
    const { scene, monster } = this.h;
    monster.setVisible(false);
    this.buildRoom();
    // blood flying at the wall sticks to the wallpaper, not the street hidden behind it
    this.h.destruction.stainScreen = (x, y, tint) => this.stain(x, y, tint);
    this.furnish();
    this.people();
    this.showHint('ARROWS AIM  F POKES  WATCH FOR WIGGLES');
    this.hint = true;
    this.drawClock();
    News.breaking(scene.registry, 'flat-start');
  }

  private buildRoom() {
    const { scene, monster } = this.h;
    this.add(scene.add.image(this.wx(-PAD), this.wy(-PAD), 'aptRoom', Assets.frame('aptRoom', 'main')).setOrigin(0).setDepth(D.room));
    // through the hole: the night, her face looking in, her hand
    this.add(scene.add.rectangle(this.wx(HOLE.cx), this.wy(HOLE.cy), HOLE.rx * 2 + 30, HOLE.ry * 2 + 30, P.night).setDepth(D.sky));
    for (let i = 0; i < 34; i++) {
      const sx = HOLE.cx + (Math.random() * 2 - 1) * HOLE.rx;
      const sy = HOLE.cy + (Math.random() * 2 - 1) * HOLE.ry;
      this.add(scene.add.rectangle(this.wx(Math.round(sx)), this.wy(Math.round(sy)), 1, 1, Math.random() < 0.5 ? P.white : P.yellow).setDepth(D.sky + 0.1));
    }
    const faceKey = miniFace(scene, monster.def).key;
    if (scene.textures.exists(faceKey)) {
      this.faceY = this.wy(HOLE.cy + FACE_Y);
      this.face = this.add(scene.add.image(this.wx(HOLE.cx), this.faceY, faceKey).setScale(2).setDepth(D.face));
    }
    const own = `pokeHand_${monster.def.id}`;
    this.hand = this.add(scene.add.image(0, 0, scene.textures.exists(own) ? own : 'pokeHand').setDepth(D.hand));
    scene.tweens.add({ targets: this, lift: 0, duration: 700, ease: 'Back.Out' });
    const ownTip = `pokeFinger_${monster.def.id}`;
    this.finger = this.add(scene.add.image(0, 0, scene.textures.exists(ownTip) ? ownTip : 'pokeFinger').setOrigin(0.5, 0.72).setDepth(D.hand + 0.01));
    this.reticle = this.add(scene.add.image(0, 0, 'apartment', Assets.frame('apartment', 'reticle')).setOrigin(0.5, 40 / 48).setDepth(D.finger + 0.5));
  }

  private stains = 0;

  private stain(x: number, y: number, tint: number): boolean {
    const vx = x - this.vx;
    const vy = y - this.vy;
    if (this.stains > 700 || vx < 0 || vx > GAME_WIDTH || vy < 4 || vy > GAME_HEIGHT || Math.random() < 0.4) return false;
    const big = Math.random() < 0.3;
    const mark = () => this.add(this.h.scene.add.image(Math.round(x), Math.round(y), 'particles', Assets.frame('particles', big ? 'px2' : 'px1')).setTint(tint));
    // on a piece of furniture: it wears it
    const p = this.pieceAt(vx, vy);
    if (p && !p.wrecked) {
      this.stains++;
      p.splats.push(mark().setDepth(D.piece + 0.05));
      return true;
    }
    // not on the night showing through the hole (the room sheet's transparent part)
    const a = this.h.scene.textures.getPixelAlpha(Math.round(vx + PAD), Math.round(vy + PAD), 'aptRoom', Assets.frame('aptRoom', 'main'));
    if (!a || a < 128) return false;
    this.stains++;
    mark().setDepth(D.room + 0.05);
    return true;
  }

  private add<O extends Phaser.GameObjects.GameObject>(o: O): O {
    this.set.push(o);
    return o;
  }

  /** Furniture along the back of the room, one piece hiding the cactus. */
  private furnish() {
    const { scene } = this.h;
    const n = Math.round(randIn(T.pieces));
    const kinds = Phaser.Utils.Array.Shuffle([...FURNITURE_KINDS]).slice(0, n);
    const total = kinds.reduce((s, k) => s + FURNITURE[k].w, 0);
    const span = AIM_X[1] - AIM_X[0] - 8;
    const gap = Math.max(4, (span - total) / (n + 1));
    let x = AIM_X[0] + 4 + gap;
    const cacti = Phaser.Utils.Array.Shuffle(kinds.map((_, i) => i)).slice(0, T.cacti);
    kinds.forEach((kind, i) => {
      const { w, h } = FURNITURE[kind];
      const cx = Math.round(x + w / 2);
      x += w + gap;
      const sprite = scene.add.image(this.wx(cx), this.wy(BASE), 'apartment', Assets.frame('apartment', kind)).setOrigin(0.5, 1).setDepth(D.piece);
      this.add(sprite);
      this.pieces.push({ kind, sprite, x: cx, w, h, hp: BIG.includes(kind) ? T.bigHp : 1, wrecked: false, cactus: cacti.includes(i), spiky: null, inside: [], splats: [], nextWiggle: randIn(T.wiggleEvery), wig: 0 });
    });
  }

  /** People: most already hiding, a few out in the open who dash for cover. */
  private people() {
    const total = Math.round(randIn(T.tinies));
    const spots = this.pieces.filter((p) => !p.cactus);
    for (let i = 0; i < total; i++) {
      const t = this.spawnTiny(AIM_X[0] + Math.random() * (AIM_X[1] - AIM_X[0]));
      if (i < T.loose) {
        t.goal = this.nearest(t.sprite.x - this.vx, null);
        continue;
      }
      const p = spots[(Math.random() * spots.length) | 0];
      this.hideIn(t, p);
    }
  }

  private spawnTiny(x: number): Tiny {
    const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
    const y = Math.round(randIn(LANE));
    const sprite = this.h.scene.add
      .sprite(this.wx(Math.round(x)), this.wy(y), `civ${v}`)
      .setOrigin(0.5, 1)
      .setScale(T.scale)
      .setDepth(D.tiny + y / 1000)
      .play(`civ${v}_panic`);
    const t: Tiny = { sprite, speed: randIn(T.runSpeed), goal: null, hidden: false };
    this.tinies.push(t);
    return t;
  }

  private hideIn(t: Tiny, p: Piece) {
    t.hidden = true;
    t.goal = null;
    t.sprite.setVisible(false).setX(this.wx(p.x));
    p.inside.push(t);
    p.nextWiggle = Math.min(p.nextWiggle, 0.6 + Math.random());
  }

  /** The closest intact piece to view x (not `not`), or null. */
  private nearest(x: number, not: Piece | null): Piece | null {
    let best: Piece | null = null;
    for (const p of this.pieces) {
      if (p.wrecked || p === not) continue;
      if (!best || Math.abs(p.x - x) < Math.abs(best.x - x)) best = p;
    }
    return best;
  }

  // ------------------------------------------------------------------ loop

  protected update(dt: number) {
    this.phaseTime += dt;
    this.updateTinies(dt);
    this.updatePieces(dt);
    this.updateHand(dt);
    switch (this.phase) {
      case 'intro':
        if (this.phaseTime > T.intro) this.go('hunt');
        break;
      case 'hunt':
        this.hunt(dt);
        break;
      case 'finale':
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
    this.showClock(this.sandbox ? `${this.squished}/${T.goal}` : `${this.squished}/${T.goal}   ${s}`, !this.sandbox && s <= 5);
  }

  private hunt(dt: number) {
    const { input } = this.h;
    if (this.hint && this.phaseTime > T.hintTime) {
      this.showHint(null);
      this.hint = false;
    }
    if (!this.sandbox) this.timeLeft -= dt;
    this.drawClock();
    if (this.timeLeft <= 0) return this.lose("TIME'S UP!");
    this.stun = Math.max(0, this.stun - dt);
    const sp = T.aimSpeed * dt * (this.stun > 0 ? 0.3 : 1);
    this.aimX = Phaser.Math.Clamp(this.aimX + input.axisX() * sp, AIM_X[0], AIM_X[1]);
    this.aimY = Phaser.Math.Clamp(this.aimY + ((input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0)) * sp, AIM_Y[0], AIM_Y[1]);
    if (input.pressed('mini') && this.poke < 0 && this.stun <= 0) {
      this.poke = 0;
      this.pokeX = Math.round(this.aimX);
      this.pokeY = Math.round(this.aimY);
      this.resolved = false;
    }
    const over = this.tinyAt(this.aimX, this.aimY) !== null;
    this.reticle
      .setPosition(this.wx(Math.round(this.aimX)), this.wy(Math.round(this.aimY)))
      .setFrame(Assets.frame('apartment', this.stun > 0 ? 'reticleOuch' : over ? 'reticleHot' : 'reticle'));
    // out of people to find: it can't be won any more
    if (this.squished < T.goal && this.tinies.length + this.squished < T.goal) {
      // sandbox: more people wander in instead
      if (this.sandbox) {
        const t = this.spawnTiny(AIM_X[0] + Math.random() * (AIM_X[1] - AIM_X[0]));
        t.goal = this.nearest(t.sprite.x - this.vx, null);
      }
      else this.lose('THEY GOT AWAY!');
    }
  }

  /**
   * The hand hangs in the hole, leaning toward the aim, the finger on its tip. A poke lunges the
   * whole hand into the room (growing: it comes closer) until the fingertip is on the target, and
   * the finger pushes down a little further on its own.
   */
  private updateHand(dt: number) {
    const tx = HOLE.cx + (this.aimX - HOLE.cx) * T.lean;
    const ty = HOLE.cy + HAND_Y + (this.aimY - FLOOR_TOP) * 0.1;
    const f = Math.min(1, dt * 12);
    this.hx += (tx - this.hx) * f;
    this.hy += (ty - this.hy) * f;
    let e = 0;
    if (this.poke >= 0) {
      this.poke += dt;
      const out = T.pokeOut;
      const k = this.poke < out ? this.poke / out : this.poke < out + T.pokeHold ? 1 : Math.max(0, 1 - (this.poke - out - T.pokeHold) / T.pokeBack);
      e = 1 - (1 - k) * (1 - k);
    }
    const s = 1 + (T.pokeScale - 1) * e;
    const jit = this.stun > 0 ? Math.round(Math.random() * 4 - 2) : 0;
    const rx = this.hx + jit;
    const ry = this.hy + this.lift;
    const hx = rx + (this.pokeX - TIP.x * s - rx) * e;
    const hy = ry + (this.pokeY - TIP.y * s - ry) * e;
    // in front of the room while it's in there
    const front = e > 0.05;
    this.hand.setPosition(this.wx(Math.round(hx)), this.wy(Math.round(hy))).setScale(s).setDepth(front ? D.finger : D.hand);
    this.finger
      .setPosition(this.wx(Math.round(hx + TIP.x * s)), this.wy(Math.round(hy + TIP.y * s + T.fingerPush * e)))
      .setScale(s)
      .setDepth(this.hand.depth + 0.01);
    if (this.poke < 0) return;
    if (!this.resolved && this.poke >= T.pokeOut) {
      this.resolved = true;
      this.land(this.pokeX, this.pokeY);
    }
    if (this.poke > T.pokeOut + T.pokeHold + T.pokeBack) this.poke = -1;
  }

  /** Someone was in there: a fountain of gore over everything, and she laughs. */
  private gore(p: Piece) {
    const { scene, fx, cam, hitStop, popups, monster } = this.h;
    const x = this.wx(p.x);
    const y = this.wy(BASE - 8);
    fx.blood(x, y, 160, 300, 0, 1.8);
    const spurt = scene.time.addEvent({ delay: 40, repeat: Math.floor(T.fountain / 40), callback: () => fx.blood(x + (Math.random() * 6 - 3), y, 12, 230, (Math.random() * 2 - 1) * 0.25, 2.2) });
    this.timers.push(spurt);
    // a coat over everything around it
    for (let i = 0; i < 5; i++) fx.wallSplat(x + (Math.random() * 2 - 1) * 70, y - Math.random() * 90, 40, 26);
    fx.gibs(x, y, (Math.random() * 5) | 0, -0.5, 230);
    fx.gibs(x, y, (Math.random() * 5) | 0, 0.5, 230);
    cam.shake(0.6);
    cam.wobble((Math.random() < 0.5 ? -1 : 1) * 0.04);
    hitStop.trigger(4);
    const face = this.face;
    if (!face) return;
    scene.tweens.killTweensOf(face);
    face.setPosition(this.wx(HOLE.cx), this.faceY);
    const reps = Math.round((T.laugh * 1000) / 120);
    scene.tweens.add({ targets: face, y: this.faceY - 3, duration: 60, yoyo: true, repeat: reps, onComplete: () => face.setY(this.faceY) });
    const lines = monster.def.lines.laugh;
    const m = miniFace(this.h.scene, monster.def).mouth ?? { x: face.width / 2, y: face.height * 0.75 };
    const mx = face.x + (m.x - face.width / 2) * 2;
    const my = this.faceY + (m.y - face.height / 2) * 2;
    popups.say(lines[(Math.random() * lines.length) | 0], () => ({ x: mx + 64, y: my - 24, dir: 1 }), 1200);
  }

  /** A tiny (out in the open) under view point (x, y), or null. */
  private tinyAt(x: number, y: number): Tiny | null {
    let best: Tiny | null = null;
    let bd = 1e9;
    for (const t of this.tinies) {
      if (t.hidden) continue;
      const dx = Math.abs(t.sprite.x - this.vx - x);
      const dy = Math.abs(t.sprite.y - this.vy - 10 - y);
      if (dx > T.hitR || dy > 16) continue;
      if (dx + dy < bd) {
        bd = dx + dy;
        best = t;
      }
    }
    return best;
  }

  private pieceAt(x: number, y: number): Piece | null {
    for (const p of this.pieces) {
      const h = p.wrecked ? (p.cactus ? 26 : 14) : p.h;
      if (Math.abs(x - p.x) <= p.w / 2 + 2 && y >= BASE - h - 2 && y <= BASE + 4) return p;
    }
    return null;
  }

  /** The fingertip lands. */
  private land(x: number, y: number) {
    const { fx, sfx, cam, hitStop } = this.h;
    const t = this.tinyAt(x, y);
    if (t) return this.squish(t);
    const p = this.pieceAt(x, y);
    if (p && p.cactus && (p.wrecked || p.hp <= 1)) {
      if (!p.wrecked) this.wreck(p);
      return this.ouch(p);
    }
    if (p && !p.wrecked) return this.hit(p);
    // just the floor (or wreckage)
    fx.dust(this.wx(x), this.wy(y), 6, 8, 10);
    sfx.play('land', { x: this.wx(x), vol: 0.6 });
    cam.shake(0.12);
    hitStop.trigger(1);
  }

  private hit(p: Piece) {
    const { fx, sfx, cam, hitStop, popups } = this.h;
    const x = this.wx(p.x);
    const y = this.wy(BASE - p.h / 2);
    p.hp--;
    cam.shake(0.2);
    cam.wobble((Math.random() < 0.5 ? -1 : 1) * 0.02);
    hitStop.trigger(2);
    fx.debris(x, y, FURNITURE[p.kind].colors, 8, 110);
    sfx.play('punch', { x });
    if (p.hp > 0) {
      // still standing: rattled, the people inside squeak
      p.wig = 0.3;
      popups.word('punch', x, y - p.h / 2 - 6);
      if (p.inside.length) popups.word('scream', x, y - p.h / 2 - 16);
      return;
    }
    this.wreck(p);
  }

  /** Smashed: whoever was inside under the finger is squished, the rest run for it. */
  private wreck(p: Piece) {
    const { fx, sfx, popups, events } = this.h;
    p.wrecked = true;
    p.wig = 0;
    p.sprite.setFrame(Assets.frame('apartment', `${p.kind}Wreck`)).setPosition(this.wx(p.x), this.wy(BASE));
    for (const s of p.splats) s.destroy();
    p.splats = [];
    const x = this.wx(p.x);
    const y = this.wy(BASE - p.h / 2);
    fx.debris(x, y, FURNITURE[p.kind].colors, 18, 170);
    fx.dust(x, this.wy(BASE), 12, p.w / 2, 18);
    sfx.play('crunch', { x });
    popups.word('crunch', x, y - p.h / 2 - 8);
    events.emitT('score', Score.prop * 3, x, y - 10);
    if (p.cactus) {
      p.spiky = this.add(this.h.scene.add.image(x, this.wy(BASE), 'apartment', Assets.frame('apartment', 'cactus')).setOrigin(0.5, 1).setDepth(D.piece + 0.1));
    }
    const out = p.inside.splice(0);
    if (out.length) this.gore(p);
    out.forEach((t, i) => {
      t.hidden = false;
      t.sprite.setVisible(true).setX(x + (Math.random() * 2 - 1) * (p.w / 3));
      if (i === 0) this.squish(t);
      else t.goal = this.nearest(p.x + (Math.random() < 0.5 ? -60 : 60), p);
    });
  }

  private squish(t: Tiny) {
    const { fx, sfx, popups, events, cam, hitStop } = this.h;
    const x = Math.round(t.sprite.x);
    const y = Math.round(t.sprite.y);
    fx.squish(x, y);
    fx.blood(x, y - 6, 44, 180, 0, 1.4);
    fx.gibs(x, y - 6, (Math.random() * 5) | 0, 0, 130);
    sfx.play('splat', { x, rate: 0.9 + Math.random() * 0.3 });
    popups.word('squish', x, y - 30);
    events.emitT('kill', 1, false);
    events.emitT('score', Score.squish * 2, x, y - 20);
    cam.shake(0.25);
    hitStop.trigger(3);
    t.sprite.destroy();
    this.tinies.splice(this.tinies.indexOf(t), 1);
    this.squished++;
    this.drawClock();
    if (this.squished >= T.goal) this.win();
  }

  /** The cactus: the finger jerks back, she loses HP and her face winces. */
  private ouch(p: Piece) {
    const { scene, sfx, cam, hitStop, popups, monster } = this.h;
    const x = this.wx(p.x);
    this.stun = T.stun;
    this.poke = T.pokeOut + T.pokeHold;
    cam.shake(0.5);
    cam.wobble(0.06);
    cam.lensHit(0.8);
    hitStop.trigger(4);
    scene.cameras.main.flash(120, 238, 61, 61);
    sfx.play('zap', { x });
    popups.comment('OUCH!', x, this.wy(BASE - 40));
    if (!this.sandbox) monster.hp = Math.max(1, monster.hp - T.ouch);
    popups.text(`-${T.ouch} HP`, x, this.wy(BASE - 24), P.bloodLight);
    if (this.face) {
      this.face.setTint(P.peach);
      scene.tweens.add({ targets: this.face, x: this.face.x + 3, duration: 50, yoyo: true, repeat: 5, onComplete: () => this.face?.clearTint() });
    }
  }

  private updatePieces(dt: number) {
    for (const p of this.pieces) {
      if (p.wrecked) continue;
      if (p.wig > 0) {
        p.wig -= dt;
        const j = Math.round(Math.sin(this.time * 70));
        const dy = p.wig > 0 ? -(Math.floor(this.time * 20) % 2) : 0;
        const dx = p.wig > 0 ? j : 0;
        for (const s of p.splats) s.setPosition(s.x - (p.sprite.x - this.wx(p.x)) + dx, s.y - (p.sprite.y - this.wy(BASE)) + dy);
        p.sprite.setPosition(this.wx(p.x + dx), this.wy(BASE + dy));
        continue;
      }
      if (!p.inside.length || this.phase !== 'hunt') continue;
      p.nextWiggle -= dt;
      if (p.nextWiggle <= 0) {
        p.nextWiggle = randIn(T.wiggleEvery);
        p.wig = T.wiggleTime;
        this.h.sfx.play('tick', { x: this.wx(p.x), rate: 1.6 + Math.random() * 0.4, vol: 0.4 });
        if (Math.random() < 0.25) this.h.popups.squeal(Math.random() < 0.5 ? 'SHH!' : 'EEP!', this.wx(p.x), this.wy(BASE - p.h - 4));
      }
    }
  }

  private updateTinies(dt: number) {
    for (const t of [...this.tinies]) {
      if (t.hidden) continue;
      if (t.goal && t.goal.wrecked) t.goal = this.nearest(t.sprite.x - this.vx, null);
      const gx = t.goal ? t.goal.x : t.sprite.x - this.vx < GAME_WIDTH / 2 ? -20 : GAME_WIDTH + 20;
      const x = t.sprite.x - this.vx;
      const d = gx - x;
      if (t.goal && Math.abs(d) < 3) {
        this.hideIn(t, t.goal);
        continue;
      }
      const step = Math.sign(d) * Math.min(Math.abs(d), t.speed * dt);
      t.sprite.setX(t.sprite.x + step).setFlipX(d < 0);
      if (!t.goal && (x < -10 || x > GAME_WIDTH + 10)) {
        // out of the door
        this.h.popups.text('GOT AWAY!', this.wx(Phaser.Math.Clamp(x, 20, GAME_WIDTH - 20)), this.wy(BASE - 20), P.silver);
        t.sprite.destroy();
        this.tinies.splice(this.tinies.indexOf(t), 1);
      }
    }
  }

  // ------------------------------------------------------------------ endings

  cheatWin() {
    if (this.phase !== 'finale') this.win();
  }

  private endHud() {
    this.showHint(null);
    this.hint = false;
    this.showClock(null);
  }

  private win() {
    const { scene, events, sfx } = this.h;
    if (this.phase === 'finale') return;
    this.go('finale');
    this.won = true;
    this.endHud();
    this.reticle.setVisible(false);
    // whoever is still hiding gets flattened with the furniture
    const left = this.tinies.length;
    if (left) events.emitT('kill', left, false);
    events.emitT('score', T.bonus, this.wx(GAME_WIDTH / 2), this.wy(BASE - 60));
    this.banner('NOBODY HOME!', 1, true);
    sfx.play('fanfare');
    News.breaking(scene.registry, 'flat-win');
    scene.tweens.add({ targets: this, lift: -200, delay: 600, duration: 700, ease: 'Quad.In' });
    this.pullBack(1500);
  }

  private lose(why: string) {
    const { scene, sfx } = this.h;
    this.go('finale');
    this.endHud();
    this.reticle.setVisible(false);
    this.banner(why, 0.4);
    sfx.play('miss');
    News.breaking(scene.registry, 'flat-fail');
    scene.tweens.add({ targets: this, lift: -200, delay: 400, duration: 700, ease: 'Quad.In' });
    this.pullBack(1300);
  }

  /** Back to the street: strike the set; a win leaves the flat smashed and bloody. */
  private pullBack(delayMs: number) {
    const { scene, cam, monster, fx, destruction } = this.h;
    scene.time.delayedCall(delayMs, () => {
      cam.focus({ x: this.flat.x, y: GAME_HEIGHT / 2, zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
      this.clearSet();
      monster.setVisible(true);
      if (this.won) {
        const b = this.flat.building;
        const y = this.flat.ceilingY;
        destruction.hitRect(b.x + 4, y + 2, b.width - 8, this.flat.floorY - y - 4, 3, 0);
        fx.wallSplat(this.flat.x, y + 8, 14, 12);
        fx.blood(this.flat.x, y + 8, 40, 120);
        fx.glass(this.flat.x, y + 8, 12);
        monster.victoryPose(T.poseTime);
        this.victory();
      } else this.defeat();
    });
  }

  private clearSet() {
    for (const t of this.timers) t.remove();
    this.timers = [];
    this.h.destruction.stainScreen = null;
    for (const o of this.set) o.destroy();
    this.set = [];
    for (const t of this.tinies) t.sprite.destroy();
    this.tinies = [];
    this.pieces = [];
    // gore resting on the room's floor goes with it
    this.h.fx.release(this.vx - PAD, -1000, this.vx + GAME_WIDTH + PAD, GAME_HEIGHT + 100);
  }

  finish() {
    if (this.set.length) this.clearSet();
    this.h.monster.setVisible(true);
  }
}
