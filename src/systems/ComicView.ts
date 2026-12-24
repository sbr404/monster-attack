import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { comicPanel, comicShape, type Pt } from '../assets/art/comic';
import { FONT_CELL_H } from '../assets/art/font';
import { makeLabel, SHOUT_FONT } from '../assets/art/shout';
import { GRAB_HAND } from '../assets/art/stomach';
import { ComicTuning as T, GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import { Palette as P } from '../config/palette';
import type { ComicContent, ComicPage } from './Comics';
import { Sfx } from './audio/Sfx';

/** Panel colours (base, action lines, dots): hers by mood, everything else sand with dark lines. */
const MOOD_SET = {
  gloat: [P.blood, P.orange, P.bloodDark],
  angry: [P.bloodDark, P.bloodLight, P.ink],
  happy: [P.dusk, P.pink, P.purple],
} as const;
const SAND_SET = [P.sand, P.night, P.concrete] as const;
const HAND_SET = [P.glassLight, P.glass, P.glassDark] as const;

interface Slot {
  poly: Pt[];
  /** Where the panel's picture centres (column px). */
  focus: Pt;
  /** Where her hand's grip goes (column px): the hand centred on the panel's middle. */
  handAt: Pt;
  /** Where its speech bubble goes: the panel's top-left corner (tail down) or bottom-right (tail up). */
  corner: 'tl' | 'br';
  /** The bubble showing (drawn over the frames, not masked). */
  talk: Phaser.GameObjects.Container | null;
  box: Phaser.GameObjects.Container;
  mask: Phaser.GameObjects.Image;
  layer: Phaser.GameObjects.Container | null;
  /** Slid in yet. */
  open: boolean;
}

/**
 * Draws a comic page (registry `comic`, `systems/Comics`) on the HUD: a full-height column over the right of the
 * screen (`ComicTuning.width`, its left edge leaning), split by a steep slanted white gutter into two panels.
 * Each panel is masked to its shape, so content can slide in, out and across. Beats play `ComicTuning.beat` s apart;
 * the page holds `hold` s after the last and slides back out. Play goes on on the left.
 */
export function playComic(scene: Phaser.Scene, page: ComicPage, depth: number, done: () => void) {
  const sfx = Sfx.of(scene);
  const W = T.width;
  const H = GAME_HEIGHT;
  const x0 = GAME_WIDTH - W;
  const [gl, gr, gw] = T.gutter;
  const lean = (y: number) => Math.round(T.lean * (1 - y / H));
  const e = T.edge;
  const topPoly: Pt[] = [[lean(0) + e, 0], [W + 4, 0], [W + 4, gr - gw / 2], [lean(gl - gw / 2) + e, gl - gw / 2]];
  const botPoly: Pt[] = [[lean(gl + gw / 2) + e, gl + gw / 2], [W + 4, gr + gw / 2], [W + 4, H + 4], [e, H + 4]];
  const backPoly: Pt[] = [[lean(0), 0], [W + 4, 0], [W + 4, H + 4], [0, H + 4]];

  const back = scene.add.image(GAME_WIDTH, 0, comicShape(scene, W + 4, H + 4, backPoly, P.white, 1)).setOrigin(0).setDepth(depth);
  const frames: Phaser.GameObjects.Image[] = [];
  const makeSlot = (poly: Pt[], focus: Pt, handAt: Pt, corner: Slot['corner'], d: number): Slot => {
    const box = scene.add.container(GAME_WIDTH, 0).setDepth(d);
    const mask = scene.make.image({ x: GAME_WIDTH, y: 0, key: comicShape(scene, W + 4, H + 4, poly, P.white, 0) }, false).setOrigin(0);
    box.enableFilters();
    box.filters?.internal.addMask(mask, false, scene.cameras.main, 'world');
    // the panel's ink frame stays put while content slides about under it
    frames.push(scene.add.image(GAME_WIDTH, 0, comicShape(scene, W + 4, H + 4, poly, null, 2)).setOrigin(0).setDepth(d));
    return { poly, focus, handAt, corner, box, mask, layer: null, open: false, talk: null };
  };
  const topMid = (gl + gr) / 4;
  // the top panel's middle (between its slanted left edge, the right edge, the top and the gutter)
  const topFocus: Pt = [Math.round((lean(topMid) + e + W) / 2), Math.round(topMid + 4)];
  const botMid = ((gl + gr) / 2 + H) / 2 - 6;
  const slots = [
    makeSlot(topPoly, topFocus, [topFocus[0], topFocus[1] + GRAB_HAND.cell.h * (GRAB_HAND.grip.y - 0.5)], 'tl', depth + 2),
    makeSlot(botPoly, [Math.round((e + W) * 0.56), botMid], [Math.round((e + W) * 0.56), botMid + GRAB_HAND.cell.h * (GRAB_HAND.grip.y - 0.5)], 'br', depth + 1),
  ];
  // keep the masks on their panels while they slide
  const sync = () => {
    for (const s of slots) s.mask.x = s.box.x;
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, sync);
  const slideAll = (targets: Phaser.GameObjects.GameObject[], x: number, ms: number, ease: string, onComplete?: () => void) =>
    scene.tweens.add({ targets, x, duration: ms, ease, onComplete });

  let word: Phaser.GameObjects.Container | null = null;
  const slam = (text: string) => {
    word?.destroy();
    let key = '';
    for (const size of [30, 24, 18]) {
      key = makeLabel(scene, text, size, P.yellow, SHOUT_FONT, false, true);
      if (scene.textures.get(key).getSourceImage().width <= W - 12) break;
    }
    const angle = (Math.atan2(gr - gl, W) * 180) / Math.PI * T.wordTilt;
    word = scene.add
      .container(x0 + W / 2 + lean((gl + gr) / 2) / 2, (gl + gr) / 2, [
        scene.add.image(2, 2, key).setOrigin(0.5).setTint(P.ink).setTintMode(Phaser.TintModes.FILL),
        scene.add.image(0, 0, key).setOrigin(0.5),
      ])
      .setAngle(angle)
      .setDepth(depth + 4)
      .setScale(1.8);
    scene.tweens.add({ targets: word, scale: 1, duration: 160, ease: 'Back.Out' });
    sfx.play('boom');
  };

  const play = (beat: ComicPage['beats'][number]) => {
    if (beat.content !== undefined && beat.slot !== undefined) {
      const s = slots[beat.slot];
      const layer = panelLayer(scene, s, beat.content, W, H);
      s.talk?.destroy();
      s.talk = null;
      if (beat.text) {
        const talk = speech(scene, beat.text, s.corner, x0 + lean(s.corner === 'tl' ? 0 : H) + e + 4, W - e - 8, H).setDepth(depth + 5).setVisible(false);
        s.talk = talk;
        scene.time.delayedCall(220, () => talk.active && talk.setVisible(true));
      }
      s.box.add(layer);
      if (!s.open) {
        s.open = true;
        slideAll([s.box, frames[beat.slot]], x0, 220, 'Back.Out');
        sfx.play(beat.slot ? 'punch' : 'woosh');
      } else if (beat.swap) {
        // the same shot, changed in place (the fist closes, her face changes): a cut with a jolt
        s.layer?.destroy();
        layer.setPosition(3, 0);
        scene.tweens.add({ targets: layer, x: 0, duration: 140, ease: 'Bounce.Out' });
      } else {
        // across from the other panel (up or down), else in from the right
        const old = s.layer;
        const dy = beat.from === undefined ? 0 : beat.from < beat.slot ? -H / 2 : H / 2;
        const dx = beat.from === undefined ? W : 0;
        layer.setPosition(dx, dy);
        scene.tweens.add({ targets: layer, x: 0, y: 0, duration: 200, ease: 'Back.Out' });
        if (old) scene.tweens.add({ targets: old, x: -dx * 0.8, y: -dy, duration: 200, ease: 'Quad.In', onComplete: () => old.destroy() });
        sfx.play('punch');
      }
      s.layer = layer;
    }
    if (beat.word) slam(beat.word);
  };

  slideAll([back], x0, 160, 'Quad.Out');
  let t = 60;
  page.beats.forEach((b, i) => {
    if (i && !b.with) t += T.beat * 1000;
    const at = t;
    scene.time.delayedCall(at, () => back.active && play(b));
  });
  scene.time.delayedCall(t + T.hold * 1000, () => {
    sfx.play('woosh');
    word?.destroy();
    for (const s of slots) s.talk?.destroy();
    const all = [back, ...frames, ...slots.map((s) => s.box)];
    slideAll(all, GAME_WIDTH + 8, 200, 'Quad.In', () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, sync);
      for (const o of all) o.destroy();
      for (const s of slots) s.mask.destroy();
      done();
    });
  });
}

/** One panel's content: its burst background (colours by content) and the picture about the panel's focus. */
function panelLayer(scene: Phaser.Scene, s: Slot, c: ComicContent, W: number, H: number): Phaser.GameObjects.Container {
  const set = c.kind === 'face' || c.kind === 'mouth' ? MOOD_SET[c.mood] : c.kind === 'hand' ? HAND_SET : SAND_SET;
  const [fx, fy] = s.focus;
  const parts: Phaser.GameObjects.GameObject[] = [scene.add.image(0, 0, comicPanel(scene, W + 4, H + 4, s.poly, s.focus, set[0], set[1], set[2])).setOrigin(0)];
  if (c.kind === 'face') {
    // a 2x close-up, a little above the middle (the mask trims it)
    const tex = scene.textures.get(c.key).getSourceImage();
    parts.push(scene.add.image(Math.round(fx), Math.round(fy + tex.height * T.faceDrop), c.key).setScale(2));
  } else if (c.kind === 'mouth') {
    parts.push(scene.add.image(Math.round(fx), Math.round(fy), c.key, c.frame).setScale(2));
  } else if (c.kind === 'cast') {
    parts.push(scene.add.image(Math.round(fx), Math.round(fy + 64 * T.faceDrop), 'cast', c.frame).setScale(2));
  } else if (c.kind === 'tiny') {
    parts.push(scene.add.image(fx, fy - 4, 'burst', Assets.frame('burst', 'burst0')).setScale(2));
    const key = scene.textures.exists('elRiders1') ? 'elRiders1' : 'elRiders2';
    if (scene.textures.exists(key)) {
      const r = scene.add.image(Math.round(fx), Math.round(fy + 64), key, c.rider).setOrigin(0.5, 1).setScale(key === 'elRiders1' ? 1 : 2);
      parts.push(r);
      scene.tweens.add({ targets: r, x: r.x + 1, duration: 70, yoyo: true, repeat: -1 });
    }
  } else if (c.kind === 'hand') {
    parts.push(...hand(scene, c, s.handAt[0], s.handAt[1]));
  }
  return scene.add.container(0, 0, parts);
}

/** Her hand at 1x (`grabHandSrc`): a tiny's top half poking out of the fist, kicking; squished: the fist clenches, blood and bits fly. */
function hand(scene: Phaser.Scene, c: Extract<ComicContent, { kind: 'hand' }>, fx: number, hy: number): Phaser.GameObjects.GameObject[] {
  const parts: Phaser.GameObjects.GameObject[] = [];
  const { w: cw, h: ch } = GRAB_HAND.cell;
  const open = c.rider < 0 || !!c.palm;
  const frame = GRAB_HAND.frames.indexOf(`${open ? 'open' : 'fist'}_${c.dark ? 'dark' : 'light'}` as (typeof GRAB_HAND.frames)[number]);
  const tiny = `elRiders${T.handRider}`;
  const hand = scene.textures.exists('grabHandSrc')
    ? scene.add.image(Math.round(fx - cw / 2 - frame * cw), Math.round(hy - ch * GRAB_HAND.grip.y), 'grabHandSrc').setOrigin(0).setCrop(frame * cw, 0, cw, ch)
    : null;
  const onPalm = `elRiders${T.palmRider}`;
  if (c.palm && c.rider >= 0 && scene.textures.exists(onPalm)) {
    // standing on her open palm, cowering and shaking
    if (hand) parts.push(hand);
    const r = scene.add.image(Math.round(fx + T.palm[0]), Math.round(hy + T.palm[1]), onPalm, c.rider).setOrigin(0.5, 1);
    parts.push(r);
    scene.tweens.add({ targets: r, x: r.x + 1, duration: 60, yoyo: true, repeat: -1 });
    return parts;
  }
  if (!open && !c.squish && scene.textures.exists(tiny)) {
    // the tiny pokes out above: drop the pair so it stays centred
    hy += T.heldDrop;
    hand?.setY(hand.y + T.heldDrop);
    // standing in the fist, the top half poking out over the knuckles
    const r = scene.add.image(Math.round(fx), Math.round(hy - ch * GRAB_HAND.grip.y + T.handPoke), tiny, c.rider).setOrigin(0.5, 1);
    parts.push(r);
    scene.tweens.add({ targets: r, angle: { from: -7, to: 7 }, duration: 160, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  if (hand) {
    const img = hand;
    parts.push(img);
    if (c.squish) {
      // the clench: a squash, then blood and bits burst out of the fist
      const ox = img.x;
      img.setScale(1.08, 0.86).setX(ox - cw * 0.04);
      scene.tweens.add({ targets: img, scaleX: 1, scaleY: 1, x: ox, duration: 220, ease: 'Back.Out' });
      for (let i = 0; i < 6; i++)
        parts.push(scene.add.image(fx + (i - 2.5) * 16, hy - 40 + (i % 3) * 10, 'particles', Assets.frame('particles', i % 2 ? 'splatL' : 'splatM')).setScale(3).setTint(i % 2 ? P.blood : P.bloodLight).setAngle(i * 70));
      const bits = ['drop', 'drop', 'drop', 'drop', 'drop', 'drop', 'gibHead', 'bone', 'gibArm', 'eyeball', 'gibLeg', 'drop'] as const;
      bits.forEach((b, i) => {
        const tint = b === 'drop';
        const p = scene.add.image(fx, hy - 10, 'particles', Assets.frame('particles', b)).setScale(tint ? 3 : 2);
        if (tint) p.setTint(i % 2 ? P.blood : P.bloodLight);
        parts.push(p);
        const a = -Math.PI / 2 + (i - bits.length / 2) * 0.35;
        const v = 60 + (i % 3) * 25;
        scene.tweens.add({ targets: p, x: fx + Math.cos(a) * v, duration: 700, ease: 'Linear' });
        scene.tweens.add({ targets: p, y: { from: hy - 10, to: hy - 10 + Math.sin(a) * v * 0.9 }, duration: 350, yoyo: true, ease: 'Quad.Out', onComplete: () => p.setY(p.y + 60) });
        scene.tweens.add({ targets: p, angle: 360 * (i % 2 ? 1 : -1), duration: 700 });
      });
    }
  }
  return parts;
}

/** A speech bubble in a panel's corner: top-left (`left` screen x, tail down) or bottom-right (`right` column x from the screen's right, tail up). */
function speech(scene: Phaser.Scene, msg: string, corner: 'tl' | 'br', left: number, right: number, H: number): Phaser.GameObjects.Container {
  const tailAt = corner === 'tl' ? 'bottom' : 'top';
  const text = scene.add.bitmapText(2, 2, 'fontInk', msg).setLetterSpacing(-1).setMaxWidth(T.bubbleW);
  const bw = Math.max(14, Math.ceil(text.width) + 4);
  const bh = Math.max(FONT_CELL_H, Math.ceil(text.height)) + 3;
  const bg = scene.add.nineslice(0, 0, 'bubble', 0, bw, bh, 3, 3, 3, 3).setOrigin(0);
  const tail = scene.add.image(tailAt === 'bottom' ? 10 : bw - 18, tailAt === 'bottom' ? bh - 1 : 1, 'bubble', 1).setOrigin(0, tailAt === 'bottom' ? 0 : 1).setFlipY(tailAt === 'top').setFlipX(tailAt === 'top');
  const bx = corner === 'tl' ? left : GAME_WIDTH - T.width + right - bw;
  const by = corner === 'tl' ? 6 : H - bh - 12;
  return scene.add.container(Math.round(bx), Math.round(by), [bg, tail, text]);
}
