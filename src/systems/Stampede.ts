import * as Phaser from 'phaser';
import { GROUND_Y, StadiumTuning as T } from '../config/game';
import type { Civilian } from '../entities/Civilian';
import type { CrowdSystem } from './CrowdSystem';
import type { GameEvents } from './GameEvents';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';

const CHANTS = ['RUN!', 'HOMEFIELD ADVANTAGE!', 'GO TEAM!', 'NOT THE MASCOT!', 'REFEREE!', 'AAAAH!', 'DEFENSE!', 'HUT HUT HUT!'];

/**
 * Level 4's finale: the stadium's gate has burst and its fans pour out onto the street, a steady flood of tinies to
 * stomp. Fans that get far enough away escape. When every one of them is out (squished, eaten or escaped) it's over;
 * a `finale` level is won then. The HUD shows how many are left (registry `fansLeft`).
 * A `StadiumTuning.snackAt` share of the way out, Stadium Snack takes over (GameScene).
 */
export class Stampede {
  private inside = T.fans;
  private fans = new Set<Civilian>();
  private acc = 0;
  escaped = 0;
  done = false;
  /** Stadium Snack is running: nobody moves out here. */
  paused = false;

  constructor(
    private registry: Phaser.Data.DataManager,
    private gate: number,
    private crowd: CrowdSystem,
    private fx: Effects,
    private popups: Popups,
    private events: GameEvents,
  ) {
    registry.set('fansLeft', T.fans * T.countAs);
  }

  update(dt: number) {
    if (this.done || this.paused) return;
    // out of the gate, a few at a time
    this.acc += dt * T.rate;
    while (this.acc >= 1 && this.inside > 0 && this.fans.size < T.alive) {
      this.acc -= 1;
      this.inside--;
      const c = this.crowd.spawn(this.gate + Phaser.Math.Between(-16, 16));
      c.mode = 'panic';
      c.panicTime = 1e9;
      c.dir = Math.random() < 0.8 ? -1 : 1;
      c.runSpeed = Phaser.Math.Between(T.speed[0], T.speed[1]);
      this.fans.add(c);
    }
    this.acc = Math.min(this.acc, 1);
    if (this.inside > 0 && Math.random() < dt * 3) this.fx.dust(this.gate + Phaser.Math.Between(-18, 18), GROUND_Y - 2, 2);
    if (Math.random() < dt * 1.5) this.popups.squeal(CHANTS[(Math.random() * CHANTS.length) | 0], this.gate + Phaser.Math.Between(-60, 20), GROUND_Y - 18);

    // who's still on the street
    for (const c of this.fans) {
      if (c.mode === 'dead') {
        // (its own kill was already counted: pad it out)
        this.fans.delete(c);
        this.events.emitT('kill', T.countAs - 1, false);
        continue;
      }
      if (c.mode !== 'panic') continue; // held, thrown, stuck...: still on her plate
      if (c.x < this.gate - T.escape || c.x > this.gate + 180) {
        this.fans.delete(c);
        this.escaped++;
        this.crowd.kill(c);
      }
    }
    const left = this.inside + this.fans.size;
    this.registry.set('fansLeft', left * T.countAs);
    if (left === 0) this.done = true;
  }

  /** Share of the fans out of the gate so far (squished, eaten, escaped or still running). */
  get out() {
    return 1 - this.inside / T.fans;
  }

  /** Stadium Snack's over: the rest are dealt with (the street empties, FANS LEFT 0). */
  clear() {
    for (const c of this.fans) if (c.mode !== 'dead') this.crowd.kill(c);
    this.fans.clear();
    this.inside = 0;
    this.registry.set('fansLeft', 0);
    this.done = true;
  }
}
