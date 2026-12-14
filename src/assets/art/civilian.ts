import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/** Colour sets for civilian variants (one spritesheet per variant). */
export const CIVILIAN_VARIANTS = [
  { shirt: P.bloodLight, pants: P.navy, hair: P.skinDark, skin: P.skinLight },
  { shirt: P.yellow, pants: P.steel, hair: P.ink, skin: P.skinMid },
  { shirt: P.glass, pants: P.slate, hair: P.orange, skin: P.skinLight },
  { shirt: P.white, pants: P.purple, hair: P.sand, skin: P.skinDark },
  { shirt: P.monsterLight, pants: P.brickDark, hair: P.ink, skin: P.skinMid },
] as const;

export const CIVILIAN_FRAMES = [
  'walk0', 'walk1',
  'panic0', 'panic1',
  'held0', 'held1',
  'fall',
  'flat',
  // appended (keep existing frame indexes stable for real art)
  'cower0', 'cower1',
] as const;

/** Frame is 8x12; figure faces RIGHT, feet on y=10. */
export function drawCivilian(pen: Pen, frame: string, v: (typeof CIVILIAN_VARIANTS)[number]) {
  const { shirt, pants, hair, skin } = v;
  if (frame === 'flat') {
    // pancake: smear of clothes and a lot of red
    pen.hline(0, 10, 8, P.blood).hline(1, 11, 6, P.bloodDark);
    pen.hline(1, 9, 2, skin).hline(3, 9, 3, shirt).hline(6, 9, 2, pants);
    pen.px(0, 9, P.bloodLight).px(7, 11, P.blood).px(2, 8, P.white);
    return;
  }

  const head = (y: number) => {
    pen.hline(3, y, 3, hair);
    pen.rect(3, y + 1, 3, 2, skin);
    pen.px(3, y + 1, hair);
  };

  switch (frame) {
    case 'walk0':
    case 'walk1': {
      head(1);
      pen.rect(3, 4, 3, 3, shirt);
      const apart = frame === 'walk0';
      if (apart) pen.vline(3, 7, 3, pants).vline(5, 7, 3, pants);
      else pen.rect(4, 7, 1, 3, pants).px(3, 7, pants);
      pen.px(apart ? 6 : 2, 5, skin); // swinging hand
      break;
    }
    case 'panic0':
    case 'panic1': {
      const up = frame === 'panic0' ? 0 : 1;
      head(2);
      pen.rect(3, 5, 3, 2, shirt);
      // arms flung up
      pen.vline(2, 2 + up, 3, shirt).px(2, 1 + up, skin);
      pen.vline(6, 3 - up, 3, shirt).px(6, 2 - up, skin);
      // legs mid-stride
      if (up) pen.vline(2, 7, 3, pants).vline(5, 7, 3, pants).px(6, 9, pants);
      else pen.vline(4, 7, 3, pants).px(3, 9, pants).px(5, 8, pants);
      break;
    }
    case 'held0':
    case 'held1': {
      const a = frame === 'held0';
      head(1);
      pen.rect(3, 4, 3, 3, shirt);
      // flailing X-pose
      pen.px(a ? 2 : 1, a ? 3 : 5, skin).px(a ? 1 : 2, a ? 2 : 4, shirt);
      pen.px(a ? 6 : 7, a ? 5 : 3, skin).px(a ? 7 : 6, a ? 4 : 2, shirt);
      pen.vline(3, 7, 2, pants).px(a ? 2 : 3, 9, pants);
      pen.vline(5, 7, 2, pants).px(a ? 5 : 6, 9, pants);
      break;
    }
    case 'cower0':
    case 'cower1': {
      // crouched under a table, hands over the head, shivering (1px side to side)
      const o = frame === 'cower1' ? 1 : 0;
      pen.hline(3 + o, 5, 3, hair);
      pen.rect(3 + o, 6, 3, 1, skin);
      pen.hline(2 + o, 4, 5, skin); // hands clasped over the head
      pen.rect(2 + o, 7, 5, 2, shirt);
      pen.hline(2 + o, 9, 5, pants);
      pen.px(1 + o, 10, pants).px(6 + o, 10, pants);
      break;
    }
    case 'fall': {
      head(3);
      pen.rect(3, 6, 3, 2, shirt);
      pen.px(2, 5, shirt).px(1, 4, skin).px(6, 5, shirt).px(7, 4, skin);
      pen.px(3, 8, pants).px(2, 9, pants).px(5, 8, pants).px(6, 9, pants);
      break;
    }
  }
  // dark outline keeps 4px people readable on any background
  pen.outline(P.ink);
  // eye + screaming mouth
  if (frame.startsWith('walk')) pen.px(5, 2, P.ink);
  else if (frame !== 'fall') pen.px(5, frame.startsWith('panic') ? 3 : 2, P.ink).px(5, frame.startsWith('panic') ? 4 : 3, P.bloodDark);
}
