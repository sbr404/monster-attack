import * as Phaser from 'phaser';
import { Assets } from '../../assets/AssetLoader';
import { STYLE_DEBRIS, type BuildingStyle } from '../../assets/art/tiles';
import { RUBBLE_PARTS, rubbleFrame } from '../../assets/art/rubble';
import { Building, type TileHit } from '../../entities/Building';
import { CivilianTuning, Depth, FLOOR_COLLAPSE_RATIO, FLOOR_HEIGHT, GROUND_Y, ROWS_PER_FLOOR, Score, World, BuildingTuning, SuperTuning } from '../../config/game';
import type { CameraFx } from '../CameraFx';
import type { GameEvents } from '../GameEvents';
import type { HitStop } from '../HitStop';
import type { Effects } from '../particles/Effects';
import type { Popups } from '../Popups';

const MAX_CHUNKS = 10;
const CHUNK_LIFE_MS = 7000;

interface Chunk {
  img: Phaser.Physics.Matter.Image;
  born: number;
}

interface BuildingState {
  /** Floors are mid-drop; collapse checks wait until they land. */
  busy: boolean;
}

/**
 * Applies damage to building tiles and runs the floor-by-floor collapse:
 * tile damage states → floor gives way → floors above drop one storey →
 * impact (dust, shake, hit-stop, jolt damage that may chain).
 * Also owns the few big Matter.js debris chunks.
 */
export class DestructionSystem {
  readonly buildings: Building[] = [];
  /** Mini-game scenery buildings: hit, stained and collapsed like real ones, but nobody else sees them. */
  readonly stage: Building[] = [];
  /** While set (a mini-game set covering the street, e.g. Apartment Squish's room), stains go here instead. */
  stainScreen: ((x: number, y: number, tint: number) => boolean) | null = null;
  readonly chunks: Chunk[] = [];
  private state = new Map<Building, BuildingState>();

  constructor(
    private scene: Phaser.Scene,
    private fx: Effects,
    private cam: CameraFx,
    private hitStop: HitStop,
    private popups: Popups,
    private events: GameEvents,
  ) {
    // Matter world: only a ground slab. Chunks never interact with Arcade bodies.
    scene.matter.world.setGravity(0, 0.55);
    scene.matter.add.rectangle(World.width / 2, GROUND_Y + 14, World.width * 3, 20, { isStatic: true, friction: 0.9 });
  }

  addBuilding(x: number, cols: number, floors: number, style: BuildingStyle, seed: number, shopFront = false) {
    const b = new Building(this.scene, x, cols, floors, style, seed, shopFront);
    this.buildings.push(b);
    this.state.set(b, { busy: false });
    return b;
  }

  /** A fake building for a mini-game set (drawn at `depth`, in front of the real street). */
  addStage(x: number, cols: number, floors: number, style: BuildingStyle, seed: number, depth: number) {
    const b = new Building(this.scene, x, cols, floors, style, seed);
    b.fake = true;
    b.occupants = 0;
    for (const f of b.floors) f.blitter.setDepth(depth);
    this.stage.push(b);
    this.state.set(b, { busy: false });
    return b;
  }

  /** Strike a set building (whatever is left of it). */
  removeStage(b: Building) {
    const i = this.stage.indexOf(b);
    if (i >= 0) this.stage.splice(i, 1);
    for (const f of b.floors) f.blitter.destroy();
    b.floors.length = 0;
  }

  private has(b: Building) {
    return this.buildings.includes(b) || this.stage.includes(b);
  }

  // ---------------------------------------------------------------- queries

  tileAt(x: number, y: number): TileHit | null {
    // set pieces first: they stand in front of the real street
    for (const b of this.stage) {
      const h = b.tileAt(x, y);
      if (h) return h;
    }
    for (const b of this.buildings) {
      const h = b.tileAt(x, y);
      if (h) return h;
    }
    return null;
  }

  /** The top of whatever stands at x, mini-game sets included (null = open street). */
  roofAt(x: number): number | null {
    let best: number | null = null;
    for (const b of [...this.stage, ...this.buildings]) {
      const s = b.surfaceUnder(x, x + 1);
      if (s !== null && (best === null || s < best)) best = s;
    }
    return best;
  }

  surfaceUnder(x0: number, x1: number): number | null {
    let best: number | null = null;
    for (const b of this.buildings) {
      const s = b.surfaceUnder(x0, x1);
      if (s !== null && (best === null || s < best)) best = s;
    }
    return best;
  }

  buildingAt(x: number): Building | null {
    return this.buildings.find((b) => !b.leveled && x >= b.x && x < b.right) ?? null;
  }

  // ---------------------------------------------------------------- damage

  /**
   * Hit everything in a rectangle. The tile nearest the rect centre takes
   * `damage`, the rest take 1. Returns the number of tiles hit.
   */
  hitRect(x: number, y: number, w: number, h: number, damage: number, dir: number): number {
    const hits: TileHit[] = [];
    for (const b of this.stage) b.tilesInRect(x, y, w, h, hits);
    if (!hits.length) for (const b of this.buildings) b.tilesInRect(x, y, w, h, hits);
    if (!hits.length) return 0;
    const cx = x + w / 2;
    const cy = y + h / 2;
    hits.sort((a, b) => Math.hypot(a.cx - cx, a.cy - cy) - Math.hypot(b.cx - cx, b.cy - cy));
    hits.forEach((hit, i) => this.damageTile(hit, i === 0 ? damage : 1, dir));
    return hits.length;
  }

  damageTile(hit: TileHit, amount: number, dir: number) {
    const { building: b, tile, cx, cy } = hit;
    // The floor may already have collapsed earlier in the same punch.
    if (tile.state >= 3 || !b.floors.includes(hit.floor)) return;
    const colors = STYLE_DEBRIS[b.style];
    const isGlass = tile.type === 'window' || tile.type === 'windowLit';

    tile.hp -= amount;
    const prevState = tile.state;
    if (tile.hp <= 0) tile.state = 3;
    else tile.state = tile.hp > tile.maxHp * 0.66 ? 0 : tile.hp > tile.maxHp * 0.33 ? 1 : 2;
    b.refreshTile(tile);

    this.fx.debris(cx, cy, colors, 4 + amount * 2, 90, dir);
    this.fx.dust(cx, cy, 3);
    if (isGlass && tile.state > prevState) this.fx.glass(cx, cy, 8, dir);
    this.events.emitT('score', Score.tileDamaged, cx, cy);

    if (tile.state === 3) {
      this.fx.debris(cx, cy, colors, 10, 140, dir);
      this.fx.dust(cx, cy, 6, 4, 30);
      this.events.emitT('score', Score.tileDestroyed, cx, cy);
      // Someone was in there...
      const roll = Math.random();
      if (b.occupants > 0 && roll < CivilianTuning.insiderChance) {
        b.occupants--;
        this.openHole(hit);
        this.events.emitT('insider', b, hit.floor, hit.col);
      } else if (isGlass && b.occupants > 0 && roll < CivilianTuning.insiderChance + CivilianTuning.ejectChance) {
        b.occupants--;
        this.events.emitT('eject', cx, cy, dir || (Math.random() < 0.5 ? -1 : 1));
      }
      this.checkFloor(b, b.floors.indexOf(hit.floor));
    }
  }

  /**
   * A huge blast close by (Kabira's belly flop): every window on it bursts at once and `facade` of the other tiles
   * go with them, blown away from `fromX`. No collapse check: the shockwave that follows levels it anyway.
   * Mini-game buildings are left alone (supers only batter them).
   */
  shatter(b: Building, fromX: number, facade: number) {
    if (b.minigame && !b.minigame.spent) return;
    const colors = STYLE_DEBRIS[b.style];
    for (const floor of b.floors) {
      floor.tiles.forEach((row, r) =>
        row.forEach((t, c) => {
          if (t.state >= 3) return;
          const glass = t.type === 'window' || t.type === 'windowLit';
          if (!glass && Math.random() >= facade) return;
          t.hp = 0;
          t.state = 3;
          b.refreshTile(t);
          const cx = b.x + c * 8 + 4;
          const cy = floor.y + r * 8 + 4;
          const dir = Math.sign(cx - fromX) || 1;
          if (glass) this.fx.glass(cx, cy, 3, dir);
          else this.fx.debris(cx, cy, colors, 3, 160, dir);
        }),
      );
    }
  }

  /**
   * A heavy footfall shakes the buildings close by (x0..x1, up to `top`): windows burst at `glass` chance, facade
   * tiles chip one hp at `chip` chance (never the last, so walking alone brings nothing down). Mini-game buildings too.
   */
  rattle(x0: number, x1: number, top: number, glass: number, chip: number) {
    for (const b of this.buildings) {
      if (!b.floors.length || b.right < x0 || b.x > x1) continue;
      const colors = STYLE_DEBRIS[b.style];
      for (const floor of b.floors) {
        if (floor.y + floor.tiles.length * 8 < top) continue;
        floor.tiles.forEach((row, r) =>
          row.forEach((t, c) => {
            const cx = b.x + c * 8 + 4;
            const cy = floor.y + r * 8 + 4;
            if (t.state >= 3 || cx < x0 || cx > x1 || cy < top) return;
            const isGlass = t.type === 'window' || t.type === 'windowLit';
            if (isGlass && Math.random() < glass) {
              t.hp = 0;
              t.state = 3;
              b.refreshTile(t);
              this.fx.glass(cx, cy, 5, 0);
            } else if (!isGlass && t.hp > 1 && Math.random() < chip) {
              t.hp--;
              t.state = t.hp > t.maxHp * 0.66 ? 0 : t.hp > t.maxHp * 0.33 ? 1 : 2;
              b.refreshTile(t);
              this.fx.debris(cx, cy, colors, 3, 60);
            }
          }),
        );
      }
    }
  }

  /** Knock out the whole column of a storey so a person fits in the hole. */
  private openHole(hit: TileHit) {
    const { building: b, floor, col } = hit;
    for (let r = 0; r < floor.tiles.length; r++) {
      const t = floor.tiles[r][col];
      if (t.state >= 3) continue;
      t.hp = 0;
      t.state = 3;
      b.refreshTile(t);
      this.fx.debris(b.x + col * 8 + 4, floor.y + r * 8 + 4, STYLE_DEBRIS[b.style], 6, 110);
    }
  }

  /** Blood (or anything sticky) hitting a facade leaves a stain. Used as the particle wall test. */
  stainAt(x: number, y: number, tint: number): boolean {
    if (this.stainScreen) return this.stainScreen(x, y, tint);
    const hit = this.tileAt(x, y);
    if (!hit) return false;
    hit.building.addStain(hit, x, y, tint);
    return true;
  }

  private checkFloor(b: Building, index: number) {
    const st = this.state.get(b)!;
    if (st.busy) return; // re-checked after landing
    const floor = b.floors[index];
    if (floor && floor.destroyedRatio() >= FLOOR_COLLAPSE_RATIO) this.collapseFloor(b, index);
  }

  // ---------------------------------------------------------------- collapse

  /**
   * A super attack hits a building: leveled, unless it houses a mini-game that hasn't been played. That one is only
   * battered (`SuperTuning.batter` of its facade knocked out or cracked) and every storey stays up. True if leveled.
   */
  superHit(b: Building, intervalMs = 140, dir = 0): boolean {
    if (!b.minigame || b.minigame.spent) {
      b.doomed = true;
      this.levelBuilding(b, intervalMs);
      return true;
    }
    this.batter(b, dir);
    return false;
  }

  /**
   * A twister hits it (Monika's super): blown apart and flung away `dir`: every storey bursts at once, debris and glass
   * thrown hard that way and up, a few big chunks flung after them. Mini-game buildings are only battered.
   */
  blowAway(b: Building, dir: number) {
    if (b.minigame && !b.minigame.spent) return this.batter(b, dir);
    const colors = STYLE_DEBRIS[b.style];
    for (const floor of b.floors) {
      const y = floor.y + FLOOR_HEIGHT / 2;
      for (let k = 0; k < Math.max(1, Math.round(b.cols / 4)); k++) {
        const x = b.x + Math.random() * b.width;
        this.fx.debris(x, y, colors, 10, 300, dir);
        this.fx.glass(x, y, 3, dir);
      }
      for (let i = 0; i < 2; i++) this.spawnChunk(b.x + Math.random() * b.width, y, b.style, dir);
    }
    b.doomed = true;
    this.levelBuilding(b, 30);
  }

  /** Knock out / crack about half the facade, without letting any storey reach its collapse point. */
  private batter(b: Building, dir: number) {
    const colors = STYLE_DEBRIS[b.style];
    for (const floor of b.floors) {
      const tiles = floor.tiles.flat().filter((t) => t.state < 3);
      const total = floor.tiles.flat().length;
      // holes allowed before this storey would give way
      let holes = Math.max(0, Math.ceil(total * FLOOR_COLLAPSE_RATIO) - 1 - (total - tiles.length));
      Phaser.Utils.Array.Shuffle(tiles);
      for (const t of tiles.slice(0, Math.round(tiles.length * SuperTuning.batter))) {
        if (holes > 0 && Math.random() < 0.6) {
          holes--;
          t.hp = 0;
          t.state = 3;
        } else {
          t.hp = Math.max(1, Math.min(t.hp, Math.ceil(t.maxHp * 0.3)));
          t.state = 2;
        }
        b.refreshTile(t);
      }
      const y = floor.y + (floor.tiles.length * 8) / 2;
      this.fx.debris(b.x + b.width / 2, y, colors, 16, 150, dir);
      this.fx.dust(b.x + b.width / 2, y, 6, 4, 30);
    }
  }

  /** Super attack: bring a whole building down, storey after storey from the top. */
  levelBuilding(b: Building, intervalMs = 140) {
    const next = () => {
      if (!b.floors.length || !this.has(b)) return;
      this.collapseFloor(b, b.floors.length - 1, true);
      if (b.floors.length) this.scene.time.delayedCall(intervalMs, next);
    };
    next();
  }

  /** `quiet`: part of a big cascade (super attacks) — no hit-stop, so it doesn't turn to slow motion. */
  collapseFloor(b: Building, index: number, quiet = false) {
    const floor = b.floors[index];
    if (!floor) return;
    const st = this.state.get(b)!;
    const colors = STYLE_DEBRIS[b.style];
    const top = floor.y;
    const midY = top + FLOOR_HEIGHT / 2;

    // Burst every remaining tile of the storey.
    for (let r = 0; r < ROWS_PER_FLOOR; r++) {
      for (let c = 0; c < b.cols; c++) {
        const t = floor.tiles[r][c];
        if (t.state >= 3) continue;
        const tx = b.x + c * 8 + 4;
        const ty = top + r * 8 + 4;
        this.fx.debris(tx, ty, colors, 3, 110);
        if (t.type === 'window' || t.type === 'windowLit') this.fx.glass(tx, ty, 3);
      }
    }
    this.fx.dustWave(b.x + b.width / 2, midY + 6, b.width, 40);
    this.fx.dust(b.x + b.width / 2, midY, 24, b.width / 2, 35);

    if (!b.fake) {
      // Occupants: a few tiny pixel people flung out, and one or two real ones.
      const spill = Math.min(b.occupants, 3);
      b.occupants -= spill;
      // ...and everybody else in there is crushed between the slabs
      const dead = BuildingTuning.floorKillsMin + Math.floor(Math.random() * (BuildingTuning.floorKillsMax - BuildingTuning.floorKillsMin + 1));
      this.fx.tinyPeople(b.x + b.width / 2, midY, Math.min(24, 6 + Math.floor(dead / 3)), b.width / 2);
      this.fx.blood(b.x + b.width / 2, midY + 4, 40 + dead, 160, 0, 0.9);
      this.events.emitT('kill', dead, false);
      this.events.emitT('score', Score.squish * dead, b.x + b.width / 2, midY - 20);
      for (let i = 0; i < spill; i++) {
        this.events.emitT('eject', b.x + 4 + Math.random() * (b.width - 8), midY, Math.random() < 0.5 ? -1 : 1);
      }
    }

    // A couple of big Matter chunks.
    for (let i = 0; i < 2; i++) this.spawnChunk(b.x + Math.random() * b.width, midY, b.style);

    floor.blitter.destroy();
    b.floors.splice(index, 1);
    // gore and splats lying on the roof lose their footing
    // (floors above this one drop a storey, so the roof ends up one storey lower either way)
    this.fx.release(b.x - 2, -1000, b.right + 2, GROUND_Y - b.floors.length * FLOOR_HEIGHT - 3);

    this.cam.shake(0.45);
    if (!quiet) this.hitStop.trigger(3);
    this.popups.word('collapse', b.x + b.width / 2, midY - 10);
    if (!b.fake) this.events.emitT('score', Score.floorCollapsed, b.x + b.width / 2, midY);
    this.events.emitT('quake', b.x + b.width / 2, GROUND_Y, 220);

    if (b.leveled) {
      if (!b.fake) this.onLeveled(b);
      return;
    }

    // Everything above drops one storey.
    const above = b.floors.slice(index);
    if (!above.length) {
      this.scene.time.delayedCall(160, () => this.recheck(b));
      return;
    }
    st.busy = true;
    const duration = 260;
    above.forEach((f, k) => {
      f.dropping = true;
      const targetY = GROUND_Y - (index + k + 1) * FLOOR_HEIGHT;
      this.scene.tweens.add({
        targets: f.blitter,
        y: targetY,
        duration,
        ease: 'Quad.easeIn',
        onComplete: () => {
          f.dropping = false;
          f.blitter.y = targetY;
          if (k === 0) this.onFloorsLanded(b, index);
        },
      });
    });
  }

  private onFloorsLanded(b: Building, index: number) {
    const st = this.state.get(b)!;
    const landed = b.floors[index];
    if (!landed) {
      st.busy = false;
      return;
    }
    const bottom = landed.y + FLOOR_HEIGHT;
    this.fx.dustWave(b.x + b.width / 2, bottom, b.width + 16, 36);
    this.fx.debris(b.x + b.width / 2, bottom, STYLE_DEBRIS[b.style], 16, 120);
    this.cam.shake(0.5);
    this.hitStop.trigger(4);
    this.events.emitT('quake', b.x + b.width / 2, GROUND_Y, 200);

    // The jolt cracks the floors at the seam; this can chain into another collapse.
    for (const fi of [index, index - 1]) {
      const f = b.floors[fi];
      if (!f) continue;
      for (const row of f.tiles) {
        for (const t of row) {
          if (t.state >= 3 || Math.random() > 0.3) continue;
          t.hp -= 1 + (Math.random() < 0.3 ? 1 : 0);
          if (t.hp <= 0) {
            t.state = 3;
          } else {
            t.state = t.hp > t.maxHp * 0.66 ? 0 : t.hp > t.maxHp * 0.33 ? 1 : 2;
          }
          b.refreshTile(t);
        }
      }
    }
    st.busy = false;
    // Check after a beat so chains read as separate thumps.
    this.scene.time.delayedCall(160, () => this.recheck(b));
  }

  /** Collapse the lowest storey that is past the threshold, if any. */
  private recheck(b: Building) {
    if (this.state.get(b)!.busy) return;
    for (let i = 0; i < b.floors.length; i++) {
      if (b.floors[i].destroyedRatio() >= FLOOR_COLLAPSE_RATIO) {
        this.collapseFloor(b, i);
        return;
      }
    }
  }

  private onLeveled(b: Building) {
    const cx = b.x + b.width / 2;
    this.fx.dustWave(cx, GROUND_Y, b.width + 30, 70);
    this.fx.debris(cx, GROUND_Y - 6, STYLE_DEBRIS[b.style], 40, 160);
    this.cam.shake(0.8);
    this.hitStop.trigger(4);
    this.popups.comment('LEVELED!', cx, GROUND_Y - 60);
    this.events.emitT('score', Score.buildingLeveled, cx, GROUND_Y - 40);
    this.events.emitT('leveled', cx);
    this.rubblePile(b);
  }

  /** What's left standing: a heap of the building's own rubble, pushed up out of the dust. */
  private rubblePile(b: Building) {
    const x0 = b.x - 4;
    const n = Math.max(2, Math.ceil((b.width + 8) / 16));
    const step = (b.width + 8 - 16) / (n - 1);
    for (let i = 0; i < n; i++) {
      const part = i === 0 ? 'left' : i === n - 1 ? 'right' : RUBBLE_PARTS[1 + ((i * 7 + b.cols) % 3)];
      const img = this.scene.add
        .image(Math.round(x0 + i * step), GROUND_Y + 30, 'rubble', Assets.frame('rubble', rubbleFrame(b.style, part)))
        .setOrigin(0, 1)
        .setDepth(Depth.buildings)
        .setFlipX(i > 0 && i < n - 1 && (i & 1) === 1);
      this.scene.tweens.add({ targets: img, y: GROUND_Y + 3, duration: 380, delay: 60 + Math.random() * 120, ease: 'Back.Out' });
    }
  }

  // ---------------------------------------------------------------- matter chunks

  /** `fling`: thrown hard that way (a twister), else a little tumble. */
  spawnChunk(x: number, y: number, style: BuildingStyle, fling = 0) {
    if (this.chunks.length >= MAX_CHUNKS) {
      const old = this.chunks.shift();
      old?.img.destroy();
    }
    const frame = Assets.frame('debris', `${style}${Math.random() < 0.5 ? 0 : 1}`);
    const img = this.scene.matter.add.image(x, y, 'debris', frame, {
      restitution: 0.25,
      friction: 0.7,
      density: 0.004,
      chamfer: { radius: 3 },
    });
    img.setDepth(Depth.debris);
    if (fling) img.setVelocity(fling * (5 + Math.random() * 5), -4 - Math.random() * 4);
    else img.setVelocity((Math.random() - 0.5) * 4, -1 - Math.random() * 2.5);
    img.setAngularVelocity((Math.random() - 0.5) * 0.3);
    this.chunks.push({ img, born: this.scene.time.now });
  }

  update(now: number) {
    for (let i = this.chunks.length - 1; i >= 0; i--) {
      const c = this.chunks[i];
      const age = now - c.born;
      if (age > CHUNK_LIFE_MS) {
        c.img.setAlpha(1 - (age - CHUNK_LIFE_MS) / 600);
        if (age > CHUNK_LIFE_MS + 600) {
          c.img.destroy();
          this.chunks.splice(i, 1);
        }
      }
    }
  }
}
