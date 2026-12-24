import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * The tinies' side of the cutscenes: framed faces in the lower right (`face` steps with `who`), 64x64 head-and-shoulders
 * busts. Placeholders: a PNG (`public/sprites/cast/cast.png`, frames in this order) replaces them.
 */
export const CAST_FRAMES = ['retiree', 'ticket', 'doctor', 'chief'] as const;
export type CastId = (typeof CAST_FRAMES)[number];
export const CAST_SIZE = 64;

interface Look {
  skin: number;
  skinDark: number;
  hair: number;
  shirt: number;
  shirtDark: number;
}

const LOOKS: Record<CastId, Look> = {
  // the porch retiree: grey fringe, glasses, moustache, green cardigan, shouting
  retiree: { skin: P.skinLight, skinDark: P.peach, hair: P.silver, shirt: P.monsterDark, shirtDark: P.night },
  // the drive-in's ticket girl: ponytail, red visor, striped uniform, wide-eyed
  ticket: { skin: P.skinMid, skinDark: P.skinDark, hair: P.brickDark, shirt: P.blood, shirtDark: P.bloodDark },
  // Fort Plaine General's doctor: white coat, head mirror, stethoscope, a nervous smile
  doctor: { skin: P.skinDark, skinDark: P.ink, hair: P.night, shirt: P.white, shirtDark: P.silver },
  // Port Orleander's police chief: peaked cap, big moustache, navy uniform with a badge, red-faced
  chief: { skin: P.peach, skinDark: P.brickLight, hair: P.concreteDark, shirt: P.navy, shirtDark: P.night },
};

export function drawCast(pen: Pen, frame: string) {
  const who = frame as CastId;
  const L = LOOKS[who];
  // shoulders and neck
  pen.ellipse(32, 66, 27, 16, L.shirt);
  pen.ellipse(32, 70, 27, 12, L.shirtDark);
  pen.rect(27, 40, 10, 12, L.skinDark);
  if (who === 'ticket') {
    // ponytail behind the head
    pen.ellipse(48, 30, 6, 12, L.hair);
    // uniform stripes and a name tag
    for (let x = 10; x < 56; x += 8) pen.rect(x, 54, 3, 10, P.white);
    pen.rect(38, 56, 8, 4, P.yellow);
  } else if (who === 'doctor') {
    // coat lapels over a blue scrub top, a stethoscope round the neck
    pen.rect(26, 50, 12, 14, P.glass);
    pen.line(26, 50, 22, 63, L.shirtDark).line(38, 50, 42, 63, L.shirtDark);
    pen.line(24, 50, 22, 58, P.steel).line(40, 50, 42, 58, P.steel);
    pen.ellipse(42, 60, 2, 2, P.silver);
  } else if (who === 'chief') {
    // shirt collar and tie, a gold badge, shoulder straps
    pen.rect(28, 50, 8, 4, P.glassDark).rect(31, 52, 3, 12, P.ink);
    pen.rect(14, 58, 6, 6, P.yellow).px(16, 60, P.orange);
    pen.rect(8, 54, 10, 2, P.yellow).rect(46, 54, 10, 2, P.yellow);
  } else {
    // cardigan buttons and an open collar
    pen.line(27, 50, 32, 58, P.white).line(37, 50, 32, 58, P.white);
    pen.px(32, 60, P.sand).px(32, 63, P.sand);
  }
  // head
  pen.ellipse(32, 28, 13, 16, L.skin);
  pen.ellipse(36, 32, 8, 11, L.skin);
  pen.rect(19, 28, 2, 6, L.skinDark).rect(43, 28, 2, 6, L.skinDark); // ears
  if (who === 'retiree') {
    // bald on top, a grey fringe at the sides
    pen.rect(19, 20, 4, 9, L.hair).rect(41, 20, 4, 9, L.hair);
    pen.hline(23, 13, 18, L.skinDark);
    // glasses
    pen.rect(23, 25, 7, 5, P.ink).rect(34, 25, 7, 5, P.ink).hline(30, 26, 4, P.ink);
    pen.rect(24, 26, 5, 3, P.glassLight).rect(35, 26, 5, 3, P.glassLight);
    pen.px(26, 27, P.ink).px(37, 27, P.ink);
    // moustache over a shouting mouth
    pen.ellipse(32, 38, 5, 4, P.ink);
    pen.rect(29, 39, 6, 2, P.bloodLight);
    pen.rect(26, 34, 12, 2, L.hair);
    pen.hline(24, 22, 6, L.hair).hline(34, 22, 6, L.hair); // eyebrows
  } else if (who === 'doctor') {
    // short dark hair, a head mirror, worried brows, a forced grin
    pen.ellipse(32, 15, 13, 6, L.hair);
    pen.rect(19, 15, 3, 10, L.hair).rect(42, 15, 3, 10, L.hair);
    pen.hline(19, 19, 26, P.steel);
    pen.ellipse(32, 18, 4, 4, P.silver);
    pen.ellipse(32, 18, 2, 2, P.glassLight);
    pen.line(23, 25, 29, 23, P.ink).line(35, 23, 41, 25, P.ink);
    pen.rect(25, 27, 4, 3, P.white).rect(35, 27, 4, 3, P.white);
    pen.rect(26, 28, 2, 2, P.ink).rect(36, 28, 2, 2, P.ink);
    pen.rect(26, 37, 12, 3, P.white);
    pen.hline(26, 38, 12, P.silver);
    pen.hline(25, 36, 14, P.ink).hline(25, 40, 14, P.ink);
  } else if (who === 'chief') {
    // peaked cap with a badge
    pen.ellipse(32, 14, 16, 7, L.shirt);
    pen.rect(16, 14, 32, 6, L.shirt);
    pen.rect(14, 19, 26, 3, P.ink);
    pen.rect(30, 12, 4, 4, P.yellow);
    // angry brows, squinting eyes
    pen.line(23, 23, 29, 26, P.ink).line(35, 26, 41, 23, P.ink);
    pen.rect(25, 27, 4, 2, P.ink).rect(35, 27, 4, 2, P.ink);
    // a walrus moustache over a barking mouth
    pen.ellipse(32, 39, 4, 3, P.ink).rect(30, 40, 4, 1, P.bloodLight);
    pen.ellipse(27, 35, 6, 2, L.hair).ellipse(37, 35, 6, 2, L.hair);
    pen.px(23, 32, P.bloodLight).px(41, 32, P.bloodLight);
  } else {
    // hair and a red visor
    pen.ellipse(32, 18, 14, 8, L.hair);
    pen.rect(18, 18, 4, 12, L.hair).rect(42, 18, 4, 8, L.hair);
    pen.rect(18, 15, 28, 4, L.shirt);
    pen.rect(14, 19, 22, 3, L.shirtDark);
    // wide eyes
    pen.rect(24, 25, 6, 6, P.white).rect(34, 25, 6, 6, P.white);
    pen.rect(26, 27, 3, 3, P.ink).rect(36, 27, 3, 3, P.ink);
    pen.hline(23, 23, 7, L.hair).hline(34, 23, 7, L.hair);
    // a small "O" of a mouth
    pen.ellipse(32, 38, 3, 3, P.ink);
    pen.rect(31, 38, 2, 2, P.bloodDark);
    pen.px(24, 34, P.pink).px(40, 34, P.pink); // blush
  }
  pen.outline(P.ink);
}
