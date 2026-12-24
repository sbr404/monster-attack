import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { comicPanel, type Pt } from '../assets/art/comic';
import { FONT_CELL_H } from '../assets/art/font';
import { makeLabel, SHOUT_FONT } from '../assets/art/shout';
import { ComicTuning as T, GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import type { ComicPage, ComicPanel } from './Comics';
import { Sfx } from './audio/Sfx';

/** Her panel's colours by mood: base, action lines, dots. */
const MOOD_SET = {
  gloat: [P.blood, P.orange, P.bloodDark],
  angry: [P.bloodDark, P.bloodLight, P.ink],
  happy: [P.dusk, P.pink, P.purple],
} as const;
/** The other side's panel: sand with dark lines. */
const THEM_SET = [P.sand, P.night, P.concrete] as const;

/**
 * Draws a comic page (registry `comic`, `systems/Comics`) on the HUD: a full-height column over the right of the
 * screen (`ComicTuning.width`), two panels split by a slanted white gutter: hers on top (a 2x close-up of her face
 * on an action-line burst), the other side's below (a cast bust 2x or a screaming rider), the word slapped across
 * the gutter. The panels slide in from the right one after the other, hold, and slide back out; play goes on on the left.
 */
export function playComic(scene: Phaser.Scene, page: ComicPage, depth: number, done: () => void) {
  const sfx = Sfx.of(scene);
  const W = T.width;
  const H = GAME_HEIGHT;
  const x0 = GAME_WIDTH - W;
  // the gutter: high on the right, low on the left (`ComicTuning.gutter`: its y at the left and right edges, its width)
  const [gl, gr, gw] = T.gutter;
  const topPoly: Pt[] = [[T.edge, 0], [W + 4, 0], [W + 4, gr - gw / 2], [T.edge, gl - gw / 2]];
  const botPoly: Pt[] = [[T.edge, gl + gw / 2], [W + 4, gr + gw / 2], [W + 4, H + 4], [T.edge, H + 4]];

  const her = page.panels.find((p) => p.kind === 'face');
  const them = page.panels.find((p) => p.kind === 'cast' || p.kind === 'tiny');
  const word = page.panels.find((p) => p.kind === 'word');

  // the white column behind the panels (gutters), an ink line down its left edge
  const back = scene.add.container(GAME_WIDTH, 0, [
    rect(scene, P.ink, -1, 0, W + 1, H),
    rect(scene, P.white, 0, 0, W, H),
  ]).setDepth(depth);
  const set = her?.kind === 'face' ? MOOD_SET[her.mood] : MOOD_SET.gloat;
  const top = scene.add.container(GAME_WIDTH, 0, [scene.add.image(0, 0, comicPanel(scene, W, H, topPoly, [W / 2, (gl + gr) / 4], set[0], set[1], set[2])).setOrigin(0)]).setDepth(depth + 2);
  const bot = scene.add.container(GAME_WIDTH, 0, [scene.add.image(0, 0, comicPanel(scene, W, H, botPoly, [W / 2, (gl + gr) / 2 + (H - (gl + gr) / 2) / 2], ...THEM_SET)).setOrigin(0)]).setDepth(depth + 1);
  // pictures: kept inside each panel's safe box (the slanted edge's inner side)
  const topSafe = { y0: 6, y1: Math.min(gl, gr) - gw / 2 - 3 };
  const botSafe = { y0: Math.max(gl, gr) + gw / 2 + 3, y1: H - 4 };
  if (her) top.add(picture(scene, her, W, topSafe));
  if (them) bot.add(picture(scene, them, W, botSafe));
  if (her?.kind === 'face' && her.text) top.add(speech(scene, her.text, 8, topSafe.y1 - 2, 'bottom'));
  if (them?.text) bot.add(speech(scene, them.text, W - 8, botSafe.y0 + 2, 'top'));

  let label: Phaser.GameObjects.Container | null = null;
  if (word?.kind === 'word') {
    let key = '';
    for (const size of [30, 24, 18]) {
      key = makeLabel(scene, word.text, size, P.yellow, SHOUT_FONT, false, true);
      if (scene.textures.get(key).getSourceImage().width <= W - 12) break;
    }
    label = scene.add
      .container(x0 + W / 2, (gl + gr) / 2, [
        scene.add.image(2, 2, key).setOrigin(0.5).setTint(P.ink).setTintMode(Phaser.TintModes.FILL),
        scene.add.image(0, 0, key).setOrigin(0.5),
      ])
      .setAngle(T.wordAngle)
      .setDepth(depth + 3)
      .setVisible(false);
  }

  const slide = (o: Phaser.GameObjects.Container, delay: number, key: 'woosh' | 'punch') =>
    scene.time.delayedCall(delay, () => {
      if (!o.active) return;
      scene.tweens.add({ targets: o, x: x0, duration: 220, ease: 'Back.Out' });
      sfx.play(key);
    });
  scene.tweens.add({ targets: back, x: x0, duration: 160, ease: 'Quad.Out' });
  slide(top, 60, 'woosh');
  slide(bot, 60 + T.stagger * 1000, 'punch');
  scene.time.delayedCall(60 + T.stagger * 2000, () => {
    if (!label?.active) return;
    label.setVisible(true).setScale(1.8);
    scene.tweens.add({ targets: label, scale: 1, duration: 160, ease: 'Back.Out' });
    sfx.play('boom');
  });
  scene.time.delayedCall(60 + T.stagger * 2000 + T.hold * 1000, () => {
    sfx.play('woosh');
    label?.destroy();
    scene.tweens.add({ targets: [top, bot, back], x: GAME_WIDTH + 8, duration: 200, ease: 'Quad.In', onComplete: () => {
      for (const o of [top, bot, back]) o.destroy();
      done();
    } });
  });
}

function rect(scene: Phaser.Scene, c: number, x: number, y: number, w: number, h: number) {
  return scene.add.image(x, y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0).setDisplaySize(w, h).setTint(c).setTintMode(Phaser.TintModes.FILL);
}

/** The panel's picture, cropped to its safe box: her face or a cast bust at 2x (a close-up), a rider at full size over the scream burst. */
function picture(scene: Phaser.Scene, p: ComicPanel, W: number, safe: { y0: number; y1: number }): Phaser.GameObjects.Container {
  const parts: Phaser.GameObjects.GameObject[] = [];
  const sh = safe.y1 - safe.y0;
  const cx = (T.edge + W) / 2;
  /** A source image cropped from `top` (source px) to fit the box at `scale`, centred, its bottom on the box's bottom. */
  const crop = (key: string, frame: number | string | undefined, sw: number, top: number, scale: number) => {
    const fr = frame === undefined ? null : scene.textures.getFrame(key, frame);
    const srcW = fr ? fr.width : (scene.textures.get(key).getSourceImage().width as number);
    const srcH = fr ? fr.height : (scene.textures.get(key).getSourceImage().height as number);
    const w = Math.min(sw, srcW, Math.floor((W - T.edge - 8) / scale));
    const h = Math.min(srcH - top, Math.floor(sh / scale));
    const sx = (srcW - w) >> 1;
    const img = scene.add.image(0, 0, key, frame).setOrigin(0).setScale(scale).setCrop(sx, top, w, h);
    img.setPosition(Math.round(cx - (sx + w / 2) * scale), Math.round(safe.y1 - (top + h) * scale));
    return img;
  };
  if (p.kind === 'face') {
    const tex = scene.textures.get(p.key).getSourceImage();
    const S = tex.width >= 80 && tex.height >= 80 ? 80 : 64;
    const off = (tex.height - S) >> 1;
    parts.push(crop(p.key, undefined, S, off + Math.round(S * T.faceTop), 2));
  } else if (p.kind === 'cast') {
    parts.push(crop('cast', p.frame, 64, Math.round(64 * T.faceTop), 2));
  } else if (p.kind === 'tiny') {
    parts.push(scene.add.image(cx, safe.y0 + sh / 2, 'burst', Assets.frame('burst', 'burst0')).setScale(2));
    const key = scene.textures.exists('elRiders1') ? 'elRiders1' : 'elRiders2';
    if (scene.textures.exists(key)) {
      const r = crop(key, p.rider, 128, 0, key === 'elRiders1' ? 1 : 2);
      parts.push(r);
      scene.tweens.add({ targets: r, x: r.x + 1, duration: 70, yoyo: true, repeat: -1 });
    }
  }
  return scene.add.container(0, 0, parts);
}

/** A speech bubble in a panel's corner: `anchor` x (left edge if small, right edge if near the right), its tail at the `bottom` / `top`. */
function speech(scene: Phaser.Scene, msg: string, x: number, y: number, tailAt: 'top' | 'bottom'): Phaser.GameObjects.Container {
  const text = scene.add.bitmapText(2, 2, 'fontInk', msg).setLetterSpacing(-1).setMaxWidth(T.bubbleW);
  const bw = Math.max(14, Math.ceil(text.width) + 4);
  const bh = Math.max(FONT_CELL_H, Math.ceil(text.height)) + 3;
  const bg = scene.add.nineslice(0, 0, 'bubble', 0, bw, bh, 3, 3, 3, 3).setOrigin(0);
  const tail = scene.add.image(tailAt === 'bottom' ? 10 : bw - 18, tailAt === 'bottom' ? bh - 1 : 1, 'bubble', 1).setOrigin(0, tailAt === 'bottom' ? 0 : 1).setFlipY(tailAt === 'top').setFlipX(tailAt === 'top');
  const bx = tailAt === 'bottom' ? x : x - bw;
  const by = tailAt === 'bottom' ? y - bh - 6 : y + 6;
  return scene.add.container(Math.round(bx), Math.round(by), [bg, tail, text]);
}
