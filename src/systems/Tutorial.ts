import RAW from '../content/tutorial.txt?raw';
import { CAR_MODELS } from '../assets/art/vehicles';
import { TutorialTuning as T, World } from '../config/game';
import type { TutorialStep } from '../config/levels';
import type { CrowdSystem } from './CrowdSystem';
import type { ActKind, GameEvents } from './GameEvents';
import type { TrafficSystem } from './TrafficSystem';

/** One popup's content, from `content/tutorial.txt`: key names (and + / separators) and the text. */
export interface TutorialCard {
  keys: string[];
  text: string;
}

/** What the HUD shows (registry `tutorial`): the card, and whether it's done (the tick). */
export interface TutorialView extends TutorialCard {
  id: number;
  done: boolean;
}

const CARDS: Record<string, TutorialCard> = {};
for (const raw of RAW.split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line.startsWith('#')) continue;
  const [id, keys, ...text] = line.split('|').map((p) => p.trim());
  if (!id || text.length === 0) continue;
  CARDS[id.toLowerCase()] = { keys: keys.toUpperCase().split(/\s+/).filter(Boolean), text: text.join('|').toUpperCase() };
}

/**
 * Level 1's tutorial: steps in order, each popping up (top right, HUD) when the giant gets
 * far enough, and ticked off when she does the thing (the `act` events from Monster).
 * Nothing waits for it: an ignored step goes away after `TutorialTuning.timeout`.
 */
export class Tutorial {
  private i = 0;
  private shown = false;
  private count = 0;
  private time = 0;
  /** Seconds the tick stays up after a step is done (then the next one may come). */
  private tick = 0;
  private viewId = 0;
  /** Seconds the mini-game explainer (`<id>How` card) stays up, once a "NEW:" step's mini-game has started. */
  private explain = 0;
  /** For `all` steps: the kinds done so far. */
  private seen = new Set<ActKind>();

  constructor(
    private registry: Phaser.Data.DataManager,
    events: GameEvents,
    private steps: TutorialStep[],
    private hooks: { crowd: CrowdSystem; traffic: TrafficSystem; charge: () => void; miniLeft?: (id: string, x: number) => boolean },
  ) {
    registry.set('tutorial', null);
    events.onT('act', (k) => this.onAct(k));
    events.onT('treat', () => this.onAct('treat'));
  }

  private get step(): TutorialStep | undefined {
    return this.steps[this.i];
  }

  private onAct(kind: ActKind) {
    const s = this.step;
    if (kind === 'leap' && s && !s.done.includes('leap')) kind = 'jump';
    if (!this.shown || this.tick > 0 || !s?.done.includes(kind)) return;
    if (s.all) {
      this.seen.add(kind);
      if (s.done.some((k) => !this.seen.has(k))) return;
    } else if (++this.count < (s.count ?? 1)) return;
    const how = CARDS[`${s.id.toLowerCase()}how`];
    if (kind === 'mini' && how) {
      // the mini-game is on: swap the "NEW:" card for a sentence or two on how it plays, then get out of the way
      this.explain = T.explainTime;
      this.viewId++;
      this.registry.set('tutorial', { ...how, id: this.viewId, done: false } satisfies TutorialView);
      return;
    }
    this.tick = T.tickHold;
    this.publish(true);
  }

  private publish(done: boolean) {
    const s = this.step;
    const card = s && CARDS[s.id.toLowerCase()];
    this.registry.set('tutorial', card ? ({ ...card, id: this.viewId, done } satisfies TutorialView) : null);
  }

  /** `x`/`facing`: the giant. Paused while a cutscene or a mini-game has her. */
  update(dt: number, x: number, facing: number, busy: boolean) {
    const s = this.step;
    if (!s) return;
    if (this.explain > 0) {
      this.explain -= dt;
      if (this.explain <= 0) this.next();
      return;
    }
    // a "NEW:" mini-game card whose building is gone (wrecked before she tried it): drop it, or never show it
    if (s.done.includes('mini') && this.tick <= 0 && (!T.minis || (this.hooks.miniLeft && !this.hooks.miniLeft(s.id, s.at)))) return this.next();
    if (busy) {
      if (this.shown && this.tick <= 0) this.registry.set('tutorial', null);
      return;
    }
    if (this.tick > 0) {
      this.tick -= dt;
      if (this.tick <= 0) this.next();
      return;
    }
    if (!this.shown) {
      if (x < s.at) return;
      this.shown = true;
      this.time = 0;
      this.count = 0;
      this.seen.clear();
      this.viewId++;
      this.bring(s, x, facing);
      this.publish(false);
      return;
    }
    if (this.registry.get('tutorial') === null) this.publish(false); // back from a mini-game / cutscene
    this.time += dt;
    if (this.time > T.timeout && !s.stay) this.next();
  }

  private next() {
    this.i++;
    this.shown = false;
    this.tick = 0;
    this.explain = 0;
    this.registry.set('tutorial', null);
  }

  /** Make sure there's something to practise on. */
  private bring(s: TutorialStep, x: number, facing: number) {
    const ax = Math.max(40, Math.min(World.end - 40, x + facing * T.ahead));
    for (let k = 0; k < (s.people ?? 0); k++) this.hooks.crowd.spawn(ax + (Math.random() - 0.5) * 40);
    if (s.car) this.hooks.traffic.spawn(CAR_MODELS[(Math.random() * CAR_MODELS.length) | 0], ax + facing * 40, -facing);
    if (s.charge) this.hooks.charge();
  }
}
