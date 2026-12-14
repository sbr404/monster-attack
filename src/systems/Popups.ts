import type * as Phaser from 'phaser';
import { Depth } from '../config/game';
import { Palette as P } from '../config/palette';

const WORDS = {
  punch: ['WHAM!', 'POW!', 'BONK!', 'KRAK!', 'SMASH!'],
  squish: ['SPLAT!', 'SQUISH!', 'SPLORT!', 'PLAP!'],
  eat: ['CHOMP!', 'GULP!', 'MUNCH!', 'CRONCH!', 'YUM!'],
  scream: ['AAH!', 'EEK!', 'HELP!', 'NOO!', 'MOMMY!', 'WAAH!', 'RUN!'],
  collapse: ['KABOOM!', 'CRASH!', 'RUMBLE!'],
  throw: ['YEET!', 'WHEEE!'],
  crunch: ['CRUNCH!', 'SQUELCH!', 'KRUNK!', 'SCRUNCH!', 'SPLORCH!'],
  grab: ['GOTCHA!', "C'MERE!", 'MINE!', 'SNATCH!'],
};
export type PopupKind = keyof typeof WORDS;

/** Comic-book word popups and floating score numbers. */
export class Popups {
  /** Per-kind cooldown so a chain reaction doesn't bury the screen in words. */
  private lastWord = new Map<PopupKind, number>();

  constructor(private scene: Phaser.Scene) {}

  word(kind: PopupKind, x: number, y: number, color: number = P.yellow) {
    const now = this.scene.time.now;
    if (now - (this.lastWord.get(kind) ?? -1e9) < 220) return;
    this.lastWord.set(kind, now);
    const list = WORDS[kind];
    this.text(list[(Math.random() * list.length) | 0], x, y, color, kind === 'scream' ? 1 : 2);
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
