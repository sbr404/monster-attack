import * as Phaser from 'phaser';
import { LABEL_FONT, makeLabel } from '../assets/art/shout';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';

/** `ui/nav.png` (texture `nav`): the Back arrow (36x35) and the Proceed icon (32x35), drawn at a quarter size
 * (smooth filtering, so the shrink keeps the shading). */
const ICONS = { back: { x: 0, w: 36 }, next: { x: 51, w: 32 } } as const;
const SCALE = 0.25;
const H = 35;
/** Gap to the screen edge and between icon and key label (game px). */
const MARGIN = 4;
const GAP = 2;
const DEPTH = 50;

function icon(scene: Phaser.Scene, kind: keyof typeof ICONS) {
  const tex = scene.textures.get('nav');
  if (!tex.has(kind)) {
    tex.add(kind, 0, ICONS[kind].x, 0, ICONS[kind].w, H);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
  return scene.add.image(0, 0, 'nav', kind).setScale(SCALE).setDepth(DEPTH);
}

function hint(scene: Phaser.Scene, kind: keyof typeof ICONS, key: string, onClick: () => void, lift: number, inset: number) {
  const img = icon(scene, kind);
  const label = scene.add.image(0, 0, makeLabel(scene, key, 9, P.white, LABEL_FONT, false, true, 2)).setScale(0.5).setDepth(DEPTH);
  const y = GAME_HEIGHT - MARGIN - lift;
  const iw = ICONS[kind].w * SCALE;
  const lw = label.width * 0.5;
  // icon then key label: from the left edge for Back, ending at the right edge for Proceed
  const x0 = kind === 'back' ? inset : GAME_WIDTH - inset - iw - GAP - lw;
  img.setOrigin(0, 1).setPosition(x0, y);
  label.setOrigin(0, 0.5).setPosition(x0 + iw + GAP, Math.round(y - (H * SCALE) / 2));
  for (const o of [img, label]) o.setInteractive({ useHandCursor: true }).on('pointerdown', onClick);
  return [img, label];
}

/**
 * The menu screens' navigation hints: the Back icon with [ESC] in the lower left, the Proceed icon with [ENTER] in the
 * lower right (either can be left out). Clicking one does the same as its key. `lift` raises them (game px), e.g. above
 * the news ticker; `inset` moves them in from the sides (inside a panel's frame).
 */
export function navHints(scene: Phaser.Scene, opts: { back?: () => void; next?: () => void; lift?: number; inset?: number }) {
  const out: Phaser.GameObjects.Image[] = [];
  if (opts.back) out.push(...hint(scene, 'back', '[ESC]', opts.back, opts.lift ?? 0, opts.inset ?? MARGIN));
  if (opts.next) out.push(...hint(scene, 'next', '[ENTER]', opts.next, opts.lift ?? 0, opts.inset ?? MARGIN));
  return out;
}
