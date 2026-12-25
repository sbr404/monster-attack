import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { comicPanel, comicShape, type Pt } from '../assets/art/comic';
import { FONT_CELL_H } from '../assets/art/font';
import { makeLabel, SHOUT_FONT } from '../assets/art/shout';
import { ARMY_VARIANT, COP_VARIANT, SWAT_VARIANT } from '../assets/art/civilian';
import { makeSirenGlow, SIREN_GLOW } from '../assets/art/police';
import { GRAB_HAND } from '../assets/art/stomach';
import { RUBBLE_PARTS, rubbleFrame } from '../assets/art/rubble';
import { STYLE_DEBRIS, tileFrame, type BuildingStyle } from '../assets/art/tiles';
import { ComicTuning as T, GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/game';
import { Palette as P } from '../config/palette';
import type { ComicContent, ComicPage } from './Comics';
import { Sfx } from './audio/Sfx';
import { Effects } from './particles/Effects';
import { GroundMode, ParticleSystem } from './particles/ParticleSystem';

/** Panel colours (base, action lines, dots): hers by mood, everything else sand with dark lines. */
const MOOD_SET = {
  gloat: [P.blood, P.orange, P.bloodDark],
  angry: [P.bloodDark, P.bloodLight, P.ink],
  happy: [P.dusk, P.pink, P.purple],
} as const;
const SAND_SET = [P.sand, P.night, P.concrete] as const;
const HAND_SET = [P.glassLight, P.glass, P.glassDark] as const;

/** The page's gore: blood and gibs, and body bits on a layer above them. */
interface Gore {
  fx: Effects;
  top: Effects;
}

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
  // the street's gore over the whole column (above the panels, under the word), splats sticking to the top panel
  // drawn `gore.scale` x big (a close-up), so its coordinates are column px / scale
  const goreBox = scene.add.container(x0, 0).setDepth(depth + 3).setScale(T.gore.scale);
  const goreMask = scene.make.image({ x: x0, y: 0, key: comicShape(scene, W + 4, H + 4, backPoly, P.white, 0) }, false).setOrigin(0);
  goreBox.enableFilters();
  goreBox.filters?.internal.addMask(goreMask, false, scene.cameras.main, 'world');
  const decals = new ParticleSystem(scene, T.gore.decals, 0);
  const drops = new ParticleSystem(scene, T.gore.drops, 0);
  // body bits on their own layer on top, bigger still (`gore.bitsScale`), so the blood doesn't bury them
  const bits = new ParticleSystem(scene, 120, 0);
  goreBox.add([decals.blitter, drops.blitter]);
  const bitsBox = scene.add.container(x0, 0).setDepth(depth + 3.5).setScale(T.gore.bitsScale);
  const bitsMask = scene.make.image({ x: x0, y: 0, key: comicShape(scene, W + 4, H + 4, backPoly, P.white, 0) }, false).setOrigin(0);
  bitsBox.enableFilters();
  bitsBox.filters?.internal.addMask(bitsMask, false, scene.cameras.main, 'world');
  bitsBox.add(bits.blitter);
  const gore: Gore = { fx: new Effects(scene, drops, decals), top: new Effects(scene, bits, decals) };
  gore.fx.sfx = sfx;
  bits.floorAt = () => H + 80;
  // the top of the divider (gore px): some of what's falling above it lands and pools there, the rest drops out of the picture
  const S = T.gore.scale;
  const ledge = (lx: number) => (gl + ((gr - gl) * lx * S) / W - gw / 2) / S;
  drops.floorAt = (x, y, ground) => (ground !== GroundMode.None && y < ledge(x) && Math.random() < T.gore.onLedge ? ledge(x) : H + 80);
  drops.onSplat = (x, y, tint) => {
    if (y < H / S) decals.splat(x, ledge(x), tint);
    return true;
  };
  drops.wallHit = (lx, ly, tint) => {
    const x = lx * T.gore.scale;
    const y = ly * T.gore.scale;
    const line = gl + ((gr - gl) * x) / W;
    const below = y > line + gw;
    if ((!below && y > line - gw) || x < lean(y) + e) return false;
    // a splat on the panel that runs down it (`gore.run`): in the top panel onto the divider, in the bottom one out of the frame
    const [g0, g1] = T.gore.run;
    const frame = Math.random() < 0.6 ? 'splatS' : 'splatM';
    const run = { frame, x: lx, y: ly, vy: Phaser.Math.Between(4, 14), gravity: Phaser.Math.Between(g0, g1), tint } as const;
    if (below) decals.emit({ ...run, life: 4, fade: true, ground: GroundMode.Die, floorY: H + 80 });
    else decals.emit({ ...run, life: 8, ground: GroundMode.Splat, floorY: ledge(lx) });
    return true;
  };
  // keep the masks on their panels while they slide; run the gore
  const sync = (_t: number, delta: number) => {
    for (const s of slots) s.mask.x = s.box.x;
    goreMask.x = goreBox.x;
    bitsMask.x = bitsBox.x;
    if (!drops.blitter.active) return; // (one last call can come in the frame it slid out)
    drops.update(delta / 1000);
    bits.update(delta / 1000);
    decals.update(delta / 1000);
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
      const layer = panelLayer(scene, s, beat.content, W, H, gore);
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
    if (beat.word) {
      const w = beat.word;
      if (beat.wordAt) scene.time.delayedCall(beat.wordAt * 1000, () => back.active && slam(w));
      else slam(w);
    }
  };

  slideAll([back], x0, 160, 'Quad.Out');
  let t = 60;
  page.beats.forEach((b, i) => {
    if (i && !b.with) t += (T.beat + (b.wait ?? 0)) * 1000;
    const at = t;
    scene.time.delayedCall(at, () => back.active && play(b));
  });
  scene.time.delayedCall(t + T.hold * 1000, () => {
    sfx.play('woosh');
    word?.destroy();
    for (const s of slots) s.talk?.destroy();
    const all = [back, ...frames, ...slots.map((s) => s.box), goreBox, bitsBox];
    slideAll(all, GAME_WIDTH + 8, 200, 'Quad.In', () => {
      scene.events.off(Phaser.Scenes.Events.UPDATE, sync);
      for (const o of all) o.destroy();
      for (const s of slots) s.mask.destroy();
      goreMask.destroy();
      bitsMask.destroy();
      done();
    });
  });
}

/** One panel's content: its burst background (colours by content) and the picture about the panel's focus. */
function panelLayer(scene: Phaser.Scene, s: Slot, c: ComicContent, W: number, H: number, gore: Gore | null): Phaser.GameObjects.Container {
  const set = c.kind === 'face' || c.kind === 'mouth' ? MOOD_SET[c.mood] : c.kind === 'hand' ? HAND_SET : SAND_SET;
  const [fx, fy] = s.focus;
  const parts: Phaser.GameObjects.GameObject[] = [scene.add.image(0, 0, comicPanel(scene, W + 4, H + 4, s.poly, s.focus, set[0], set[1], set[2])).setOrigin(0)];
  if (c.kind === 'face') {
    // a 2x close-up, a little above the middle (the mask trims it)
    const tex = scene.textures.get(c.key).getSourceImage();
    parts.push(scene.add.image(Math.round(fx), Math.round(fy + tex.height * T.faceDrop), c.key).setScale(2));
  } else if (c.kind === 'mouth') {
    const m = scene.add.image(Math.round(fx), Math.round(fy), c.key, c.frame).setScale(2);
    parts.push(m);
    if (c.chew) {
      // chewing, open / chomp, blood dribbling off her lip
      let n = 0;
      const lip = c.lip ? { x: m.x + (c.lip.x - m.width / 2) * 2, y: m.y + (c.lip.y - m.height / 2) * 2 + T.chew.lipDrop } : null;
      scene.time.addEvent({
        delay: T.chew.ms,
        repeat: T.chew.chews * 2 - 1, // a few chomps, then it stays shut
        callback: () => {
          if (!m.active) return;
          m.setFrame(++n % 2 ? 0 : 1);
          if (n % 2) Sfx.of(scene).play('chomp', { vol: 0.4 });
        },
      });
      if (lip && gore)
        scene.time.addEvent({
          delay: 90,
          repeat: Math.round((T.chew.chews * 2 * T.chew.ms) / 90),
          callback: () => {
            if (!m.active || !gore.fx.fx.blitter.active) return;
            const k = 1 / T.gore.scale;
            const x = (lip.x + Phaser.Math.Between(-T.chew.lipW, T.chew.lipW)) * k;
            const y = (s.box.y + lip.y) * k;
            gore.fx.blood(x, y, T.chew.drips, 12, 0, 0.15);
          },
        });
    }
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
    parts.push(...hand(scene, c, s.handAt[0], s.handAt[1], gore));
  } else if (c.kind === 'raid') {
    parts.push(raid(scene, c.style as BuildingStyle, fx, fy, W));
  } else if (c.kind === 'grow') {
    parts.push(grow(scene, c.style as BuildingStyle, fx, fy, W, gore, c.tone));
  } else if (c.kind === 'megaStomp') {
    parts.push(megaStomp(scene, c.style as BuildingStyle, fx, fy, W, gore, c.tone));
  } else if (c.kind === 'rout') {
    parts.push(rout(scene, c.style as BuildingStyle, fx, fy, W, gore));
  } else if (c.kind === 'stomp') {
    parts.push(...stomp(scene, c, fx, fy + T.foot.ground, gore));
  }
  return scene.add.container(0, 0, parts);
}

/** Her hand at 1x (`grabHandSrc`): a tiny on her open palm or poking out of the fist; squished: the fist (thumb up, as
 * the palm-up hand closed) clenches and the street's gore (`gore`) bursts out, with a long gush out of the thumb gap. */
function hand(scene: Phaser.Scene, c: Extract<ComicContent, { kind: 'hand' }>, fx: number, hy: number, goreFx: Gore | null): Phaser.GameObjects.GameObject[] {
  const parts: Phaser.GameObjects.GameObject[] = [];
  const { w: cw, h: ch } = GRAB_HAND.cell;
  const open = c.rider < 0 || !!c.palm;
  const name = GRAB_HAND.frames[c.tone * 2 + (open ? 0 : 1)] ?? GRAB_HAND.frames[open ? 0 : 1];
  const src = scene.textures.exists('grabHandSrc') ? scene.textures.get('grabHandSrc') : null;
  if (src && !src.has(name)) GRAB_HAND.frames.forEach((f, i) => src.add(f, 0, i * cw, 0, cw, ch));
  // centred on the cell's middle (the palm's grip point at `hy`)
  const cy = Math.round(hy - ch * GRAB_HAND.grip.y + ch / 2);
  const hand = src ? scene.add.image(Math.round(fx), cy, 'grabHandSrc', name) : null;
  const onPalm = `elRiders${T.palmRider}`;
  if (c.palm && c.rider >= 0 && scene.textures.exists(onPalm)) {
    // standing on her open palm (the hand turned, the storyboard), cowering and shaking
    const t = Phaser.Math.DegToRad(T.handTurn);
    hand?.setAngle(T.handTurn);
    if (hand) parts.push(hand);
    const [px, py] = [T.palm[0], hy + T.palm[1] - cy];
    const r = scene.add.image(Math.round(fx + px * Math.cos(t) - py * Math.sin(t) + T.palmAt[0]), Math.round(cy + px * Math.sin(t) + py * Math.cos(t) + T.palmAt[1]), onPalm, c.rider).setOrigin(0.5, 1);
    parts.push(r);
    scene.tweens.add({ targets: r, x: r.x + 1, duration: 60, yoyo: true, repeat: -1 });
    if (c.bite) parts.push(...bite(scene, r, goreFx, c.rider));
    return parts;
  }
  const tiny = `elRiders${T.handRider}`;
  if (!open && !c.squish && scene.textures.exists(tiny)) {
    // the tiny pokes out above: drop the pair so it stays centred
    hy += T.heldDrop;
    hand?.setY(hand.y + T.heldDrop);
    // standing in the fist, the top half poking out over the knuckles
    const r = scene.add.image(Math.round(fx), Math.round(hy - ch * GRAB_HAND.grip.y + T.handPoke), tiny, c.rider).setOrigin(0.5, 1);
    parts.push(r);
    scene.tweens.add({ targets: r, angle: { from: -7, to: 7 }, duration: 160, yoyo: true, repeat: -1, ease: 'Sine.InOut' });
  }
  if (!hand) return parts;
  parts.push(hand);
  if (!c.squish) return parts;
  // the palm-up hand closed: thumb on top, tilted (the storyboard)
  hand.setAngle(T.handTurn);
  hand.setScale(1.1, 0.85);
  scene.tweens.add({ targets: hand, scaleX: 1, scaleY: 1, duration: 220, ease: 'Back.Out' });
  if (!goreFx) return parts;
  const gore = goreFx.fx;
  // (gore coordinates: column px / its scale)
  const k = 1 / T.gore.scale;
  const a = Phaser.Math.DegToRad(T.handTurn);
  const [tx, ty] = T.thumbGap;
  const gap = { x: (fx + tx * Math.cos(a) - ty * Math.sin(a)) * k, y: (cy + tx * Math.sin(a) + ty * Math.cos(a)) * k };
  const ox = fx * k;
  const oy = cy * k;
  const G = T.gore;
  // only a few stains stick on the fist itself (it stays readable)
  const stick = gore.fx.wallHit;
  const rx = cw * 0.4 * k;
  const ry = ch * 0.36 * k;
  gore.fx.wallHit = (x, y, tint) =>
    ((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 < 1 && Math.random() > G.onFist ? false : (stick?.(x, y, tint) ?? false);
  splatter(goreFx, fx, cy - 10 / k, cw * 0.35, c.rider);
  // the gush out of the thumb gap: pulsing, on and on, and drips off the bottom of the fist
  const steps = Math.round((G.gush * 1000) / 30);
  let n = 0;
  scene.time.addEvent({
    delay: 30,
    repeat: steps,
    callback: () => {
      if (!gore.fx.blitter.active) return; // the page is gone
      n++;
      const pulse = 0.75 + 0.35 * Math.sin(n * 0.7);
      const fade = Math.min(1, (steps - n) / (steps * 0.3));
      gore.bloodJet(gap.x, gap.y, Math.ceil(G.jet * fade), G.jetPower * pulse * (0.6 + 0.4 * fade), G.jetAngle, 0.14);
      if (n % 4 === 0) gore.blood(ox + Phaser.Math.Between(-15, 15), oy + ch * 0.32 * k, 2, 20, 0, 0.1);
    },
  });
  return parts;
}

/** The street's gore bursting out at (`x`, `y`, column px): blood every way, jets out both sides (`side` px out),
 * body parts and, on the layer above, eyeballs, bones and skulls. */
function splatter(goreFx: Gore, x: number, y: number, side: number, rider: number) {
  const G = T.gore;
  const k = 1 / G.scale;
  const gore = goreFx.fx;
  const [ox, oy] = [x * k, y * k];
  gore.blood(ox, oy, G.burst, G.power, 0, 1.2);
  gore.bloodJet(ox - side * k, oy + 10, G.burst / 4, G.power * 1.1, -1.3, 0.35);
  gore.bloodJet(ox + side * k, oy + 10, G.burst / 4, G.power * 1.1, 1.3, 0.35);
  for (let i = 0; i < G.gibs; i++) gore.gibs(ox + (i - (G.gibs - 1) / 2) * 7, oy + 3, rider % 5, i % 2 ? 0.6 : -0.6, G.power * 0.9);
  const kb = 1 / G.bitsScale;
  goreFx.top.bits(x * kb, (y - 2) * kb, ['eyeball', 'eyeball', 'bone', 'bone', 'bone', 'skull'], G.bits, G.bitsPower, G.bitsGravity);
}

/** Her teeth (Lunch Break's jaws, `ComicTuning.bite.scale` x) close in on the tiny on her palm (`r`), snap shut in a
 * splatter (the tiny gone), drip, then open and pull out of the picture: the palm left empty. */
function bite(scene: Phaser.Scene, r: Phaser.GameObjects.Image, goreFx: Gore | null, rider: number): Phaser.GameObjects.GameObject[] {
  const B = T.bite;
  const [x, y] = [r.x, Math.round(r.y - r.height * B.at)];
  const jaw = (name: 'jawTop' | 'jawBot', dy: number) =>
    scene.add.image(x, y + dy, 'office', Assets.frame('office', name)).setScale(B.scale).setOrigin(0.5, 0.5);
  const bot = jaw('jawBot', B.open);
  const top = jaw('jawTop', -B.open);
  const wide = B.open * 2.2;
  top.y = y - wide;
  bot.y = y + wide;
  // in, menacing; a beat; snap
  scene.tweens.add({ targets: top, y: y - B.open, duration: B.inMs, ease: 'Quad.Out' });
  scene.tweens.add({ targets: bot, y: y + B.open, duration: B.inMs, ease: 'Quad.Out' });
  const snapAt = B.inMs + B.waitMs;
  scene.tweens.add({ targets: [top, bot], y, delay: snapAt, duration: B.snapMs, ease: 'Quad.In' });
  scene.time.delayedCall(snapAt + B.snapMs, () => {
    if (!top.active) return;
    r.setVisible(false);
    Sfx.of(scene).play('chomp');
    top.y -= 2;
    scene.tweens.add({ targets: top, y, duration: 90, ease: 'Bounce.Out' });
    if (goreFx?.fx.fx.blitter.active) {
      splatter(goreFx, x, y, B.open * 1.2, rider);
      // drips off the teeth while they hold shut
      scene.time.addEvent({
        delay: 60,
        repeat: Math.round(B.holdMs / 60),
        callback: () => goreFx.fx.fx.blitter.active && goreFx.fx.blood((x + Phaser.Math.Between(-B.open, B.open)) / T.gore.scale, (y + 8 * B.scale) / T.gore.scale, 2, 15, 0, 0.1),
      });
    }
    // they open and pull out of the picture
    scene.tweens.add({ targets: top, y: y - B.away, delay: B.holdMs, duration: B.awayMs, ease: 'Quad.In' });
    scene.tweens.add({ targets: bot, y: y + B.away, delay: B.holdMs, duration: B.awayMs, ease: 'Quad.In' });
  });
  return [bot, top];
}

/** A street shot pasted in at a tilt (`ComicTuning.raid`: `scale` x, tilted, a white border): a facade in `style` over
 * the street; `night`: a dark sky with a skyline of lit windows instead (the army's broken line). Coordinates from its middle. */
function streetShot(scene: Phaser.Scene, style: BuildingStyle, x: number, y: number, W: number, night: boolean) {
  const R = T.raid;
  const s = R.scale;
  const w = W + 24;
  const h = R.h;
  const t = TILE * s;
  const parts: Phaser.GameObjects.GameObject[] = [scene.add.image(0, 0, comicShape(scene, w + 4, h + 4, [[0, 0], [w + 4, 0], [w + 4, h + 4], [0, h + 4]], night ? P.purple : P.white, 2))];
  const left = -w / 2 + 2;
  const top = -h / 2 + 2;
  const ground = top + h - R.street;
  const has = (f: string) => scene.textures.get('tiles').has(f);
  const tile = (type: 'wall' | 'window' | 'windowLit' | 'door') => {
    const f = tileFrame(style, type, 0);
    return has(f) ? f : tileFrame('brick', type, 0);
  };
  if (night) {
    // a skyline against the night: dark blocks of different heights, a few lit windows
    for (let c = 0, tall = 3; c * t < w; c++) {
      if (c % 3 === 0) tall = Phaser.Math.Between(1, Math.ceil((ground - top) / t) - 1);
      for (let r = 0; r < tall; r++) {
        const lit = Math.random() < 0.15;
        const img = scene.add.image(left + c * t, ground - (r + 1) * t, 'tiles', Assets.frame('tiles', tile(lit ? 'windowLit' : 'wall'))).setOrigin(0).setScale(s);
        img.setTint(lit ? P.yellow : P.night).setTintMode(Phaser.TintModes.FILL);
        if (lit) img.setScale(s / 2).setPosition(img.x + t / 4, img.y + t / 4);
        parts.push(img);
      }
    }
  } else {
    // the facade: windows over a wall row, a door now and then on the ground floor
    const rows = Math.ceil((ground - top) / t);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c * t < w; c++) {
        const type = r === 0 ? (c % 5 === 2 ? 'door' : 'wall') : c % 2 ? (Math.random() < 0.3 ? 'windowLit' : 'window') : 'wall';
        parts.push(scene.add.image(left + c * t, ground - (r + 1) * t, 'tiles', Assets.frame('tiles', tile(type))).setOrigin(0).setScale(s));
      }
  }
  // the street
  for (let sx = left; sx < left + w; sx += 32 * s) parts.push(scene.add.image(sx, ground, 'street', 0).setOrigin(0).setScale(s));
  const shot = scene.add.container(Math.round(x), Math.round(y + R.dy), parts).setAngle(R.tilt);
  return { shot, s, left, w, ground };
}

/** Shot-local (`lx`, `ly`) to gore px (column px / its scale, through the shot's tilt). */
function shotToGore(shot: Phaser.GameObjects.Container, lx: number, ly: number): [number, number] {
  const a = Phaser.Math.DegToRad(shot.angle);
  const k = 1 / T.gore.scale;
  return [(shot.x + lx * Math.cos(a) - ly * Math.sin(a)) * k, (shot.y + lx * Math.sin(a) + ly * Math.cos(a)) * k];
}

/** The panel jolts (an impact). */
function jolt(scene: Phaser.Scene, o: Phaser.GameObjects.GameObject, px: number) {
  const layer = o.parentContainer?.parentContainer ?? o.parentContainer;
  if (layer) scene.tweens.add({ targets: layer, y: { from: px, to: 0 }, duration: 240, ease: 'Bounce.Out' });
}

/** A toxic green glow pulsing behind a Mega foot, following it (and its size) about. */
function megaGlow(scene: Phaser.Scene, foot: Phaser.GameObjects.Image): Phaser.GameObjects.Image {
  const g = scene.add.image(foot.x, foot.y, makeSirenGlow(scene)).setTint(P.monsterLight).setBlendMode('ADD');
  const ev = scene.time.addEvent({
    delay: 30,
    loop: true,
    callback: () => {
      if (!foot.active || !g.active) return ev.remove();
      const k = foot.scaleY * (0.95 + 0.1 * Math.sin(scene.time.now / 90));
      g.setPosition(foot.x, foot.y - foot.displayHeight * 0.45).setScale((k * 1.3) / SIREN_GLOW.res, (k * 1.8) / SIREN_GLOW.res).setAlpha(0.7);
    },
  });
  return g;
}

/** Mega, growing (`ComicTuning.mega`): her foot (`comicFoot`, glowing green) on the street grows in jolting pulses until it
 * towers out of the picture, goo splashing round it. */
function grow(scene: Phaser.Scene, style: BuildingStyle, x: number, y: number, W: number, goreFx: Gore | null, tone: number): Phaser.GameObjects.Container {
  const M = T.mega;
  const { shot, left, ground } = streetShot(scene, style, x, y + M.growDy, W, false);
  if (!scene.textures.exists('comicFoot')) return shot;
  const foot = scene.add.image(left + M.footX, ground + M.sole, 'comicFoot', tone).setOrigin(0.5, T.foot.sole).setScale(M.sizes[0]).setTint(P.monsterLight);
  // the street caves in under her, the crater growing with the foot
  const crater = scene.add.image(foot.x, ground + M.sole, 'streetDamage', Assets.frame('streetDamage', 'craterBig')).setOrigin(0.5, 0.4).setScale(M.sizes[0] * M.crater);
  shot.add([crater, megaGlow(scene, foot), foot]);
  M.sizes.slice(1).forEach((size, i) => {
    scene.time.delayedCall(M.growAt + i * M.growGap, () => {
      if (!foot.active) return;
      scene.tweens.add({ targets: foot, scale: size, duration: 220, ease: 'Back.Out' });
      scene.tweens.add({ targets: crater, scale: size * M.crater, duration: 260, ease: 'Quad.Out' });
      Sfx.of(scene).play(i === M.sizes.length - 2 ? 'mutate' : 'rumble', { vol: 0.6 });
      jolt(scene, shot, 3 + i * 2);
      if (goreFx?.fx.fx.blitter.active) {
        const [gx, gy] = shotToGore(shot, foot.x, foot.y);
        goreFx.fx.goo(gx, gy, M.goo * (i + 1), 90 + i * 30, 0, 1);
      }
    });
  });
  return shot;
}

/** Mega, stomping (`ComicTuning.mega`): a building on the street (1x tiles, a dim skyline behind); her huge green foot
 * slams down out of the sky onto it and obliterates it: its tiles fly every way, debris and dust burst out, and a heap of
 * its rubble is left round the planted foot. */
function megaStomp(scene: Phaser.Scene, style: BuildingStyle, x: number, y: number, W: number, goreFx: Gore | null, tone: number): Phaser.GameObjects.Container {
  const M = T.mega;
  const w = W + 24;
  const h = T.raid.h;
  const parts: Phaser.GameObjects.GameObject[] = [scene.add.image(0, 0, comicShape(scene, w + 4, h + 4, [[0, 0], [w + 4, 0], [w + 4, h + 4], [0, h + 4]], P.dusk, 2))];
  const left = -w / 2 + 2;
  const ground = h / 2 - M.wideStreet;
  const has = (f: string) => scene.textures.get('tiles').has(f);
  const tile = (type: 'wall' | 'window' | 'windowLit' | 'door' | 'roof') => (has(tileFrame(style, type, 0)) ? tileFrame(style, type, 0) : tileFrame('brick', type, 0));
  // a dim skyline behind
  for (let c = 0, tall = 4; c * TILE < w; c++) {
    if (c % 4 === 0) tall = Phaser.Math.Between(5, 10);
    for (let r = 0; r < tall; r++)
      parts.push(scene.add.image(left + c * TILE, ground - (r + 1) * TILE, 'tiles', Assets.frame('tiles', tile(r && c % 2 ? 'windowLit' : 'wall'))).setOrigin(0).setTint(P.slate));
  }
  // the building: storeys of windows, a door on the ground floor, a roof
  const mid = M.wideHit;
  const bx = Math.round(mid - (M.cols * TILE) / 2);
  const bricks: Phaser.GameObjects.Image[] = [];
  for (let r = 0; r < M.rows; r++)
    for (let c = 0; c < M.cols; c++) {
      const type = r === M.rows - 1 ? 'roof' : r === 0 ? (c === Math.floor(M.cols / 2) ? 'door' : 'wall') : c % 2 ? (Math.random() < 0.3 ? 'windowLit' : 'window') : 'wall';
      const img = scene.add.image(bx + c * TILE, ground - (r + 1) * TILE, 'tiles', Assets.frame('tiles', tile(type))).setOrigin(0);
      parts.push(img);
      bricks.push(img);
    }
  for (let sx = left; sx < left + w; sx += 32) parts.push(scene.add.image(sx, ground, 'street', 0).setOrigin(0));
  const shot = scene.add.container(Math.round(x), Math.round(y + T.raid.dy), parts).setAngle(T.raid.tilt);
  if (!scene.textures.exists('comicFoot')) return shot;
  // a crowd on the street, running from the building (squealing) as her shadow comes over it
  const crowd: { man: Phaser.GameObjects.Image; sheet: string; dir: number }[] = [];
  for (let i = 0; i < M.crowd; i++) {
    const sheet = `civ${i % 5}`;
    const px = mid + Phaser.Math.Between(-M.crowdSpread, M.crowdSpread);
    const dir = px < mid ? -1 : 1;
    const man = scene.add.image(px, ground + Phaser.Math.Between(4, 12), sheet, Assets.frame(sheet, 'panic0')).setOrigin(0.5, 1).setFlipX(dir < 0);
    shot.add(man);
    crowd.push({ man, sheet, dir });
    scene.tweens.add({ targets: man, x: px + dir * Phaser.Math.Between(M.flee[0], M.flee[1]), duration: (T.hold + T.beat) * 1000 });
    let n = i;
    scene.time.addEvent({ delay: 90 + (i % 4) * 10, loop: true, callback: () => man.active && man.frame.name !== String(Assets.frame(sheet, 'flat')) && man.setFrame(Assets.frame(sheet, ++n % 2 ? 'panic1' : 'panic0')) });
  }
  const foot = scene.add.image(mid, -h, 'comicFoot', tone).setOrigin(0.5, T.foot.sole).setScale(M.wideFoot).setTint(P.monsterLight);
  shot.add([megaGlow(scene, foot), foot]);
  scene.tweens.add({ targets: foot, y: ground + 4, delay: M.stompWait, duration: M.stompFall, ease: 'Quad.In' });
  scene.time.delayedCall(M.stompWait + M.stompFall, () => {
    if (!foot.active) return;
    Sfx.of(scene).play('stomp');
    Sfx.of(scene).play('crumble');
    Sfx.of(scene).play('glass', { vol: 0.6 });
    foot.setScale(M.wideFoot * 1.06, M.wideFoot * 0.92);
    scene.tweens.add({ targets: foot, scaleX: M.wideFoot, scaleY: M.wideFoot, duration: 220, ease: 'Back.Out' });
    jolt(scene, shot, 7);
    // the shock wave: everyone on the street bursts, the nearest first; those under her foot are left flat
    for (const c of crowd) {
      const d = Math.abs(c.man.x - mid);
      scene.time.delayedCall(d * M.burstMs, () => {
        if (!c.man.active) return;
        scene.tweens.killTweensOf(c.man);
        if (d < M.squash) c.man.setFrame(Assets.frame(c.sheet, 'flat'));
        else c.man.setVisible(false);
        if (goreFx?.fx.fx.blitter.active) {
          const [gx, gy] = shotToGore(shot, c.man.x, c.man.y - 4);
          goreFx.fx.blood(gx, gy, M.burstBlood, 90, 0, 1);
          if (Math.random() < 0.5) goreFx.fx.gibs(gx, gy, Number(c.sheet.slice(3)), c.dir * 0.5, 80);
          goreFx.top.bits(gx * (T.gore.scale / T.gore.bitsScale), gy * (T.gore.scale / T.gore.bitsScale), ['bone', 'skull', 'eyeball'], 1, T.gore.bitsPower, T.gore.bitsGravity);
        }
      });
    }
    if (goreFx) Sfx.of(scene).play('squish');
    // every tile flies off, spinning, out of the picture
    const fly = bricks.map((b) => {
      const dx = b.x + TILE / 2 - mid;
      return { b, vx: dx * M.fling + Phaser.Math.Between(-30, 30), vy: -Phaser.Math.Between(40, 160), spin: Phaser.Math.Between(-12, 12) };
    });
    const ev = scene.time.addEvent({
      delay: 16,
      loop: true,
      callback: () => {
        if (!shot.active) return ev.remove();
        for (const f of fly) {
          f.vy += 6;
          f.b.x += f.vx * 0.016;
          f.b.y += f.vy * 0.016;
          f.b.angle += f.spin;
        }
      },
    });
    // the heap it leaves, pushed up round her foot
    const n = Math.ceil((M.cols * TILE) / 16) + 1;
    for (let i = 0; i < n; i++) {
      const part = i === 0 ? 'left' : i === n - 1 ? 'right' : RUBBLE_PARTS[1 + (i % 3)];
      const heap = scene.add.image(bx - 8 + i * 16, ground + 30, 'rubble', Assets.frame('rubble', rubbleFrame(style, part))).setOrigin(0, 1);
      shot.addAt(heap, shot.getIndex(foot) - 1);
      scene.tweens.add({ targets: heap, y: ground + 4, duration: 420, ease: 'Quad.Out' });
    }
    if (goreFx?.fx.fx.blitter.active) {
      const [gx, gy] = shotToGore(shot, mid, ground);
      const colors = STYLE_DEBRIS[style] ?? [P.brick, P.concrete];
      goreFx.fx.debris(gx, gy - 10, colors, M.debris, 140);
      goreFx.fx.debris(gx, gy - 20, [P.glass, P.glassLight], M.debris / 2, 110);
      goreFx.fx.dust(gx, gy, M.dust, 22, 30);
      goreFx.fx.goo(gx, gy - 2, M.goo, 110, 0, 1);
    }
  });
  return shot;
}

/** The army's line broken (`ComicTuning.rout`), a night street shot: the bunker in ruins, soldiers running off to the
 * right, tanks rolling away after them. */
function rout(scene: Phaser.Scene, style: BuildingStyle, x: number, y: number, W: number, goreFx: Gore | null): Phaser.GameObjects.Container {
  const R = T.rout;
  const { shot, s, left, w, ground } = streetShot(scene, style, x, y, W, true);
  const feet = ground + T.raid.lane;
  shot.add(scene.add.image(left + R.bunker, feet - 2 * s, 'bunker', Assets.frame('bunker', 'bunker_1')).setOrigin(0.5, 1).setScale(s));
  // tanks retreating (the hull and its barrel), off to the right
  R.tanks.forEach((tx, i) => {
    const hull = scene.add.image(left + tx, feet + i * 2, 'tank', Assets.frame('tank', 'drive0')).setOrigin(0.5, 1).setScale(s);
    const gun = scene.add.image(hull.x, hull.y, 'tank', Assets.frame('tank', 'gun0')).setOrigin(0.5, 1).setScale(s);
    shot.add([hull, gun]);
    scene.tweens.add({ targets: [hull, gun], x: hull.x + R.tankRun, duration: (T.hold + 2 * T.beat) * 1000, ease: 'Sine.In' });
    scene.tweens.add({ targets: [hull, gun], y: hull.y - 1, duration: 90, yoyo: true, repeat: -1 });
  });
  // one tank turned to face her: it blows up and stays there, a burning wreck
  const hull = scene.add.image(left + R.wreck, feet + 1, 'tank', Assets.frame('tank', 'drive0')).setOrigin(0.5, 1).setScale(s).setFlipX(true);
  const gun = scene.add.image(hull.x, hull.y, 'tank', Assets.frame('tank', 'gun0')).setOrigin(0.5, 1).setScale(s).setFlipX(true);
  shot.add([hull, gun]);
  const blob = (bx: number, by: number, tint: number, scale: number, rise: number, ms: number, delay = 0) => {
    const b = scene.add.image(bx, by, makeSirenGlow(scene)).setTint(tint).setBlendMode('ADD').setScale(scale / SIREN_GLOW.res);
    shot.add(b);
    scene.tweens.add({ targets: b, y: by - rise, scale: (scale * 2) / SIREN_GLOW.res, alpha: 0, delay, duration: ms, ease: 'Quad.Out', onComplete: () => b.destroy() });
  };
  scene.time.delayedCall(R.boomMs, () => {
    if (!hull.active) return;
    hull.setFrame(Assets.frame('tank', 'crumpled'));
    // the turret pops off, spinning
    scene.tweens.add({ targets: gun, y: gun.y - 40, angle: -260, x: gun.x - 14, duration: 420, ease: 'Quad.Out', yoyo: true, onComplete: () => gun.setVisible(false) });
    const by = hull.y - 8 * s;
    blob(hull.x, by, P.orange, 0.9, 10, 520);
    for (let i = 0; i < 8; i++) blob(hull.x + Phaser.Math.Between(-24, 24), by + Phaser.Math.Between(-8, 8), i < 3 ? P.yellow : P.orange, 0.3, 30, 700, i * 30);
    const layer = shot.parentContainer;
    if (layer) scene.tweens.add({ targets: layer, x: { from: 4, to: 0 }, duration: 260, ease: 'Bounce.Out' });
    if (goreFx?.fx.fx.blitter.active) {
      // (gore px: column px / its scale, through the shot's tilt)
      const a = Phaser.Math.DegToRad(shot.angle);
      const [lx, ly] = [hull.x, by];
      const k = 1 / T.gore.scale;
      goreFx.fx.explosion((shot.x + lx * Math.cos(a) - ly * Math.sin(a)) * k, (shot.y + lx * Math.sin(a) + ly * Math.cos(a)) * k, 1.4);
    } else Sfx.of(scene).play('boom');
    // it burns on
    scene.time.addEvent({
      delay: 140,
      loop: true,
      callback: () => {
        if (!hull.active) return;
        blob(hull.x + Phaser.Math.Between(-10, 10), by + 4, Math.random() < 0.5 ? P.orange : P.yellow, 0.22, 22, 500);
        blob(hull.x + Phaser.Math.Between(-8, 8), by - 10, P.slate, 0.3, 40, 1100);
      },
    });
  });
  // soldiers fleeing, arms up, after the tanks
  const sheet = `civ${ARMY_VARIANT}`;
  for (let i = 0; i < R.soldiers; i++) {
    const sx = left + R.from + i * ((w - R.from - 40) / R.soldiers) + Phaser.Math.Between(-6, 6);
    const man = scene.add.image(sx, feet + Phaser.Math.Between(-2, 3), sheet, Assets.frame(sheet, 'panic0')).setOrigin(0.5, 1).setScale(s);
    shot.add(man);
    scene.tweens.add({ targets: man, x: sx + R.run * Phaser.Math.FloatBetween(0.8, 1.2), duration: (T.hold + 2 * T.beat) * 1000 });
    let n = i;
    scene.time.addEvent({ delay: 110 + i * 7, loop: true, callback: () => man.active && man.setFrame(Assets.frame(sheet, ++n % 2 ? 'panic1' : 'panic0')) });
  }
  Sfx.of(scene).play('rumble', { vol: 0.5 });
  return shot;
}

/** A street shot pasted in at a tilt (`ComicTuning.raid`): a facade in `style` over the street; a cruiser screeches
 * in from the right, then a SWAT van, lights flashing (all `scale` x); officers and SWAT jump out, guns up. */
function raid(scene: Phaser.Scene, style: BuildingStyle, x: number, y: number, W: number): Phaser.GameObjects.Container {
  const R = T.raid;
  const { shot, s, left, w, ground } = streetShot(scene, style, x, y, W, false);
  // in from the right, a cruiser then a SWAT van, braking hard; their lights wash red and blue over the street
  const carY = ground + R.lane;
  Sfx.of(scene).play('siren', { vol: 0.5 });
  const arrive = (sheet: 'police' | 'riot', stop: number, delay: number, crew: number, posts: readonly number[], bar: number, front = false) => {
    const glow = scene.add.image(0, carY - 15 * s, makeSirenGlow(scene)).setScale(1 / SIREN_GLOW.res).setAlpha(0);
    const car = scene.add.image(left + w + 60 * s, carY, sheet, Assets.frame(sheet, 'drive0')).setOrigin(0.5, 1).setScale(s).setFlipX(true);
    shot.add([glow, car]);
    let blue = false;
    scene.time.addEvent({
      delay: R.flashMs,
      repeat: Math.round(((T.hold + 2 * T.beat) * 1000) / R.flashMs),
      callback: () => {
        if (!car.active) return;
        blue = !blue;
        glow.setPosition(car.x - (bar + (blue ? 2 : -2)) * s, carY - 15 * s).setTint(blue ? P.glass : P.bloodLight).setAlpha(car.x < left + w ? 0.55 : 0);
      },
    });
    scene.tweens.add({ targets: car, x: stop, delay: R.inMs + delay, duration: R.driveMs, ease: 'Cubic.Out' });
    scene.time.delayedCall(R.inMs + delay + R.driveMs * 0.6, () => car.active && Sfx.of(scene).play('honk', { vol: 0.4 }));
    scene.time.delayedCall(R.inMs + delay + R.driveMs, () => {
      if (!car.active) return;
      // it rocks forward on its springs as it stops
      scene.tweens.add({ targets: car, angle: { from: -4, to: 0 }, duration: 260, ease: 'Bounce.Out' });
      // the crew jump out and take aim (at her, off to the left)
      const sheetOf = `civ${crew}`;
      posts.forEach((dx, i) => {
        const man = scene.add.image(car.x, carY - 2 * s, sheetOf, Assets.frame(sheetOf, 'aim0')).setOrigin(0.5, 1).setScale(s).setFlipX(true);
        if (front) shot.add(man);
        else shot.addAt(man, shot.getIndex(car));
        // (in front: a step nearer, on the road, so they stand out against the vehicle)
        const to = front ? carY + R.frontDrop : carY - s;
        scene.tweens.add({ targets: man, x: car.x + dx, y: { from: carY - 10 * s, to }, delay: i * 110, duration: 260, ease: 'Quad.Out' });
        scene.time.addEvent({
          delay: 140 + i * 50,
          loop: true,
          callback: () => man.active && man.setFrame(Assets.frame(sheetOf, Math.random() < 0.4 ? 'aim1' : 'aim0')),
        });
      });
      Sfx.of(scene).play('shot', { vol: 0.4 });
    });
  };
  arrive('police', R.carStop, 0, COP_VARIANT, R.cops, 0);
  arrive('riot', R.vanStop, R.vanMs, SWAT_VARIANT, R.swat, 3, true);
  return shot;
}

/** A tiny standing alone (feet at `gy`), trembling; with `stomp` her bare foot (`comicFoot`) comes down out of the
 * sky onto it: the panel jolts, gore bursts out from under the sole along the ground, the foot stays planted. */
function stomp(scene: Phaser.Scene, c: Extract<ComicContent, { kind: 'stomp' }>, x: number, gy: number, goreFx: Gore | null): Phaser.GameObjects.GameObject[] {
  const F = T.foot;
  const parts: Phaser.GameObjects.GameObject[] = [];
  const key = `elRiders${T.palmRider}`;
  const r = scene.textures.exists(key) ? scene.add.image(Math.round(x), Math.round(gy), key, c.rider).setOrigin(0.5, 1) : null;
  if (r) {
    parts.push(r);
    scene.tweens.add({ targets: r, x: r.x + 1, duration: 60, yoyo: true, repeat: -1 });
  }
  if (!c.stomp || !scene.textures.exists('comicFoot')) return parts;
  // the sole (`F.sole` down the art) lands on the tiny's feet
  const foot = scene.add.image(Math.round(x + F.dx), -8, 'comicFoot', c.tone).setOrigin(0.5, F.sole);
  parts.push(foot);
  scene.tweens.add({ targets: foot, y: gy + F.sink, delay: F.waitMs, duration: F.fallMs, ease: 'Quad.In' });
  scene.time.delayedCall(F.waitMs + F.fallMs, () => {
    if (!foot.active) return;
    r?.setVisible(false);
    Sfx.of(scene).play('stomp');
    foot.setScale(1.08, 0.9);
    scene.tweens.add({ targets: foot, scaleX: 1, scaleY: 1, duration: 200, ease: 'Back.Out' });
    // the whole panel jolts
    const layer = foot.parentContainer;
    if (layer) scene.tweens.add({ targets: layer, y: { from: F.jolt, to: 0 }, duration: 220, ease: 'Bounce.Out' });
    if (!goreFx?.fx.fx.blitter.active) return;
    const G = T.gore;
    const k = 1 / G.scale;
    splatter(goreFx, x, gy - 6, F.spread, c.rider);
    // squirting out flat both ways from under the sole
    goreFx.fx.bloodJet((x - F.spread) * k, (gy - 3) * k, G.burst / 3, G.power * 1.2, -1.45, 0.15);
    goreFx.fx.bloodJet((x + F.spread) * k, (gy - 3) * k, G.burst / 3, G.power * 1.2, 1.45, 0.15);
  });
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
