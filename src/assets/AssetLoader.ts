import * as Phaser from 'phaser';
import { ANIMS, SHEETS } from './manifest';
import { Pen } from './Pen';
import { FONT_CELL_H, FONT_CELL_W, FONT_CHARS, fontAdvance } from './art/font';
import type { SheetAsset } from './types';
import { LARGE_FONT, SHOUT_FONT } from './art/shout';
import { CHARACTERS } from '../config/characters';
import { Palette } from '../config/palette';
import { EL_RIDER_CELL, EL_RIDER_COUNT, EL_RIDER_SIZES } from './art/eltrain';
import { GRAB_HAND } from './art/stomach';
import { LEVELS, TEST_LEVEL } from '../config/levels';

/** Downscale a loaded image by an integer factor `n`: average each n×n block (alpha-weighted), then threshold alpha. */
function shrink(scene: Phaser.Scene, src: string, dst: string, n: number) {
  const img = scene.textures.get(src).getSourceImage() as HTMLImageElement;
  const w = Math.max(1, Math.floor(img.width / n));
  const h = Math.max(1, Math.floor(img.height / n));
  const inC = document.createElement('canvas');
  inC.width = img.width;
  inC.height = img.height;
  const ictx = inC.getContext('2d')!;
  ictx.drawImage(img, 0, 0);
  const data = ictx.getImageData(0, 0, img.width, img.height).data;
  const tex = scene.textures.createCanvas(dst, w, h)!;
  const out = tex.context.createImageData(w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      // the source box under this pixel (n may be fractional)
      const j0 = Math.floor(y * n), j1 = Math.max(j0 + 1, Math.min(img.height, Math.floor((y + 1) * n)));
      const i0 = Math.floor(x * n), i1 = Math.max(i0 + 1, Math.min(img.width, Math.floor((x + 1) * n)));
      const cnt = (j1 - j0) * (i1 - i0);
      for (let j = j0; j < j1; j++) {
        for (let i = i0; i < i1; i++) {
          const k = (j * img.width + i) * 4;
          const al = data[k + 3];
          r += data[k] * al;
          g += data[k + 1] * al;
          b += data[k + 2] * al;
          a += al;
        }
      }
      const o = (y * w + x) * 4;
      if (a / cnt < 110) continue;
      out.data[o] = r / a;
      out.data[o + 1] = g / a;
      out.data[o + 2] = b / a;
      out.data[o + 3] = 255;
    }
  }
  tex.context.putImageData(out, 0, 0);
  tex.refresh();
}

/** Replace a loaded grid sheet with a copy whose cells are each mirrored left-right (same frames, same order). */
function mirrorCells(scene: Phaser.Scene, s: (typeof SHEETS)[number]) {
  const src = scene.textures.get(s.key).getSourceImage() as HTMLImageElement;
  const { frameWidth: W, frameHeight: H } = s;
  const cols = Math.floor(src.width / W);
  const rows = Math.floor(src.height / H);
  scene.textures.remove(s.key);
  const tex = scene.textures.createCanvas(s.key, cols * W, rows * H)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  let i = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++, i++) {
      ctx.save();
      ctx.translate((c + 1) * W, r * H);
      ctx.scale(-1, 1);
      ctx.drawImage(src, c * W, r * H, W, H, 0, 0, W, H);
      ctx.restore();
      tex.add(i, 0, c * W, r * H, W, H);
    }
  }
  tex.refresh();
}

/** Give everything on a canvas texture a 1px `color` outline (transparent pixels touching an opaque one). */
function outlineCanvas(tex: Phaser.Textures.CanvasTexture, color: number) {
  const { width: w, height: h } = tex;
  const img = tex.context.getImageData(0, 0, w, h);
  const d = img.data;
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
  const mark: number[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (solid(x, y)) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) mark.push((y * w + x) * 4);
    }
  }
  for (const o of mark) {
    d[o] = (color >> 16) & 255;
    d[o + 1] = (color >> 8) & 255;
    d[o + 2] = color & 255;
    d[o + 3] = 255;
  }
  tex.context.putImageData(img, 0, 0);
  tex.refresh();
}

/** Driving cars bounce: this texture is the car sheet raised 1px, same frames. */
export const BOUNCE_KEY = 'vehiclesUp';

/** Copy sheet `src` 1px higher into `dst`, with the same frame grid. */
function raisedCopy(scene: Phaser.Scene, src: string, dst: string) {
  const from = scene.textures.get(src);
  const img = from.getSourceImage() as HTMLImageElement | HTMLCanvasElement;
  const tex = scene.textures.createCanvas(dst, img.width, img.height)!;
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, -1);
  for (const name of from.getFrameNames()) {
    const f = from.get(name);
    tex.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
  }
  tex.refresh();
}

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
    scene.load.font(LARGE_FONT, 'fonts/VT323-Regular.ttf', 'truetype');
    // menu buttons (`ui/buttons.png`): 168x44 cells, columns primary (red) / default (steel), rows normal / selected / pressed
    scene.load.spritesheet('buttons', 'ui/buttons.png', { frameWidth: 168, frameHeight: 44 });
    // Back / Proceed icons for the menu screens' corners (`systems/NavHints`)
    scene.load.image('nav', 'ui/nav.png');
    // the menu screens' sound on / off button (`systems/SoundToggle`)
    scene.load.image('sound', 'ui/sound.png');
    // UI panel frames (`systems/Panel`)
    scene.load.image('panels', 'ui/panels.png');
    for (const s of SHEETS) {
      if (s.url && s.rects) scene.load.image(s.key, s.url);
      else if (s.url) {
        const start = s.startFrame ?? 0;
        const part = s.startFrame === undefined ? {} : { startFrame: start, endFrame: start + s.frames.length - 1 };
        scene.load.spritesheet(s.key, s.url, { frameWidth: s.frameWidth, frameHeight: s.frameHeight, ...part });
      }
    }
    // Apartment Squish: the pointing hand and the fingertip (shared until each giant has her own, `CharacterDef.poke`)
    scene.load.image('banner', 'ui/banner.png');
    // the title screen's layers (384x216 each): street at dusk, a dimmer over it, the logo with the credit
    scene.load.image('titleBg', 'ui/title/bg.png');
    scene.load.image('titleDim', 'ui/title/dimmer.png');
    scene.load.image('titleLogo', 'ui/title/logo.png');
    // each level's own backdrop PNGs (`config/backdrops.ts`; the rest draw the base set)
    for (const lv of [...LEVELS, TEST_LEVEL])
      for (const l of Object.values(lv.backdrop)) if (l.url && !scene.textures.exists(l.tex)) scene.load.image(l.tex, l.url);
    scene.load.image('pokeHand', 'sprites/hands/point.png');
    scene.load.image('pokeFinger', 'sprites/hands/finger.png');
    scene.load.spritesheet('sideHand', 'sprites/hands/side.png', { frameWidth: 121, frameHeight: 67 });
    scene.load.image('elRidersSrc', 'sprites/eltrain/riders.png');
    scene.load.image('grabHandSrc', GRAB_HAND.url);
    // the comic's bare foot, one 128x128 frame per skin set (`toneOf`)
    scene.load.spritesheet('comicFoot', 'sprites/comic/foot.png', { frameWidth: 128, frameHeight: 128 });
    for (const c of Object.values(CHARACTERS)) {
      if (c.face) scene.load.image(`face_${c.id}`, c.face);
      if (c.flag) scene.load.image(`flag_${c.id}`, c.flag);
      if (c.chibi) scene.load.image(`chibi_${c.id}`, c.chibi);
      for (const [mood, urls] of Object.entries(c.reactions ?? {})) {
        [urls].flat().forEach((url, n) => scene.load.image(`react_${c.id}_${mood}_${n}`, url));
      }
      if (c.mouth) scene.load.spritesheet(`mouth_${c.id}`, c.mouth.url, { frameWidth: c.mouth.size ?? 64, frameHeight: c.mouth.size ?? 64 });
      if (c.poke) {
        scene.load.image(`pokeHand_${c.id}`, c.poke.hand);
        scene.load.image(`pokeFinger_${c.id}`, c.poke.finger);
      }
      if (c.fist) {
        scene.load.image(`fistsrc_${c.id}`, c.fist.fist);
        scene.load.image(`armsrc_${c.id}`, c.fist.arm);
      }
    }
  },

  /** Generate placeholders for anything not loaded, then build animations and fonts. */
  create(scene: Phaser.Scene) {
    for (const s of SHEETS) {
      if (!scene.textures.exists(s.key)) generateSheet(scene, s);
      else if (s.rects) {
        // a free-form sheet: cut the named boxes out of the loaded image
        const tex = scene.textures.get(s.key);
        s.frames.forEach((name, i) => {
          const r = s.rects![name];
          if (r && !tex.has(String(i))) tex.add(i, 0, r[0], r[1], r[2], r[3]);
        });
      }
    }
    // sheets painted facing left: mirror each cell in place, so they face right like the rest
    for (const s of SHEETS) if (s.facesLeft && s.url && scene.textures.exists(s.key)) mirrorCells(scene, s);
    if (!scene.textures.exists(BOUNCE_KEY)) raisedCopy(scene, 'vehicles', BOUNCE_KEY);
    // character fist art is drawn big; shrink it to close-up scale (box filter, crisp alpha)
    for (const c of Object.values(CHARACTERS)) {
      if (!c.fist) continue;
      for (const part of ['fist', 'arm']) {
        const src = `${part}src_${c.id}`;
        const dst = `${part}_${c.id}`;
        if (scene.textures.exists(src) && !scene.textures.exists(dst)) shrink(scene, src, dst, c.fist.shrink ?? 1);
      }
    }
    // Stadium Snack's grab hand: drawn 2x big, shrunk to the stands' scale; frames open / fist per skin (`GRAB_HAND`)
    if (scene.textures.exists('grabHandSrc') && !scene.textures.exists(GRAB_HAND.key)) {
      shrink(scene, 'grabHandSrc', GRAB_HAND.key, GRAB_HAND.shrink);
      const tex = scene.textures.get(GRAB_HAND.key);
      const fw = GRAB_HAND.cell.w / GRAB_HAND.shrink;
      const fh = Math.floor(GRAB_HAND.cell.h / GRAB_HAND.shrink);
      GRAB_HAND.frames.forEach((_, i) => tex.add(i, 0, i * fw, 0, fw, fh));
    }
    // El Train riders: one strip of 128x128 people, shrunk to each size the mini-game draws them at
    if (scene.textures.exists('elRidersSrc')) {
      for (const n of EL_RIDER_SIZES) {
        const key = `elRiders${n}`;
        if (scene.textures.exists(key)) continue;
        shrink(scene, 'elRidersSrc', key, n);
        // the shrink averages the art's outline away: draw a fresh one
        if (n >= 1.5) outlineCanvas(scene.textures.get(key) as Phaser.Textures.CanvasTexture, Palette.ink);
        const tex = scene.textures.get(key);
        const fw = Math.floor(EL_RIDER_CELL / n);
        for (let i = 0; i < EL_RIDER_COUNT; i++) tex.add(i, 0, Math.min(tex.source[0].width - fw, Math.round((i * EL_RIDER_CELL) / n)), 0, fw, fw);
      }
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
    for (const key of ['font', 'fontInk', 'fontPlain']) {
      if (scene.cache.bitmapFont.exists(key)) continue;
      const font = Phaser.GameObjects.RetroFont.Parse(scene, {
          image: key,
          width: FONT_CELL_W,
          height: FONT_CELL_H,
          chars: FONT_CHARS,
          charsPerRow: FONT_CHARS.length,
          lineSpacing: 1,
        });
      // variable-width: each letter is cut to its own width (cells are left-aligned) and moves on by it
      // (Parse returns { data, texture, frame }, not the BitmapFontData its type says)
      const chars = (font as unknown as { data: Phaser.Types.GameObjects.BitmapText.BitmapFontData }).data.chars;
      for (const ch of FONT_CHARS) {
        const c = chars[ch.charCodeAt(0)] as Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & { xAdvance: number };
        const w = fontAdvance(ch);
        c.u1 = c.u0 + ((c.u1 - c.u0) * w) / c.width;
        c.width = w;
        c.centerX = Math.floor(w / 2);
        c.xAdvance = w;
      }
      scene.cache.bitmapFont.add(key, font);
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
