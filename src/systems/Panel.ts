import type * as Phaser from 'phaser';

/**
 * UI containers from `ui/panels.png` (texture `panels`): two frame styles, `high` (hazard stripes, for the flashy panels)
 * and `default` (plain metal), each eight tiles plus a fill tile, drawn at half size like the buttons (1:1 on the canvas).
 * Per style row (40 px): tl 88x20, t 16x20, tr 88x20 / bl, b, br below them; l 20x16, r 20x16 and the fill c 16x16 on
 * the right. Edges and fill repeat; corners narrower than the panel's half are cut down from the outside in.
 */
export type PanelKind = 'high' | 'default';

const CW = 88;
const CH = 20;
const E = 16;
const SIDE = 20;
const SCALE = 0.5;
/** The frame's thickness in game px: keep panel content this far in. */
export const PANEL_INSET = 7;

const TILES: Record<string, [number, number, number, number]> = {
  tl: [0, 0, CW, CH],
  t: [88, 0, E, CH],
  tr: [104, 0, CW, CH],
  bl: [0, 20, CW, CH],
  b: [88, 20, E, CH],
  br: [104, 20, CW, CH],
  l: [192, 0, SIDE, E],
  r: [212, 0, SIDE, E],
  c: [192, 20, E, E],
};

function frames(scene: Phaser.Scene, kind: PanelKind) {
  const tex = scene.textures.get('panels');
  const oy = kind === 'high' ? 0 : 40;
  for (const [k, [x, y, w, h]] of Object.entries(TILES)) if (!tex.has(`${kind}_${k}`)) tex.add(`${kind}_${k}`, 0, x, y + oy, w, h);
}

/** A framed panel at (x, y), w x h game px (whole numbers), as one container. */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, kind: PanelKind = 'default', depth = 0) {
  frames(scene, kind);
  const f = (k: string) => `${kind}_${k}`;
  // in source pixels (the container is drawn at half size)
  const sw = Math.round(w / SCALE);
  const sh = Math.round(h / SCALE);
  const cw = Math.min(CW, Math.floor(sw / 2));
  const ch = Math.min(CH, Math.floor(sh / 2));
  const c = scene.add.container(Math.round(x), Math.round(y)).setScale(SCALE).setDepth(depth);
  const tile = (k: string, tx: number, ty: number, tw: number, th: number) => {
    if (tw > 0 && th > 0) c.add(scene.add.tileSprite(tx, ty, tw, th, 'panels', f(k)).setOrigin(0));
  };
  // fill, sides, top and bottom edges, then the corners over them
  tile('c', SIDE, ch, sw - 2 * SIDE, sh - 2 * ch);
  tile('l', 0, ch, SIDE, sh - 2 * ch);
  tile('r', sw - SIDE, ch, SIDE, sh - 2 * ch);
  tile('t', cw, 0, sw - 2 * cw, CH);
  tile('b', cw, sh - CH, sw - 2 * cw, CH);
  const corner = (k: string, right: boolean, bottom: boolean) => {
    const img = scene.add.image(right ? sw - CW : 0, bottom ? sh - CH : 0, 'panels', f(k)).setOrigin(0);
    img.setCrop(right ? CW - cw : 0, bottom ? CH - ch : 0, cw, ch);
    c.add(img);
  };
  corner('tl', false, false);
  corner('tr', true, false);
  corner('bl', false, true);
  corner('br', true, true);
  return c;
}
