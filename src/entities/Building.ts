import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import {
  INTERIOR_LOWER_VARIANTS,
  INTERIOR_UPPER_VARIANTS,
  STAIN_FRAMES,
  interiorFrame,
  isHouse,
  tileFrame,
  type BuildingStyle,
  type TileType,
} from '../assets/art/tiles';
import { BuildingTuning, Depth, FLOOR_HEIGHT, GROUND_Y, ROWS_PER_FLOOR, TILE } from '../config/game';

const TILE_HP: Record<TileType, number> = { wall: 6, window: 3, windowLit: 3, door: 4, roof: 7, shingle: 5, eaveL: 4, eaveR: 4, chimney: 6, awning: 3, display: 3 };
/** Max blood stains kept per facade tile (oldest is recycled). */
const MAX_STAINS_PER_TILE = 4;

export interface Tile {
  type: TileType;
  hp: number;
  maxHp: number;
  /** 0 intact, 1 cracked, 2 crumbling, 3 destroyed. */
  state: number;
  /** Facade bob. */
  bob: Phaser.GameObjects.Bob;
  /** Drawn in another style's tiles (a store front on a brick building's ground floor). */
  look?: BuildingStyle;
  /** Facade torn away (inhale wind): the room shows, but the wall still stands and takes hits. */
  peeled?: boolean;
  /** Room behind the facade, revealed by holes. */
  interior: Phaser.GameObjects.Bob;
  /** Blood stuck to the facade (drawn above it). */
  stains: Phaser.GameObjects.Bob[];
  /** Tile position inside its floor's blitter. */
  lx: number;
  ly: number;
}

/** One storey: ROWS_PER_FLOOR rows of tiles, drawn by its own Blitter so it can drop as a unit. */
export class Floor {
  /** tiles[row][col], row 0 = top row of this floor. */
  tiles: Tile[][] = [];
  blitter: Phaser.GameObjects.Blitter;
  /** True while this floor is falling after a collapse below it. */
  dropping = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.blitter = scene.add.blitter(x, y, 'tiles').setDepth(Depth.buildings);
  }

  get y() {
    return this.blitter.y;
  }

  destroyedRatio(): number {
    let total = 0;
    let dead = 0;
    for (const row of this.tiles) for (const t of row) {
      total++;
      if (t.state >= 3) dead++;
    }
    return total ? dead / total : 1;
  }
}

export interface TileHit {
  building: Building;
  floor: Floor;
  floorIndex: number;
  row: number;
  col: number;
  tile: Tile;
  /** World centre of the tile. */
  cx: number;
  cy: number;
}

/**
 * A building made of a tile grid. Floors are stored bottom-up (floors[0] is
 * the ground floor). All destruction rules live in DestructionSystem; this
 * class only knows geometry and tile state.
 */
export class Building {
  /** Already being brought down by a super attack. */
  doomed = false;
  /** Houses: stomps taken next to it (it comes down at `StompTuning.houseStomps`). */
  stomps = 0;
  /** Mini-game scenery: takes stains and collapses, but holds nobody and scores nothing. */
  fake = false;
  /** Houses a mini-game (bar, tower, garage, flat): until it's been played, a super only batters it (`DestructionSystem.superHit`). */
  minigame: { spent: boolean } | null = null;
  floors: Floor[] = [];
  readonly width: number;
  /** Panicked people still inside (spill out when floors break). */
  occupants: number;
  /** World X of the front door (people walk out of it). */
  readonly doorX: number;

  constructor(
    scene: Phaser.Scene,
    readonly x: number,
    readonly cols: number,
    floorCount: number,
    readonly style: BuildingStyle,
    seed: number,
    /** A store on the ground floor (awning and display windows from the `shop` tiles). */
    shopFront = false,
  ) {
    this.width = cols * TILE;
    this.occupants = floorCount * 6;
    const rnd = new Phaser.Math.RandomDataGenerator([String(seed)]);
    const doorCol = rnd.between(1, cols - 2);
    // houses get a pitched roof on top: an attic storey of shingles, sloped at both ends, with a chimney
    const house = isHouse(style);
    if (house) floorCount += 1;
    const attic = house ? floorCount - 1 : -1;
    const chimney = rnd.between(2, Math.max(2, cols - 3));
    this.doorX = x + (doorCol + 1) * TILE;

    for (let f = 0; f < floorCount; f++) {
      const floor = new Floor(scene, x, GROUND_Y - (f + 1) * FLOOR_HEIGHT);
      // Interiors first: Blitter draws in creation order, so rooms sit behind the facade.
      const interiors: Phaser.GameObjects.Bob[][] = [];
      for (let r = 0; r < ROWS_PER_FLOOR; r++) {
        interiors.push([]);
        for (let c = 0; c < cols; c++) {
          const variant = rnd.between(0, (r === 0 ? INTERIOR_UPPER_VARIANTS : INTERIOR_LOWER_VARIANTS) - 1);
          interiors[r].push(floor.blitter.create(c * TILE, r * TILE, Assets.frame('tiles', interiorFrame(style, r, variant))));
        }
      }
      for (let r = 0; r < ROWS_PER_FLOOR; r++) {
        const row: Tile[] = [];
        for (let c = 0; c < cols; c++) {
          let type: TileType;
          const isTopRow = f === floorCount - 1 && r === 0;
          // the attic's upper row is one tile narrower at each end (those spots stay empty)
          let empty = false;
          if (f === attic) {
            const edge = r === 0 ? 1 : 0;
            empty = c < edge || c > cols - 1 - edge;
            type = c === edge ? 'eaveL' : c === cols - 1 - edge ? 'eaveR' : r === 0 && c === chimney ? 'chimney' : 'shingle';
          } else if (isTopRow && !house) type = 'roof';
          else if (f === 0 && r === 1 && (c === doorCol || c === doorCol + 1)) type = 'door';
          else if ((style === 'shop' || shopFront) && f === 0) type = r === 0 ? 'awning' : 'display';
          else if (style === 'garage') type = r === 1 || c === 0 || c === cols - 1 || c % 4 === 0 ? 'wall' : rnd.frac() < 0.5 ? 'windowLit' : 'window';
          else if (style === 'office' || style === 'corp') type = c === 0 || c === cols - 1 ? 'wall' : rnd.frac() < 0.25 ? 'windowLit' : 'window';
          else if (r === 0 && c % 2 === 1 && c < cols - 1) type = rnd.frac() < 0.3 ? 'windowLit' : 'window';
          else type = 'wall';
          const hp = house ? Math.max(1, Math.round(TILE_HP[type] * BuildingTuning.houseHp)) : TILE_HP[type];
          const look: BuildingStyle | undefined = shopFront && f === 0 && (type === 'awning' || type === 'display') ? 'shop' : undefined;
          const bob = floor.blitter.create(c * TILE, r * TILE, Assets.frame('tiles', tileFrame(look ?? style, type, 0)));
          const interior = interiors[r][c];
          // nothing shows outside the roof's slope (no room behind an eave, nothing at all in an empty spot)
          if (type === 'eaveL' || type === 'eaveR' || empty) interior.setVisible(false);
          if (empty) bob.setVisible(false);
          row.push({ type, look, hp: empty ? 0 : hp, maxHp: hp, state: empty ? 3 : 0, bob, interior, stains: [], lx: c * TILE, ly: r * TILE });
        }
        floor.tiles.push(row);
      }
      this.floors.push(floor);
    }
  }

  get right() {
    return this.x + this.width;
  }

  get leveled() {
    return this.floors.length === 0;
  }

  /** Re-pick a tile's frame after its state changed. */
  refreshTile(t: Tile) {
    if (t.state >= 3) {
      t.bob.setVisible(false);
      for (const st of t.stains) st.setVisible(false);
      return;
    }
    t.bob.setFrame(Assets.frame('tiles', tileFrame(t.look ?? this.style, t.type, t.state)));
    t.bob.setVisible(!t.peeled);
  }

  /** Strip a tile's facade off (the room behind shows); its blood goes with it. */
  peel(t: Tile): boolean {
    if (t.peeled || t.state >= 3) return false;
    t.peeled = true;
    for (const st of t.stains) st.destroy();
    t.stains.length = 0;
    this.refreshTile(t);
    return true;
  }

  /**
   * Stick a blood stain to an intact facade tile, near world point (wx, wy).
   * Stains live in the floor's blitter, so they drop and vanish with it.
   */
  addStain(hit: TileHit, wx: number, wy: number, tint: number) {
    const { tile, floor } = hit;
    if (tile.state >= 3) return;
    const lx = Phaser.Math.Clamp(Math.round(wx - this.x) - 4, tile.lx - 3, tile.lx + 3);
    const ly = Phaser.Math.Clamp(Math.round(wy - floor.y) - 4, tile.ly - 3, tile.ly + 3);
    const frame = Assets.frame('tiles', STAIN_FRAMES[(Math.random() * STAIN_FRAMES.length) | 0]);
    let bob: Phaser.GameObjects.Bob;
    if (tile.stains.length >= MAX_STAINS_PER_TILE) {
      bob = tile.stains.shift()!;
      bob.setFrame(frame);
      bob.x = lx;
      bob.y = ly;
    } else {
      bob = floor.blitter.create(lx, ly, frame);
    }
    bob.setTint(tint);
    bob.flipX = Math.random() < 0.5;
    tile.stains.push(bob);
  }

  /** The intact tile covering a world point, if any. */
  tileAt(wx: number, wy: number): TileHit | null {
    if (wx < this.x || wx >= this.right) return null;
    const col = Math.floor((wx - this.x) / TILE);
    for (let i = 0; i < this.floors.length; i++) {
      const floor = this.floors[i];
      const top = Math.round(floor.y);
      if (wy < top || wy >= top + FLOOR_HEIGHT) continue;
      const row = Math.floor((wy - top) / TILE);
      const tile = floor.tiles[row][col];
      if (tile.state >= 3) return null;
      return {
        building: this,
        floor,
        floorIndex: i,
        row,
        col,
        tile,
        cx: this.x + col * TILE + TILE / 2,
        cy: top + row * TILE + TILE / 2,
      };
    }
    return null;
  }

  /** All intact tiles overlapping a world rectangle. */
  tilesInRect(rx: number, ry: number, rw: number, rh: number, out: TileHit[] = []): TileHit[] {
    if (rx + rw <= this.x || rx >= this.right) return out;
    const c0 = Math.max(0, Math.floor((rx - this.x) / TILE));
    const c1 = Math.min(this.cols - 1, Math.floor((rx + rw - 1 - this.x) / TILE));
    this.floors.forEach((floor, floorIndex) => {
      const top = Math.round(floor.y);
      if (ry + rh <= top || ry >= top + FLOOR_HEIGHT) return;
      for (let row = 0; row < ROWS_PER_FLOOR; row++) {
        const ty = top + row * TILE;
        if (ry + rh <= ty || ry >= ty + TILE) continue;
        for (let col = c0; col <= c1; col++) {
          const tile = floor.tiles[row][col];
          if (tile.state >= 3) continue;
          out.push({ building: this, floor, floorIndex, row, col, tile, cx: this.x + col * TILE + TILE / 2, cy: ty + TILE / 2 });
        }
      }
    });
    return out;
  }

  /**
   * Highest standable Y in a column: the top of the topmost intact tile.
   * Returns null if the column is empty.
   */
  surfaceAtCol(col: number): number | null {
    for (let i = this.floors.length - 1; i >= 0; i--) {
      const floor = this.floors[i];
      for (let r = 0; r < ROWS_PER_FLOOR; r++) {
        if (floor.tiles[r][col].state < 3) return Math.round(floor.y) + r * TILE;
      }
    }
    return null;
  }

  /** Highest standable Y under a horizontal span (e.g. the monster's feet). */
  surfaceUnder(x0: number, x1: number): number | null {
    if (x1 <= this.x || x0 >= this.right) return null;
    const c0 = Math.max(0, Math.floor((x0 - this.x) / TILE));
    const c1 = Math.min(this.cols - 1, Math.floor((x1 - 1 - this.x) / TILE));
    let best: number | null = null;
    for (let c = c0; c <= c1; c++) {
      const s = this.surfaceAtCol(c);
      if (s !== null && (best === null || s < best)) best = s;
    }
    return best;
  }

  topY(): number {
    const top = this.floors[this.floors.length - 1];
    return top ? top.y : GROUND_Y;
  }

  /** Draw the whole building at another depth (the El Train's end tower stands in front of the train). */
  setDepth(d: number) {
    for (const f of this.floors) f.blitter.setDepth(d);
    return this;
  }

  destroy() {
    for (const f of this.floors) f.blitter.destroy();
    this.floors = [];
  }
}
