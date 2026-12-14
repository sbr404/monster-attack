import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';
import { CIVILIAN_VARIANTS } from './civilian';

/**
 * 8x8 particle frames. Frames in TINTABLE are drawn in white so the
 * particle system can colour them with any palette colour via tint;
 * the rest are pre-coloured (gibs, bones, people, vehicle parts).
 */
export const PARTICLE_FRAMES = [
  // tintable
  'px1', 'px2', 'chunk3', 'chunk4', 'shard', 'dust3', 'dust5', 'dust7', 'dust9',
  'splatS', 'splatM', 'splatL', 'drop', 'spark',
  // coloured
  'gibHead', 'gibArm', 'gibLeg', 'gibTorso', 'bone', 'skull', 'eyeball',
  'tiny0', 'tiny1', 'tiny2', 'tiny3', 'tiny4',
  'flatPerson',
  'wheel', 'panel', 'tread',
] as const;
export type ParticleFrame = (typeof PARTICLE_FRAMES)[number];

/** Each frame is drawn centred so a particle's (x,y) is its centre (cell is 8x8, centre ≈ 4,4). */
export function drawParticle(pen: Pen, frame: string) {
  const W = P.white;
  switch (frame as ParticleFrame) {
    case 'px1': pen.px(4, 4, W); break;
    case 'px2': pen.rect(3, 3, 2, 2, W); break;
    case 'chunk3': pen.rect(3, 3, 3, 2, W).px(4, 5, W); break;
    case 'chunk4': pen.rect(2, 3, 4, 3, W).px(3, 2, W).px(4, 2, W).px(6, 4, W); break;
    case 'shard': pen.px(3, 3, W).px(4, 4, W).px(5, 4, W); break;
    case 'dust3': pen.ellipse(4, 4, 1, 1, W); break;
    case 'dust5': pen.ellipse(4, 4, 2, 2, W); break;
    case 'dust7': pen.ellipse(4, 4, 3, 2.6, W); break;
    case 'dust9': pen.ellipse(4, 4, 3.6, 3.6, W); break;
    case 'splatS': pen.hline(3, 4, 3, W); break;
    case 'splatM': pen.hline(2, 4, 5, W).hline(3, 3, 2, W); break;
    case 'splatL': pen.hline(0, 4, 8, W).hline(1, 3, 5, W).px(7, 3, W).px(0, 5, W); break;
    case 'drop': pen.px(4, 3, W).rect(3, 4, 2, 2, W); break;
    case 'spark': pen.px(4, 3, W).px(3, 4, W).px(4, 4, W).px(5, 4, W).px(4, 5, W); break;
    case 'gibHead':
      pen.rect(3, 3, 3, 3, P.skinLight).hline(3, 3, 3, P.skinDark).px(5, 4, P.ink).px(3, 6, P.blood).px(4, 6, P.bloodDark);
      break;
    case 'gibArm': pen.hline(2, 4, 3, P.glass).px(5, 4, P.skinLight).px(1, 4, P.blood); break;
    case 'gibLeg': pen.vline(4, 2, 3, P.navy).px(4, 5, P.ink).px(4, 1, P.blood); break;
    case 'gibTorso': pen.rect(3, 3, 3, 3, P.bloodLight).px(3, 6, P.blood).px(5, 6, P.bloodDark).px(4, 2, P.blood); break;
    case 'bone': pen.hline(3, 4, 3, P.white).px(2, 3, P.white).px(2, 5, P.white).px(6, 3, P.white).px(6, 5, P.white); break;
    case 'skull': pen.rect(3, 2, 3, 3, P.white).px(3, 3, P.ink).px(5, 3, P.ink).hline(3, 5, 3, P.silver).px(4, 5, P.ink); break;
    case 'eyeball': pen.rect(3, 3, 2, 2, P.white).px(4, 4, P.ink).px(3, 5, P.blood); break;
    case 'flatPerson':
      pen.hline(0, 5, 8, P.blood).hline(1, 4, 6, P.bloodLight).px(2, 4, P.skinLight).px(5, 4, P.glass);
      break;
    case 'wheel': pen.ellipse(4, 4, 2, 2, P.ink).px(4, 4, P.silver); break;
    case 'panel': pen.rect(2, 3, 5, 2, P.bloodLight).hline(2, 3, 5, P.peach); break;
    case 'tread': pen.hline(1, 4, 6, P.steel).px(1, 5, P.ink).px(3, 5, P.ink).px(5, 5, P.ink); break;
    default: {
      // tiny people: tiny0..tiny4 use the civilian colour variants
      const v = CIVILIAN_VARIANTS[Number(frame.slice(4)) % CIVILIAN_VARIANTS.length];
      pen.px(4, 2, v.skin).px(3, 3, v.skin).rect(4, 3, 1, 2, v.shirt).px(5, 3, v.skin).px(3, 5, v.pants).px(5, 5, v.pants);
      break;
    }
  }
}
