import type * as Phaser from 'phaser';
import RAW from '../content/news.txt?raw';

/**
 * The TV-style news ticker's text, from `src/content/news.txt` (edit that file).
 * `[headlines]` scroll all game; other sections are BREAKING items pushed on events.
 */
const sections: Record<string, string[]> = {};
{
  let cur = 'headlines';
  for (const raw of RAW.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const head = /^\[([\w-]+)\]$/.exec(line);
    if (head) {
      cur = head[1].toLowerCase();
      continue;
    }
    (sections[cur] ??= []).push(line.toUpperCase());
  }
}

export type NewsSection = 'subway-start' | 'subway-miss' | 'subway-last' | 'subway-windup' | 'subway-win' | 'subway-fail' | 'super' | 'growth' | 'bus' | 'chemplant' | 'stadium' | 'police' | 'bar-start' | 'bar-escape' | 'bar-last' | 'bar-win' | 'bar-fail' | 'lab-barrel' | 'lab-mega' | 'lab-giga' | 'office-start' | 'office-miss' | 'office-win' | 'office-fail' | 'garage-start' | 'garage-win' | 'garage-fail' | 'flat-start' | 'flat-win' | 'flat-fail' | 'eltrain-start' | 'eltrain-win' | 'eltrain-fail' | 'level1-intro' | 'level2-intro' | 'level3-intro' | 'level4-intro' | 'level1-outro' | 'level2-outro' | 'level3-outro' | 'level4-outro' | 'army' | 'army-line' | 'statue' | 'goal' | 'hospital' | 'isotope';

export interface NewsItem {
  id: number;
  text: string;
  breaking: boolean;
}

let newsId = 0;

export const News = {
  headlines(): string[] {
    return sections.headlines ?? ['NO NEWS IS GOOD NEWS'];
  },

  /** Every line of a section (e.g. to show several in a row). */
  lines(section: NewsSection): string[] {
    return sections[section] ?? [];
  },

  /** Push a BREAKING item onto the ticker: a random line from `section`, or the given text. */
  breaking(registry: Phaser.Data.DataManager, section: NewsSection | null, text?: string) {
    const pool = section ? News.lines(section) : [];
    const t = text ?? pool[(Math.random() * pool.length) | 0];
    if (!t) return;
    registry.set('news', { id: ++newsId, text: t.toUpperCase(), breaking: true } satisfies NewsItem);
  },
};
