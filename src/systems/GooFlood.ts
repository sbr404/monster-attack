import * as Phaser from 'phaser';
import { Assets } from '../assets/AssetLoader';
import { CenterpieceTuning as T, Depth, GROUND_Y, Score, World } from '../config/game';
import { Palette as P } from '../config/palette';
import type { Civilian } from '../entities/Civilian';
import type { Monster } from '../entities/Monster';
import type { CrowdSystem } from './CrowdSystem';
import type { GameEvents } from './GameEvents';
import type { Effects } from './particles/Effects';
import type { Popups } from './Popups';

const MELT = ['BLUB!', 'GLORP!', 'FIZZ!', 'BLURBLE!'];
const CRIES = ['IT BURNS!', 'MY SHOES!', 'I CANT MOVE!', 'GLUB GLUB!', 'HELP!', 'ITS GREEN!', 'I\'M MELTING!'];

/**
 * The chemical plant's goo flood: a shallow, glowing green band that runs out along the street from where the plant
 * burst, holds a while and drains away. Anyone on the street it reaches gets stuck, flails and dissolves (fizz and
 * bones); the giant just soaks it up (a little HP). Drawn as tinted strips in front of the people, behind cars and her.
 */
export class GooFlood {
  private left: number;
  private right: number;
  private depth = 0;
  private t = 0;
  private body: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image;
  private surface: Phaser.GameObjects.Image;
  private stuck = new Set<Civilian>();
  /** People still to come out of the buildings and ruins around the plant. */
  private toSpawn = T.floodPeople;
  private spawnAcc = 0;
  done = false;

  constructor(
    scene: Phaser.Scene,
    private x: number,
    private fx: Effects,
    private popups: Popups,
    private events: GameEvents,
    private crowd: CrowdSystem,
    private monster: Monster,
    /** Front doors (x) of the buildings around: people pour out of them. */
    private doors: number[],
  ) {
    this.doors = doors.filter((d) => Math.abs(d - x) < T.floodReach);
    this.left = this.right = x;
    const strip = (c: number, a: number, d: number) =>
      scene.add.image(x, GROUND_Y, 'ui', Assets.frame('ui', 'hpFrame')).setOrigin(0, 0).setTint(c).setTintMode(Phaser.TintModes.FILL).setAlpha(a).setDepth(Depth.civilians + d);
    this.glow = strip(P.monsterLight, 0.25, 0.4);
    this.body = strip(P.monster, 0.85, 0.5);
    this.surface = strip(P.monsterLight, 1, 0.6);
  }

  update(dt: number) {
    if (this.done) return;
    this.t += dt;
    const draining = this.t > T.floodReach / T.floodSpeed + T.hold;
    if (!draining) {
      const reach = Math.min(T.floodReach, this.t * T.floodSpeed);
      this.left = Math.max(0, this.x - reach);
      this.right = Math.min(World.width, this.x + reach);
      this.depth = Math.min(T.floodDepth, this.depth + dt * T.floodDepth * 2);
    } else {
      const before = this.depth;
      this.depth = Math.max(0, this.depth - (dt * T.floodDepth) / T.drain);
      // as it sinks away it leaves green puddles behind
      if (Math.floor(before) !== Math.floor(this.depth)) {
        for (let k = 0; k < 10; k++) this.fx.goo(Phaser.Math.Between(this.left, this.right), GROUND_Y - 2, 3, 30, 0, 0.3);
      }
    }
    this.draw();
    this.spawnPeople(dt);

    // bubbles
    const w = this.right - this.left;
    if (this.depth > 1 && Math.random() < dt * w * 0.04) this.fx.goo(Phaser.Math.Between(this.left, this.right), GROUND_Y - this.depth, 2, 35, 0, 0.6);

    // people wading in get stuck
    if (!draining && this.depth > 1) {
      for (const c of this.crowd.inRect(this.left, GROUND_Y - 12, w, 14, false, false)) {
        if (c.mode !== 'walk' && c.mode !== 'idle' && c.mode !== 'panic') continue;
        if (!c.body.blocked.down) continue;
        c.mode = 'stuck';
        c.stuckTime = T.dissolve * (0.7 + Math.random() * 0.6);
        this.stuck.add(c);
        if (Math.random() < 0.25) this.popups.squeal(CRIES[(Math.random() * CRIES.length) | 0], c.x, c.y - 14);
      }
    }
    for (const c of this.stuck) {
      if (c.mode !== 'stuck') {
        this.stuck.delete(c); // grabbed or squished meanwhile
        continue;
      }
      c.stuckTime -= dt;
      if (Math.random() < dt * 4) this.fx.goo(c.x, c.y - 4, 1, 25, 0, 0.5);
      if (c.stuckTime <= 0) this.melt(c);
    }

    // the giant: a soothing soak
    const m = this.monster;
    if (!m.dead && this.depth > 1 && m.x > this.left && m.x < this.right && m.body.bottom > GROUND_Y - 6) m.heal(T.gooHeal * dt);

    if (draining && this.depth <= 0 && this.stuck.size === 0) this.destroy();
  }

  /** Everyone in the buildings and ruins nearby runs out, panicking, straight into the goo. */
  private spawnPeople(dt: number) {
    if (this.toSpawn <= 0) return;
    this.spawnAcc += (dt * T.floodPeople) / T.floodPeopleTime;
    while (this.spawnAcc >= 1 && this.toSpawn > 0) {
      this.spawnAcc -= 1;
      this.toSpawn--;
      const r = Math.random();
      const reach = Math.max(40, this.right - this.left);
      const at = this.left + Math.random() * reach;
      if (r < 0.35) {
        // out of a low window, into it
        this.crowd.eject(at, GROUND_Y - Phaser.Math.Between(16, 32), Math.random() < 0.5 ? -1 : 1);
      } else {
        // out of a front door, or crawling out of the rubble
        const x = r < 0.75 && this.doors.length ? this.doors[(Math.random() * this.doors.length) | 0] + Phaser.Math.Between(-4, 4) : at;
        const c = this.crowd.spawn(x);
        c.panic(this.monster.x);
      }
    }
  }

  private melt(c: Civilian) {
    this.stuck.delete(c);
    this.fx.goo(c.x, c.y - 5, 12, 60, 0, 0.7);
    if (Math.random() < 0.5) this.fx.spitBones(c.x, c.y - 4, Math.random() < 0.5 ? -0.3 : 0.3);
    if (Math.random() < 0.3) this.popups.text(MELT[(Math.random() * MELT.length) | 0], c.x, c.y - 12, P.monsterLight);
    this.events.emitT('score', Score.dissolve, c.x, c.y - 18);
    this.events.emitT('kill', 1, false);
    this.crowd.kill(c);
  }

  private draw() {
    const w = Math.max(0, this.right - this.left);
    const d = Math.round(this.depth);
    const top = GROUND_Y + 2 - d;
    this.body.setPosition(this.left, top + 1).setDisplaySize(w, d > 0 ? d + 6 : 0); // over the sidewalk too
    this.surface.setPosition(this.left, top).setDisplaySize(w, d > 0 ? 1 : 0);
    this.glow.setPosition(this.left, top - 3).setDisplaySize(w, d > 0 ? 3 : 0);
    this.glow.setAlpha(0.2 + 0.1 * Math.sin(this.t * 6));
  }

  destroy() {
    this.done = true;
    this.body.destroy();
    this.glow.destroy();
    this.surface.destroy();
  }
}
