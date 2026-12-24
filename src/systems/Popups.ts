import SCREAMS_RAW from '../content/screams.txt?raw';
import { BURST_BODY, BURST_FIT, BURST_FRAMES, BURST_SCALE } from '../assets/art/burst';
import { Assets } from '../assets/AssetLoader';
import * as Phaser from 'phaser';
import { FONT_CELL_H } from '../assets/art/font';
import { largeLabel } from '../assets/art/shout';
import { Depth, RES } from '../config/game';
import { Palette as P } from '../config/palette';
import type { Sfx } from './audio/Sfx';
import type { SfxKey } from './audio/synth';

const WORDS = {
  punch: ['WHAM!', 'POW!', 'BONK!', 'KRAK!', 'SMASH!'],
  squish: ['SPLAT!', 'SQUISH!', 'SPLORT!', 'PLAP!'],
  eat: ['CHOMP!', 'GULP!', 'MUNCH!', 'CRONCH!'],
  /** Now and then instead of an 'eat' word (a comment, not a sound). */
  yum: ['YUM!', 'DELISH!', 'TASTY!'],
  scream: ['AAH!', 'EEK!', 'HELP!', 'NOO!', 'MOMMY!', 'WAAH!', 'RUN!'],
  collapse: ['KABOOM!', 'CRASH!', 'RUMBLE!'],
  throw: ['WHEEE!', 'AAAAH!'],
  crunch: ['CRUNCH!', 'SQUELCH!', 'KRUNK!', 'SCRUNCH!', 'SPLORCH!'],
  snatch: ['SNATCH!', 'YOINK!'],
  glug: ['GLUG!', 'GULP!', 'SLURP!', 'GLUG GLUG!'],
  stomp: ['STOMP!', 'CRASH!', 'KA-STOMP!'],
  /** Kabira's belly flop landing. */
  flop: ['KA-THOOM!', 'BA-DOOOM!', 'KER-SPLOOSH!'],
  woosh: ['WOOSH', 'FWOOSH'],
  zap: ['ZZZAP!', 'BZZT!', 'CRACKLE!'],
  pop: ['POP!', 'KA-POP!', 'BLORP!'],
  tear: ['SPLOORT!', 'SKRRITCH!', 'RRRIP!'],
  bubble: ['BLORP!', 'SPLORCH!', 'PA-LOOSH!'],
  ping: ['PING!', '*TWINKLE*'],
  burp: ['BUUURP!', 'BURP!', 'URRRP!'],
  /** Street clutter. */
  clang: ['CLANG!', 'KLONK!', 'BONK!', 'DONG!'],
  /** Shells, rockets, a tank going up. */
  boom: ['KABOOM!', 'BLAM!', 'KA-BLAM!', 'BOOM!'],
  snap: ['SNAP!', 'CRACK!', 'KRAK!'],
  gush: ['SPLOOSH!', 'GUSH!', 'FWOOSH!'],
  mustard: ['MUSTARD!', 'RELISH!', 'KETCHUP!', 'EXTRA ONIONS!'],
  icecream: ['ICE CREAM!', 'BRAIN FREEZE!', 'SPRINKLES!', 'MINT CHIP!'],
  perfect: ['PERFECT!'],
  good: ['GOOD!'],
  miss: ['MISS!'],
  /** People held in a giant fist. */
  held: ['AAH!', 'PUT ME DOWN!', 'HELP!', 'NOOO!', 'MOMMY!', 'LET GO!', 'WAAAH!', 'PLEASE!', 'NOT LIKE THIS!', 'CAN\'T BREATHE!'],
};
export type PopupKind = keyof typeof WORDS;

/**
 * Text styles (on-screen size in game pixels; kept the same at any camera zoom):
 * - sfx: classic comic sound effects (WHAM!, SPLAT!, CHOMP!), red, 2x.
 * - squeal: tiny people (and their cars) screaming, light grey, 1x.
 * - comment: the game cheering you on (BUS-TED!, N SLURPED!, YUM!, PERFECT!), yellow, large tier (VT323, `px` canvas px a font pixel).
 * - info: small numbers and notes (+N HP, scores, MISS, 3/8), 1x in the caller's colour.
 */
export const TextStyle = {
  sfx: { color: P.bloodLight, scale: 2, rise: 14 },
  squeal: { color: P.silver, scale: 1, rise: 14 },
  comment: { color: P.yellow, px: 5, rise: 20 },
} as const;

const SQUEALS: PopupKind[] = ['scream', 'held', 'throw'];
const COMMENTS: PopupKind[] = ['perfect', 'good', 'mustard', 'icecream', 'yum'];

/** Words that come with a sound effect. */
const WORD_SFX: Partial<Record<PopupKind, SfxKey>> = {
  scream: 'scream',
  held: 'scream',
  collapse: 'rumble',
  glug: 'glug',
  eat: 'chomp',
  clang: 'crunch',
  snap: 'crumble',
  mustard: 'chomp',
  icecream: 'chomp',
};

/** A random scream line (`content/screams.txt`). */
export const randomScream = () => SCREAMS[(Math.random() * SCREAMS.length) | 0];

const SCREAMS = SCREAMS_RAW.split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => l.toUpperCase());

interface Bubble {
  box: Phaser.GameObjects.Container;
  anchor: () => { x: number; y: number; dir: number };
  w: number;
  h: number;
}

/**
 * Comic-book word popups (sound effects), floating score numbers, and the
 * giant's speech bubble (dialogue is kept visually apart from the effects).
 */
export class Popups {
  /** Per-kind cooldown so a chain reaction doesn't bury the screen in words. */
  private lastWord = new Map<PopupKind, number>();
  private bubble: Bubble | null = null;
  /** Set by the scene: some words come with a sound. */
  sfx: Sfx | null = null;

  constructor(private scene: Phaser.Scene) {
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.placeBubble, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.placeBubble, this);
      this.bubble = null;
    });
  }

  /**
   * Dialogue: a white speech bubble whose tail points at `anchor` (the speaker's
   * mouth; dir = which side of it the bubble sits). Follows the speaker; one at a time.
   */
  say(msg: string, anchor: () => { x: number; y: number; dir: number }, ms = 1300) {
    this.bubble?.box.destroy();
    const text = this.scene.add.bitmapText(0, 0, 'fontInk', msg).setLetterSpacing(-1);
    // fontInk cells carry an empty 1px border, so the glyphs sit 1px inside the text bounds
    const w = Math.max(14, Math.ceil(text.width) + 4);
    const h = FONT_CELL_H + 3;
    text.setPosition(2, 2);
    const bg = this.scene.add.nineslice(0, 0, 'bubble', 0, w, h, 3, 3, 3, 3).setOrigin(0);
    const tail = this.scene.add.image(0, h - 1, 'bubble', 1).setOrigin(0);
    const box = this.scene.add.container(0, 0, [bg, tail, text]).setDepth(Depth.popups + 1);
    const b: Bubble = { box, anchor, w, h };
    this.bubble = b;
    this.placeBubble();
    this.scene.time.delayedCall(ms, () => {
      if (this.bubble !== b) return;
      this.bubble = null;
      this.scene.tweens.add({ targets: box, alpha: 0, duration: 150, onComplete: () => box.destroy() });
    });
  }

  /** Takes the speech bubble away at once (the speaker is gone). */
  hush() {
    this.bubble?.box.destroy();
    this.bubble = null;
  }

  private placeBubble() {
    const b = this.bubble;
    if (!b) return;
    const a = b.anchor();
    const cam = this.scene.cameras.main;
    const tail = b.box.list[1] as Phaser.GameObjects.Image;
    // the bubble sits beside & above the mouth on the side the speaker faces, kept on screen
    let x = a.dir > 0 ? a.x + 2 : a.x - b.w - 2;
    x = Phaser.Math.Clamp(x, cam.worldView.x + 2, cam.worldView.right - b.w - 2);
    const y = Math.max(cam.worldView.y + 2, a.y - b.h - 9);
    b.box.setPosition(Math.round(x), Math.round(y));
    tail.x = Phaser.Math.Clamp(Math.round(a.x - x - 4), 2, b.w - 11);
  }

  /** A random word of `kind`, styled by its kind (see TextStyle). */
  word(kind: PopupKind, x: number, y: number) {
    if (kind === 'eat' && Math.random() < 0.2) kind = 'yum';
    const now = this.scene.time.now;
    if (now - (this.lastWord.get(kind) ?? -1e9) < 220) return;
    this.lastWord.set(kind, now);
    const snd = WORD_SFX[kind];
    if (snd) this.sfx?.play(snd, { x, rate: snd === 'scream' ? 0.75 + Math.random() * 0.8 : 1, vol: snd === 'scream' ? 0.8 : 1 });
    const list = WORDS[kind];
    const msg = list[(Math.random() * list.length) | 0];
    if (COMMENTS.includes(kind)) this.comment(msg, x, y);
    else if (SQUEALS.includes(kind)) this.squeal(msg, x, y);
    else if (kind === 'miss') this.text(msg, x, y, P.silver);
    else this.soundWord(msg, x, y);
  }

  /** A sound effect word (red, 2x). */
  soundWord(msg: string, x: number, y: number) {
    const st = TextStyle.sfx;
    this.text(msg, x, y, st.color, st.scale, st.rise);
  }

  /** A tiny's squeal (light grey, 1x). */
  squeal(msg: string, x: number, y: number) {
    const st = TextStyle.squeal;
    this.text(msg, x, y, st.color, st.scale, st.rise);
  }

  /** The game cheering (yellow, large tier; long ones a size smaller so they fit the view). */
  comment(msg: string, x: number, y: number, rise: number = TextStyle.comment.rise) {
    const st = TextStyle.comment;
    let key = largeLabel(this.scene, msg, st.px, st.color);
    if (this.scene.textures.get(key).getSourceImage().width / RES > 250) key = largeLabel(this.scene, msg, st.px - 1, st.color);
    // made at canvas resolution: 1 / RES on screen at any camera zoom
    const z = this.scene.cameras.main.zoom / RES;
    const t = this.scene.add.image(Math.round(x), Math.round(y), key).setOrigin(0.5).setDepth(Depth.popups).setScale(1 / RES / z);
    this.floatUp(t, y, rise / z);
  }

  /**
   * A comic scream of pain and panic: a jagged red burst with the word on it, popping in at a tilt
   * (lines from `content/screams.txt`; on-screen size the same at any zoom).
   */
  scream(x: number, y: number, msg = SCREAMS[(Math.random() * SCREAMS.length) | 0]) {
    const z = this.scene.cameras.main.zoom / RES;
    const s = Math.max(1 / RES, Math.round((1 / z) * RES) / RES);
    const frame = Assets.frame('burst', BURST_FRAMES[(Math.random() * BURST_FRAMES.length) | 0]);
    // the body sits where it's called, the tail hangs down towards the screamer
    const bg = this.scene.add.image(0, 0, 'burst', frame).setOrigin(BURST_BODY.x, BURST_BODY.y).setScale(BURST_SCALE);
    const t = this.scene.add.bitmapText(0, 0, 'font', msg).setOrigin(0.5).setTint(P.yellow).setLetterSpacing(-1).setCenterAlign();
    // big, running a little over the bubble (up to BURST_FIT px across); too long: two lines, broken at the space
    // nearest the middle, and only then a size smaller
    const wide = () => t.width > BURST_FIT; // (width is scaled)
    const mid = msg.length / 2;
    const at = [...msg].reduce((best, ch, i) => (ch === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid)) ? i : best), -1);
    t.setScale(2.5);
    if (wide() && at > 0) t.setText(`${msg.slice(0, at)}\n${msg.slice(at + 1)}`);
    if (wide()) t.setScale(2);
    const box = this.scene.add
      .container(Math.round(x), Math.round(y), [bg, t])
      .setDepth(Depth.popups)
      .setScale(0.3 * s)
      .setAngle((Math.random() - 0.5) * 24);
    this.sfx?.play('scream', { x, rate: 0.8 + Math.random() * 0.7, vol: 0.7 });
    this.scene.tweens.add({ targets: box, scale: s, duration: 160, ease: 'Back.Out' });
    this.scene.tweens.add({ targets: box, y: Math.round(y - 10 / z), alpha: 0, delay: 520, duration: 260, onComplete: () => box.destroy() });
  }

  score(points: number, x: number, y: number) {
    this.text(`+${points}`, x + Math.round((Math.random() - 0.5) * 12), y, P.white, 1, 18);
  }

  /** Small info text; `scale` and `rise` are in on-screen game pixels (zoom-corrected). */
  text(msg: string, x: number, y: number, color: number, scale = 1, rise = 14) {
    // the same size on screen at any camera zoom (close-ups, grown wide view), on half pixels
    // (whole canvas pixels: the canvas is RES times the view)
    const z = this.scene.cameras.main.zoom / RES;
    scale = Math.max(1 / RES, Math.round((scale / z) * RES) / RES);
    rise /= z;
    const t = this.scene.add
      .bitmapText(Math.round(x), Math.round(y), 'font', msg)
      .setOrigin(0.5)
      .setTint(color)
      .setDepth(Depth.popups)
      .setScale(scale);
    t.setLetterSpacing(-1);
    this.floatUp(t, y, rise);
  }

  /** Rise (whole pixels), then fade out and go. */
  private floatUp(t: Phaser.GameObjects.Image | Phaser.GameObjects.BitmapText, y: number, rise: number) {
    this.scene.tweens.add({
      targets: t,
      y: Math.round(y - rise),
      duration: 600,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        t.y = Math.round(t.y);
      },
      onComplete: () => {
        this.scene.tweens.add({ targets: t, alpha: 0, duration: 200, onComplete: () => t.destroy() });
      },
    });
  }
}
