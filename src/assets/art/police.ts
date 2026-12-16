import * as Phaser from 'phaser';
import { Palette as P, hex } from '../../config/palette';
import type { Pen } from '../Pen';

/** The police cruiser (`police` sheet, 32x16, faces RIGHT, wheels on y=15): black and white, a light bar on the roof. */
export const POLICE_FRAMES = ['drive0', 'drive1', 'flat', 'crumpled'] as const;

export function drawPoliceCar(pen: Pen, frame: string) {
  if (frame === 'flat') {
    pen.rect(2, 13, 28, 2, P.white).hline(2, 15, 28, P.night).rect(2, 13, 6, 2, P.night).rect(24, 13, 6, 2, P.night);
    pen.px(12, 12, P.bloodLight).px(16, 12, P.glass).px(14, 12, P.silver);
    pen.rect(1, 14, 3, 2, P.ink).rect(27, 14, 3, 2, P.ink);
    pen.outline(P.ink);
    pen.px(9, 13, P.blood).px(21, 14, P.bloodLight).px(0, 15, P.blood).px(31, 15, P.blood);
    return;
  }
  if (frame === 'crumpled') {
    pen.ellipse(16, 10, 6, 4.5, P.white);
    pen.rect(10, 9, 4, 5, P.night).rect(18, 6, 4, 4, P.night);
    pen.px(15, 6, P.bloodLight).px(16, 6, P.glass).px(13, 12, P.ink).px(19, 13, P.silver);
    pen.outline(P.ink);
    pen.px(14, 14, P.blood).px(18, 14, P.bloodLight).px(10, 11, P.blood);
    return;
  }
  // black hood and trunk, white doors and roof
  pen.rect(3, 9, 26, 4, P.white);
  pen.rect(3, 9, 6, 4, P.night).rect(23, 9, 6, 4, P.night);
  pen.rect(8, 5, 15, 4, P.white);
  pen.rect(9, 6, 6, 2, P.glassDark).rect(16, 6, 6, 2, P.glassDark);
  pen.px(11, 6, P.skinMid).px(18, 6, P.skinLight); // the officers
  pen.px(15, 10, P.yellow).px(15, 11, P.yellow); // star on the door
  pen.hline(3, 12, 26, P.steel);
  // light bar: red and blue, swapping
  const a = frame === 'drive0';
  pen.rect(12, 3, 3, 2, a ? P.bloodLight : P.brickDark).rect(16, 3, 3, 2, a ? P.navy : P.glass).px(15, 4, P.silver);
  pen.px(28, 10, P.yellow).px(3, 10, P.bloodLight);
  pen.ellipse(8, 13, 1.6, 1.6, P.ink).px(9, 13, P.silver);
  pen.ellipse(23, 13, 1.6, 1.6, P.ink).px(24, 13, P.silver);
  pen.outline(P.ink);
}

/**
 * The SWAT riot van (`riot` sheet, 40x24, faces RIGHT, wheels on y=23): a black armoured box with a gun turret on the roof.
 * drive0 / drive1: the light bar's two colours; fire0 / fire1: the same with the turret's muzzle flash.
 */
export const RIOT_FRAMES = ['drive0', 'drive1', 'fire0', 'fire1', 'flat', 'crumpled'] as const;

export function drawRiotVan(pen: Pen, frame: string) {
  if (frame === 'flat') {
    pen.rect(1, 20, 38, 3, P.night).hline(1, 20, 38, P.steel).hline(1, 23, 38, P.ink);
    pen.rect(14, 18, 8, 2, P.slate).hline(22, 18, 6, P.steel); // the turret, folded flat
    pen.px(10, 19, P.bloodLight).px(12, 19, P.glass);
    pen.outline(P.ink);
    pen.px(5, 21, P.blood).px(30, 22, P.bloodLight).px(0, 23, P.blood).px(39, 23, P.blood).px(20, 22, P.blood);
    return;
  }
  if (frame === 'crumpled') {
    pen.ellipse(20, 14, 9, 7, P.night);
    pen.rect(13, 9, 6, 4, P.slate).rect(22, 13, 6, 5, P.ink).hline(15, 7, 7, P.steel);
    pen.px(18, 8, P.bloodLight).px(21, 8, P.glass).px(25, 10, P.steel).px(14, 17, P.steel);
    pen.outline(P.ink);
    pen.px(17, 20, P.blood).px(24, 20, P.bloodLight).px(12, 16, P.blood);
    return;
  }
  const fire = frame.startsWith('fire');
  const a = frame.endsWith('0');
  // armoured box, slanted nose, slit windows
  pen.rect(2, 9, 34, 11, P.night);
  pen.rect(30, 12, 8, 8, P.night).px(37, 12, P.ink);
  pen.hline(2, 9, 34, P.slate);
  pen.rect(30, 10, 5, 2, P.glassDark).rect(6, 11, 4, 1, P.glassDark).rect(12, 11, 4, 1, P.glassDark).rect(18, 11, 4, 1, P.glassDark);
  pen.hline(2, 15, 36, P.steel); // grey band
  pen.rect(24, 13, 1, 6, P.ink); // door seam
  pen.px(27, 16, P.silver).px(37, 17, P.yellow).px(2, 16, P.bloodLight);
  // bumper bar
  pen.rect(37, 17, 3, 2, P.steel);
  // light bar
  pen.rect(4, 7, 3, 2, a ? P.bloodLight : P.brickDark).rect(8, 7, 3, 2, a ? P.navy : P.glass);
  // roof turret: a squat box with a barrel pointing forward
  pen.rect(15, 5, 8, 4, P.slate).hline(15, 5, 8, P.steel).rect(17, 3, 4, 2, P.slate);
  pen.hline(23, 6, 7, P.steel).px(29, 5, P.steel);
  if (fire) pen.px(30, 6, P.yellow).px(31, 6, P.white).px(31, 5, P.orange).px(31, 7, P.orange).px(32, 6, P.yellow);
  // big wheels
  for (const wx of [8, 31]) pen.ellipse(wx, 21, 2.4, 2.4, P.ink).px(wx, 21, P.steel);
  pen.outline(P.ink);
}

/** The HUD's wanted stars (`wanted` sheet, 9x9). */
export const WANTED_FRAMES = ['star', 'starOff', 'starRed'] as const;

export function drawWanted(pen: Pen, frame: string) {
  // (starRed: the police all out)
  const c = frame === 'star' ? P.yellow : frame === 'starRed' ? P.bloodLight : P.steel;
  const hi = frame === 'star' ? P.white : frame === 'starRed' ? P.peach : P.gray;
  pen.vline(4, 1, 2, c).hline(1, 3, 7, c).hline(2, 4, 5, c).hline(3, 5, 3, c);
  pen.px(2, 6, c).px(3, 6, c).px(5, 6, c).px(6, 6, c).px(1, 7, c).px(2, 7, c).px(6, 7, c).px(7, 7, c);
  pen.px(4, 2, hi);
  pen.outline(P.ink);
}

/** The light bar's glow: a smooth radial gradient (white, tinted red / blue at runtime), 176x128 game px, washing over
 * the buildings around the car; made at twice that and filtered smoothly so it isn't pixelated. Texture `sirenGlow`. */
export const SIREN_GLOW = { key: 'sirenGlow', w: 176, h: 128, res: 2 } as const;

export function makeSirenGlow(scene: Phaser.Scene): string {
  const { key, w, h, res } = SIREN_GLOW;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, w * res, h * res)!;
  const ctx = tex.getContext();
  // a circle squashed into an ellipse
  ctx.setTransform(1, 0, 0, h / w, 0, 0);
  const r = (w * res) / 2;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  const c = hex(P.white);
  g.addColorStop(0, c + 'ff');
  g.addColorStop(0.35, c + 'aa');
  g.addColorStop(0.7, c + '33');
  g.addColorStop(1, c + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w * res, w * res);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  return key;
}
