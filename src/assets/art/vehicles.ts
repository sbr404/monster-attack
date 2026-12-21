import { Palette as P } from '../../config/palette';
import { seeded, type Pen } from '../Pen';
import { CIVILIAN_VARIANTS } from './civilian';

/**
 * Cars come in rows of a colour pair: two cars (facing right) and the two wrecks they share
 * (`cars.png`: sedan wagon | van compact | pickup suv | taxi cab, then flat, crumpled).
 */
export const CAR_ROWS = [
  ['sedan', 'wagon'],
  ['van', 'compact'],
  ['pickup', 'suv'],
  ['taxi', 'cab'],
] as const;
export const CAR_MODELS = CAR_ROWS.flat();
export type CarModel = (typeof CAR_MODELS)[number];
/** The first car of each model's row names the row's wreck frames. */
const ROW_LEAD = Object.fromEntries(CAR_ROWS.flatMap((r) => r.map((m) => [m, r[0]]))) as Record<CarModel, CarModel>;
export type VehicleModel = CarModel | 'bus' | 'hotdog' | 'icecream' | 'police' | 'riot' | 'tank' | 'apc' | 'statue';

/** Car states: driving (one frame; the bounce is a 1px-raised copy of the sheet), and the row's two wrecks. */
export const CAR_STATES = ['drive', 'flat', 'crumpled'] as const;
export type CarState = (typeof CAR_STATES)[number];
export const CAR_FRAMES: string[] = CAR_ROWS.flatMap(([a, b]) => [`${a}_drive`, `${b}_drive`, `${a}_flat`, `${a}_crumpled`]);
/** The sheet frame name for a car model in a state. */
export function carFrame(model: CarModel, state: CarState): string {
  return state === 'drive' ? `${model}_drive` : `${ROW_LEAD[model]}_${state}`;
}
/** The bus squishes in 3 parts (rear, middle, front, in frame space). Bit i of the mask = part i flattened. */
export const BUS_PARTS = 3;
export const BUS_PART_W = 24;
/** One frame per combination of flattened parts (bit i = part i squished). */
export const BUS_FRAMES = Array.from({ length: 1 << BUS_PARTS }, (_, m) => `m${m}`);

/** Body colour per model: also used to tint the metal debris. */
export const VEHICLE_COLORS: Record<VehicleModel, { body: number; dark: number; light: number }> = {
  sedan: { body: P.glass, dark: P.glassDark, light: P.glassLight },
  wagon: { body: P.glass, dark: P.glassDark, light: P.glassLight },
  van: { body: P.pink, dark: P.purple, light: P.peach },
  compact: { body: P.pink, dark: P.purple, light: P.peach },
  pickup: { body: P.monster, dark: P.monsterDark, light: P.monsterLight },
  suv: { body: P.monster, dark: P.monsterDark, light: P.monsterLight },
  taxi: { body: P.yellow, dark: P.orange, light: P.white },
  cab: { body: P.yellow, dark: P.orange, light: P.white },
  bus: { body: P.white, dark: P.silver, light: P.white },
  hotdog: { body: P.bloodLight, dark: P.yellow, light: P.silver },
  icecream: { body: P.white, dark: P.monsterLight, light: P.pink },
  police: { body: P.white, dark: P.night, light: P.silver },
  riot: { body: P.night, dark: P.ink, light: P.steel },
  tank: { body: P.monsterDark, dark: P.slate, light: P.monster },
  apc: { body: P.monsterDark, dark: P.slate, light: P.monster },
  statue: { body: P.monster, dark: P.monsterDark, light: P.concrete },
};

function wheel(pen: Pen, x: number, y: number, phase: number) {
  pen.ellipse(x, y, 1.6, 1.6, P.ink);
  pen.px(x + (phase ? 1 : -1), y - (phase ? 0 : 1), P.silver);
}

/** A few heads in the windows (passengers!). */
function heads(pen: Pen, x0: number, x1: number, y: number, step: number, seed: number) {
  const r = seeded(seed);
  for (let x = x0; x <= x1; x += step) {
    const v = CIVILIAN_VARIANTS[Math.floor(r() * CIVILIAN_VARIANTS.length)];
    pen.px(x, y, v.hair).px(x, y + 1, v.skin);
  }
}

/** Car frame is 32x16, car faces RIGHT, wheels touch y=15. */
export function drawCar(pen: Pen, frame: string) {
  const [named, state] = frame.split('_') as [CarModel, CarState];
  const c = VEHICLE_COLORS[named];
  // the fallback painter only knows four shapes: the second car of a row borrows one
  const model = ({ wagon: 'sedan', van: 'compact', suv: 'pickup', cab: 'taxi' } as Partial<Record<CarModel, CarModel>>)[named] ?? named;
  const phase = 0;

  if (state === 'flat') {
    // pancake: a smear of metal, glass, rubber and people
    pen.rect(2, 13, 28, 2, c.body).hline(2, 13, 28, c.light).hline(3, 15, 26, c.dark);
    pen.hline(6, 12, 14, c.dark).px(9, 12, P.glassLight).px(15, 12, P.glassLight);
    pen.rect(1, 14, 3, 2, P.ink).rect(27, 14, 3, 2, P.ink); // squashed tyres
    pen.px(12, 14, P.bloodLight).px(18, 14, P.blood).hline(0, 15, 3, P.blood).hline(29, 15, 3, P.blood);
    pen.outline(P.ink);
    pen.px(8, 13, P.blood).px(20, 13, P.bloodLight).px(14, 15, P.blood);
    return;
  }
  if (state === 'crumpled') {
    // squeezed into a fist-sized ball of scrap, dripping
    pen.ellipse(16, 10, 6, 4.5, c.body);
    pen.line(11, 8, 15, 12, c.dark).line(17, 7, 20, 11, c.dark).px(13, 7, c.light).px(19, 13, c.light);
    pen.px(15, 9, P.glassLight).px(12, 12, P.ink).rect(20, 8, 2, 2, P.ink);
    pen.outline(P.ink);
    pen.px(14, 14, P.blood).px(15, 15, P.bloodLight).px(18, 14, P.blood).px(10, 11, P.blood);
    return;
  }

  // ---- intact
  if (model === 'pickup') {
    pen.rect(3, 9, 26, 4, c.body); // body
    pen.rect(17, 5, 9, 4, c.body); // cab at the front
    pen.rect(18, 6, 7, 2, P.glassLight);
    heads(pen, 20, 23, 6, 3, 3);
    pen.rect(4, 7, 12, 2, c.dark); // bed rim
    pen.hline(3, 9, 26, c.light);
  } else if (model === 'compact') {
    pen.rect(6, 9, 20, 4, c.body);
    pen.rect(9, 5, 13, 4, c.body);
    pen.rect(10, 6, 5, 2, P.glassLight).rect(16, 6, 5, 2, P.glassLight);
    heads(pen, 12, 18, 6, 6, 5);
    pen.hline(6, 9, 20, c.light);
  } else {
    pen.rect(3, 9, 26, 4, c.body);
    pen.rect(8, 5, 15, 4, c.body);
    pen.rect(9, 6, 6, 2, P.glassLight).rect(16, 6, 6, 2, P.glassLight);
    heads(pen, 11, 19, 6, 4, model === 'taxi' ? 7 : 9);
    pen.hline(3, 9, 26, c.light);
    if (model === 'taxi') {
      pen.rect(13, 3, 5, 2, P.white).px(14, 3, P.ink).px(16, 3, P.ink); // roof sign
      for (let x = 4; x < 28; x += 2) pen.px(x, 11, P.ink); // checker stripe
    }
  }
  const front = model === 'compact' ? 25 : 28;
  const back = model === 'compact' ? 6 : 3;
  pen.px(front, 10, P.yellow).px(back, 10, P.bloodLight); // headlight / tail light
  pen.hline(back, 12, front - back + 1, c.dark);
  wheel(pen, back + 5, 13, phase);
  wheel(pen, front - 5, 13, phase);
  pen.outline(P.ink);
}

/** Bus frame is 72x24, faces RIGHT, wheels touch y=23. PACKED with people. */
export function drawBus(pen: Pen, frame: string) {
  const mask = Number(/m(\d+)/.exec(frame)![1]);
  drawBusIntact(pen, 0);
  // flattened parts: wipe that slice of the bus and leave a blood-soaked pancake
  const c = VEHICLE_COLORS.bus;
  for (let i = 0; i < BUS_PARTS; i++) {
    if (!(mask & (1 << i))) continue;
    const x0 = i * BUS_PART_W;
    const x1 = Math.min(70, x0 + BUS_PART_W);
    const a = Math.max(2, x0);
    pen.clear(x0, 0, BUS_PART_W, 24);
    pen.rect(a, 20, x1 - a, 3, c.body).hline(a, 20, x1 - a, P.bloodLight).hline(a, 22, x1 - a, c.dark);
    for (let x = a + 2; x < x1 - 1; x += 5) pen.px(x, 21, P.glassLight).px(x + 2, 21, P.skinLight);
    pen.rect(a + 6, 22, 4, 2, P.ink);
  }
  pen.outline(P.ink);
  if (mask) for (let i = 0; i < BUS_PARTS; i++) if (mask & (1 << i)) for (let x = i * BUS_PART_W + 1; x < i * BUS_PART_W + BUS_PART_W - 1; x += 3) pen.px(x, 23, P.blood);
}

function drawBusIntact(pen: Pen, phase: number) {
  const c = VEHICLE_COLORS.bus;
  pen.rect(3, 4, 66, 17, c.body);
  pen.hline(3, 4, 66, c.light);
  pen.rect(3, 15, 66, 2, P.bloodLight); // livery stripe
  pen.rect(3, 19, 66, 2, c.dark);
  // windows packed with heads, standing room only
  for (let x = 6; x < 60; x += 7) {
    pen.rect(x, 7, 6, 6, P.glassLight);
    heads(pen, x, x + 5, 8, 1, x);
    heads(pen, x + 1, x + 4, 10, 2, x * 3);
  }
  pen.rect(61, 6, 6, 9, P.glassLight).px(64, 9, P.skinMid).px(64, 8, P.ink); // windscreen + driver
  pen.rect(50, 13, 5, 6, P.slate); // door
  pen.px(68, 17, P.yellow).px(3, 17, P.bloodLight);
  pen.rect(57, 1, 9, 3, P.ink).hline(58, 2, 7, P.yellow); // route sign
  wheel(pen, 12, 21, phase);
  wheel(pen, 19, 21, phase);
  wheel(pen, 57, 21, phase);
}

/**
 * The bus crumpled in a fist (between the intact bus and the wrung-out one): 44x22,
 * squashed lengthwise, roof caved in the middle, windows popped, still full of people.
 */
export function drawBusBent(pen: Pen) {
  const c = VEHICLE_COLORS.bus;
  const r = seeded(77);
  const W = 44;
  // roof line: caved in towards the middle where the fingers dig in, jagged everywhere
  const top = (x: number) => 3 + Math.round(Math.max(0, 6 - Math.abs(x - 22) * 0.45)) + (r() < 0.3 ? 1 : 0);
  const bottom = (x: number) => 18 - (x > 16 && x < 28 ? 2 : 0) - (r() < 0.25 ? 1 : 0);
  for (let x = 2; x < W - 2; x++) {
    const t = top(x);
    const b = bottom(x);
    pen.vline(x, t, b - t + 1, c.body);
    pen.px(x, t, c.light);
    pen.px(x, b - 3, P.bloodLight).px(x, b - 2, P.bloodLight); // livery stripe, kinked
    pen.px(x, b, c.dark);
  }
  // windows: squashed, some shattered, packed with panicking heads
  for (let x = 5; x < W - 6; x += 6) {
    const t = top(x + 2) + 2;
    const broken = r() < 0.4;
    pen.rect(x, t, 4, 4, broken ? P.ink : P.glassLight);
    heads(pen, x, x + 3, t + 1, 1, x * 7);
    if (broken) pen.px(x + 1, t + 3, P.blood).px(x + 2, t + 4, P.blood);
  }
  // crumple creases
  pen.line(20, 6, 23, 16, c.dark).line(25, 6, 22, 16, c.dark);
  // wheels: one bent off, one dangling
  wheel(pen, 8, 19, 0);
  wheel(pen, 36, 20, 1);
  pen.outline(P.ink);
  // blood dribbling from the cracks
  for (const x of [11, 21, 22, 30]) pen.vline(x, 19, 2 + Math.floor(r() * 2), P.blood);
}
