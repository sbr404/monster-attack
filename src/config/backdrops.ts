/**
 * What's behind the street, back to front: the sky (fixed to the camera), drifting clouds, the far skyline and the
 * near skyline (or the suburb's hills and pines), each scrolling at its own speed (parallax). Every level has its
 * own (`LevelDef.backdrop`, built with `levelBackdrop`): a base set of placeholder layers, any of which can be
 * swapped for the level's own PNG (`public/sprites/backdrop/level<N>/<layer>.png`, see docs/SPRITES.md).
 */

/** The backdrop's layers, back to front. */
export const BACKDROP_LAYERS = ['sky', 'clouds', 'far', 'near'] as const;
export type BackdropLayerName = (typeof BACKDROP_LAYERS)[number];

export interface BackdropLayer {
  /** Texture key (a manifest sheet, or the key a level's own PNG loads under). */
  tex: string;
  /** The level's own PNG, if it has one; missing or not loaded, `fallback` is drawn. */
  url?: string;
  /** Manifest sheet drawn while `tex` isn't loaded. */
  fallback: string;
  /** Scroll speed as a share of the camera's (0 = fixed to the screen, 1 = moves with the street). */
  speed: number;
  /** How much it sinks as the camera rises above the street view (share of the rise). */
  rise: number;
  /** Where its bottom edge sits, px below the street line (negative: above it). Ignored by the sky. */
  bottom: number;
  /** Drift on its own, px a second (clouds; negative: leftward). */
  drift?: number;
}

export type BackdropDef = Record<BackdropLayerName, BackdropLayer>;
export type BackdropBase = 'city' | 'suburb';

const sky = (fallback = 'sky'): BackdropLayer => ({ tex: fallback, fallback, speed: 0, rise: 0, bottom: 0 });
const clouds: BackdropLayer = { tex: 'clouds', fallback: 'clouds', speed: 0.05, rise: 0.05, bottom: -70, drift: -3 };

/** The base sets (placeholder art from the code painters). */
export const BACKDROPS: Record<BackdropBase, BackdropDef> = {
  city: {
    sky: sky(),
    clouds,
    far: { tex: 'skylineFar', fallback: 'skylineFar', speed: 0.15, rise: 0.15, bottom: 4 },
    near: { tex: 'skylineNear', fallback: 'skylineNear', speed: 0.35, rise: 0.3, bottom: 14 },
  },
  suburb: {
    sky: sky(),
    clouds,
    far: { tex: 'hillsFar', fallback: 'hillsFar', speed: 0.15, rise: 0.15, bottom: 4 },
    near: { tex: 'hillsNear', fallback: 'hillsNear', speed: 0.35, rise: 0.3, bottom: 14 },
  },
};

/**
 * A level's backdrop: the base set, with the level's own PNGs where it has them and any layer's numbers changed,
 * e.g. `levelBackdrop(2, 'city', { far: true, clouds: { drift: -6 } })` draws `sprites/backdrop/level2/far.png`.
 * A layer given `true` (or `{ art: true, ... }`) loads `sprites/backdrop/level<id>/<layer>.png`.
 */
export function levelBackdrop(
  id: number,
  base: BackdropBase,
  own: Partial<Record<BackdropLayerName, true | (Partial<Omit<BackdropLayer, 'tex' | 'url' | 'fallback'>> & { art?: boolean })>> = {},
): BackdropDef {
  const def = {} as BackdropDef;
  for (const name of BACKDROP_LAYERS) {
    const o = own[name];
    const layer = { ...BACKDROPS[base][name] };
    const { art, ...tune } = o === true ? { art: true } : (o ?? {});
    Object.assign(layer, tune);
    if (art) {
      layer.tex = `backdrop${id}_${name}`;
      layer.url = `sprites/backdrop/level${id}/${name}.png`;
    }
    def[name] = layer;
  }
  return def;
}
