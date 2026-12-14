import type * as Phaser from 'phaser';
import { GAME_WIDTH, WORLD_WIDTH } from '../config/game';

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

  constructor(private cam: Phaser.Cameras.Scene2D.Camera) {
    cam.setRoundPixels(true);
  }

  snapTo(x: number) {
    this.baseX = this.clamp(x - GAME_WIDTH / 2);
  }

  /** 0..1; adds trauma. Small hits ~0.15, punches ~0.25, collapses ~0.6. */
  shake(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  get scrollY(): number {
    return Math.round(this.baseY);
  }

  /** `topY` = world Y of the top of the giant's head. */
  update(dt: number, targetX: number, facing: number, topY = 0) {
    const goalY = Math.min(0, topY - 14);
    this.baseY += (goalY - this.baseY) * Math.min(1, dt * 4);
    this.lookAhead += (facing * 40 - this.lookAhead) * Math.min(1, dt * 2);
    const goal = this.clamp(targetX + this.lookAhead - GAME_WIDTH / 2);
    this.baseX += (goal - this.baseX) * Math.min(1, dt * 6);

    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const s = this.trauma * this.trauma;
    const ox = Math.round((Math.random() * 2 - 1) * 7 * s);
    const oy = Math.round((Math.random() * 2 - 1) * 5 * s);
    this.cam.scrollX = Math.round(this.baseX) + ox;
    this.cam.scrollY = Math.round(this.baseY) + oy;
  }

  private clamp(x: number) {
    return Math.max(0, Math.min(WORLD_WIDTH - GAME_WIDTH, x));
  }
}
