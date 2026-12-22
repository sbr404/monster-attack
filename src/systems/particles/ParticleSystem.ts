import * as Phaser from 'phaser';
import { Assets } from '../../assets/AssetLoader';
import type { ParticleFrame } from '../../assets/art/particles';
import { GROUND_Y, World } from '../../config/game';

/** What a particle does when it reaches its floor line. */
export enum GroundMode {
  /** Fall through (dust, sparks). */
  None = 0,
  /** Bounce with `bounce`, slide with friction, then rest until life ends. */
  Bounce = 1,
  /** Die and leave a splat decal (blood). */
  Splat = 2,
  /** Die instantly. */
  Die = 3,
}

/** Built-in per-particle frame animations. */
export enum Anim {
  None = 0,
  /** dust3 → dust9 as it ages. */
  DustGrow = 1,
  /** Fake rotation by toggling flips (pixel art can't rotate cleanly). */
  Tumble = 2,
  /** Flicker on/off. */
  Flicker = 3,
}

export interface EmitConfig {
  frame: ParticleFrame;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  /** Seconds. */
  life?: number;
  tint?: number;
  /** px/s². */
  gravity?: number;
  /** Fraction of velocity lost per second (0..1). */
  drag?: number;
  bounce?: number;
  ground?: GroundMode;
  /** World Y of this particle's floor. Defaults to the street, spread a little for depth. */
  floorY?: number;
  /** Fade alpha over the last 30% of life. */
  fade?: boolean;
  anim?: Anim;
  alpha?: number;
  /** Colour of the decal left by GroundMode.Splat. Defaults to `tint`. */
  splatTint?: number;
  /**
   * Chance per second (0..∞, e.g. 4 = very likely) that this particle sticks
   * to a building facade it flies in front of (see `wallHit`). Blood uses this.
   */
  stick?: number;
}

/** Return true if (x, y) is over a wall and a stain was left there. */
export type WallHitFn = (x: number, y: number, tint: number) => boolean;

const FLAG_ALIVE = 1;
const FLAG_FADE = 2;
const FLAG_RESTING = 4;
const FLAG_STICKY = 8;

const DUST_FRAMES: ParticleFrame[] = ['dust3', 'dust5', 'dust7', 'dust9'];
const SPLAT_FRAMES: ParticleFrame[] = ['splatS', 'splatM', 'splatM', 'splatL'];

/**
 * Pooled, physics-free particle system.
 *
 * Data lives in struct-of-arrays typed arrays; each slot owns one Blitter Bob
 * created up front, so emitting never allocates. When the pool is full the
 * oldest slot (round-robin) is recycled. Thousands of particles are cheap.
 */
export class ParticleSystem {
  readonly capacity: number;
  readonly blitter: Phaser.GameObjects.Blitter;
  /** Where blood (GroundMode.Splat) leaves its decals. Defaults to itself. */
  splatTarget: ParticleSystem = this;
  /** Facade test for sticky particles (set by the game scene). */
  wallHit: WallHitFn | null = null;
  /**
   * The roof under x (null = none): a particle landing on a raised floor (a deck, a roof) only
   * stops if there really is one there, else it keeps falling to whatever is below.
   */
  roofAt: ((x: number) => number | null) | null = null;
  /**
   * Set by a mini-game set (El Train's car): the floor under a particle emitted at (x, y), or null for the
   * usual one. While set it overrides `roofAt`.
   */
  floorAt: ((x: number, y: number, ground: GroundMode) => number | null) | null = null;
  /** Set by a mini-game set: a splat landed at (x, y); return true if the set took it (no decal). */
  onSplat: ((x: number, y: number, tint: number) => boolean) | null = null;

  private x: Float32Array;
  private y: Float32Array;
  private vx: Float32Array;
  private vy: Float32Array;
  private life: Float32Array;
  private maxLife: Float32Array;
  private gravity: Float32Array;
  private drag: Float32Array;
  private bounce: Float32Array;
  private floorY: Float32Array;
  private baseAlpha: Float32Array;
  private tint: Uint32Array;
  private splatTint: Uint32Array;
  private stick: Float32Array;
  private flags: Uint8Array;
  private ground: Uint8Array;
  private anim: Uint8Array;
  private bobs: Phaser.GameObjects.Bob[] = [];
  private free: Int32Array;
  private freeTop: number;
  private stealCursor = 0;
  private frameIdx = new Map<string, number>();
  private time = 0;
  alive = 0;

  constructor(scene: Phaser.Scene, capacity: number, depth: number) {
    this.capacity = capacity;
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.vx = new Float32Array(capacity);
    this.vy = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.maxLife = new Float32Array(capacity);
    this.gravity = new Float32Array(capacity);
    this.drag = new Float32Array(capacity);
    this.bounce = new Float32Array(capacity);
    this.floorY = new Float32Array(capacity);
    this.baseAlpha = new Float32Array(capacity);
    this.tint = new Uint32Array(capacity);
    this.splatTint = new Uint32Array(capacity);
    this.stick = new Float32Array(capacity);
    this.flags = new Uint8Array(capacity);
    this.ground = new Uint8Array(capacity);
    this.anim = new Uint8Array(capacity);
    this.free = new Int32Array(capacity);
    this.freeTop = capacity;

    this.blitter = scene.add.blitter(0, 0, 'particles').setDepth(depth);
    for (let i = 0; i < capacity; i++) {
      this.bobs.push(this.blitter.create(0, 0, 0, false));
      this.free[i] = capacity - 1 - i;
    }
  }

  private frame(name: string): number {
    let f = this.frameIdx.get(name);
    if (f === undefined) {
      f = Assets.frame('particles', name);
      this.frameIdx.set(name, f);
    }
    return f;
  }

  private allocate(): number {
    if (this.freeTop > 0) return this.free[--this.freeTop];
    // Pool exhausted: recycle the next slot round-robin (roughly the oldest).
    const i = this.stealCursor;
    this.stealCursor = (this.stealCursor + 1) % this.capacity;
    this.alive--;
    return i;
  }

  emit(c: EmitConfig): number {
    const i = this.allocate();
    this.alive++;
    this.x[i] = c.x;
    this.y[i] = c.y;
    this.vx[i] = c.vx ?? 0;
    this.vy[i] = c.vy ?? 0;
    const life = c.life ?? 1;
    this.life[i] = life;
    this.maxLife[i] = life;
    this.gravity[i] = c.gravity ?? 0;
    this.drag[i] = c.drag ?? 0;
    this.bounce[i] = c.bounce ?? 0.3;
    this.floorY[i] = c.floorY ?? this.floorAt?.(c.x, c.y, c.ground ?? GroundMode.None) ?? GROUND_Y + Math.random() * 16;
    this.baseAlpha[i] = c.alpha ?? 1;
    this.tint[i] = c.tint ?? 0xffffff;
    this.splatTint[i] = c.splatTint ?? this.tint[i];
    this.stick[i] = c.stick ?? 0;
    this.flags[i] = FLAG_ALIVE | (c.fade === false ? 0 : FLAG_FADE) | (c.stick ? FLAG_STICKY : 0);
    this.ground[i] = c.ground ?? GroundMode.None;
    this.anim[i] = c.anim ?? Anim.None;

    const bob = this.bobs[i];
    bob.setFrame(this.frame(c.frame));
    bob.setTint(this.tint[i]);
    bob.setAlpha(this.baseAlpha[i]);
    bob.resetFlip();
    bob.setVisible(true);
    bob.x = Math.round(c.x) - 4;
    bob.y = Math.round(c.y) - 4;
    return i;
  }

  private kill(i: number) {
    this.flags[i] = 0;
    this.bobs[i].setVisible(false);
    this.free[this.freeTop++] = i;
    this.alive--;
  }

  update(dt: number) {
    this.time += dt;
    const flick = (Math.floor(this.time * 30) & 1) === 0;
    const { x, y, vx, vy, flags } = this;
    for (let i = 0; i < this.capacity; i++) {
      const f = flags[i];
      if (!(f & FLAG_ALIVE)) continue;

      const life = (this.life[i] -= dt);
      if (life <= 0 || x[i] < -64 || x[i] > World.width + 64) {
        this.kill(i);
        continue;
      }

      if (!(f & FLAG_RESTING)) {
        const d = this.drag[i];
        if (d > 0) {
          const k = Math.max(0, 1 - d * dt);
          vx[i] *= k;
          vy[i] *= k;
        }
        vy[i] += this.gravity[i] * dt;
        x[i] += vx[i] * dt;
        y[i] += vy[i] * dt;

        // splat against a building facade
        if (f & FLAG_STICKY && this.wallHit && Math.random() < this.stick[i] * dt) {
          if (this.wallHit(x[i], y[i], this.splatTint[i])) {
            this.kill(i);
            continue;
          }
        }

        const gm = this.ground[i];
        if (gm !== GroundMode.None && vy[i] > 0 && y[i] >= this.floorY[i] && this.floorY[i] < GROUND_Y - 2 && this.roofAt && !this.floorAt) {
          // landing up high: is there anything to land on here?
          const r = this.roofAt(x[i]);
          if (r === null || Math.abs(r - this.floorY[i]) > 4) this.floorY[i] = r !== null && r > y[i] ? r : GROUND_Y + Math.random() * 16;
        }
        if (gm !== GroundMode.None && vy[i] > 0 && y[i] >= this.floorY[i]) {
          y[i] = this.floorY[i];
          if (gm === GroundMode.Splat) {
            if (!this.onSplat?.(x[i], y[i], this.splatTint[i])) this.splatTarget.splat(x[i], y[i], this.splatTint[i]);
            this.kill(i);
            continue;
          } else if (gm === GroundMode.Die || this.floorY[i] > GROUND_Y + 40) {
            // (a floor below the picture: nothing there to see bounce)
            this.kill(i);
            continue;
          }
          // bounce
          vy[i] = -vy[i] * this.bounce[i];
          vx[i] *= 0.6;
          if (Math.abs(vy[i]) < 18) {
            vy[i] = 0;
            vx[i] = 0;
            flags[i] |= FLAG_RESTING;
            if (this.anim[i] === Anim.Tumble) this.anim[i] = Anim.None;
          }
        }
      }

      const bob = this.bobs[i];
      bob.x = Math.round(x[i]) - 4;
      bob.y = Math.round(y[i]) - 4;

      const t = 1 - life / this.maxLife[i]; // 0 → 1 over lifetime
      switch (this.anim[i]) {
        case Anim.DustGrow:
          bob.setFrame(this.frame(DUST_FRAMES[Math.min(3, Math.floor(t * 4.5))]));
          break;
        case Anim.Tumble: {
          const phase = Math.floor((this.time * 12 + i) % 4);
          bob.flipX = phase === 1 || phase === 2;
          bob.flipY = phase >= 2;
          break;
        }
        case Anim.Flicker:
          bob.setVisible(flick || t < 0.3);
          break;
      }
      if (f & FLAG_FADE && t > 0.7) bob.setAlpha(this.baseAlpha[i] * (1 - (t - 0.7) / 0.3));
    }
  }

  /** Leave a blood (or any colour) splat decal on the ground. */
  splat(x: number, y: number, tint: number) {
    this.emit({
      frame: SPLAT_FRAMES[(Math.random() * SPLAT_FRAMES.length) | 0],
      x,
      y,
      tint,
      life: 25 + Math.random() * 15,
      ground: GroundMode.None,
    });
  }

  /**
   * Whatever lies still inside the rect lost what it was lying on (a roof came down, a
   * set was struck): resting bits fall to the street, flat decals fade out over `fadeS`.
   * `keep(x, y)` spares the ones that are still supported; `floor` is where the dropped bits land (default: the street).
   */
  release(x0: number, y0: number, x1: number, y1: number, fadeS = 0.4, keep?: (x: number, y: number) => boolean, floor?: number) {
    const { x, y, vx, vy, flags } = this;
    for (let i = 0; i < this.capacity; i++) {
      const f = flags[i];
      if (!(f & FLAG_ALIVE) || x[i] < x0 || x[i] > x1 || y[i] < y0 || y[i] > y1) continue;
      const resting = (f & FLAG_RESTING) !== 0;
      const decal = !resting && vx[i] === 0 && vy[i] === 0 && this.gravity[i] === 0;
      if (!resting && !decal) continue;
      if (keep?.(x[i], y[i])) continue;
      if (resting) {
        flags[i] = f & ~FLAG_RESTING;
        vy[i] = 10;
        if (this.gravity[i] === 0) this.gravity[i] = 420;
        this.floorY[i] = floor ?? GROUND_Y + Math.random() * 16;
        if (this.ground[i] === GroundMode.None) this.ground[i] = GroundMode.Bounce;
      } else {
        this.maxLife[i] = fadeS / 0.3;
        this.life[i] = Math.min(this.life[i], fadeS);
        flags[i] = f | FLAG_FADE;
      }
    }
  }

  /** Remove every particle inside a rect at once (a mini-game set shot over the street). */
  clearRect(x0: number, y0: number, x1: number, y1: number) {
    for (let i = 0; i < this.capacity; i++) {
      if (!(this.flags[i] & FLAG_ALIVE)) continue;
      const x = this.x[i];
      const y = this.y[i];
      if (x >= x0 && x <= x1 && y >= y0 && y <= y1) this.kill(i);
    }
  }

  clear() {
    for (let i = 0; i < this.capacity; i++) if (this.flags[i] & FLAG_ALIVE) this.kill(i);
  }
}
