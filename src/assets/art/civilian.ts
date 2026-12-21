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

/** Police officers: their own civilian sheet (`civ${COP_VARIANT}`), black and white: cap, white shirt, black trousers. */
export const COP = { shirt: P.white, pants: P.night, hair: P.night, skin: P.skinMid, cop: true } as const;
export const COP_VARIANT = CIVILIAN_VARIANTS.length;
/** SWAT officers (`civ${SWAT_VARIANT}`): black from helmet to boots, a visor, an assault rifle in the aim frames. */
export const SWAT = { shirt: P.night, pants: P.ink, hair: P.slate, skin: P.skinMid, swat: true } as const;
export const SWAT_VARIANT = COP_VARIANT + 1;
/** Soldiers (`civ${ARMY_VARIANT}`, its own sheet with two more frames: `rocket0/1`, the launcher on the shoulder): olive, a helmet. */
export const ARMY = { shirt: P.monsterDark, pants: P.monsterDark, hair: P.monster, skin: P.skinMid, army: true } as const;
export const ARMY_VARIANT = SWAT_VARIANT + 1;
/** Clothes colours of any variant (officers included). */
export function civColors(variant: number): { shirt: number; pants: number; hair: number; skin: number } {
  return variant === COP_VARIANT ? COP : variant === SWAT_VARIANT ? SWAT : variant === ARMY_VARIANT ? ARMY : CIVILIAN_VARIANTS[variant % CIVILIAN_VARIANTS.length];
}

export const CIVILIAN_FRAMES = [
  'walk0', 'walk1',
  'panic0', 'panic1',
  'held0', 'held1',
  'fall',
  'flat',
  // appended (keep existing frame indexes stable for real art)
  'cower0', 'cower1',
  // officers: pistol out (aim1 fires)
  'aim0', 'aim1',
  // Fernanda's pop: the body left in her fist once the head has burst (neck stump on top)
  'headless',
] as const;

/** The soldiers' sheet: every civilian frame, then the rocket launcher (`rocket0` aiming, `rocket1` firing). */
export const ARMY_FRAMES = [...CIVILIAN_FRAMES, 'rocket0', 'rocket1'] as const;

/** Frame is 8x12; figure faces RIGHT, feet on y=10. */
export function drawCivilian(pen: Pen, frame: string, v: { shirt: number; pants: number; hair: number; skin: number; cop?: boolean; swat?: boolean; army?: boolean }) {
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
    if (v.cop) pen.px(6, y, hair).px(4, y, P.yellow); // cap peak and badge
    if (v.army) pen.hline(2, y, 5, hair).px(3, y, P.monsterLight); // a round helmet, a glint
    if (v.swat) {
      // a round helmet over the ears, a dark visor
      pen.hline(2, y, 5, hair).px(2, y + 1, hair).px(3, y, P.gray);
      pen.hline(4, y + 1, 2, P.glassDark);
    }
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
    case 'aim0':
    case 'aim1': {
      // feet apart, both arms out front, pistol up
      head(1);
      pen.rect(3, 4, 3, 3, shirt);
      pen.vline(3, 7, 3, pants).vline(5, 7, 3, pants);
      if (v.swat || v.army) {
        // assault rifle shouldered: stock at the chest, barrel out past the hands
        pen.hline(4, 4, 4, P.steel).px(5, 5, P.steel).px(6, 4, skin);
        if (frame === 'aim1') pen.px(7, 3, P.yellow).px(7, 5, P.orange);
      } else {
        pen.hline(5, 4, 2, shirt).px(7, 4, skin).px(7, 3, P.steel);
        if (frame === 'aim1') pen.px(7, 2, P.yellow);
      }
      break;
    }
    case 'rocket0':
    case 'rocket1': {
      // kneeling, the launcher tube on the shoulder (a back blast when it fires)
      head(3);
      pen.rect(3, 6, 3, 2, shirt);
      pen.hline(2, 8, 4, pants).px(5, 9, pants).px(2, 9, pants);
      pen.hline(0, 5, 8, P.monsterDark).hline(1, 4, 6, P.steel).px(7, 4, P.ink);
      if (frame === 'rocket1') pen.px(0, 4, P.yellow).px(0, 6, P.orange).px(1, 3, P.silver);
      break;
    }
    case 'headless': {
      // limp in the fist: no head, a gushing stump at the neck
      pen.px(4, 3, P.bloodLight).px(3, 3, P.blood).px(5, 3, P.blood);
      pen.rect(3, 4, 3, 3, shirt);
      pen.px(2, 5, shirt).px(2, 6, skin).px(6, 5, shirt).px(6, 6, skin);
      pen.vline(3, 7, 3, pants).vline(5, 7, 3, pants);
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
  if (frame.startsWith('walk') || frame.startsWith('aim')) pen.px(5, 2, P.ink);
  else if (frame !== 'fall' && frame !== 'headless') pen.px(5, frame.startsWith('panic') ? 3 : 2, P.ink).px(5, frame.startsWith('panic') ? 4 : 3, P.bloodDark);
}
