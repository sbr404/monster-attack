import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { comicDots, comicLines } from '../assets/art/comic';
import { FONT_CELL_H } from '../assets/art/font';
import { makeLabel, SHOUT_FONT } from '../assets/art/shout';
import { ComicTuning as T, GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import type { ComicPage, ComicPanel } from './Comics';
import { Sfx } from './audio/Sfx';

/** Where each panel of a page goes (centre, outer size, tilt in degrees), by how many panels it has. */
const LAYOUT = [
  { x: 108, y: 92, w: 100, h: 92, angle: -4, from: -1 },
  { x: 276, y: 88, w: 100, h: 92, angle: 3, from: 1 },
  { x: 192, y: 166, w: 228, h: 44, angle: -2, from: 0 },
];

const MOOD_BACK = { angry: P.bloodLight, gloat: P.yellow, happy: P.pink } as const;
const MOOD_SHADE = { angry: P.blood, gloat: P.orange, happy: P.dusk } as const;

/**
 * Draws a comic page (registry `comic`, `systems/Comics`) on the HUD: the street dims, the panels slam in one
 * after another (big to normal, a thump each), their speech bubbles pop on, they hold, then fly off.
 */
export function playComic(scene: Phaser.Scene, page: ComicPage, depth: number, done: () => void) {
  const sfx = Sfx.of(scene);
  const dim = scene.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, P.ink, 1).setOrigin(0).setAlpha(0).setDepth(depth);
  scene.tweens.add({ targets: dim, alpha: T.dim, duration: 120 });
  const all: Phaser.GameObjects.GameObject[] = [dim];
  const boxes: { box: Phaser.GameObjects.Container; from: number }[] = [];
  page.panels.forEach((p, i) => {
    const L = LAYOUT[Math.min(i, LAYOUT.length - 1)];
    const box = panel(scene, p, L.w, L.h).setPosition(L.x, L.y).setAngle(L.angle).setDepth(depth + 1 + i).setVisible(false);
    const bubble = p.kind !== 'word' && p.text ? speech(scene, p.text, L.x, L.y - L.h / 2, L.from).setDepth(depth + 4).setVisible(false) : null;
    all.push(box);
    if (bubble) all.push(bubble);
    boxes.push({ box, from: L.from });
    scene.time.delayedCall(i * T.stagger * 1000, () => {
      if (!box.active) return;
      box.setVisible(true).setScale(1.6).setAlpha(0);
      scene.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 150, ease: 'Back.Out' });
      sfx.play(p.kind === 'word' ? 'boom' : 'punch');
      if (bubble) scene.time.delayedCall(180, () => bubble.active && bubble.setVisible(true));
    });
  });
  const hold = ((page.panels.length - 1) * T.stagger + T.hold) * 1000;
  scene.time.delayedCall(hold, () => {
    sfx.play('woosh');
    for (const o of all) if (o instanceof Phaser.GameObjects.Container && !boxes.some((b) => b.box === o)) o.destroy();
    for (const { box, from } of boxes)
      scene.tweens.add({
        targets: box,
        x: from < 0 ? -80 : from > 0 ? GAME_WIDTH + 80 : box.x,
        y: from === 0 ? GAME_HEIGHT + 40 : box.y,
        duration: 220,
        ease: 'Quad.In',
      });
    scene.tweens.add({
      targets: dim,
      alpha: 0,
      duration: 240,
      onComplete: () => {
        for (const o of all) o.destroy();
        done();
      },
    });
  });
}

function rect(scene: Phaser.Scene, c: number, x: number, y: number, w: number, h: number) {
  return scene.add.image(x, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(w, h).setTint(c).setTintMode(Phaser.TintModes.FILL);
}

/** One panel, built about its centre: ink and white border, a drop shadow, a halftone (or action lines) background, its picture. */
function panel(scene: Phaser.Scene, p: ComicPanel, w: number, h: number): Phaser.GameObjects.Container {
  const hw = w / 2;
  const hh = h / 2;
  const iw = w - 8;
  const ih = h - 8;
  const mood = p.kind === 'face' || p.kind === 'cast' ? p.mood : p.kind === 'tiny' ? 'angry' : 'gloat';
  const parts: Phaser.GameObjects.GameObject[] = [
    rect(scene, P.ink, -hw + 3, -hh + 3, w, h),
    rect(scene, P.ink, -hw, -hh, w, h),
    rect(scene, P.white, -hw + 1, -hh + 1, w - 2, h - 2),
    rect(scene, P.ink, -hw + 3, -hh + 3, w - 6, h - 6),
    rect(scene, p.kind === 'word' ? P.orange : MOOD_BACK[mood], -hw + 4, -hh + 4, iw, ih),
  ];
  if (p.kind === 'word') parts.push(scene.add.image(-hw + 4, -hh + 4, comicLines(scene, iw, ih)).setOrigin(0).setTint(P.yellow));
  else parts.push(scene.add.tileSprite(-hw + 4, -hh + 4, iw, ih, comicDots(scene)).setOrigin(0).setTint(MOOD_SHADE[mood]));
  const bottom = hh - 4;
  if (p.kind === 'face') {
    const tex = scene.textures.get(p.key).getSourceImage();
    const S = tex.width >= 80 && tex.height >= 80 ? 80 : 64;
    const cx = Math.max(0, (tex.width - S) >> 1);
    const cy = Math.max(0, (tex.height - S) >> 1);
    parts.push(scene.add.image(-S / 2 - cx, bottom - S - cy, p.key).setOrigin(0).setCrop(cx, cy, S, S));
  } else if (p.kind === 'cast') {
    parts.push(scene.add.image(0, bottom, 'cast', p.frame).setOrigin(0.5, 1));
  } else if (p.kind === 'tiny') {
    parts.push(scene.add.image(0, -6, 'burst', Assets.frame('burst', 'burst0')).setOrigin(0.5).setScale(1));
    const key = scene.textures.exists('elRiders2') ? 'elRiders2' : null;
    if (key) {
      const r = scene.add.image(0, bottom + 2, key, p.rider).setOrigin(0.5, 1);
      parts.push(r);
      // a panicky judder
      scene.tweens.add({ targets: r, x: { from: -1, to: 1 }, duration: 70, yoyo: true, repeat: -1 });
    }
  } else {
    let key = '';
    for (const size of [30, 24, 18]) {
      key = makeLabel(scene, p.text, size, P.yellow, SHOUT_FONT, false, true);
      if (scene.textures.get(key).getSourceImage().width <= iw - 10) break;
    }
    parts.push(scene.add.image(2, 2, key).setOrigin(0.5).setTint(P.ink).setTintMode(Phaser.TintModes.FILL));
    parts.push(scene.add.image(0, 0, key).setOrigin(0.5));
  }
  return scene.add.container(0, 0, parts);
}

/** A speech bubble over a panel's top edge, its tail pointing down into it. */
function speech(scene: Phaser.Scene, msg: string, x: number, top: number, side: number): Phaser.GameObjects.Container {
  const text = scene.add.bitmapText(2, 2, 'fontInk', msg).setLetterSpacing(-1).setMaxWidth(T.bubbleW);
  const bw = Math.max(14, Math.ceil(text.width) + 4);
  const bh = Math.max(FONT_CELL_H, Math.ceil(text.height)) + 3;
  const bg = scene.add.nineslice(0, 0, 'bubble', 0, bw, bh, 3, 3, 3, 3).setOrigin(0);
  const tail = scene.add.image(side > 0 ? bw - 18 : 10, bh - 1, 'bubble', 1).setOrigin(0).setFlipX(side > 0);
  const bx = Phaser.Math.Clamp(x - bw / 2 + side * 14, 2, GAME_WIDTH - bw - 2);
  return scene.add.container(Math.round(bx), Math.round(top - bh + 4), [bg, tail, text]);
}
