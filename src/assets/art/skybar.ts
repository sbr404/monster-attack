import { Palette as P } from '../../config/palette';
import { drawText } from './font';
import { seeded, type Pen } from '../Pen';

/** Skin tones for the giant's fist (mini-game close-ups). */
export const FIST_TONES = {
  light: { l: P.skinLight, m: P.skinMid, d: P.skinDark },
  dark: { l: P.skinMid, m: P.skinDark, d: P.brickDark },
  green: { l: P.monsterLight, m: P.monster, d: P.monsterDark },
} as const;
export type FistTone = keyof typeof FIST_TONES;

/** The giant's fist seen from the side, coming down from above. 32x48, knuckles at the bottom. */
export const FIST_FRAMES = ['fist', 'open', 'shadow'] as const;

export function drawFist(pen: Pen, frame: string, tone: FistTone) {
  const { l, m, d } = FIST_TONES[tone];
  if (frame === 'shadow') {
    pen.ellipse(16, 45, 13, 2.5, P.ink);
    return;
  }
  // forearm
  pen.rect(10, 0, 13, 24, m).vline(12, 0, 24, l).vline(13, 0, 18, l).vline(21, 0, 24, d).vline(22, 0, 24, d);
  if (frame === 'fist') {
    // clenched fist: four curled fingers facing us, thumb across, knuckles at the bottom
    pen.rect(5, 21, 23, 22, m).hline(6, 21, 21, l).hline(6, 22, 21, l);
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 5;
      pen.rect(x, 29, 4, 13, l).vline(x + 3, 29, 13, m).hline(x, 41, 4, d);
      pen.px(x + 1, 30, P.white);
    }
    for (let i = 1; i < 4; i++) pen.vline(5 + i * 5, 29, 13, d);
    pen.rect(5, 25, 15, 4, l).hline(5, 28, 15, d).px(19, 26, d); // thumb
    pen.hline(6, 42, 21, d);
  } else {
    // open hand, fingers spread downward
    pen.rect(5, 21, 23, 12, m).hline(6, 21, 21, l);
    for (let i = 0; i < 4; i++) {
      const x = 6 + i * 6;
      pen.rect(x, 32, 4, 12 - (i === 0 || i === 3 ? 2 : 0), l).vline(x + 3, 32, 10, m);
    }
    pen.rect(1, 25, 5, 4, l).px(0, 28, l); // thumb out
  }
  pen.outline(P.ink);
}

/** Pieces of the Sky High Bar, each bottom-aligned on the roof line (y = 23). 32x24 cells. */
export const SKYBAR_FRAMES = [
  'counter', 'counterBroken', 'table', 'tableBroken', 'sign', 'signBroken', 'door', 'lights',
  'chair', 'chairBroken', 'lounger', 'loungerBroken', 'plant', 'plantBroken', 'bucket', 'bucketBroken',
  'post', 'postBroken',
] as const;

export function drawSkybar(pen: Pen, frame: string) {
  const r = seeded(frame.length * 7 + 3);
  switch (frame) {
    case 'counter': {
      // bar counter with bottles and two stools
      pen.rect(3, 13, 26, 10, P.brickDark).hline(3, 13, 26, P.sand).hline(3, 14, 26, P.skinMid);
      for (let x = 6; x < 28; x += 5) pen.vline(x, 15, 8, P.brick);
      const bottle = [P.monster, P.glass, P.yellow, P.bloodLight, P.monsterLight];
      for (let i = 0; i < 5; i++) pen.rect(6 + i * 4, 9, 2, 4, bottle[i]).px(6 + i * 4, 8, bottle[i]).px(7 + i * 4, 10, P.white);
      pen.rect(0, 18, 3, 1, P.steel).vline(1, 19, 4, P.steel);
      pen.rect(29, 18, 3, 1, P.steel).vline(30, 19, 4, P.steel);
      break;
    }
    case 'counterBroken': {
      pen.rect(3, 18, 11, 5, P.brickDark).rect(16, 16, 12, 7, P.brickDark).hline(16, 16, 12, P.sand);
      pen.line(13, 23, 16, 17, P.skinMid);
      for (let i = 0; i < 14; i++) pen.px(2 + Math.floor(r() * 28), 20 + Math.floor(r() * 4), r() < 0.5 ? P.glassLight : r() < 0.5 ? P.monster : P.yellow);
      pen.hline(2, 23, 28, P.blood);
      break;
    }
    case 'table': {
      // round table under a striped umbrella
      for (let x = 7; x < 25; x++) pen.px(x, 5 - (x > 10 && x < 22 ? 1 : 0), (x >> 1) % 2 ? P.bloodLight : P.white);
      pen.hline(6, 6, 20, P.blood).hline(8, 4, 16, P.white);
      pen.rect(9, 5, 14, 2, P.bloodLight).hline(6, 7, 20, P.blood);
      for (let x = 9; x < 23; x += 4) pen.vline(x, 4, 3, P.white);
      pen.vline(16, 7, 16, P.steel);
      pen.hline(10, 16, 13, P.sand).hline(10, 17, 13, P.skinMid);
      pen.vline(11, 18, 5, P.steel).vline(21, 18, 5, P.steel);
      pen.px(13, 15, P.yellow).px(19, 15, P.glassLight).px(19, 14, P.glassLight); // drinks
      break;
    }
    case 'tableBroken': {
      pen.line(6, 22, 24, 18, P.bloodLight).line(6, 23, 24, 19, P.white);
      pen.hline(9, 22, 6, P.sand).hline(18, 21, 5, P.skinMid).line(14, 23, 17, 20, P.steel);
      pen.hline(4, 23, 24, P.blood).px(10, 22, P.glassLight).px(22, 22, P.yellow);
      break;
    }
    case 'sign': {
      // neon sign on two posts: SKY HIGH / BAR
      pen.vline(4, 14, 9, P.steel).vline(27, 14, 9, P.steel);
      pen.rect(0, 1, 32, 14, P.navy).hline(0, 1, 32, P.pink).hline(0, 14, 32, P.pink).vline(0, 1, 14, P.pink).vline(31, 1, 14, P.pink);
      drawText(pen, 1, 3, 'SKY HIGH', P.pink);
      drawText(pen, 10, 9, 'BAR', P.yellow);
      break;
    }
    case 'signBroken': {
      pen.line(2, 23, 30, 15, P.navy, 3).line(3, 21, 28, 14, P.pink);
      pen.vline(4, 19, 4, P.steel).line(27, 23, 24, 17, P.steel);
      pen.px(10, 18, P.yellow).px(16, 17, P.pink).px(20, 16, P.yellow);
      break;
    }
    case 'door': {
      // stairwell hut
      pen.rect(9, 7, 15, 16, P.concreteDark).hline(8, 6, 17, P.concrete).hline(8, 7, 17, P.steel);
      pen.rect(13, 12, 7, 11, P.night).px(18, 17, P.yellow).rect(14, 13, 5, 3, P.glassDark);
      break;
    }
    case 'chair': {
      // bistro chair, back to the left
      pen.vline(12, 10, 13, P.steel).rect(12, 16, 9, 2, P.orange).hline(12, 16, 9, P.yellow);
      pen.vline(19, 18, 5, P.steel).vline(13, 18, 5, P.steel);
      for (let y = 10; y < 16; y += 2) pen.hline(12, y, 3, P.orange);
      break;
    }
    case 'chairBroken': {
      pen.line(9, 22, 22, 20, P.orange).line(12, 23, 15, 17, P.steel).hline(18, 22, 5, P.steel);
      pen.hline(8, 23, 16, P.blood);
      break;
    }
    case 'lounger': {
      // sun lounger with a towel, head end raised
      pen.line(3, 14, 9, 19, P.white, 2).hline(9, 19, 20, P.white).hline(9, 20, 20, P.glassLight);
      for (let x = 11; x < 28; x += 4) pen.px(x, 19, P.pink);
      pen.vline(10, 21, 2, P.steel).vline(27, 21, 2, P.steel);
      break;
    }
    case 'loungerBroken': {
      pen.line(3, 22, 14, 19, P.white, 2).line(16, 22, 29, 21, P.glassLight).px(20, 21, P.pink);
      pen.hline(2, 23, 28, P.blood);
      break;
    }
    case 'plant': {
      // potted palm
      pen.rect(12, 17, 8, 6, P.brick).hline(11, 17, 10, P.brickLight);
      pen.vline(16, 9, 8, P.brickDark);
      pen.line(16, 9, 9, 12, P.monster, 2).line(16, 9, 23, 12, P.monster, 2).line(16, 8, 12, 4, P.monsterLight, 2).line(16, 8, 21, 4, P.monsterLight, 2);
      break;
    }
    case 'plantBroken': {
      pen.rect(10, 20, 4, 3, P.brick).rect(17, 21, 5, 2, P.brick).line(13, 22, 24, 18, P.monster, 2);
      pen.hline(8, 23, 16, P.brickDark);
      break;
    }
    case 'bucket': {
      // champagne bucket on a stand
      pen.rect(12, 9, 8, 6, P.silver).hline(12, 9, 8, P.white).px(14, 7, P.monster).px(14, 8, P.monster).px(17, 6, P.monsterDark).vline(17, 7, 2, P.monsterDark);
      pen.vline(16, 15, 8, P.steel).hline(13, 22, 7, P.steel);
      break;
    }
    case 'bucketBroken': {
      pen.rect(10, 20, 8, 3, P.silver).px(20, 22, P.monster).px(22, 21, P.glassLight).hline(12, 22, 9, P.steel);
      break;
    }
    case 'post': {
      // lamp post for the party lights: the wire hangs from the top (y = 3) like the 'lights' cell
      pen.rect(15, 3, 2, 20, P.steel).vline(15, 3, 20, P.silver).rect(13, 21, 6, 2, P.slate);
      pen.rect(14, 1, 4, 2, P.yellow).px(15, 0, P.white).hline(13, 3, 6, P.slate);
      break;
    }
    case 'postBroken': {
      pen.line(15, 23, 22, 15, P.steel, 2).rect(21, 13, 4, 2, P.yellow).rect(13, 21, 6, 2, P.slate);
      break;
    }
    case 'lights': {
      // a string of party lights sagging between posts
      for (let x = 0; x < 32; x++) {
        const y = 3 + Math.round(Math.sin((x / 31) * Math.PI) * 3);
        pen.px(x, y, P.ink);
        if (x % 4 === 2) pen.px(x, y + 1, [P.yellow, P.pink, P.glassLight, P.monsterLight][(x >> 2) % 4]);
      }
      return; // no outline: the wire stays 1px
    }
  }
  pen.outline(P.ink);
}
