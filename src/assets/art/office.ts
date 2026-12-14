import { Palette as P } from '../../config/palette';
import type { Pen } from '../Pen';
import { drawText } from './font';

/**
 * Lunch Break (the cutaway office tower), 24x16 cells: one office room per cell.
 * `room*` is the back of a room (walls, ceiling, floor slab), `desk*` the furniture in
 * front that the tinies duck behind (transparent above the desk). `fat*` is the fat guy
 * (worth two), `tongue*` the reticle, `tongueBody`/`tongueTip` the tongue when it shoots
 * out (the body is the same in every column, so it can be stretched), `jawTop`/`jawBot`
 * the teeth that chomp down over a room, `cursor` the corner brackets round the target room.
 */
export const OFFICE_FRAMES = [
  'room0', 'room1', 'room2', 'room3',
  'desk0', 'desk1', 'desk2',
  'fat0', 'fat1', 'fatDuck',
  'tongue0', 'tongue1',
  'tongueBody', 'tongueTip',
  'jawTop', 'jawBot',
  'cursor',
] as const;

/** Desk top row: everything below it (to the floor) is hidden behind the desk. */
export const DESK_TOP = 9;
/** Floor surface row inside a room. */
export const ROOM_FLOOR = 14;

function room(pen: Pen, v: number) {
  // walls, ceiling with a strip light, skirting, floor slab, side walls
  // dark walls, so the office workers stand out against them
  pen.rect(0, 0, 24, 16, v % 2 ? P.night : P.slate);
  pen.rect(0, 0, 24, 6, v % 2 ? P.slate : P.navy);
  pen.hline(0, 0, 24, P.ink).hline(8, 1, 8, P.white).hline(9, 2, 6, P.yellow);
  pen.hline(0, 13, 24, P.night);
  pen.rect(0, 14, 24, 2, P.concrete).hline(0, 15, 24, P.concreteDark);
  pen.vline(0, 0, 14, P.concreteDark).vline(23, 0, 14, P.concreteDark);
  switch (v) {
    case 0: // window at the back, wall clock
      pen.rect(3, 4, 8, 6, P.glassDark).rect(4, 5, 6, 4, P.glass).px(5, 5, P.glassLight).px(6, 5, P.glassLight).px(5, 6, P.glassLight);
      pen.hline(3, 4, 8, P.ink).hline(3, 9, 8, P.ink).vline(7, 4, 6, P.ink);
      pen.rect(17, 4, 3, 3, P.white).px(18, 5, P.ink).px(19, 5, P.ink);
      break;
    case 1: // whiteboard with scribbles, water cooler
      pen.rect(2, 4, 10, 6, P.white).hline(3, 5, 5, P.glass).hline(4, 7, 6, P.bloodLight).px(9, 5, P.monster);
      pen.hline(2, 10, 10, P.gray);
      pen.rect(18, 4, 3, 4, P.glassLight).px(18, 4, P.white).rect(17, 8, 5, 5, P.white).px(19, 9, P.glass);
      break;
    case 2: // filing cabinet, motivational poster, potted plant
      pen.rect(2, 5, 5, 8, P.gray).hline(2, 7, 5, P.steel).hline(2, 10, 5, P.steel).px(4, 6, P.white).px(4, 9, P.white).px(4, 12, P.white);
      pen.rect(10, 3, 5, 6, P.yellow).rect(11, 4, 3, 2, P.orange).hline(11, 7, 3, P.ink);
      pen.rect(18, 10, 3, 3, P.brick).px(18, 7, P.monster).px(19, 6, P.monsterLight).px(20, 8, P.monster).px(19, 8, P.monster).px(19, 9, P.monster).px(17, 8, P.monsterLight);
      break;
    case 3: // bookshelf, framed picture
      pen.rect(2, 3, 7, 10, P.skinDark).hline(2, 6, 7, P.brickDark).hline(2, 9, 7, P.brickDark);
      for (let i = 0; i < 6; i++) {
        pen.vline(3 + i, 4, 2, [P.bloodLight, P.glass, P.yellow, P.monster, P.white, P.purple][i]);
        if (i % 2 === 0) pen.vline(3 + i, 7, 2, [P.navy, P.orange, P.pink][i / 2]);
      }
      pen.rect(14, 4, 6, 5, P.sand).rect(15, 5, 4, 3, P.glass).px(16, 7, P.monster).px(17, 6, P.monster).px(18, 5, P.white);
      break;
  }
}

function desk(pen: Pen, v: number) {
  const t = DESK_TOP;
  if (v === 2) {
    // cubicle partition with a memo pinned on it
    pen.rect(1, t - 1, 22, ROOM_FLOOR - t + 1, P.gray).hline(1, t - 1, 22, P.silver).vline(12, t, ROOM_FLOOR - t, P.steel);
    pen.rect(4, t + 1, 3, 3, P.white).px(5, t + 1, P.bloodLight);
    pen.rect(16, t - 3, 4, 2, P.night).px(17, t - 3, P.glassLight); // a phone on top
    return;
  }
  // wooden desk, legs, and a computer (left or right)
  pen.rect(1, t, 22, 2, P.brick).hline(1, t, 22, P.brickLight);
  pen.rect(2, t + 2, 20, ROOM_FLOOR - t - 2, P.brickDark).vline(12, t + 2, ROOM_FLOOR - t - 2, P.ink);
  const mx = v === 0 ? 15 : 3;
  pen.rect(mx, t - 5, 6, 4, P.night).rect(mx + 1, t - 4, 4, 2, P.glass).px(mx + 1, t - 4, P.glassLight);
  pen.hline(mx + 2, t - 1, 2, P.steel);
  if (v === 1) pen.rect(19, t - 2, 2, 2, P.white).px(21, t - 1, P.white); // coffee mug
  else pen.rect(4, t - 1, 4, 1, P.white).px(5, t - 2, P.white); // paperwork
}

/** The fat guy: big belly, little tie, arms flung up (frame 0/1), or crouching to hide. */
function fat(pen: Pen, frame: 'fat0' | 'fat1' | 'fatDuck') {
  const cx = 12;
  const duck = frame === 'fatDuck';
  const y = duck ? 6 : 0;
  // head
  pen.rect(cx - 2, 2 + y, 4, 1, P.skinDark).rect(cx - 2, 3 + y, 4, 3, P.skinLight).px(cx - 1, 4 + y, P.ink).px(cx + 1, 4 + y, P.ink);
  // belly in a white shirt, red tie
  pen.ellipse(cx, 9.5 + y, 4, 3.5, P.white).vline(cx, 6 + y, 4, P.bloodLight);
  if (!duck) {
    pen.rect(cx - 3, 13, 2, 2, P.navy).rect(cx + 1, 13, 2, 2, P.navy);
    const up = frame === 'fat0' ? 0 : 1;
    pen.line(cx - 4, 7, cx - 6, 3 + up, P.white).px(cx - 6, 2 + up, P.skinLight);
    pen.line(cx + 4, 7, cx + 6, 4 - up, P.white).px(cx + 6, 3 - up, P.skinLight);
  }
  pen.outline(P.ink);
}

function tongue(pen: Pen, frame: 'tongue0' | 'tongue1') {
  // a big wet tongue tip hanging in the room, licking side to side
  const o = frame === 'tongue1' ? 1 : 0;
  pen.rect(8, 0, 8, 9, P.pink);
  pen.ellipse(12 + o, 9, 4, 3.2, P.pink);
  pen.vline(12 + o, 3, 8, P.bloodLight).vline(11 + o, 9, 2, P.bloodLight);
  pen.px(9 + o, 4, P.white).px(9 + o, 5, P.white).px(10 + o, 9, P.white);
  pen.hline(9, 0, 6, P.bloodLight);
  pen.px(15 - o, 12, P.glassLight); // a drip of drool
  pen.outline(P.ink);
}

function jaw(pen: Pen, top: boolean) {
  // gums, and a row of big square teeth (fangs at the corners)
  const gum = top ? 0 : 11;
  pen.rect(0, gum, 24, 5, P.bloodLight).hline(0, top ? gum : gum + 4, 24, P.blood);
  for (let i = 0; i < 6; i++) {
    const x = 1 + i * 4;
    const fang = i === 0 || i === 5;
    const h = fang ? 6 : 4;
    if (top) pen.rect(x, 5, 3, h, P.white).vline(x + 2, 5, h, P.silver);
    else pen.rect(x, 11 - h, 3, h, P.white).vline(x + 2, 11 - h, h, P.silver);
  }
  pen.outline(P.ink);
}

export function drawOffice(pen: Pen, frame: string) {
  if (frame.startsWith('room')) return room(pen, Number(frame.slice(4)));
  if (frame.startsWith('desk')) return desk(pen, Number(frame.slice(4)));
  if (frame === 'fat0' || frame === 'fat1' || frame === 'fatDuck') return fat(pen, frame);
  if (frame === 'tongue0' || frame === 'tongue1') return tongue(pen, frame);
  if (frame === 'tongueBody') {
    // identical in every column so it can be stretched along its length
    pen.hline(0, 5, 24, P.ink).rect(0, 6, 24, 4, P.pink).hline(0, 7, 24, P.bloodLight).hline(0, 6, 24, P.white).hline(0, 10, 24, P.ink);
    return;
  }
  if (frame === 'tongueTip') {
    pen.ellipse(3, 8, 3.5, 2.5, P.pink).px(2, 7, P.white).px(3, 8, P.bloodLight);
    pen.outline(P.ink);
    return;
  }
  if (frame === 'jawTop') return jaw(pen, true);
  if (frame === 'jawBot') return jaw(pen, false);
  if (frame === 'cursor') {
    // yellow corner brackets
    for (const [x, y, dx, dy] of [[0, 0, 1, 1], [23, 0, -1, 1], [0, 15, 1, -1], [23, 15, -1, -1]] as const) {
      pen.px(x, y, P.yellow).px(x + dx, y, P.yellow).px(x + 2 * dx, y, P.yellow).px(x + 3 * dx, y, P.yellow);
      pen.px(x, y + dy, P.yellow).px(x, y + 2 * dy, P.yellow).px(x, y + 3 * dy, P.yellow);
    }
  }
}

/**
 * The neon sign on the Happy Food Corp. tower roof, 72x16: a dark board on two struts,
 * pink neon letters. `on` / `food` (FOOD flashes yellow) alternate; `dim` is a flicker.
 */
export const CORP_SIGN_FRAMES = ['on', 'food', 'dim'] as const;

export function drawCorpSign(pen: Pen, frame: string) {
  const text = 'HAPPY FOOD CORP.';
  const x = 4;
  pen.vline(12, 10, 6, P.steel).vline(59, 10, 6, P.steel).hline(10, 13, 52, P.steel);
  pen.rect(1, 1, 70, 9, P.night).hline(1, 1, 70, P.purple).hline(1, 9, 70, P.slate);
  if (frame === 'dim') {
    drawText(pen, x, 3, text, P.purple);
    drawText(pen, x, 3, 'HAPPY', P.pink);
    drawText(pen, x + 4 * 11, 3, 'CORP.', P.pink);
  } else {
    // a soft glow under the tubes, then the tubes
    drawText(pen, x + 1, 4, text, P.purple);
    drawText(pen, x, 3, text, P.pink);
    if (frame === 'food') drawText(pen, x + 4 * 6, 3, 'FOOD', P.yellow);
    pen.px(x + 1, 3, P.white).px(x + 4 * 11 + 1, 3, P.white);
  }
  pen.outline(P.ink);
}
