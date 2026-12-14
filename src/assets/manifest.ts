import { Palette as P } from '../config/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import type { AnimAsset, SheetAsset } from './types';
import { MONSTER_FRAMES, drawMonster } from './art/monster';
import { CIVILIAN_FRAMES, CIVILIAN_VARIANTS, drawCivilian } from './art/civilian';
import { TILE_FRAMES, drawTile } from './art/tiles';
import { PARTICLE_FRAMES, drawParticle } from './art/particles';
import { DEBRIS_FRAMES, UI_FRAMES, drawDebris, drawSky, drawSkyline, drawStreet } from './art/environment';
import { FONT_CELL_H, FONT_CELL_W, FONT_CHARS, drawFontSheet } from './art/font';

/**
 * EVERY texture in the game is declared here.
 *
 * To replace placeholder art with a real spritesheet:
 *   1. Export from Aseprite as a grid (fixed frame size, no trimming), with
 *      frames in the SAME order as `frames` below.
 *   2. Put the PNG in /public/sprites/ and set `url: 'sprites/<name>.png'`.
 * The procedural `draw` function is then ignored. Animations and game code
 * reference frames by name, so nothing else needs to change.
 */
export const SHEETS: SheetAsset[] = [
  {
    key: 'monster',
    frameWidth: 48,
    frameHeight: 48,
    frames: MONSTER_FRAMES,
    columns: 8,
    draw: (pen, f) => drawMonster(pen, f),
  },
  ...CIVILIAN_VARIANTS.map(
    (v, i): SheetAsset => ({
      key: `civ${i}`,
      frameWidth: 8,
      frameHeight: 12,
      frames: CIVILIAN_FRAMES,
      draw: (pen, f) => drawCivilian(pen, f, v),
    }),
  ),
  {
    key: 'tiles',
    frameWidth: 8,
    frameHeight: 8,
    frames: TILE_FRAMES,
    columns: 15,
    draw: (pen, f, i) => drawTile(pen, f, i),
  },
  {
    key: 'particles',
    frameWidth: 8,
    frameHeight: 8,
    frames: PARTICLE_FRAMES,
    columns: 16,
    draw: (pen, f) => drawParticle(pen, f),
  },
  {
    key: 'debris',
    frameWidth: 16,
    frameHeight: 16,
    frames: DEBRIS_FRAMES,
    draw: (pen, f) => drawDebris(pen, f),
  },
  { key: 'sky', frameWidth: GAME_WIDTH, frameHeight: GAME_HEIGHT, frames: ['main'], draw: (pen) => drawSky(pen) },
  { key: 'skylineFar', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawSkyline(pen, false) },
  { key: 'skylineNear', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawSkyline(pen, true) },
  { key: 'street', frameWidth: 32, frameHeight: 20, frames: ['main'], draw: (pen) => drawStreet(pen) },
  {
    key: 'ui',
    frameWidth: 72,
    frameHeight: 8,
    frames: UI_FRAMES,
    columns: 1,
    draw: (pen, f) => {
      if (f === 'hpFrame') {
        pen.rect(0, 0, 72, 8, P.ink).rect(1, 1, 70, 6, P.white).rect(2, 2, 68, 4, P.night);
      } else {
        const [c, hi] = f === 'hpFill' ? [P.monster, P.monsterLight] : [P.blood, P.bloodLight];
        pen.rect(0, 0, 68, 4, c).hline(0, 0, 68, hi);
      }
    },
  },
  {
    key: 'font',
    frameWidth: FONT_CELL_W,
    frameHeight: FONT_CELL_H,
    frames: FONT_CHARS.split(''),
    columns: FONT_CHARS.length,
    draw: (pen, f) => drawFontSheet(pen, f),
  },
];

const civAnims = (i: number): AnimAsset[] => [
  { key: `civ${i}_walk`, sheet: `civ${i}`, frames: ['walk0', 'walk1'], frameRate: 5, repeat: -1 },
  { key: `civ${i}_panic`, sheet: `civ${i}`, frames: ['panic0', 'panic1'], frameRate: 12, repeat: -1 },
  { key: `civ${i}_held`, sheet: `civ${i}`, frames: ['held0', 'held1'], frameRate: 14, repeat: -1 },
  { key: `civ${i}_fall`, sheet: `civ${i}`, frames: ['fall', 'held0'], frameRate: 10, repeat: -1 },
];

export const ANIMS: AnimAsset[] = [
  { key: 'monster_idle', sheet: 'monster', frames: ['idle0', 'idle1'], frameRate: 3, repeat: -1 },
  { key: 'monster_walk', sheet: 'monster', frames: ['walk0', 'walk1', 'walk2', 'walk3'], frameRate: 8, repeat: -1 },
  { key: 'monster_jump', sheet: 'monster', frames: ['jump'], frameRate: 1, repeat: 0 },
  { key: 'monster_fall', sheet: 'monster', frames: ['fall'], frameRate: 1, repeat: 0 },
  { key: 'monster_punch', sheet: 'monster', frames: ['punch0', 'punch1', 'punch1', 'punch2'], frameRate: 20, repeat: 0 },
  { key: 'monster_climb', sheet: 'monster', frames: ['climb0', 'climb1'], frameRate: 6, repeat: -1 },
  { key: 'monster_reach', sheet: 'monster', frames: ['reach'], frameRate: 1, repeat: 0 },
  { key: 'monster_hold', sheet: 'monster', frames: ['hold'], frameRate: 1, repeat: 0 },
  { key: 'monster_eat', sheet: 'monster', frames: ['eat0', 'eat0', 'eat1', 'eat0', 'eat1', 'eat1'], frameRate: 12, repeat: 0 },
  { key: 'monster_hurt', sheet: 'monster', frames: ['hurt'], frameRate: 1, repeat: 0 },
  { key: 'monster_land', sheet: 'monster', frames: ['land'], frameRate: 1, repeat: 0 },
  ...CIVILIAN_VARIANTS.flatMap((_, i) => civAnims(i)),
];
