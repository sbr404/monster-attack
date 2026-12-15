import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CIVILIAN_VARIANTS } from '../assets/art/civilian';
import { Depth, GAME_HEIGHT, GAME_WIDTH, GROUND_Y, Score, TILE } from '../config/game';
import { LunchTuning as T } from '../config/minigames';
import { Palette as P } from '../config/palette';
import type { Building } from '../entities/Building';
import type { OfficeTower } from '../entities/OfficeTower';
import type { CamFocus } from '../systems/CameraFx';
import { News } from '../systems/News';
import { MiniGame } from './MiniGame';
import { STAGE_DEPTH } from './SkyBarStage';

type Phase = 'intro' | 'lunch' | 'finale';
type TinyState = 'pop' | 'up' | 'duck' | 'eaten';

const ROOM_W = 24;
const ROOM_H = 16;
/** Where the tiny stands in a room (px from its left), per desk variant: clear of the computer. */
const STAND_X = [9, 15, 12];

interface Room {
  c: number;
  r: number;
  x: number;
  y: number;
  desk: number;
  tiny: Tiny | null;
  /** Back and desk images (hidden behind the glass until it smashes). */
  imgs: Phaser.GameObjects.Image[];
}

interface Tiny {
  room: Room;
  sprite: Phaser.GameObjects.Sprite;
  fat: boolean;
  state: TinyState;
  t: number;
  show: number;
}

// draw order inside the set: rooms, tinies, desks, then the reticle; face/tongue/teeth over the particles
const D_ROOM = STAGE_DEPTH + 0.1;
const D_TINY = STAGE_DEPTH + 0.2;
const D_DESK = STAGE_DEPTH + 0.3;
const D_CURSOR = Depth.props;
const D_FACE = Depth.particles - 2;
const D_TONGUE = Depth.particles - 1;
const D_JAWS = Depth.particles + 1;

/**
 * Lunch Break: a close-up of an office tower with its glass front gone, a grid of rooms
 * (shot on a set). Office workers pop up from behind their desks; steer the tongue from room
 * to room (arrows / WASD) and lick them up (F) before they duck. Eat enough and, back on the
 * street, she reaches into the tower, grabs a squirming handful and wolfs it down.
 */
export class LunchBreak extends MiniGame {
  readonly title = 'LUNCH BREAK!';
  readonly focus: CamFocus;
  private phase: Phase = 'intro';
  private phaseTime = 0;

  /** View (world) and the room grid. */
  private readonly viewLeft: number;
  private readonly viewBottom: number;
  private readonly gridX: number;
  private readonly gridY: number;
  private set: Building | null = null;
  private hidden: Phaser.GameObjects.GameObject[] = [];
  private props: Phaser.GameObjects.GameObject[] = [];
  private rooms: Room[] = [];
  private tinies: Tiny[] = [];

  private face!: Phaser.GameObjects.Image;
  private mouth = { x: 0, y: 0 };
  private cursorC = 0;
  private cursorR = 0;
  private cursor!: Phaser.GameObjects.Image;
  private reticle!: Phaser.GameObjects.Image;
  private tongue!: Phaser.GameObjects.Image;
  private tip!: Phaser.GameObjects.Image;
  private tongueState: 'ready' | 'out' | 'back' | 'locked' = 'ready';
  private tongueT = 0;
  private tongueTime = 0;
  private target = { x: 0, y: 0 };
  private catch: Tiny | null = null;

  private spawnIn = 0.4;
  private gap = T.firstGap;
  private show = T.firstShow;
  private points = 0;
  private eaten = 0;
  private misses = 0;
  private won = false;
  private hint: Phaser.GameObjects.BitmapText | null = null;
  private clock!: Phaser.GameObjects.BitmapText;
  private clockPlate!: Phaser.GameObjects.Rectangle;
  private timeLeft = T.timeLimit;
  /** The glass has gone (the cursor shows from then on). */
  private revealed = false;

  /** Finale: the squirming handful (offsets from her hand). */
  private handful: { s: Phaser.GameObjects.Sprite; dx: number; dy: number }[] = [];
  private anchor: { x: number; y: number } | null = null;

  constructor(private tower: OfficeTower) {
    super();
    const vw = GAME_WIDTH / T.zoom;
    const vh = GAME_HEIGHT / T.zoom;
    // the grid sits right of centre, the face in the lower left corner
    const faceRoom = 8 * TILE;
    const gridW = T.cols * ROOM_W;
    this.gridY = GROUND_Y - (T.firstFloor + T.rows) * ROOM_H;
    const fy = this.gridY + (T.rows * ROOM_H) / 2;
    const fx = Math.round(tower.x - (faceRoom + gridW / 2 - vw / 2));
    this.viewLeft = fx - vw / 2;
    this.viewBottom = fy + vh / 2;
    this.gridX = this.viewLeft + faceRoom;
    this.focus = { x: fx, y: fy, zoom: T.zoom, tilt: T.tilt, lens: T.lens };
    this.clearRadius = vw / 2 + 30;
  }

  private get building() {
    return this.tower.building;
  }

  protected start() {
    const { scene, monster, destruction } = this.h;
    monster.setVisible(false);
    // the set: an office facade that fills the close-up (takes the blood), the real street hidden behind it
    const vw = GAME_WIDTH / T.zoom;
    const cols = Math.ceil(vw / TILE) + 2;
    const x0 = this.viewLeft - TILE;
    this.set = destruction.addStage(x0, cols, T.firstFloor + T.rows + 6, 'corp', Math.floor(Math.random() * 1e6), STAGE_DEPTH);
    for (const b of destruction.buildings) {
      if (b.right <= x0 || b.x >= x0 + cols * TILE) continue;
      for (const f of b.floors) if (f.blitter.visible) this.hideObj(f.blitter);
    }
    // ...and anything else standing in front of the street there (bar furniture, signs, rubble)
    for (const o of scene.children.list) {
      const g = o as Phaser.GameObjects.GameObject & { x?: number; depth: number; visible?: boolean; setVisible?(v: boolean): unknown };
      if (g.x === undefined || !g.visible || !g.setVisible || g.depth <= STAGE_DEPTH || g.depth >= Depth.civilians) continue;
      if (g.x > x0 && g.x < x0 + cols * TILE) this.hideObj(g as Phaser.GameObjects.Image);
    }

    // the cutaway: one room per cell, front glass gone
    for (let r = 0; r < T.rows; r++) {
      for (let c = 0; c < T.cols; c++) {
        const x = this.gridX + c * ROOM_W;
        const y = this.gridY + (T.rows - 1 - r) * ROOM_H;
        const desk = (Math.random() * 3) | 0;
        const imgs = [
          scene.add.image(x, y, 'office', Assets.frame('office', `room${(Math.random() * 4) | 0}`)).setOrigin(0).setDepth(D_ROOM),
          scene.add.image(x, y, 'office', Assets.frame('office', `desk${desk}`)).setOrigin(0).setDepth(D_DESK),
        ];
        for (const i of imgs) this.props.push(i.setVisible(false));
        this.rooms.push({ c, r, x, y, desk, tiny: null, imgs });
      }
    }
    this.smashGlass();

    this.face = this.makeFace();
    this.cursorC = Math.floor(T.cols / 2);
    this.cursorR = Math.floor(T.rows / 2);
    this.cursor = scene.add.image(0, 0, 'office', Assets.frame('office', 'cursor')).setOrigin(0).setDepth(D_CURSOR);
    // behind the office workers (and the desks): they stay readable with the tongue in their room
    this.reticle = scene.add.image(0, 0, 'office', Assets.frame('office', 'tongue0')).setOrigin(0.5).setDepth(D_ROOM + 0.05);
    this.tongue = scene.add.image(0, 0, 'office', Assets.frame('office', 'tongueBody')).setOrigin(0, 0.5).setDepth(D_TONGUE).setVisible(false);
    this.tip = scene.add.image(0, 0, 'office', Assets.frame('office', 'tongueTip')).setOrigin(0, 0.5).setDepth(D_TONGUE).setVisible(false);
    this.placeCursor();
    this.hint = scene.add
      .bitmapText(this.gridX + (T.cols * ROOM_W) / 2, this.gridY + T.rows * ROOM_H + 2, 'font', 'ARROWS: AIM   F: LICK')
      .setOrigin(0.5, 0)
      .setLetterSpacing(-1)
      .setTint(P.yellow)
      .setDepth(Depth.popups);
    const cx = this.gridX + (T.cols * ROOM_W) / 2;
    this.clockPlate = scene.add.rectangle(cx - 20, this.gridY - 11, 40, 10, P.ink).setOrigin(0).setDepth(Depth.popups);
    this.clock = scene.add
      .bitmapText(cx, this.gridY - 9, 'font', '')
      .setOrigin(0.5, 0)
      .setLetterSpacing(-1)
      .setTint(P.white)
      .setDepth(Depth.popups);
    this.drawClock();
    News.breaking(scene.registry, 'office-start');
  }

  /**
   * Every pane of the tower blows in, in a wave from the middle of the grid: the glass
   * goes (facade peeled, shards flying), the rooms behind are revealed. The real tower
   * (hidden behind the set) loses its glass too, so it matches back on the street.
   */
  private smashGlass() {
    const { scene, fx, sfx, cam, popups } = this.h;
    for (const f of this.building.floors) for (const row of f.tiles) for (const t of row) if (t.type === 'window' || t.type === 'windowLit') this.building.peel(t);
    const set = this.set!;
    const cx = this.gridX + (T.cols * ROOM_W) / 2;
    const cy = this.gridY + (T.rows * ROOM_H) / 2;
    const delay = (x: number, y: number) => (T.smashAt + Math.hypot(x - cx, (y - cy) * 1.4) * T.smashWave) * 1000;
    for (const f of set.floors) {
      f.tiles.forEach((row, r) =>
        row.forEach((t, c) => {
          if (t.type !== 'window' && t.type !== 'windowLit') return;
          const x = set.x + c * TILE + TILE / 2;
          const y = f.y + r * TILE + TILE / 2;
          scene.time.delayedCall(delay(x, y), () => {
            if (this.done || !this.set) return;
            set.peel(t);
            if (Math.random() < 0.5) fx.glass(x, y, 3, Math.sign(x - cx));
          });
        }),
      );
    }
    for (const rm of this.rooms) {
      const x = rm.x + ROOM_W / 2;
      const y = rm.y + ROOM_H / 2;
      scene.time.delayedCall(delay(x, y), () => {
        if (this.done) return;
        for (const i of rm.imgs) i.setVisible(true);
        fx.glass(x, y, 10, Math.sign(x - cx));
      });
    }
    // the crash itself: a shudder, a cascade of tinkling, a word
    scene.time.delayedCall(T.smashAt * 1000, () => {
      cam.shake(0.45);
      cam.lensHit(0.4);
      popups.text('SMASH!', cx, this.gridY - 4, P.glassLight, 1, 16);
    });
    for (let i = 0; i < 7; i++) scene.time.delayedCall((T.smashAt + i * 0.07) * 1000, () => sfx.play('glass', { x: cx, rate: 0.8 + Math.random() * 0.5 }));
    scene.time.delayedCall((T.smashAt + T.smashWave * 110) * 1000, () => (this.revealed = true));
  }

  private hideObj(o: Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown }) {
    o.setVisible(false);
    this.hidden.push(o);
  }

  /** Her face in the lower left corner (the portrait, else a crop of her idle frame); sets the mouth. */
  private makeFace(): Phaser.GameObjects.Image {
    const { scene, monster } = this.h;
    const def = monster.def;
    const x = this.viewLeft + T.faceInset;
    const key = `face_${def.id}`;
    if (scene.textures.exists(key)) {
      const img = scene.add.image(x, this.viewBottom, key).setOrigin(0, 1).setDepth(D_FACE);
      const m = def.faceMouth ?? { x: Math.round(img.width / 2), y: Math.round(img.height * 0.75) };
      this.mouth = { x: x + m.x, y: this.viewBottom - img.height + m.y };
      return img;
    }
    const first = scene.anims.get(`${def.anim}_idle`)!.frames[0]!.frame!;
    const m = def.hands.mouth;
    const cx = Math.max(0, m.x - 16);
    const top = Math.max(0, m.y - 26);
    const img = scene.add.image(0, 0, first.texture.key, first.name).setOrigin(0).setScale(2).setDepth(D_FACE);
    img.setCrop(cx, top, 32, 36);
    img.setPosition(x - cx * 2, this.viewBottom - (top + 36) * 2);
    this.mouth = { x: img.x + m.x * 2, y: img.y + m.y * 2 };
    return img;
  }

  private room(c: number, r: number) {
    return this.rooms[r * T.cols + c];
  }

  private placeCursor() {
    const rm = this.room(this.cursorC, this.cursorR);
    this.cursor.setPosition(rm.x, rm.y);
    this.reticle.setPosition(rm.x + ROOM_W / 2, rm.y + 6);
  }

  protected update(dt: number) {
    this.phaseTime += dt;
    this.updateTinies(dt);
    this.updateTongue(dt);
    this.updateHandful();
    switch (this.phase) {
      case 'intro':
        this.steer();
        if (this.phaseTime > T.intro) this.go('lunch');
        break;
      case 'lunch':
        this.steer();
        if (this.hint && this.phaseTime > T.hintTime) {
          this.hint.destroy();
          this.hint = null;
        }
        this.spawnIn -= dt;
        if (this.spawnIn <= 0) this.spawn();
        this.timeLeft = Math.max(0, this.timeLeft - dt);
        this.drawClock();
        if (this.points >= T.goal || this.timeLeft <= 0) this.go('finale');
        break;
      case 'finale':
        if (this.phaseTime === dt) {
          this.clock.destroy();
          this.clockPlate.destroy();
          if (this.points >= T.goal) this.lunchTime();
          else this.backToWork();
        }
        break;
    }
  }

  private go(p: Phase) {
    this.phase = p;
    this.phaseTime = 0;
  }

  // ------------------------------------------------------------------ the tongue

  private steer() {
    const { input } = this.h;
    let moved = false;
    if (input.pressed('left') && this.cursorC > 0) (this.cursorC--, (moved = true));
    if (input.pressed('right') && this.cursorC < T.cols - 1) (this.cursorC++, (moved = true));
    if (input.pressed('up') && this.cursorR < T.rows - 1) (this.cursorR++, (moved = true));
    if (input.pressed('down') && this.cursorR > 0) (this.cursorR--, (moved = true));
    if (moved) {
      this.placeCursor();
      this.h.sfx.play('tick', { rate: 1.6, vol: 0.5 });
    }
    // the reticle licks side to side
    const lick = Math.floor(this.h.scene.time.now / 160) % 2;
    this.reticle.setFrame(Assets.frame('office', lick ? 'tongue1' : 'tongue0'));
    this.reticle.setVisible(this.revealed && (this.tongueState === 'ready' || this.tongueState === 'locked'));
    this.cursor.setVisible(this.revealed);
    this.reticle.setAlpha(this.tongueState === 'locked' ? 0.5 : 1);
    if (this.phase === 'lunch' && this.tongueState === 'ready' && input.pressed('mini')) this.shoot();
  }

  private shoot() {
    const rm = this.room(this.cursorC, this.cursorR);
    this.target = { x: rm.x + ROOM_W / 2, y: rm.y + 7 };
    this.tongueState = 'out';
    this.tongueT = 0;
    this.tongueTime = T.shootTime;
    this.h.sfx.play('woosh', { rate: 1.8, vol: 0.5 });
  }

  private updateTongue(dt: number) {
    if (!this.tongue?.active) return;
    this.tongueT += dt;
    const st = this.tongueState;
    if (st === 'ready') return;
    if (st === 'locked') {
      if (this.tongueT > T.missLock) this.tongueState = 'ready';
      return;
    }
    let k = Math.min(1, this.tongueT / this.tongueTime);
    if (st === 'back') k = 1 - k;
    this.drawTongue(k);
    if (st === 'out' && this.tongueT >= this.tongueTime) this.lick();
    else if (st === 'back' && this.tongueT >= this.tongueTime) {
      this.tongue.setVisible(false);
      this.tip.setVisible(false);
      if (this.catch) this.swallow(this.catch);
      this.catch = null;
      this.tongueState = this.tongueTime === T.retractMiss ? 'locked' : 'ready';
      this.tongueT = 0;
    }
  }

  /** The tongue from her mouth, `k` (0..1) of the way to the target room. */
  private drawTongue(k: number) {
    const dx = this.target.x - this.mouth.x;
    const dy = this.target.y - this.mouth.y;
    const len = Math.max(1, Math.hypot(dx, dy) * k);
    const a = Math.atan2(dy, dx);
    this.tongue.setVisible(true).setPosition(this.mouth.x, this.mouth.y).setRotation(a).setScale(len / ROOM_W, 1);
    const ex = this.mouth.x + Math.cos(a) * len;
    const ey = this.mouth.y + Math.sin(a) * len;
    this.tip.setVisible(true).setPosition(Math.round(ex), Math.round(ey)).setRotation(a);
    if (this.catch) this.catch.sprite.setPosition(Math.round(ex), Math.round(ey + 5));
  }

  /** The tongue reaches the room: anyone showing there is licked up (the teeth snap shut on them). */
  private lick() {
    const { popups, sfx } = this.h;
    const rm = this.room(this.cursorC, this.cursorR);
    const t = rm.tiny;
    const catchable = t && (t.state === 'pop' || t.state === 'up' || (t.state === 'duck' && t.t < T.duckTime * 0.6));
    this.tongueState = 'back';
    this.tongueT = 0;
    if (!t || !catchable) {
      this.tongueTime = T.retractMiss;
      popups.text('MISS!', this.target.x, rm.y - 2, P.silver, 1, 10);
      sfx.play('miss', { vol: 0.5 });
      return;
    }
    this.tongueTime = T.retractHit;
    this.chomp(rm, t);
  }

  private chomp(rm: Room, t: Tiny) {
    const { scene, fx, sfx, popups, hitStop, cam, events } = this.h;
    t.state = 'eaten';
    rm.tiny = null;
    this.catch = t;
    const pts = t.fat ? T.fatPoints : 1;
    this.points += pts;
    this.eaten++;
    t.sprite.setDepth(D_TONGUE + 0.1);
    if (t.fat) t.sprite.setFrame(Assets.frame('office', 'fat1'));
    else t.sprite.play(`${t.sprite.texture.key}_held`);
    // the teeth snap shut over the room
    const cx = rm.x;
    const top = scene.add.image(cx, rm.y - 9, 'office', Assets.frame('office', 'jawTop')).setOrigin(0).setDepth(D_JAWS);
    const bot = scene.add.image(cx, rm.y + 9, 'office', Assets.frame('office', 'jawBot')).setOrigin(0).setDepth(D_JAWS);
    scene.tweens.add({ targets: top, y: rm.y, duration: 55, ease: 'Quad.In' });
    scene.tweens.add({
      targets: bot,
      y: rm.y,
      duration: 55,
      ease: 'Quad.In',
      onComplete: () => {
        const x = rm.x + ROOM_W / 2;
        const y = rm.y + 8;
        fx.blood(x, y, t.fat ? 60 : 36, 170, 0, 1.2);
        fx.gibs(x, y, (Math.random() * 5) | 0, 0, 110);
        if (t.fat) fx.bloodFountain(x, y, 300);
        sfx.play('chomp', { x });
        sfx.play('splat', { x, rate: 0.9 + Math.random() * 0.3 });
        hitStop.trigger(2);
        cam.shake(t.fat ? 0.3 : 0.18);
        popups.word(Math.random() < 0.5 ? 'eat' : 'glug', x, rm.y - 4, P.yellow);
        popups.text(`${Math.min(this.points, T.goal)}/${T.goal}`, x, rm.y - 14, P.white, 1, 10);
        if (t.fat) popups.text('FAT ONE! X2', x, rm.y - 22, P.orange, 1, 12);
        scene.tweens.add({ targets: [top, bot], alpha: 0, delay: 110, duration: 150, onComplete: () => (top.destroy(), bot.destroy()) });
      },
    });
    events.emitT('kill', 1, true);
    events.emitT('score', Score.eat * 2 * pts, rm.x + ROOM_W / 2, rm.y);
  }

  /** In the mouth: crunch, a bob of the head, a little heal. */
  private swallow(t: Tiny) {
    const { scene, fx, sfx, monster } = this.h;
    t.sprite.destroy();
    sfx.play('chew', { x: this.mouth.x });
    fx.blood(this.mouth.x, this.mouth.y, 6, 60, 0.4, 0.2);
    monster.heal(monster.def.tuning.eatHeal * (t.fat ? 2 : 1));
    const y = this.face.y;
    scene.tweens.add({ targets: this.face, y: y + 2, duration: 60, yoyo: true, onComplete: () => this.face.setY(y) });
  }

  // ------------------------------------------------------------------ the office workers

  private spawn() {
    const { scene } = this.h;
    this.spawnIn = this.gap;
    const up = this.tinies.filter((t) => t.state !== 'eaten').length;
    if (up >= Math.min(T.maxUp, 1 + Math.floor(this.misses / T.upEvery))) return;
    // a free room, not the one the tongue is in right now
    const free = this.rooms.filter((r) => !r.tiny && !(r.c === this.cursorC && r.r === this.cursorR));
    if (!free.length) return;
    const rm = free[(Math.random() * free.length) | 0];
    const fat = Math.random() < T.fatChance;
    let sprite: Phaser.GameObjects.Sprite;
    if (fat) sprite = scene.add.sprite(rm.x + ROOM_W / 2, 0, 'office', Assets.frame('office', 'fat0'));
    else {
      const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
      sprite = scene.add.sprite(rm.x + STAND_X[rm.desk], 0, `civ${v}`).play(`civ${v}_cower`);
    }
    sprite.setOrigin(0.5, 1).setDepth(D_TINY).setFlipX(Math.random() < 0.5);
    const t: Tiny = { room: rm, sprite, fat, state: 'pop', t: 0, show: this.show * (fat ? 0.85 : 1) };
    rm.tiny = t;
    this.tinies.push(t);
    this.placeTiny(t, 0);
    if (Math.random() < 0.3) this.h.popups.word('scream', sprite.x, rm.y - 2, P.white);
  }

  /** `up` 0 = crouched behind the desk (feet on the floor), 1 = popped up. */
  private placeTiny(t: Tiny, up: number) {
    const s = t.sprite;
    s.y = Math.round(t.room.y + ROOM_H - T.popRise * up);
    const crouch = up < 0.5;
    if (t.fat) {
      if (crouch) s.setFrame(Assets.frame('office', 'fatDuck'));
      else if (String(s.frame.name) === String(Assets.frame('office', 'fatDuck'))) s.setFrame(Assets.frame('office', 'fat0'));
      return;
    }
    const anim = `${s.texture.key}_${crouch ? 'cower' : 'panic'}`;
    if (s.anims.currentAnim?.key !== anim) s.play(anim);
  }

  private updateTinies(dt: number) {
    for (const t of [...this.tinies]) {
      if (t.state === 'eaten') {
        if (!t.sprite.active) this.tinies.splice(this.tinies.indexOf(t), 1);
        continue;
      }
      t.t += dt;
      if (t.state === 'pop') {
        const k = Math.min(1, t.t / T.popTime);
        this.placeTiny(t, k);
        if (k >= 1) {
          t.state = 'up';
          t.t = 0;
          // a white flash as they pop up: easy to spot
          t.sprite.setTint(P.white).setTintMode(Phaser.TintModes.FILL);
          this.h.scene.time.delayedCall(70, () => t.sprite.active && t.sprite.clearTint().setTintMode(Phaser.TintModes.MULTIPLY));
        }
      } else if (t.state === 'up') {
        // bouncing in panic
        this.placeTiny(t, 1 - (Math.floor(t.t * 8) % 2) * 0.34);
        if (t.fat) t.sprite.setFrame(Assets.frame('office', Math.floor(t.t * 8) % 2 ? 'fat1' : 'fat0'));
        if (t.t >= t.show && this.phase === 'lunch') (t.state = 'duck'), (t.t = 0);
      } else if (t.state === 'duck') {
        const k = Math.min(1, t.t / T.duckTime);
        this.placeTiny(t, 1 - k);
        if (k >= 1) this.gotAway(t);
      }
    }
  }

  private gotAway(t: Tiny) {
    t.room.tiny = null;
    t.sprite.destroy();
    this.tinies.splice(this.tinies.indexOf(t), 1);
    if (this.phase !== 'lunch') return;
    this.misses++;
    // every one that gets away makes the rest quicker
    this.gap = Math.max(T.minGap, this.gap * T.accel);
    this.show = Math.max(T.minShow, this.show * T.showAccel);
    const { popups, sfx, scene } = this.h;
    popups.text('GOT AWAY!', t.room.x + ROOM_W / 2, t.room.y - 2, P.silver, 1, 10);
    sfx.play('miss', { vol: 0.6 });
    News.breaking(scene.registry, 'office-miss');
  }

  /** Seconds left above the grid; red for the last five. */
  private drawClock() {
    const s = Math.ceil(this.timeLeft);
    const text = `${s}  ${Math.min(this.points, T.goal)}/${T.goal}`;
    if (this.clock.text !== text) this.clock.setText(text).setTint(s <= 5 ? P.bloodLight : P.white);
  }

  // ------------------------------------------------------------------ endings

  cheatWin() {
    if (this.phase === 'finale') return;
    this.points = Math.max(this.points, T.goal);
    this.go('finale');
  }

  /** Everyone still up ducks; the set goes and the camera pulls back to the street. */
  private strike() {
    const { scene, cam, monster } = this.h;
    for (const t of this.tinies) if (t.state !== 'eaten') t.sprite.destroy();
    this.tinies = this.tinies.filter((t) => t.state === 'eaten');
    for (const rm of this.rooms) rm.tiny = null;
    this.hint?.destroy();
    this.hint = null;
    const objs = [...this.props, this.face, this.cursor, this.reticle, this.tongue, this.tip, ...(this.set ? this.set.floors.map((f) => f.blitter) : [])];
    for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    this.hidden.length = 0;
    this.h.fx.release(this.viewLeft - TILE, -1000, this.viewLeft + GAME_WIDTH / T.zoom + TILE, GROUND_Y + 2, T.strike, (x, y) => {
      const s = this.h.destruction.surfaceUnder(x - 1, x + 1);
      return s !== null && Math.abs(s - y) < 5;
    });
    scene.tweens.add({ targets: objs, alpha: 0, duration: T.strike * 1000, onComplete: () => this.clearSet() });
    cam.focus({ x: this.tower.x, y: Math.min(GAME_HEIGHT / 2, monster.body.top - 14 + GAME_HEIGHT / 2), zoom: 1, tilt: 0, lens: this.won ? 0.4 : 0 });
    monster.setVisible(true);
  }

  private clearSet() {
    for (const o of this.props) o.destroy();
    this.props.length = 0;
    this.face?.destroy();
    this.cursor?.destroy();
    this.reticle?.destroy();
    this.tongue?.destroy();
    this.tip?.destroy();
    if (this.set) this.h.destruction.removeStage(this.set);
    this.set = null;
  }

  /** The payoff, back on the street: a hand into the tower, a squirming fistful, stuffed in, munched, gulped, a burp; then the tower goes. */
  private lunchTime() {
    const { scene, monster, fx, sfx, popups, destruction, events, cam, hitStop } = this.h;
    this.won = true;
    this.banner('ALL YOU CAN EAT!', 1, true);
    News.breaking(scene.registry, 'office-win');
    this.strike();
    const b = this.building;
    monster.faceToward(b.x + b.width / 2 + (monster.x === b.x + b.width / 2 ? 1 : 0));
    let t = T.strike + 0.15;
    const at = (s: number, fn: () => void) => scene.time.delayedCall(s * 1000, () => !monster.dead && fn());

    // reach in through the empty window frames
    at(t, () => {
      monster.scriptPose('reach', 1.1);
      monster.squash(0.9, 1.08);
      const hand = monster.point('hold');
      destruction.hitRect(hand.x - 9, hand.y - 9, 18, 18, 99, monster.facing);
      sfx.play('punch', { x: hand.x });
      cam.shake(0.3);
      popups.word('snatch', hand.x, hand.y - 14, P.yellow);
      // a squirming fistful of office workers
      b.occupants = Math.max(0, b.occupants - T.handful);
      for (let i = 0; i < T.handful; i++) {
        const v = (Math.random() * CIVILIAN_VARIANTS.length) | 0;
        const s = scene.add.sprite(hand.x, hand.y, `civ${v}`).setOrigin(0.5).setDepth(Depth.particles + 1).play(`civ${v}_held`);
        s.anims.setProgress(Math.random());
        s.setAngle(Phaser.Math.Between(-40, 40));
        this.handful.push({ s, dx: Phaser.Math.Between(-7, 7), dy: Phaser.Math.Between(-6, 5) });
      }
      this.anchor = { ...hand };
      for (let k = 0; k < 3; k++) scene.time.delayedCall(150 + k * 220, () => popups.word('held', hand.x + Phaser.Math.Between(-12, 12), hand.y - 16 - k * 6, P.white));
    });

    // ...up to her mouth
    t += 1;
    at(t, () => {
      monster.scriptPose('eat', 0.5);
      const m = monster.point('mouth');
      if (this.anchor) scene.tweens.add({ targets: this.anchor, x: m.x, y: m.y, duration: 260, ease: 'Quad.In' });
    });

    // STUFFED IN: all of them at once, and it squirts everywhere
    t += 0.35;
    const n = T.handful;
    at(t, () => {
      const m = monster.point('mouth');
      for (const h of this.handful) h.s.destroy();
      this.handful = [];
      this.anchor = null;
      sfx.play('chomp', { x: m.x });
      sfx.play('crunch', { x: m.x });
      hitStop.trigger(5);
      cam.shake(0.7);
      cam.lensHit(0.8);
      monster.squash(1.25, 0.82);
      for (let i = 0; i < 4; i++) fx.bloodFountain(m.x + Phaser.Math.Between(-4, 4), m.y + 2, 700);
      fx.blood(m.x, m.y, 110, 260, monster.facing * 0.4, 1.4);
      fx.blood(m.x, m.y, 60, 200, -monster.facing * 0.6, 1);
      for (let i = 0; i < 6; i++) fx.gibs(m.x, m.y, (Math.random() * 5) | 0, Phaser.Math.FloatBetween(-0.8, 0.8), 220);
      popups.word('eat', m.x, m.y - 18, P.yellow);
      monster.scriptPose(monster.chewAnim, T.munchBites * T.munchGap + 0.2);
    });

    // munch munch munch
    for (let k = 1; k <= T.munchBites; k++) at(t + 0.15 + k * T.munchGap, () => monster.munch(k));
    t += 0.15 + T.munchBites * T.munchGap + 0.3;

    // GULP
    at(t, () => {
      const m = monster.point('mouth');
      monster.scriptPose('idle', 0.6);
      sfx.play('swallow', { x: m.x });
      monster.squash(1.35, 0.75);
      hitStop.trigger(6);
      cam.shake(0.6);
      cam.lensHit(0.6);
      popups.text('GULP!', m.x, m.y - 18, P.yellow, 2, 18);
      popups.text(`${n} IN ONE MOUTHFUL!`, monster.x, monster.body.y - 24, P.monsterLight, 1, 16);
      events.emitT('kill', n, true);
      events.emitT('score', Score.eat * n, m.x, m.y - 30);
      this.victory(); // full HP, full super
    });

    // BURP
    t += 0.8;
    at(t, () => {
      const m = monster.point('mouth');
      sfx.play('burp', { x: m.x });
      monster.squash(1.12, 0.92);
      cam.shake(0.25);
      popups.word('burp', m.x + monster.facing * 6, m.y - 12, P.monsterLight);
      fx.dust(m.x + monster.facing * 4, m.y, 6, 8, 10);
      monster.say('eat');
    });

    // ...and only then does the gutted tower give up
    t += 1;
    at(t, () => {
      if (b.leveled) return;
      b.doomed = true;
      destruction.levelBuilding(b, 120);
      events.emitT('kill', T.baseKills, false);
      events.emitT('score', T.bonus, b.x + b.width / 2, b.topY() - 20);
      events.emitT('quake', b.x + b.width / 2, GROUND_Y, 300);
    });

    t += 0.7;
    at(t, () => monster.victoryPose(T.poseTime));
    at(t + T.poseTime, () => (this.done = true));
    // if she somehow dies meanwhile, don't hang
    scene.time.delayedCall((t + T.poseTime + 0.5) * 1000, () => (this.done = true));
  }

  private backToWork() {
    const { scene } = this.h;
    this.banner('BACK TO WORK...', 0.3);
    News.breaking(scene.registry, 'office-fail');
    this.strike();
    scene.time.delayedCall(T.strike * 1000 + 150, () => {
      const t = this.defeat();
      scene.time.delayedCall(Math.max(900, t * 1000), () => (this.done = true));
    });
  }

  /** The handful follows her hand (then flies to her mouth). */
  private updateHandful() {
    if (!this.anchor) return;
    for (const h of this.handful) h.s.setPosition(Math.round(this.anchor.x + h.dx), Math.round(this.anchor.y + h.dy));
  }

  finish() {
    this.hint?.destroy();
    for (const t of this.tinies) t.sprite.destroy();
    this.tinies = [];
    for (const h of this.handful) h.s.destroy();
    this.handful = [];
    for (const o of this.hidden) if (o.active) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(true);
    this.hidden.length = 0;
    this.clearSet();
    this.h.monster.setVisible(true);
  }
}
