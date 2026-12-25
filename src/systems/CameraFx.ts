import * as Phaser from 'phaser';
import { ChromaFilter } from './render/ChromaFilter';
import { CameraTuning, GAME_HEIGHT, GAME_WIDTH, RES, World } from '../config/game';

/** A cinematic close-up (mini-games): centre on (x, y) at an integer zoom. */
export interface CamFocus {
  x: number;
  y: number;
  zoom: number;
  /** Dutch angle in radians (eased in/out). */
  tilt?: number;
  /** 0..1: lens look (chromatic aberration + vignette). */
  lens?: number;
}

/**
 * Owns the main camera's scroll so it is ALWAYS on whole pixels.
 * - Smooth horizontal follow with look-ahead in the facing direction.
 * - Rises (never sinks below the street view) to keep the giant's head on screen.
 * - Trauma-based screen shake (offsets are integers, applied after rounding).
 */
export class CameraFx {
  private baseX = 0;
  /** Vertical scroll: 0 = street view; negative when following a giant's head up high. */
  private baseY = 0;
  private trauma = 0;
  private lookAhead = 0;
  /** Px the view is pushed right of the giant (eased): a comic page covers the right of the screen. */
  aside = 0;
  private asideNow = 0;
  private focusOn: CamFocus | null = null;
  private zoom = 1;
  private tilt = 0;
  private lens = 0;
  /** Extra one-off lens kick (decays): impacts make the colours split. */
  private lensKick = 0;
  /** A one-off rocking of the camera (radians, decays while it swings back and forth). */
  private wob = 0;
  private wobT = 0;
  private chroma: ChromaFilter | null = null;
  /** A timed cinematic mood outside close-ups (super attacks). */
  private moodTilt = 0;
  private moodLens = 0;
  private moodTime = 0;
  private vignette: Phaser.Filters.Vignette | null = null;

  constructor(private cam: Phaser.Cameras.Scene2D.Camera) {
    cam.setRoundPixels(true);
    this.chroma = ChromaFilter.attach(cam);
    if (this.chroma) {
      this.vignette = cam.filters.internal.addVignette(0.5, 0.5, 0.85, 0);
      this.chroma.active = false;
      this.vignette.active = false;
    }
  }

  /** Dutch angle + lens for `seconds` while following normally (eases in and out). */
  mood(tilt: number, lens: number, seconds: number) {
    this.moodTilt = tilt;
    this.moodLens = lens;
    this.moodTime = seconds;
  }

  /** Rock the camera: a quick swing to one side (radians, sign = which way) that settles back. */
  wobble(amount: number) {
    this.wob = Phaser.Math.Clamp(this.wob + amount, -0.12, 0.12);
    this.wobT = 0;
  }

  /** A burst of colour fringing (0..1), e.g. on a big impact. */
  lensHit(amount: number) {
    this.lensKick = Math.min(1, this.lensKick + amount);
  }

  snapTo(x: number) {
    this.baseX = this.clamp(x - GAME_WIDTH / 2);
  }

  /** Close up on a point (null = back to following the giant). */
  focus(f: CamFocus | null) {
    this.focusOn = f;
  }

  /** Jump straight to the focus point (a cut instead of a pan). */
  snap() {
    if (!this.focusOn) return;
    this.baseX = this.focusOn.x - GAME_WIDTH / 2;
    this.baseY = this.focusOn.y - GAME_HEIGHT / 2;
  }

  /** 0..1; adds trauma. Small hits ~0.15, punches ~0.25, collapses ~0.6. */
  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** Scroll in view units (the view's centre is scroll + GAME_WIDTH/2, like a GAME_WIDTH-wide camera). */
  get scrollX(): number {
    return Math.round(this.baseX);
  }

  get scrollY(): number {
    return Math.round(this.baseY);
  }

  /** The current zoom (eased). */
  get zoomNow(): number {
    return this.zoom;
  }

  /** Scroll Y that puts the street at the bottom of the view at the current zoom (0 at zoom 1), lowered by `streetDrop`. */
  get streetY(): number {
    return GAME_HEIGHT / 2 - GAME_HEIGHT / (2 * this.zoom) + this.streetDrop;
  }

  /**
   * Zoomed out, the news ticker would hide most of the (now thin) street: the view drops by up to the ticker's height
   * (in world px) so the whole street shows above it, easing in with the zoom.
   */
  get streetDrop(): number {
    const k = Math.max(0, Math.min(1, (1 - this.zoom) / (1 - CameraTuning.wideZoom)));
    return Math.round((CameraTuning.tickerH / this.zoom) * k);
  }

  /** `topY` = world Y of the top of the giant's head; `size` = her size (grown big, the view widens). */
  update(dt: number, targetX: number, facing: number, topY = 0, size = 1) {
    // zoom: ease towards the target, then lock onto the exact value (crisp pixels)
    this.moodTime = Math.max(0, this.moodTime - dt);
    const mood = this.moodTime > 0;
    // tilted, the corners would show past the world: zoom in just enough to cover them
    const a = Math.abs(this.moodTilt);
    const base = size > CameraTuning.wideAt ? CameraTuning.wideZoom : 1;
    const zTarget = this.focusOn?.zoom ?? base * (mood ? Math.cos(a) + (GAME_WIDTH / GAME_HEIGHT) * Math.sin(a) + 0.01 : 1);
    this.zoom += (zTarget - this.zoom) * Math.min(1, dt * (this.focusOn ? 8 : CameraTuning.zoomEase));
    if (Math.abs(zTarget - this.zoom) < 0.02) this.zoom = zTarget;
    this.cam.setZoom(this.zoom * RES);
    this.updateLens(dt);

    if (this.focusOn) {
      // the camera zooms around the view centre, so centring = scroll to (point - half view)
      const gx = this.focusOn.x - GAME_WIDTH / 2;
      const gy = this.focusOn.y - GAME_HEIGHT / 2;
      this.baseX += (gx - this.baseX) * Math.min(1, dt * 7);
      this.baseY += (gy - this.baseY) * Math.min(1, dt * 7);
      this.applyShake(dt);
      return;
    }
    // the street stays at the bottom; rise further if the head would leave the top
    const half = GAME_HEIGHT / (2 * this.zoom) - GAME_HEIGHT / 2;
    const goalY = Math.min(this.streetY, topY - 14 + half);
    this.baseY += (goalY - this.baseY) * Math.min(1, dt * 4);
    this.lookAhead += (facing * 40 - this.lookAhead) * Math.min(1, dt * 2);
    this.asideNow += (this.aside - this.asideNow) * Math.min(1, dt * 4);
    const goal = this.clamp(targetX + this.lookAhead + this.asideNow / this.zoom - GAME_WIDTH / 2);
    this.baseX += (goal - this.baseX) * Math.min(1, dt * 6);

    this.applyShake(dt);
  }

  private updateLens(dt: number) {
    const k = Math.min(1, dt * 5);
    const mood = !this.focusOn && this.moodTime > 0;
    this.tilt += ((this.focusOn ? (this.focusOn.tilt ?? 0) : mood ? this.moodTilt : 0) - this.tilt) * k;
    if (Math.abs(this.tilt) < 0.001) this.tilt = 0;
    this.wobT += dt;
    this.wob *= Math.exp(-dt * 7);
    if (Math.abs(this.wob) < 0.0005) this.wob = 0;
    this.cam.setRotation(this.tilt + this.wob * Math.cos(this.wobT * 28));
    this.lens += ((this.focusOn ? (this.focusOn.lens ?? 0) : mood ? this.moodLens : 0) - this.lens) * k;
    this.lensKick = Math.max(0, this.lensKick - dt * 2.5);
    const l = Math.min(1.5, this.lens + this.lensKick * 1.5);
    if (this.chroma && this.vignette) {
      const on = l > 0.01;
      this.chroma.active = on;
      this.vignette.active = on;
      this.chroma.amount = 0.007 * l;
      this.vignette.strength = CameraTuning.vignette * Math.min(1, l);
    }
  }

  private applyShake(dt: number) {
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const s = this.trauma * this.trauma;
    const ox = Math.round((Math.random() * 2 - 1) * 7 * s);
    const oy = Math.round((Math.random() * 2 - 1) * 5 * s);
    // the canvas is RES times the view, zoomed around its own centre: shift scroll so the view
    // centre stays at base + half a view
    this.cam.scrollX = Math.round(this.baseX) + ox - GAME_WIDTH * (RES - 1) / 2;
    this.cam.scrollY = Math.round(this.baseY) + oy - GAME_HEIGHT * (RES - 1) / 2;
  }

  private clamp(x: number) {
    // zoomed out, the view is wider than the scroll suggests (it zooms around the centre)
    // (it may show up to `apron` px of the empty street past either end)
    const m = Math.max(0, GAME_WIDTH / (2 * this.zoom) - GAME_WIDTH / 2 - CameraTuning.apron);
    return Math.max(m, Math.min(World.width - GAME_WIDTH - m, x));
  }
}
