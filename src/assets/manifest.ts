import { BIGHEAD_FRAMES, BIGHEAD_SIZE, drawBigHead } from './art/quirks';
import { Palette as P } from '../config/palette';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/game';
import type { AnimAsset, SheetAsset } from './types';
import { MONSTER_FRAMES, drawMonster } from './art/monster';
import { ARMY, ARMY_FRAMES, ARMY_VARIANT, CIVILIAN_FRAMES, CIVILIAN_VARIANTS, COP, COP_VARIANT, SWAT, SWAT_VARIANT, drawCivilian } from './art/civilian';
import { BLOCKER_FRAMES, BLOCKER_H, BLOCKER_W, drawBlocker } from './art/blocker';
import { DRIVEIN_FRAMES, DRIVEIN_H, DRIVEIN_W, drawDriveIn } from './art/drivein';
import { AMMO_FRAMES, APC_FRAMES, BUNKER_FRAMES, BUNKER_H, BUNKER_W, TANK_FRAMES, TANK_H, TANK_W, drawAmmo, drawApc, drawBunker, drawTank } from './art/army';
import { POLICE_FRAMES, RIOT_FRAMES, WANTED_FRAMES, drawPoliceCar, drawRiotVan, drawWanted } from './art/police';
import { TILE_FRAMES, drawTile } from './art/tiles';
import { PARTICLE_FRAMES, drawParticle } from './art/particles';
import { DEBRIS_FRAMES, STREET_DAMAGE_FRAMES, UI_FRAMES, drawDebris, drawSky, drawClouds, drawSkyline, drawHills, drawStreet, drawStreetDamage, drawGrass, drawGravel } from './art/environment';
import { FONT_CELL_H, FONT_CELL_W, FONT_CHARS, drawFontSheet } from './art/font';
import { FIST_FRAMES, FIST_TONES, SKYBAR_FRAMES, drawFist, drawSkybar, type FistTone } from './art/skybar';
import { RUBBLE_FRAMES, RUBBLE_PARTS, drawRubble } from './art/rubble';
import { KEY_FRAMES, drawKey } from './art/keys';
import { BURST_FRAMES, BURST_H, BURST_W, drawBurst } from './art/burst';
import { LAB_FRAMES, drawLab } from './art/lab';
import { GARAGE_FRAMES, drawGarage } from './art/garage';
import { APARTMENT_FRAMES, ROOM, drawApartment, drawRoomFrame } from './art/apartment';
import { EL_BREAK_CELL, EL_BREAK_FRAMES, EL_BREAK_RECTS, EL_STATION_RECTS, EL_MAW_FRAMES, EL_POV, EL_CRUSHED_FRAMES, EL_SCRAP_FRAMES, EL_SIDE, EL_SIDE_FRAMES, EL_SIDE_RECTS, EL_STATION_CELL, EL_STATION_FRAMES, drawElBreak, drawElCrushed, drawElMaw, drawElScrap, drawElPov, drawElSide, drawElStation } from './art/eltrain';
import { CORP_SIGN_FRAMES, OFFICE_FRAMES, drawCorpSign, drawOffice } from './art/office';
import { PROMPT_FRAMES, SUBWAY_FRAMES, drawPrompt, drawSubway } from './art/props';
import { BUS_FRAMES, CAR_FRAMES, drawBus, drawBusBent, drawCar } from './art/vehicles';
import { HOSPITAL_FRAMES, HOSPITAL_H, HOSPITAL_W, drawHospital } from './art/hospital';
import { STADIUM_FRAMES, STADIUM_H, STADIUM_W, drawStadium } from './art/stadium';
import { CHEMPLANT_FRAMES, CHEMPLANT_H, CHEMPLANT_W, drawChemplant } from './art/chemplant';
import { drawStands, drawStomach, STANDS, STANDS_FRAMES, STOMACH } from './art/stomach';
import { CENTERPIECE_FRAMES, CENTERPIECE_H, CENTERPIECE_W, drawCenterpiece } from './art/centerpiece';
import { CLUTTER_FRAMES, HOTDOG_FRAMES, ICECREAM_FRAMES, drawClutter, drawHotdog, drawIcecream } from './art/clutter';
import { CAST_FRAMES, CAST_SIZE, drawCast } from './art/cast';
import type { Pen } from './Pen';

const frames = (n: number) => Array.from({ length: n }, (_, i) => `f${i}`);
const EIGHT = ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'] as const;
/** Play forward, hold the last frame, then back (for idles whose first & last frames differ). */
const pingPong = (n: number, hold = 2) => {
  const f = frames(n);
  return [...f, ...Array(hold).fill(f[n - 1]), ...f.slice(1, -1).reverse(), ...Array(hold).fill(f[0])];
};

/** Fallback painter for loaded character sheets: a plain silhouette if the PNG is missing. */
function silhouette(pen: Pen) {
  pen.ellipse(64, 20, 9, 11, P.skinMid).rect(52, 32, 24, 44, P.skinMid).rect(54, 76, 8, 50, P.skinMid).rect(66, 76, 8, 50, P.skinMid);
  pen.outline(P.ink);
}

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
      // all the people in one sheet (`people/civs.png`): a row each, civ0 … civ6
      url: 'sprites/people/civs.png',
      startFrame: i * CIVILIAN_FRAMES.length,
      frameWidth: 8,
      frameHeight: 12,
      frames: CIVILIAN_FRAMES,
      draw: (pen, f) => drawCivilian(pen, f, v),
    }),
  ),
  // police officers (a civilian sheet of their own)
  { key: `civ${COP_VARIANT}`, url: 'sprites/people/civs.png', startFrame: COP_VARIANT * CIVILIAN_FRAMES.length, frameWidth: 8, frameHeight: 12, frames: CIVILIAN_FRAMES, draw: (pen, f) => drawCivilian(pen, f, COP) },
  { key: 'police', url: 'sprites/vehicles/police.png', frameWidth: 32, frameHeight: 16, frames: [...POLICE_FRAMES], draw: (pen, f) => drawPoliceCar(pen, f) },
  // the tinies' framed faces in cutscenes (placeholders; `public/sprites/cast/cast.png` replaces them with `url`)
  { key: 'cast', frameWidth: CAST_SIZE, frameHeight: CAST_SIZE, frames: [...CAST_FRAMES], draw: (pen, f) => drawCast(pen, f) },
  { key: 'bighead', url: 'sprites/effects/bighead.png', frameWidth: BIGHEAD_SIZE, frameHeight: BIGHEAD_SIZE, frames: [...BIGHEAD_FRAMES], draw: (pen, f) => drawBigHead(pen, f) },
  { key: `civ${SWAT_VARIANT}`, url: 'sprites/people/civs.png', startFrame: SWAT_VARIANT * CIVILIAN_FRAMES.length, frameWidth: 8, frameHeight: 12, frames: CIVILIAN_FRAMES, draw: (pen, f) => drawCivilian(pen, f, SWAT) },
  // the army (placeholders): soldiers (a sheet of their own: the civilian frames plus the rocket launcher), tanks, fortifications, ammo
  { key: `civ${ARMY_VARIANT}`, url: 'sprites/people/soldiers.png', frameWidth: 8, frameHeight: 12, frames: ARMY_FRAMES, draw: (pen, f) => drawCivilian(pen, f, ARMY) },
  { key: 'tank', url: 'sprites/vehicles/tank.png', facesLeft: true, frameWidth: TANK_W, frameHeight: TANK_H, frames: [...TANK_FRAMES], draw: (pen, f) => drawTank(pen, f) },
  { key: 'bunker', url: 'sprites/props/bunker.png', frameWidth: BUNKER_W, frameHeight: BUNKER_H, frames: [...BUNKER_FRAMES], draw: (pen, f) => drawBunker(pen, f) },
  { key: 'ammo', url: 'sprites/effects/ammo.png', frameWidth: 8, frameHeight: 8, frames: [...AMMO_FRAMES], draw: (pen, f) => drawAmmo(pen, f) },
  { key: 'riot', url: 'sprites/vehicles/riot.png', frameWidth: 40, frameHeight: 24, frames: [...RIOT_FRAMES], draw: (pen, f) => drawRiotVan(pen, f) },
  { key: 'wanted', url: 'sprites/ui/wanted.png', frameWidth: 9, frameHeight: 9, frames: [...WANTED_FRAMES], draw: (pen, f) => drawWanted(pen, f) },
  // ---- Maxine: real spritesheets (128x128 frames, facing right, feet at y=126)
  { key: 'maxine_walk', url: 'sprites/maxine/walk.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'maxine_run', url: 'sprites/maxine/run.png', frameWidth: 128, frameHeight: 128, frames: frames(16), draw: silhouette },
  { key: 'maxine_death', url: 'sprites/maxine/death.png', frameWidth: 128, frameHeight: 128, frames: frames(16), draw: silhouette },
  { key: 'maxine_idle', url: 'sprites/maxine/idle.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'maxine_flex', url: 'sprites/maxine/flex.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'maxine_kick', url: 'sprites/maxine/kick.png', frameWidth: 128, frameHeight: 128, frames: frames(16), draw: silhouette },
  { key: 'maxine_punchseq', url: 'sprites/maxine/punch.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'maxine_pickup', url: 'sprites/maxine/pickup.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'maxine_portrait', url: 'sprites/maxine/portrait.png', frameWidth: 128, frameHeight: 128, frames: ['main'], draw: silhouette },
  // ---- Jasiri: real spritesheets (59x117 frames, facing right, feet at y=116)
  { key: 'maxine_jumpseq', url: 'sprites/maxine/jump.png', frameWidth: 128, frameHeight: 128, frames: frames(16), draw: silhouette },
  { key: 'maxine_stompseq', url: 'sprites/maxine/stomp.png', frameWidth: 128, frameHeight: 128, frames: frames(9), draw: silhouette },
  { key: 'maxine_stance', url: 'sprites/maxine/stance.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  // the tear quirk: arms cross over the chest (grip), fists part (the tear, f8), back to the stance
  { key: 'maxine_facepalmseq', url: 'sprites/maxine/facepalm.png', frameWidth: 128, frameHeight: 128, frames: frames(14), draw: silhouette },
  { key: 'maxine_laughseq', url: 'sprites/maxine/laugh.png', frameWidth: 128, frameHeight: 128, frames: frames(13), draw: silhouette },
  { key: 'maxine_tearseq', url: 'sprites/maxine/tear.png', frameWidth: 128, frameHeight: 128, frames: frames(13), draw: silhouette },
  // ---- Ruòqiáng (128x128, facing right, feet at y=124): idle frame, walk (f0 = idle pose), hand to mouth
  { key: 'ruoqiang_idle', url: 'sprites/ruoqiang/idle.png', frameWidth: 128, frameHeight: 128, frames: ['f0'], draw: silhouette },
  { key: 'ruoqiang_jumpseq', url: 'sprites/ruoqiang/jump.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'ruoqiang_pickupseq', url: 'sprites/ruoqiang/pickup.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'ruoqiang_walk', url: 'sprites/ruoqiang/walk.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  { key: 'ruoqiang_mouth', url: 'sprites/ruoqiang/handmouth.png', frameWidth: 128, frameHeight: 128, frames: EIGHT, draw: silhouette },
  // ---- Kabira (75x126, facing right, feet at y=125): one idle frame + an 8-frame walk; every other action borrows them
  { key: 'kabira_idle', url: 'sprites/kabira/idle.png', frameWidth: 75, frameHeight: 126, frames: frames(12), draw: silhouette },
  { key: 'monika_idle', url: 'sprites/monika/idle.png', frameWidth: 96, frameHeight: 152, frames: EIGHT, draw: silhouette },
  { key: 'monika_kick', url: 'sprites/monika/kick.png', frameWidth: 96, frameHeight: 152, frames: EIGHT, draw: silhouette },
  // death.png (preliminary): 16 frames, wider than her 96 (the extra 32 px split evenly), feet on her line
  { key: 'monika_deathseq', url: 'sprites/monika/death.png', frameWidth: 128, frameHeight: 152, frames: frames(16), draw: silhouette },
  { key: 'monika_punchseq', url: 'sprites/monika/punch.png', frameWidth: 96, frameHeight: 152, frames: EIGHT, draw: silhouette },
  { key: 'monika_jumpseq', url: 'sprites/monika/jump.png', frameWidth: 96, frameHeight: 152, frames: EIGHT, draw: silhouette },
  { key: 'monika_walk', url: 'sprites/monika/walk.png', frameWidth: 96, frameHeight: 152, frames: frames(12), draw: silhouette },
  { key: 'monika_pickup', url: 'sprites/monika/pickup.png', frameWidth: 96, frameHeight: 152, frames: frames(12), draw: silhouette },
  { key: 'monika_eat', url: 'sprites/monika/eat.png', frameWidth: 96, frameHeight: 152, frames: frames(11), draw: silhouette },
  // her super: two full turns (wider frames, body centred)
  { key: 'monika_spinseq', url: 'sprites/monika/spin.png', frameWidth: 128, frameHeight: 152, frames: frames(16), draw: silhouette },
  { key: 'kabira_walk', url: 'sprites/kabira/walk.png', frameWidth: 75, frameHeight: 126, frames: frames(12), draw: silhouette },
  { key: 'kabira_stompseq', url: 'sprites/kabira/stomp.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_punch', url: 'sprites/kabira/punch.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_death', url: 'sprites/kabira/death.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_eat', url: 'sprites/kabira/eat.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_jumpseq', url: 'sprites/kabira/jump.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_pickup', url: 'sprites/kabira/pickup.png', frameWidth: 75, frameHeight: 126, frames: EIGHT, draw: silhouette },
  { key: 'kabira_super', url: 'sprites/kabira/super.png', frameWidth: 75, frameHeight: 126, frames: frames(16), draw: silhouette },
  // ---- Fernanda (70x124, facing right, feet at y=122): one idle frame + a 14-frame walk; every other action borrows them
  { key: 'fernanda_idle', url: 'sprites/fernanda/idle.png', frameWidth: 70, frameHeight: 124, frames: ['f0'], draw: silhouette },
  // punch: 96-wide cells, her body centred like the 70-wide sheets (Monster splits the extra width evenly)
  { key: 'fernanda_punchseq', url: 'sprites/fernanda/punch.png', frameWidth: 96, frameHeight: 124, frames: EIGHT, draw: silhouette },
  { key: 'fernanda_deathseq', url: 'sprites/fernanda/death.png', frameWidth: 70, frameHeight: 124, frames: frames(16), draw: silhouette },
  { key: 'fernanda_fidgetseq', url: 'sprites/fernanda/fidget.png', frameWidth: 70, frameHeight: 124, frames: EIGHT, draw: silhouette },
  { key: 'fernanda_pickupseq', url: 'sprites/fernanda/pickup.png', frameWidth: 70, frameHeight: 124, frames: EIGHT, draw: silhouette },
  { key: 'fernanda_jumpseq', url: 'sprites/fernanda/jump.png', frameWidth: 70, frameHeight: 124, frames: EIGHT, draw: silhouette },
  { key: 'fernanda_kick', url: 'sprites/fernanda/kick.png', frameWidth: 70, frameHeight: 124, frames: frames(14), draw: silhouette },
  { key: 'fernanda_eatseq', url: 'sprites/fernanda/eat.png', frameWidth: 70, frameHeight: 124, frames: EIGHT, draw: silhouette },
  { key: 'fernanda_walk', url: 'sprites/fernanda/walk.png', frameWidth: 70, frameHeight: 124, frames: frames(15), draw: silhouette },
  // bubble quirk: f0-3 blown up, f4-7 the full bubble wobbling, f8 the burst
  { key: 'fernanda_bubble', url: 'sprites/fernanda/bubble.png', frameWidth: 48, frameHeight: 48, frames: frames(9), draw: (p) => p.ellipse(24, 24, 20, 20, P.blood) },
  { key: 'jasiri_idle', url: 'sprites/jasiri/idle.png', frameWidth: 64, frameHeight: 117, frames: frames(12), draw: silhouette },
  { key: 'jasiri_taunt', url: 'sprites/jasiri/taunt.png', frameWidth: 64, frameHeight: 117, frames: frames(16), draw: silhouette },
  { key: 'jasiri_walk', url: 'sprites/jasiri/walk.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  { key: 'jasiri_eat', url: 'sprites/jasiri/eat.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  { key: 'jasiri_punchseq', url: 'sprites/jasiri/punch.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  { key: 'jasiri_death', url: 'sprites/jasiri/death.png', frameWidth: 64, frameHeight: 117, frames: frames(16), draw: silhouette },
  { key: 'jasiri_run', url: 'sprites/jasiri/run.png', frameWidth: 64, frameHeight: 117, frames: frames(16), draw: silhouette },
  { key: 'jasiri_facepalm', url: 'sprites/jasiri/facepalm.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  { key: 'jasiri_jumpseq', url: 'sprites/jasiri/jump.png', frameWidth: 64, frameHeight: 117, frames: frames(16), draw: silhouette },
  { key: 'jasiri_stompseq', url: 'sprites/jasiri/stomp.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  { key: 'jasiri_kick', url: 'sprites/jasiri/kick.png', frameWidth: 64, frameHeight: 117, frames: frames(16), draw: silhouette },
  { key: 'jasiri_pickup', url: 'sprites/jasiri/pickup.png', frameWidth: 64, frameHeight: 117, frames: EIGHT, draw: silhouette },
  {
    key: 'vehicles',
    url: 'sprites/vehicles/cars.png',
    frameWidth: 32,
    frameHeight: 16,
    frames: CAR_FRAMES,
    columns: 4,
    draw: (pen, f) => drawCar(pen, f),
  },
  { key: 'rubble', url: 'sprites/buildings/rubble.png', columns: RUBBLE_PARTS.length, frameWidth: 16, frameHeight: 28, frames: RUBBLE_FRAMES, draw: (pen, f, i) => drawRubble(pen, f, i) },
  { key: 'lab', url: 'sprites/props/lab.png', frameWidth: 32, frameHeight: 16, frames: [...LAB_FRAMES], draw: (pen, f) => drawLab(pen, f) },
  { key: 'garage', frameWidth: 20, frameHeight: 20, frames: [...GARAGE_FRAMES], draw: (pen, f) => drawGarage(pen, f) },
  { key: 'apartment', url: 'sprites/apartment/furniture.png', frameWidth: 56, frameHeight: 48, frames: [...APARTMENT_FRAMES], columns: 8, draw: (pen, f) => drawApartment(pen, f) },
  { key: 'stomach', url: 'sprites/stomach/stomach.png', frameWidth: STOMACH.size, frameHeight: STOMACH.size, frames: ['main'], draw: (pen) => drawStomach(pen) },
  { key: 'blocker', url: 'sprites/props/blocker.png', frameWidth: BLOCKER_W, frameHeight: BLOCKER_H, frames: [...BLOCKER_FRAMES], draw: (pen, f) => drawBlocker(pen, f) },
  { key: 'drivein', url: 'sprites/props/drivein.png', frameWidth: DRIVEIN_W, frameHeight: DRIVEIN_H, frames: [...DRIVEIN_FRAMES], draw: (pen, f) => drawDriveIn(pen, f) },
  { key: 'apc', url: 'sprites/vehicles/apc.png', facesLeft: true, frameWidth: 48, frameHeight: 24, frames: [...APC_FRAMES], draw: (pen, f) => drawApc(pen, f) },
  { key: 'stands', url: 'sprites/stomach/stands.png', frameWidth: STANDS.w, frameHeight: STANDS.h, frames: [...STANDS_FRAMES], draw: (pen, f) => drawStands(pen, f) },
  { key: 'aptRoom', url: 'sprites/apartment/room.png', frameWidth: ROOM.w, frameHeight: ROOM.h, frames: ['main'], draw: (pen) => drawRoomFrame(pen) },
  { key: 'elSide', url: 'sprites/eltrain/side.png', frameWidth: EL_SIDE.w, frameHeight: EL_SIDE.h, frames: [...EL_SIDE_FRAMES], rects: EL_SIDE_RECTS, draw: (pen, f) => drawElSide(pen, f) },
  { key: 'elPov', url: 'sprites/eltrain/pov.png', frameWidth: EL_POV.w, frameHeight: EL_POV.h, frames: ['main'], draw: (pen) => drawElPov(pen) },
  { key: 'elScraps', url: 'sprites/eltrain/scraps.png', frameWidth: 8, frameHeight: 8, frames: [...EL_SCRAP_FRAMES], draw: (pen, f) => drawElScrap(pen, f) },
  { key: 'elMaw', url: 'sprites/eltrain/maw.png', frameWidth: 64, frameHeight: 40, frames: [...EL_MAW_FRAMES], draw: (pen, f) => drawElMaw(pen, f) },
  { key: 'elCrushed', url: 'sprites/eltrain/crushed.png', frameWidth: EL_SIDE.w, frameHeight: EL_SIDE.h, frames: [...EL_CRUSHED_FRAMES], draw: (pen, f) => drawElCrushed(pen, f) },
  { key: 'elBreaks', url: 'sprites/eltrain/breaks.png', frameWidth: EL_BREAK_CELL, frameHeight: EL_BREAK_CELL, frames: [...EL_BREAK_FRAMES], rects: EL_BREAK_RECTS, draw: (pen, f) => drawElBreak(pen, f) },
  { key: 'elStation', url: 'sprites/eltrain/station.png', frameWidth: EL_STATION_CELL.w, frameHeight: EL_STATION_CELL.h, frames: [...EL_STATION_FRAMES], rects: EL_STATION_RECTS, draw: (pen, f) => drawElStation(pen, f) },
  { key: 'corpsign', frameWidth: 72, frameHeight: 16, frames: [...CORP_SIGN_FRAMES], draw: (pen, f) => drawCorpSign(pen, f) },
  { key: 'office', url: 'sprites/props/office.png', frameWidth: 24, frameHeight: 16, frames: [...OFFICE_FRAMES], draw: (pen, f) => drawOffice(pen, f) },
  { key: 'skybar', url: 'sprites/props/skybar.png', frameWidth: 32, frameHeight: 24, frames: SKYBAR_FRAMES, draw: (pen, f) => drawSkybar(pen, f) },
  ...(Object.keys(FIST_TONES) as FistTone[]).map((t) => ({ key: `fist_${t}`, frameWidth: 32, frameHeight: 48, frames: FIST_FRAMES, draw: (pen: Pen, f: string) => drawFist(pen, f, t) })),
  { key: 'prompt', frameWidth: 22, frameHeight: 17, frames: PROMPT_FRAMES, draw: (pen, f) => drawPrompt(pen, f) },
  { key: 'clutter', url: 'sprites/props/clutter.png', frameWidth: 16, frameHeight: 40, frames: CLUTTER_FRAMES, columns: 2, draw: (pen, f) => drawClutter(pen, f) },
  { key: 'centerpiece', url: 'sprites/props/centerpiece.png', frameWidth: CENTERPIECE_W, frameHeight: CENTERPIECE_H, frames: CENTERPIECE_FRAMES, columns: 3, draw: (pen, f) => drawCenterpiece(pen, f) },
  { key: 'chemplant', url: 'sprites/props/chemplant.png', frameWidth: CHEMPLANT_W, frameHeight: CHEMPLANT_H, frames: CHEMPLANT_FRAMES, columns: 4, draw: (pen, f) => drawChemplant(pen, f) },
  { key: 'hospital', url: 'sprites/props/hospital.png', frameWidth: HOSPITAL_W, frameHeight: HOSPITAL_H, frames: HOSPITAL_FRAMES, columns: 4, draw: (pen, f) => drawHospital(pen, f) },
  { key: 'stadium', url: 'sprites/props/stadium.png', frameWidth: STADIUM_W, frameHeight: STADIUM_H, frames: STADIUM_FRAMES, columns: 4, draw: (pen, f) => drawStadium(pen, f) },
  { key: 'hotdog', url: 'sprites/vehicles/hotdog.png', frameWidth: 36, frameHeight: 24, frames: [...HOTDOG_FRAMES], draw: (pen, f) => drawHotdog(pen, f) },
  { key: 'icecream', url: 'sprites/vehicles/icecream.png', frameWidth: 44, frameHeight: 24, frames: [...ICECREAM_FRAMES], draw: (pen, f) => drawIcecream(pen, f) },
  { key: 'subway', url: 'sprites/props/subway.png', frameWidth: 48, frameHeight: 32, frames: SUBWAY_FRAMES, draw: (pen, f) => drawSubway(pen, f) },
  // the bus crumpled in a fist (on pick-up), then wrung out (diagonal, user-drawn)
  { key: 'bus_bent', url: 'sprites/vehicles/bus_bent.png', frameWidth: 44, frameHeight: 22, frames: ['main'], draw: (pen) => drawBusBent(pen) },
  // ...and that wreck stepped flat (frame 'flat')
  { key: 'bus_wrung', url: 'sprites/vehicles/bus_wrung.png', frameWidth: 27, frameHeight: 23, frames: ['main', 'flat'], draw: (pen, f) => (f === 'flat' ? pen.rect(1, 18, 25, 4, P.white) : pen.rect(4, 6, 19, 11, P.white)).outline(P.ink) },
  { key: 'bus', url: 'sprites/vehicles/bus.png', frameWidth: 72, frameHeight: 24, frames: BUS_FRAMES, columns: 1, draw: (pen, f) => drawBus(pen, f) },
  {
    key: 'tiles',
    url: 'sprites/buildings/tiles.png',
    frameWidth: 8,
    frameHeight: 8,
    frames: TILE_FRAMES,
    columns: 15,
    draw: (pen, f, i) => drawTile(pen, f, i),
  },
  {
    key: 'particles',
    url: 'sprites/effects/particles.png',
    frameWidth: 8,
    frameHeight: 8,
    frames: PARTICLE_FRAMES,
    columns: 16,
    draw: (pen, f) => drawParticle(pen, f),
  },
  {
    key: 'debris',
    url: 'sprites/buildings/debris.png',
    frameWidth: 16,
    frameHeight: 16,
    frames: DEBRIS_FRAMES,
    columns: 2,
    draw: (pen, f) => drawDebris(pen, f),
  },
  { key: 'sky', frameWidth: GAME_WIDTH, frameHeight: GAME_HEIGHT, frames: ['main'], draw: (pen) => drawSky(pen) },
  { key: 'clouds', frameWidth: 256, frameHeight: 40, frames: ['main'], draw: (pen) => drawClouds(pen) },
  { key: 'skylineFar', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawSkyline(pen, false) },
  { key: 'skylineNear', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawSkyline(pen, true) },
  // the suburb's backdrop: rolling hills, then a ridge of pines
  { key: 'hillsFar', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawHills(pen, false) },
  { key: 'hillsNear', frameWidth: 192, frameHeight: 110, frames: ['main'], draw: (pen) => drawHills(pen, true) },
  { key: 'street', url: 'sprites/ground/street.png', frameWidth: 32, frameHeight: 20, frames: ['main'], draw: (pen) => drawStreet(pen) },
  { key: 'grass', url: 'sprites/ground/grass.png', frameWidth: 32, frameHeight: 20, frames: ['main'], draw: (pen) => drawGrass(pen) },
  { key: 'gravel', url: 'sprites/ground/gravel.png', frameWidth: 32, frameHeight: 20, frames: ['main'], draw: (pen) => drawGravel(pen) },
  // comic scream bursts
  { key: 'burst', url: 'sprites/effects/scream.png', frameWidth: BURST_W, frameHeight: BURST_H, frames: [...BURST_FRAMES], draw: (pen, f, i) => drawBurst(pen, f, i) },
  // tutorial keycaps (the HUD writes the letter on top)
  { key: 'keys', frameWidth: 32, frameHeight: 14, frames: [...KEY_FRAMES], draw: (pen, f) => drawKey(pen, f) },
  { key: 'streetDamage', url: 'sprites/effects/streetdamage.png', frameWidth: 48, frameHeight: 20, frames: [...STREET_DAMAGE_FRAMES], draw: (pen, f) => drawStreetDamage(pen, f) },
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
        const [c, hi] = f === 'hpFill' ? [P.monster, P.monsterLight] : f === 'spFill' ? [P.orange, P.yellow] : [P.blood, P.bloodLight];
        pen.rect(0, 0, 68, 4, c).hline(0, 0, 68, hi);
      }
    },
  },
  {
    // speech bubble: a 9-slice box (3px corners) and a tail that overlaps the box's bottom edge
    key: 'bubble',
    frameWidth: 9,
    frameHeight: 9,
    frames: ['box', 'tail'],
    draw: (pen, f) => {
      if (f === 'box') pen.rect(1, 1, 7, 7, P.white);
      else pen.rect(2, 0, 5, 1, P.white).rect(3, 1, 3, 1, P.white).px(4, 2, P.white).px(4, 3, P.white);
      pen.outline(P.ink);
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
  {
    key: 'fontInk',
    frameWidth: FONT_CELL_W,
    frameHeight: FONT_CELL_H,
    frames: FONT_CHARS.split(''),
    columns: FONT_CHARS.length,
    draw: (pen, f) => drawFontSheet(pen, f, true),
  },
  {
    // the same letters with no outline, drawn white (tint them): small labels on busy backgrounds
    key: 'fontPlain',
    frameWidth: FONT_CELL_W,
    frameHeight: FONT_CELL_H,
    frames: FONT_CHARS.split(''),
    columns: FONT_CHARS.length,
    draw: (pen, f) => drawFontSheet(pen, f, true, P.white),
  },
];

const civAnims = (i: number): AnimAsset[] => [
  { key: `civ${i}_walk`, sheet: `civ${i}`, frames: ['walk0', 'walk1'], frameRate: 5, repeat: -1 },
  { key: `civ${i}_panic`, sheet: `civ${i}`, frames: ['panic0', 'panic1'], frameRate: 12, repeat: -1 },
  { key: `civ${i}_held`, sheet: `civ${i}`, frames: ['held0', 'held1'], frameRate: 14, repeat: -1 },
  { key: `civ${i}_fall`, sheet: `civ${i}`, frames: ['fall', 'held0'], frameRate: 10, repeat: -1 },
  { key: `civ${i}_cower`, sheet: `civ${i}`, frames: ['cower0', 'cower1'], frameRate: 14, repeat: -1 },
  { key: `civ${i}_aim`, sheet: `civ${i}`, frames: ['aim0'], frameRate: 1, repeat: 0 },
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
  { key: 'monster_squeeze', sheet: 'monster', frames: ['hold', 'punch0', 'hold', 'punch0', 'hold'], frameRate: 14, repeat: 0 },

  // Maxine. Her sheets have walk / idle / flex / pick-up only; the other actions borrow
  // the closest existing frames until dedicated sheets exist (see CLAUDE.md).
  { key: 'maxine_idle', sheet: 'maxine_idle', frames: pingPong(8), frameRate: 8, repeat: -1 },
  { key: 'maxine_walk', sheet: 'maxine_walk', frames: [...EIGHT], frameRate: 10, repeat: -1 },
  // running (SHIFT): f0-f2 push off from standing, f3-f15 the stride
  { key: 'maxine_run', sheet: 'maxine_run', frames: frames(16).slice(3), frameRate: 16, repeat: -1 },
  // knocked out: down on her knees, then flat on her face (last frame held)
  { key: 'maxine_death', sheet: 'maxine_death', frames: frames(16), frameRate: 12, repeat: 0 },
  // jump.png: 0-4 crouch (skipped: the jump starts at once), 5-7 take-off, 8-10 tuck and drop, 11-15 landing back up
  { key: 'maxine_jump', sheet: 'maxine_jumpseq', frames: ['f5', 'f6', 'f7'], frameRate: 10, repeat: 0 },
  { key: 'maxine_fall', sheet: 'maxine_jumpseq', frames: ['f8', 'f9', 'f10'], frameRate: 8, repeat: 0 },
  { key: 'maxine_land', sheet: 'maxine_jumpseq', frames: ['f11', 'f12', 'f13', 'f14', 'f15'], frameRate: 20, repeat: 0 },
  // punch.png: guard, wind-up (f1-f3), the jab out on f4 / f5 (the hit lands at 0.06 s), back to the guard
  { key: 'maxine_punch', sheet: 'maxine_punchseq', frames: ['f3', 'f4', 'f5', 'f5', 'f6', 'f7'], frameRate: 30, repeat: 0 },
  // the low punch is a kick (kick.png: f0-3 stance skipped, f4-7 wind-up and knee, f8-9 the kick, f10-13 back down)
  { key: 'maxine_smash', sheet: 'maxine_kick', frames: ['f4', 'f5', 'f6', 'f7', 'f8', 'f8', 'f9', 'f9', 'f10', 'f11', 'f12', 'f13'], frameRate: 24, repeat: 0 },
  { key: 'maxine_pickup', sheet: 'maxine_pickup', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  // S: half-way down the pick-up
  { key: 'maxine_crouch', sheet: 'maxine_pickup', frames: ['f2'], frameRate: 1, repeat: 0 },
  { key: 'maxine_reach', sheet: 'maxine_flex', frames: ['f0'], frameRate: 1, repeat: 0 },
  { key: 'maxine_hold', sheet: 'maxine_flex', frames: ['f0'], frameRate: 1, repeat: 0 },
  { key: 'maxine_eat', sheet: 'maxine_flex', frames: ['f2', 'f3', 'f4', 'f4', 'f5', 'f6'], frameRate: 12, repeat: 0 },
  { key: 'maxine_squeeze', sheet: 'maxine_flex', frames: ['f6', 'f7', 'f6', 'f7', 'f6', 'f7'], frameRate: 14, repeat: 0 },
  { key: 'maxine_hurt', sheet: 'maxine_pickup', frames: ['f2'], frameRate: 1, repeat: 0 },
  { key: 'maxine_climb', sheet: 'maxine_walk', frames: ['f1', 'f5'], frameRate: 4, repeat: -1 },
  { key: 'maxine_drink', sheet: 'maxine_flex', frames: ['f2', 'f3', 'f4', 'f4', 'f3', 'f4', 'f4', 'f3', 'f4', 'f4', 'f3', 'f4', 'f4', 'f5'], frameRate: 6, repeat: 0 },

  // Jasiri: idle / taunt (laugh, then guard with fists at the face) / walk / eat / pick-up.
  // Maxine's fighting-stance bounce: an idle fidget now and then
  // slower on the strain and the follow-through (`QuirkTuning.tearAt` = when f8 shows)
  { key: 'maxine_tear', sheet: 'maxine_tearseq', frames: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f5', 'f6', 'f6', 'f7', 'f7', 'f7', 'f8', 'f8', 'f9', 'f9', 'f9', 'f10', 'f10', 'f10', 'f11', 'f11', 'f11', 'f12', 'f12', 'f12'], frameRate: 12, repeat: 0 },
  // a lost mini-game: hand to the forehead (rubbing it), then she slumps in shame
  { key: 'maxine_facepalm', sheet: 'maxine_facepalmseq', frames: ['f0', 'f1', 'f2', 'f3', 'f4', 'f3', 'f4', 'f3', 'f5', 'f6', 'f7', 'f8', 'f9', 'f10', 'f11', 'f12', 'f13', 'f13', 'f13'], frameRate: 9, repeat: 0 },
  { key: 'maxine_laugh', sheet: 'maxine_laughseq', frames: frames(13), frameRate: 12, repeat: -1 },
  { key: 'maxine_fidget', sheet: 'maxine_stance', frames: [...EIGHT, ...EIGHT], frameRate: 10, repeat: 0 },

  // Ruòqiáng: idle / walk / hand-to-mouth; the other actions borrow the closest frames.
  { key: 'ruoqiang_idle', sheet: 'ruoqiang_idle', frames: ['f0'], frameRate: 1, repeat: -1 },
  { key: 'ruoqiang_walk', sheet: 'ruoqiang_walk', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'], frameRate: 10, repeat: -1 },
  // jump.png (placeholder): f1-4 crouch, f5 springing up, f6 in the air, f7 tucked; the landing crouches back up
  { key: 'ruoqiang_jump', sheet: 'ruoqiang_jumpseq', frames: ['f5', 'f6'], frameRate: 10, repeat: 0 },
  { key: 'ruoqiang_fall', sheet: 'ruoqiang_jumpseq', frames: ['f7'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_land', sheet: 'ruoqiang_jumpseq', frames: ['f3', 'f2', 'f1'], frameRate: 16, repeat: 0 },
  { key: 'ruoqiang_punch', sheet: 'ruoqiang_mouth', frames: ['f6', 'f7', 'f7', 'f0'], frameRate: 20, repeat: 0 },
  { key: 'ruoqiang_smash', sheet: 'ruoqiang_walk', frames: ['f2', 'f3', 'f3', 'f2'], frameRate: 16, repeat: 0 },
  { key: 'ruoqiang_pickup', sheet: 'ruoqiang_pickupseq', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  { key: 'ruoqiang_crouch', sheet: 'ruoqiang_pickupseq', frames: ['f3'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_reach', sheet: 'ruoqiang_mouth', frames: ['f7'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_hold', sheet: 'ruoqiang_mouth', frames: ['f1'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_eat', sheet: 'ruoqiang_mouth', frames: ['f1', 'f2', 'f3', 'f4', 'f4', 'f5', 'f6'], frameRate: 12, repeat: 0 },
  { key: 'ruoqiang_squeeze', sheet: 'ruoqiang_mouth', frames: ['f1', 'f2', 'f1', 'f2', 'f1', 'f2'], frameRate: 14, repeat: 0 },
  { key: 'ruoqiang_drink', sheet: 'ruoqiang_mouth', frames: ['f1', 'f2', 'f3', 'f4', 'f3', 'f4', 'f4', 'f3', 'f4', 'f4', 'f3', 'f4', 'f5', 'f6'], frameRate: 6, repeat: 0 },
  { key: 'ruoqiang_hurt', sheet: 'ruoqiang_walk', frames: ['f6'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_climb', sheet: 'ruoqiang_walk', frames: ['f2', 'f6'], frameRate: 4, repeat: -1 },
  { key: 'ruoqiang_stomp', sheet: 'ruoqiang_walk', frames: ['f2', 'f3', 'f3', 'f1', 'f1', 'f0'], frameRate: 14, repeat: 0 },
  { key: 'ruoqiang_victory', sheet: 'ruoqiang_mouth', frames: ['f0', 'f7', 'f6', 'f7', 'f0', 'f7', 'f6', 'f7'], frameRate: 6, repeat: 0 },
  // a thoughtful hand to the lips now and then
  // chewing a huge mouthful (after the deep breath): hand at the lips, jaw working
  // her juggle quirk: hand up, the tiny on its way up
  { key: 'ruoqiang_juggle', sheet: 'ruoqiang_mouth', frames: ['f1'], frameRate: 1, repeat: 0 },
  { key: 'ruoqiang_chew', sheet: 'ruoqiang_mouth', frames: ['f3', 'f4', 'f5', 'f4'], frameRate: 8, repeat: -1 },
  { key: 'ruoqiang_fidget', sheet: 'ruoqiang_mouth', frames: [...EIGHT], frameRate: 7, repeat: 0 },
  // Kabira: idle / walk only so far (placeholder set)
  { key: 'kabira_idle', sheet: 'kabira_idle', frames: frames(12), frameRate: 8, repeat: -1 },
  { key: 'kabira_walk', sheet: 'kabira_walk', frames: frames(12), frameRate: 12, repeat: -1 },
  // jump.png: crouch (f0-f3), up (f4), top (f5), down (f6), landed (f7)
  { key: 'kabira_jump', sheet: 'kabira_jumpseq', frames: ['f3', 'f4'], frameRate: 10, repeat: 0 },
  { key: 'kabira_fall', sheet: 'kabira_jumpseq', frames: ['f5', 'f6'], frameRate: 8, repeat: 0 },
  { key: 'kabira_land', sheet: 'kabira_jumpseq', frames: ['f7', 'f2', 'f1', 'f0'], frameRate: 20, repeat: 0 },
  { key: 'kabira_punch', sheet: 'kabira_punch', frames: ['f3', 'f4', 'f5', 'f6', 'f7'], frameRate: 25, repeat: 0 },
  { key: 'kabira_death', sheet: 'kabira_death', frames: [...EIGHT], frameRate: 10, repeat: 0 },
  // her low hit: a knee strike made from the stomp's knee-up frames (no kick art yet)
  { key: 'kabira_smash', sheet: 'kabira_stompseq', frames: ['f1', 'f2', 'f3', 'f3', 'f3', 'f2', 'f1'], frameRate: 18, repeat: 0 },
  { key: 'kabira_pickup', sheet: 'kabira_pickup', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  { key: 'kabira_crouch', sheet: 'kabira_pickup', frames: ['f3'], frameRate: 1, repeat: 0 },
  // the belly flop (frames timed by hand from `superAttack.seq`)
  { key: 'kabira_flop', sheet: 'kabira_super', frames: frames(16), frameRate: 12, repeat: 0 },
  { key: 'kabira_hurt', sheet: 'kabira_death', frames: ['f1'], frameRate: 1, repeat: 0 },
  ...['reach', 'hold', 'victory'].map((a): AnimAsset => ({ key: `kabira_${a}`, sheet: 'kabira_idle', frames: ['f0'], frameRate: 1, repeat: 0 })),
  { key: 'kabira_eat', sheet: 'kabira_eat', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'], frameRate: 12, repeat: 0 },
  { key: 'kabira_squeeze', sheet: 'kabira_eat', frames: ['f1', 'f2', 'f1', 'f2', 'f1', 'f2'], frameRate: 14, repeat: 0 },
  { key: 'kabira_drink', sheet: 'kabira_eat', frames: ['f2', 'f3', 'f4', 'f4', 'f4', 'f4', 'f4', 'f4', 'f5', 'f6'], frameRate: 6, repeat: 0 },
  { key: 'kabira_climb', sheet: 'kabira_walk', frames: ['f1', 'f7'], frameRate: 4, repeat: -1 },
  // stomp.png: knee up (f2-f4), foot down (f5), back (f6-f7)
  { key: 'kabira_stomp', sheet: 'kabira_stompseq', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  // Monika (hidden): idle, walk, pickup, eat (the eat sheet also squeezes and drinks), jump (placeholder); the rest show her idle
  { key: 'monika_idle', sheet: 'monika_idle', frames: pingPong(8), frameRate: 8, repeat: -1 },
  // jump.png (placeholder): crouch f1-f2, take-off f3, up f4-f5, tucked f6, landing squat f7
  { key: 'monika_jump', sheet: 'monika_jumpseq', frames: ['f3', 'f4', 'f5'], frameRate: 10, repeat: 0 },
  { key: 'monika_fall', sheet: 'monika_jumpseq', frames: ['f6'], frameRate: 1, repeat: 0 },
  { key: 'monika_land', sheet: 'monika_jumpseq', frames: ['f7', 'f2', 'f1'], frameRate: 14, repeat: 0 },
  { key: 'monika_walk', sheet: 'monika_walk', frames: frames(12), frameRate: 12, repeat: -1 },
  // pickup.png: bends down, the hands lowest on f7 (`pickupGrabAt`), back up
  { key: 'monika_pickup', sheet: 'monika_pickup', frames: frames(12), frameRate: 24, repeat: 0 },
  // eat.png: hand up to the mouth (f4-f7), down again; the bite lands on f4
  { key: 'monika_eat', sheet: 'monika_eat', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9'], frameRate: 18, repeat: 0 },
  { key: 'monika_squeeze', sheet: 'monika_eat', frames: ['f1', 'f2', 'f1', 'f2', 'f1', 'f2'], frameRate: 14, repeat: 0 },
  { key: 'monika_drink', sheet: 'monika_eat', frames: ['f3', 'f4', 'f5', 'f5', 'f5', 'f5', 'f5', 'f5', 'f6', 'f7'], frameRate: 6, repeat: 0 },
  // kick.png (placeholder): her low punch, the leg out on f4 (`lowHit`)
  { key: 'monika_smash', sheet: 'monika_kick', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  // punch.png (placeholder): wind-up f1-f5, the fist out on f6 (the hit lands 0.06 s in), back on f7
  { key: 'monika_punch', sheet: 'monika_punchseq', frames: ['f4', 'f5', 'f6', 'f6', 'f6', 'f7'], frameRate: 30, repeat: 0 },
  // stomp: the kick's knee comes up (f2-f4), the foot goes down (f6, the impact at 0.22 s), back (f7, f0)
  { key: 'monika_stomp', sheet: 'monika_kick', frames: ['f2', 'f3', 'f4', 'f4', 'f6', 'f7', 'f0'], frameRate: 18, repeat: 0 },
  // holding something while standing still: her idle
  { key: 'monika_hold', sheet: 'monika_idle', frames: pingPong(8), frameRate: 8, repeat: -1 },
  { key: 'monika_spin', sheet: 'monika_spinseq', frames: frames(16), frameRate: 12.5, repeat: -1 },
  ...['reach', 'hurt', 'victory', 'climb'].map(
    (a): AnimAsset => ({ key: `monika_${a}`, sheet: 'monika_idle', frames: ['f0'], frameRate: 1, repeat: a === 'idle' || a === 'walk' || a === 'climb' ? -1 : 0 }),
  ),
  // Fernanda: idle / walk only so far (placeholder set)
  { key: 'fernanda_idle', sheet: 'fernanda_idle', frames: ['f0'], frameRate: 1, repeat: -1 },
  { key: 'fernanda_walk', sheet: 'fernanda_walk', frames: frames(15), frameRate: 15, repeat: -1 },
  // jump.png: crouch, up (f2 / f3), tucked at the top (f4), coming down (f5), the landing crouch (f6), up (f7)
  { key: 'fernanda_jump', sheet: 'fernanda_jumpseq', frames: ['f2', 'f3', 'f4'], frameRate: 10, repeat: 0 },
  { key: 'fernanda_fall', sheet: 'fernanda_jumpseq', frames: ['f5'], frameRate: 1, repeat: 0 },
  { key: 'fernanda_land', sheet: 'fernanda_jumpseq', frames: ['f6', 'f7'], frameRate: 14, repeat: 0 },
  { key: 'fernanda_punch', sheet: 'fernanda_punchseq', frames: ['f3', 'f4', 'f5', 'f5', 'f6', 'f7'], frameRate: 30, repeat: 0 },
  // (48 fps: the wind-up f2-3 snaps through at one tick each, the rest held two)
  { key: 'fernanda_smash', sheet: 'fernanda_kick', frames: ['f2', 'f3', ...[4, 5, 6, 7, 8, 9, 10, 11, 12, 13].flatMap((i) => [`f${i}`, `f${i}`])], frameRate: 48, repeat: 0 },
  { key: 'fernanda_pickup', sheet: 'fernanda_pickupseq', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  { key: 'fernanda_crouch', sheet: 'fernanda_pickupseq', frames: ['f3'], frameRate: 1, repeat: 0 },
  // death.png: sinks to her knees; fidget.png: a hair flick while idle
  { key: 'fernanda_death', sheet: 'fernanda_deathseq', frames: frames(16), frameRate: 12, repeat: 0 },
  { key: 'fernanda_fidget', sheet: 'fernanda_fidgetseq', frames: [...EIGHT, 'f7', 'f6', 'f5', 'f4', 'f3', 'f2', 'f1', 'f0'], frameRate: 10, repeat: 0 },
  ...['reach', 'hold', 'hurt', 'victory'].map((a): AnimAsset => ({ key: `fernanda_${a}`, sheet: 'fernanda_idle', frames: ['f0'], frameRate: 1, repeat: 0 })),
  // eat.png: f0 idle, f1-2 the hand comes up, f3-5 at her mouth, f6-7 back out (the bite lands on f3)
  { key: 'fernanda_eat', sheet: 'fernanda_eatseq', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'], frameRate: 12, repeat: 0 },
  // her bubble quirk starts as a plain bite (`<anim>_<quirk>` replaces the squeeze)
  { key: 'fernanda_bubble', sheet: 'fernanda_eatseq', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7'], frameRate: 12, repeat: 0 },
  // squeezing (the pop): the hand held out in front, pumping
  { key: 'fernanda_squeeze', sheet: 'fernanda_eatseq', frames: ['f7', 'f0', 'f7', 'f0', 'f7', 'f0'], frameRate: 14, repeat: 0 },
  { key: 'fernanda_drink', sheet: 'fernanda_idle', frames: ['f0', 'fernanda_walk:f0'], frameRate: 3, repeat: 3 },
  { key: 'fernanda_climb', sheet: 'fernanda_walk', frames: ['f2', 'f9'], frameRate: 4, repeat: -1 },
  { key: 'fernanda_stomp', sheet: 'fernanda_walk', frames: ['f1', 'f3', 'f3', 'f6', 'f6', 'f0'], frameRate: 14, repeat: 0 },
  { key: 'jasiri_idle', sheet: 'jasiri_idle', frames: pingPong(12), frameRate: 8, repeat: -1 },
  { key: 'jasiri_walk', sheet: 'jasiri_walk', frames: [...EIGHT], frameRate: 10, repeat: -1 },
  // jump.png: 0-5 crouch (skipped), 6-8 take-off, 9-11 tuck and drop, 12-15 landing squat (back up through 5, 4)
  { key: 'jasiri_jump', sheet: 'jasiri_jumpseq', frames: ['f6', 'f7', 'f8'], frameRate: 10, repeat: 0 },
  { key: 'jasiri_fall', sheet: 'jasiri_jumpseq', frames: ['f9', 'f10', 'f11'], frameRate: 8, repeat: 0 },
  { key: 'jasiri_land', sheet: 'jasiri_jumpseq', frames: ['f12', 'f13', 'f14', 'f15', 'f5', 'f4'], frameRate: 20, repeat: 0 },
  // punch.png: guard, wind-up (f3-f5), the punch across on f6 (the hit lands at 0.06 s), f7 back
  { key: 'jasiri_punch', sheet: 'jasiri_punchseq', frames: ['f4', 'f5', 'f6', 'f6', 'f7'], frameRate: 30, repeat: 0 },
  { key: 'jasiri_smash', sheet: 'jasiri_kick', frames: ['f4', 'f5', 'f6', 'f7', 'f8', 'f8', 'f9', 'f9', 'f10', 'f11', 'f12', 'f13'], frameRate: 24, repeat: 0 },
  { key: 'jasiri_pickup', sheet: 'jasiri_pickup', frames: [...EIGHT], frameRate: 16, repeat: 0 },
  { key: 'jasiri_crouch', sheet: 'jasiri_pickup', frames: ['f2'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_reach', sheet: 'jasiri_idle', frames: ['f0'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_hold', sheet: 'jasiri_idle', frames: ['f0'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_eat', sheet: 'jasiri_eat', frames: ['f2', 'f3', 'f4', 'f4', 'f5', 'f6'], frameRate: 12, repeat: 0 },
  // squish quirk: only the first half of the eat (the arm half way to her face), held while the tiny bursts
  { key: 'jasiri_squish', sheet: 'jasiri_eat', frames: ['f1'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_zap', sheet: 'jasiri_eat', frames: ['f1'], frameRate: 1, repeat: 0 },
  // squeeze (a car): the arm comes up a little (eat f1 / f2)
  // the pop quirk's squeezes: the fist held out in front (eat f0 / f1)
  { key: 'jasiri_pop', sheet: 'jasiri_eat', frames: ['f0', 'f1'], frameRate: 10, repeat: 0 },
  // ...and held up while the body gushes
  { key: 'jasiri_pophold', sheet: 'jasiri_eat', frames: ['f1'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_squeeze', sheet: 'jasiri_eat', frames: ['f1', 'f2', 'f1', 'f2', 'f1', 'f2'], frameRate: 14, repeat: 0 },
  // drink (the lab barrel): the eat motion, the barrel held at her mouth for the chug
  { key: 'jasiri_drink', sheet: 'jasiri_eat', frames: ['f2', 'f3', 'f4', 'f4', 'f4', 'f4', 'f4', 'f4', 'f5', 'f6'], frameRate: 6, repeat: 0 },
  { key: 'jasiri_taunt', sheet: 'jasiri_taunt', frames: frames(9), frameRate: 20, repeat: 0 },
  // laughing pose held for the super-attack wind-up (to be replaced with a flex)
  { key: 'jasiri_laugh', sheet: 'jasiri_taunt', frames: ['f2', 'f3', 'f4', 'f5', 'f4', 'f3'], frameRate: 10, repeat: -1 },
  // collapses: staggers, drops to her knees, keels over (last frame held)
  // a lost mini-game: hand to the face, a slow head shake, then she looks up again
  { key: 'jasiri_facepalm', sheet: 'jasiri_facepalm', frames: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f4', 'f3', 'f4', 'f5', 'f6', 'f7'], frameRate: 9, repeat: 0 },
  { key: 'jasiri_death', sheet: 'jasiri_death', frames: frames(16), frameRate: 12, repeat: 0 },
  { key: 'monika_death', sheet: 'monika_deathseq', frames: frames(16), frameRate: 12, repeat: 0 },
  // running (SHIFT): f0-f2 are the push-off from standing, f3-f15 the stride
  { key: 'jasiri_run', sheet: 'jasiri_run', frames: frames(16).slice(3), frameRate: 16, repeat: -1 },
  { key: 'jasiri_hurt', sheet: 'jasiri_pickup', frames: ['f2'], frameRate: 1, repeat: 0 },
  { key: 'jasiri_climb', sheet: 'jasiri_walk', frames: ['f1', 'f5'], frameRate: 4, repeat: -1 },
  { key: 'monster_drink', sheet: 'monster', frames: ['eat0', 'eat1', 'eat0', 'eat1', 'eat0', 'eat1', 'eat0', 'eat1', 'eat0', 'eat1', 'eat0', 'eat1', 'eat0', 'eat1'], frameRate: 6, repeat: 0 },
  // stomp.png: weight shift (0-4), knee up (5-6), the foot comes down on frame 7 (0.39 s in, `stompHit`), recover (8)
  { key: 'maxine_stomp', sheet: 'maxine_stompseq', frames: frames(9), frameRate: 18, repeat: 0 },
  { key: 'maxine_stomp_quick', sheet: 'maxine_stompseq', frames: ['f7', 'f7', 'f8', 'f8', 'f0'], frameRate: 18, repeat: 0 },
  // stomp.png: knee up (1-3), the foot comes down on frame 4 (the impact, 0.22 s in), squat and recover (5-7)
  { key: 'jasiri_stomp', sheet: 'jasiri_stompseq', frames: [...EIGHT], frameRate: 18, repeat: 0 },
  // mini-game stomps: the foot comes down right away (from the knee up)
  { key: 'jasiri_stomp_quick', sheet: 'jasiri_stompseq', frames: ['f4', 'f5', 'f5', 'f6', 'f7'], frameRate: 18, repeat: 0 },
  { key: 'maxine_victory', sheet: 'maxine_flex', frames: ['f1', 'f2', 'f3', 'f4', 'f5', 'f5', 'f5', 'f4', 'f5', 'f5'], frameRate: 8, repeat: 0 },
  { key: 'jasiri_victory', sheet: 'jasiri_taunt', frames: ['f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f4', 'f3', 'f4', 'f5'], frameRate: 8, repeat: 0 },
  { key: 'monster_victory', sheet: 'monster', frames: ['punch1', 'punch2', 'punch1', 'punch2', 'idle0'], frameRate: 5, repeat: 0 },
  { key: 'monster_stomp', sheet: 'monster', frames: ['jump', 'jump', 'land', 'land', 'idle0'], frameRate: 12, repeat: 0 },
  ...[...CIVILIAN_VARIANTS, COP, SWAT, ARMY].flatMap((_, i) => civAnims(i)),
];
