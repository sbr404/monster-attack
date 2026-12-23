import { LEVELS } from '../config/levels';

/** What one run of a level achieved (shown on the results screen, summed on the end screen). */
export interface LevelResult {
  score: number;
  kills: number;
  eaten: number;
  /** Buildings brought all the way down. */
  leveled: number;
  /** Cars and buses wrecked. */
  wrecked: number;
  bestCombo: number;
  minigames: number;
  /** Seconds of play (cutscenes not counted). */
  time: number;
  /** Which giant did it. */
  character: string;
}

/** Stats where more is better (time: less is better). */
export const RESULT_KEYS = ['score', 'kills', 'eaten', 'leveled', 'wrecked', 'bestCombo', 'minigames', 'time'] as const;
export type ResultKey = (typeof RESULT_KEYS)[number];

interface SaveData {
  v: 1;
  /** Highest level that may be played. */
  unlocked: number;
  /** The latest win of each level (the end screen adds these up). */
  last: Record<number, LevelResult>;
  /** Records per level, per stat. */
  best: Record<number, Partial<Record<ResultKey, number>>>;
}

const KEY = 'monster-attack.save';
const CHAR_KEY = 'monster-attack.character';
const SANDBOX_KEY = 'monster-attack.sandbox';

function fresh(): SaveData {
  return { v: 1, unlocked: 1, last: {}, best: {} };
}

/** The campaign save (localStorage): unlocked levels and results. Survives a reload. */
export const Progress = {
  data: load(),

  /** The giant picked last on the character select screen (null: never picked). */
  get character(): string | null {
    try {
      return localStorage.getItem(CHAR_KEY);
    } catch {
      return null;
    }
  },

  set character(id: string | null) {
    try {
      if (id) localStorage.setItem(CHAR_KEY, id);
    } catch {
      // no storage: it just isn't remembered
    }
  },

  /** The map's sandbox toggle (only offered on won levels). */
  get sandbox(): boolean {
    try {
      return localStorage.getItem(SANDBOX_KEY) === '1';
    } catch {
      return false;
    }
  },

  set sandbox(on: boolean) {
    try {
      localStorage.setItem(SANDBOX_KEY, on ? '1' : '0');
    } catch {
      // no storage: it just isn't remembered
    }
  },

  get unlocked(): number {
    return Math.min(LEVELS.length, this.data.unlocked);
  },

  /** Any level played at all (the title offers to reset only then). */
  get started(): boolean {
    return this.data.unlocked > 1 || Object.keys(this.data.last).length > 0;
  },

  /** Record a won level. Returns the stats that set a new record. */
  complete(level: number, r: LevelResult): ResultKey[] {
    const best = (this.data.best[level] ??= {});
    const records: ResultKey[] = [];
    for (const k of RESULT_KEYS) {
      const old = best[k];
      const better = k === 'time' ? old === undefined || r.time < old : old === undefined || r[k] > old;
      if (!better) continue;
      // a first win isn't a "record", just the first entry
      if (old !== undefined) records.push(k);
      best[k] = r[k];
    }
    this.data.last[level] = r;
    this.data.unlocked = Math.max(this.data.unlocked, level + 1);
    save(this.data);
    return records;
  },

  /** Sums of the latest win of every level. */
  totals(): Omit<LevelResult, 'character'> {
    const t = { score: 0, kills: 0, eaten: 0, leveled: 0, wrecked: 0, bestCombo: 0, minigames: 0, time: 0 };
    for (const r of Object.values(this.data.last)) {
      for (const k of RESULT_KEYS) t[k] = k === 'bestCombo' ? Math.max(t[k], r[k]) : t[k] + r[k];
    }
    return t;
  },

  reset() {
    this.data = fresh();
    save(this.data);
  },
};

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? (JSON.parse(raw) as SaveData) : null;
    if (d && d.v === 1 && typeof d.unlocked === 'number') return { ...fresh(), ...d };
  } catch {
    // no storage (private mode) or a broken save: start over
  }
  return fresh();
}

function save(d: SaveData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // storage full / blocked: progress just isn't kept
  }
}
