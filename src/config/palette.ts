/**
 * The game's 32-colour palette. ALL art (procedural or Aseprite) and all
 * runtime colours (tints, HUD, particles) must come from this list.
 * If you change a colour here, procedural placeholder art updates automatically.
 */
export const Palette = {
  ink: 0x0d0b14, // outlines, deepest shadow
  night: 0x1f1a33,
  slate: 0x34304f, // asphalt, dark interiors
  steel: 0x545472,
  gray: 0x7f819c,
  silver: 0xb4b8cf,
  white: 0xf4f1e6,
  sand: 0xe2cfa0,

  skinLight: 0xf3c7a1,
  skinMid: 0xc98757,
  skinDark: 0x7e4a30,
  brickDark: 0x5a2430,
  brick: 0x933a35,
  brickLight: 0xc9644a,
  concreteDark: 0x6e625e,
  concrete: 0xa1948a,

  glassDark: 0x26507a,
  glass: 0x4a9ad6,
  glassLight: 0xa9e2f4,
  bloodDark: 0x640a1a,
  blood: 0xb3141f,
  bloodLight: 0xee3d3d,
  monsterDark: 0x1e4a3c,
  monster: 0x2f8a5c,

  monsterLight: 0x7fcf6a,
  orange: 0xe8892c,
  yellow: 0xf8d940,
  pink: 0xec6f9c,
  purple: 0x6a3a8a,
  dusk: 0x9a5a8a,
  peach: 0xf09a6c,
  navy: 0x1c2a5a,
} as const;

export type PaletteName = keyof typeof Palette;

export const PALETTE_LIST: readonly number[] = Object.values(Palette);

if (PALETTE_LIST.length !== 32) {
  throw new Error(`Palette must have exactly 32 colours, has ${PALETTE_LIST.length}`);
}

/** '#rrggbb' string for canvas / CSS use. */
export function hex(color: number): string {
  return '#' + color.toString(16).padStart(6, '0');
}
