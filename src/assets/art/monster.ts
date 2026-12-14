import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';

/**
 * "Grumblor": a lumpy, underbitten swamp-lizard with one angry eye-brow,
 * orange belly, pink dorsal spikes and stubby but terrifying arms.
 * Faces RIGHT; the game flips it for left.
 */

type Arm = 'rest' | 'windup' | 'punch' | 'recover' | 'up' | 'upAlt' | 'reach' | 'hold' | 'mouth' | 'flail';

interface Pose {
  bob?: number;
  back?: [number, number]; // back leg [dx, lift]
  front?: [number, number];
  arm?: Arm;
  mouth?: 'closed' | 'open' | 'wide';
  eye?: 'normal' | 'hurt' | 'squint';
  squat?: boolean;
}

export const MONSTER_FRAMES = [
  'idle0', 'idle1',
  'walk0', 'walk1', 'walk2', 'walk3',
  'jump', 'fall',
  'punch0', 'punch1', 'punch2',
  'climb0', 'climb1',
  'reach', 'hold',
  'eat0', 'eat1',
  'hurt', 'land',
] as const;

const POSES: Record<(typeof MONSTER_FRAMES)[number], Pose> = {
  idle0: {},
  idle1: { bob: 1 },
  walk0: { back: [-3, 0], front: [3, 0] },
  walk1: { bob: -1, back: [-1, 3], front: [1, 0] },
  walk2: { back: [3, 0], front: [-3, 0] },
  walk3: { bob: -1, back: [1, 0], front: [-1, 3] },
  jump: { bob: -1, back: [-2, 4], front: [3, 5], arm: 'up' },
  fall: { back: [-3, 2], front: [3, 1], arm: 'flail', mouth: 'open' },
  punch0: { arm: 'windup', back: [-2, 0], front: [2, 0], eye: 'squint' },
  punch1: { arm: 'punch', back: [-3, 0], front: [4, 0], mouth: 'open', eye: 'squint' },
  punch2: { arm: 'recover', back: [-2, 0], front: [3, 0] },
  climb0: { arm: 'up', back: [-1, 4], front: [2, 0] },
  climb1: { arm: 'upAlt', back: [-1, 0], front: [2, 4] },
  reach: { arm: 'reach', bob: 2, back: [-3, 0], front: [4, 0] },
  hold: { arm: 'hold', mouth: 'open' },
  eat0: { arm: 'mouth', mouth: 'wide' },
  eat1: { arm: 'mouth', mouth: 'closed', eye: 'squint', bob: 1 },
  hurt: { bob: 1, eye: 'hurt', mouth: 'open', arm: 'flail' },
  land: { bob: 3, back: [-4, 0], front: [4, 0], squat: true, eye: 'squint' },
};

function leg(pen: Pen, cx: number, dx: number, lift: number, hipY: number, dark: boolean) {
  const base = dark ? P.monsterDark : P.monster;
  const x = cx + dx;
  const footY = 44 - lift;
  pen.rect(x - 3, hipY, 6, footY - hipY + 1, base);
  if (!dark) pen.vline(x - 3, hipY + 1, footY - hipY - 1, P.monsterLight);
  // foot + claws
  pen.rect(x - 4, footY, 9, 3, base);
  pen.px(x + 5, footY + 2, P.white).px(x + 3, footY + 2, P.white);
}

function arm(pen: Pen, sx: number, sy: number, hx: number, hy: number, back: boolean, big = false) {
  const c = back ? P.monsterDark : P.monster;
  // the front arm gets an ink rim so it reads against the body
  if (!back) {
    pen.line(sx, sy, hx, hy, P.ink, 7);
    pen.ellipse(hx, hy, big ? 5 : 4, big ? 4.5 : 4, P.ink);
  }
  pen.line(sx, sy, hx, hy, c, back ? 4 : 5);
  pen.ellipse(hx, hy, big ? 4 : 3, big ? 3.5 : 3, c);
  if (!back) pen.px(hx - 1, hy - 2, P.monsterLight).px(hx, hy - 2, P.monsterLight);
  // claws
  pen.px(hx + (big ? 4 : 3), hy - 1, P.white).px(hx + (big ? 4 : 3), hy + 1, P.white);
}

const HANDS: Record<Arm, { front: [number, number]; back: [number, number]; big?: boolean }> = {
  rest: { front: [35, 33], back: [25, 34] },
  windup: { front: [22, 23], back: [14, 28] },
  punch: { front: [44, 24], back: [12, 27], big: true },
  recover: { front: [39, 27], back: [16, 29] },
  up: { front: [35, 3], back: [24, 9] },
  upAlt: { front: [31, 9], back: [26, 3] },
  reach: { front: [42, 36], back: [24, 35] },
  hold: { front: [37, 14], back: [24, 30] },
  mouth: { front: [37, 22], back: [24, 32] },
  flail: { front: [40, 14], back: [15, 16] },
};

export function drawMonster(pen: Pen, frame: string) {
  const pose = POSES[frame as keyof typeof POSES] ?? {};
  const bob = pose.bob ?? 0;
  const [bdx, blift] = pose.back ?? [0, 0];
  const [fdx, flift] = pose.front ?? [0, 0];
  const armPose = pose.arm ?? 'rest';
  const hands = HANDS[armPose];
  const hipY = 36 + bob;
  const b = bob;

  // tail
  pen.line(11, 33 + b, 5, 38 + b, P.monster, 5);
  pen.line(5, 38 + b, 1, 41, P.monster, 3);
  pen.px(0, 42, P.pink).px(1, 42, P.pink);

  // back leg & arm (behind body)
  leg(pen, 16, bdx, blift, hipY, true);
  arm(pen, 21, 24 + b, hands.back[0], hands.back[1] + (armPose === 'up' || armPose === 'upAlt' ? 0 : b), true);

  // dorsal spikes
  for (const [sx, sy] of [[10, 18], [8, 24], [8, 30], [15, 13]] as const) {
    pen.rect(sx - 2, sy + b, 3, 2, P.pink).px(sx - 3, sy + b, P.pink).px(sx - 4, sy + b + 1, P.purple);
  }

  // body
  pen.ellipse(20, 29 + b, 12, 11, P.monsterDark);
  pen.ellipse(20, 27 + b, 11, 10, P.monster);
  pen.ellipse(16, 21 + b, 4, 2, P.monsterLight);

  // belly
  pen.ellipse(26, 31 + b, 6, 7, P.orange);
  for (let y = 27; y <= 36; y += 3) pen.hline(23, y + b, 7, P.sand);

  // head
  const headY = 14 + b;
  pen.ellipse(29, headY, 10, 8, P.monster);
  pen.ellipse(27, headY - 4, 6, 2, P.monsterLight);
  // horns
  pen.pattern(22, headY - 11, ['.s', 'ss', 'ss', '.s'], { s: P.sand });
  pen.pattern(32, headY - 12, ['s.', 'ss', 'ss', 's.'], { s: P.sand });

  // jaw (big underbite)
  const drop = pose.mouth === 'wide' ? 6 : pose.mouth === 'open' ? 3 : 0;
  if (drop > 0) {
    pen.rect(27, headY + 3, 13, drop + 1, P.bloodDark);
    pen.rect(29, headY + 3 + Math.floor(drop / 2), 8, 2, P.pink); // tongue
  }
  pen.rect(26, headY + 4 + drop, 15, 5, P.monsterDark);
  pen.hline(27, headY + 4 + drop, 13, P.monster);
  for (const tx of [28, 31, 34, 37, 39]) pen.px(tx, headY + 3 + drop, P.white).px(tx, headY + 2 + drop, P.white);
  // upper teeth
  if (drop > 0) for (const tx of [30, 33, 36]) pen.px(tx, headY + 4, P.white);
  // nostril
  pen.px(38, headY - 2, P.ink);

  // front leg
  leg(pen, 27, fdx, flift, hipY + (pose.squat ? 1 : 0), false);

  // front arm
  const handBob = armPose === 'up' || armPose === 'upAlt' || armPose === 'hold' ? 0 : b;
  arm(pen, 29, 25 + b, hands.front[0], hands.front[1] + handBob, false, hands.big);

  pen.outline(P.ink);

  // eye (after outline so it sits on top)
  const ex = 32;
  const ey = headY - 3;
  if (pose.eye === 'hurt') {
    pen.line(ex - 2, ey - 2, ex + 2, ey + 2, P.ink).line(ex - 2, ey + 2, ex + 2, ey - 2, P.ink);
  } else if (pose.eye === 'squint') {
    pen.hline(ex - 2, ey, 5, P.ink).hline(ex - 1, ey - 1, 3, P.yellow);
  } else {
    pen.ellipse(ex, ey, 2.4, 2.4, P.yellow);
    pen.rect(ex + 1, ey - 1, 2, 2, P.ink);
  }
  // angry brow
  pen.line(ex - 3, ey - 4, ex + 3, ey - 2, P.ink);
}
