import * as Phaser from 'phaser';
import { ANIMS, SHEETS } from './manifest';
import { Pen } from './Pen';
import { FONT_CELL_H, FONT_CELL_W, FONT_CHARS } from './art/font';
import type { SheetAsset } from './types';
import { SHOUT_FONT } from './art/shout';
import { CHARACTERS } from '../config/characters';

/** name → frame index, per sheet */
const frameIndex = new Map<string, Map<string, number>>();

for (const sheet of SHEETS) {
  frameIndex.set(sheet.key, new Map(sheet.frames.map((f, i) => [f, i])));
}

/**
 * The asset-loading layer. BootScene calls `preload` then `create`.
 * Game code only ever uses `Assets.frame(sheet, name)` and texture keys,
 * so procedural placeholders and real spritesheets are interchangeable.
 */
export const Assets = {
  /** Queue real spritesheets (those with a `url`). */
  preload(scene: Phaser.Scene) {
    scene.load.font(SHOUT_FONT, 'fonts/Anton-Regular.ttf', 'truetype');
    for (const s of SHEETS) {
      if (s.url) scene.load.spritesheet(s.key, s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
    for (const c of Object.values(CHARACTERS)) if (c.face) scene.load.image(`face_${c.id}`, c.face);
  },

  /** Generate placeholders for anything not loaded, then build animations and fonts. */
  create(scene: Phaser.Scene) {
    for (const s of SHEETS) {
      if (!scene.textures.exists(s.key)) generateSheet(scene, s);
    }
    for (const a of ANIMS) {
      if (scene.anims.exists(a.key)) continue;
      scene.anims.create({
        key: a.key,
        frames: a.frames.map((f) => {
          // 'sheet:frame' picks a frame from another sheet (anims may mix sheets)
          const [sheet, name] = f.includes(':') ? f.split(':') : [a.sheet, f];
          return { key: sheet, frame: Assets.frame(sheet, name) };
        }),
        frameRate: a.frameRate,
        repeat: a.repeat,
      });
    }
    for (const key of ['font', 'fontInk']) {
      if (scene.cache.bitmapFont.exists(key)) continue;
      scene.cache.bitmapFont.add(
        key,
        Phaser.GameObjects.RetroFont.Parse(scene, {
          image: key,
          width: FONT_CELL_W,
          height: FONT_CELL_H,
          chars: FONT_CHARS,
          charsPerRow: FONT_CHARS.length,
          lineSpacing: 1,
        }),
      );
    }
  },

  /** Frame index for a named frame. Throws on typos so they're caught early. */
  frame(sheet: string, name: string): number {
    const idx = frameIndex.get(sheet)?.get(name);
    if (idx === undefined) throw new Error(`Unknown frame "${name}" in sheet "${sheet}"`);
    return idx;
  },
};

function generateSheet(scene: Phaser.Scene, s: SheetAsset) {
  const n = s.frames.length;
  const cols = Math.min(n, s.columns ?? n);
  const rows = Math.ceil(n / cols);
  const tex = scene.textures.createCanvas(s.key, cols * s.frameWidth, rows * s.frameHeight);
  if (!tex) throw new Error(`Could not create canvas texture ${s.key}`);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const pen = new Pen(ctx, s.frameWidth, s.frameHeight);
  s.frames.forEach((name, i) => {
    const x = (i % cols) * s.frameWidth;
    const y = Math.floor(i / cols) * s.frameHeight;
    pen.at(x, y, s.frameWidth, s.frameHeight);
    s.draw(pen, name, i);
    tex.add(i, 0, x, y, s.frameWidth, s.frameHeight);
  });
  tex.refresh();
}
