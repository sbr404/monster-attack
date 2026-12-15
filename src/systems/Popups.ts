import * as Phaser from 'phaser';
import { FONT_CELL_H } from '../assets/art/font';
import { Depth } from '../config/game';
import { Palette as P } from '../config/palette';
import type { Sfx } from './audio/Sfx';
import type { SfxKey } from './audio/synth';

const WORDS = {
  punch: ['WHAM!', 'POW!', 'BONK!', 'KRAK!', 'SMASH!'],
  squish: ['SPLAT!', 'SQUISH!', 'SPLORT!', 'PLAP!'],
  eat: ['CHOMP!', 'GULP!', 'MUNCH!', 'CRONCH!', 'YUM!'],
  scream: ['AAH!', 'EEK!', 'HELP!', 'NOO!', 'MOMMY!', 'WAAH!', 'RUN!'],
  collapse: ['KABOOM!', 'CRASH!', 'RUMBLE!'],
  throw: ['WHEEE!', 'AAAAH!'],
  crunch: ['CRUNCH!', 'SQUELCH!', 'KRUNK!', 'SCRUNCH!', 'SPLORCH!'],
  snatch: ['SNATCH!', 'YOINK!'],
  glug: ['GLUG!', 'GULP!', 'SLURP!', 'GLUG GLUG!'],
  stomp: ['STOMP!', 'STOMP!!', 'KA-STOMP!'],
  woosh: ['WOOSH', 'FWOOSH'],
  zap: ['ZZZAP!', 'BZZT!', 'CRACKLE!'],
  ping: ['PING!', '*TWINKLE*'],
  burp: ['BUUURP!', 'BURP!', 'URRRP!'],
  /** Street clutter. */
  timber: ['TIMBER!'],
  clang: ['CLANG!', 'KLONK!', 'BONK!', 'DONG!'],
  snap: ['SNAP!', 'CRACK!', 'KRAK!'],
  gush: ['SPLOOSH!', 'GUSH!', 'FWOOSH!'],
  mustard: ['MUSTARD!', 'RELISH!', 'KETCHUP!', 'EXTRA ONIONS!'],
  icecream: ['ICE CREAM!', 'BRAIN FREEZE!', 'SPRINKLES!', 'MINT CHIP!'],
  perfect: ['PERFECT!'],
  good: ['GOOD!'],
  miss: ['MISS!'],
  /** People held in a giant fist. */
  held: ['AAH!', 'PUT ME DOWN!', 'HELP!', 'NOOO!', 'MOMMY!', 'LET GO!', 'WAAAH!', 'PLEASE!', 'NOT LIKE THIS!', 'MY BACK!'],
};
export type PopupKind = keyof typeof WORDS;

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

  private placeBubble() {
    const b = this.bubble;
    if (!b) return;
    const a = b.anchor();
    const cam = this.scene.cameras.main;
    const tail = b.box.list[1] as Phaser.GameObjects.Image;
    // the bubble sits beside & above the mouth on the side the speaker faces, kept on screen
    let x = a.dir > 0 ? a.x + 2 : a.x - b.w - 2;
    x = Phaser.Math.Clamp(x, cam.scrollX + 2, cam.scrollX + cam.width - b.w - 2);
    const y = Math.max(cam.scrollY + 2, a.y - b.h - 9);
    b.box.setPosition(Math.round(x), Math.round(y));
    tail.x = Phaser.Math.Clamp(Math.round(a.x - x - 4), 2, b.w - 11);
  }

  word(kind: PopupKind, x: number, y: number, color: number = P.yellow) {
    const now = this.scene.time.now;
    if (now - (this.lastWord.get(kind) ?? -1e9) < 220) return;
    this.lastWord.set(kind, now);
    const snd = WORD_SFX[kind];
    if (snd) this.sfx?.play(snd, { x, rate: snd === 'scream' ? 0.75 + Math.random() * 0.8 : 1, vol: snd === 'scream' ? 0.8 : 1 });
    const list = WORDS[kind];
    this.text(list[(Math.random() * list.length) | 0], x, y, color, kind === 'scream' || kind === 'held' ? 1 : 2);
  }

  score(points: number, x: number, y: number) {
    this.text(`+${points}`, x + Math.round((Math.random() - 0.5) * 12), y, P.white, 1, 18);
  }

  text(msg: string, x: number, y: number, color: number, scale = 1, rise = 14) {
    const t = this.scene.add
      .bitmapText(Math.round(x), Math.round(y), 'font', msg)
      .setOrigin(0.5)
      .setTint(color)
      .setDepth(Depth.popups)
      .setScale(scale);
    t.setLetterSpacing(-1);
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
