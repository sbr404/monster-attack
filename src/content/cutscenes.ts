import type { CutsceneScript } from '../systems/Cutscene';

/**
 * Cutscenes before and after levels (which one plays is set per level in `config/levels.ts`).
 * Steps: wait, title (the level's name card), card, say (`line`: her `[id.<line>]` lines), walk, anim, victory, pan / back,
 * shake, news, sfx, fade, enter (start off-screen), pose, laugh. See `CutStep` in `systems/Cutscene.ts`. Enter skips a cutscene.
 */
export const CUTSCENES: Record<string, CutsceneScript> = {
  // she walks in from off-screen left; lines from `[<id>.intro1a]` … `[<id>.intro1d]` in lines.txt
  'intro-1': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.6 },
    /**{ do: 'shake', s: 0.6 },*/
    { do: 'walk', dir: 1, s: 2 },
    { do: 'pose', s: 1.0 },
    { do: 'say', line: 'intro1a', s: 1.3 },
    { do: 'say', line: 'intro1b', s: 1.3 },
    { do: 'title', s: 2.4 },
    { do: 'walk', dir: 1, s: 1.3 },
    { do: 'say', line: 'intro1c', s: 1.2 },
    { do: 'say', line: 'intro1d', s: 1.3 },
    { do: 'laugh', s: 1.0 },
    { do: 'pose', s: 1.0 },
  ],
  'intro-2': [
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.6 },
  ],
  'intro-3': [
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.6 },
  ],
  'intro-4': [
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.6 },
  ],
  // after a won level: the jingle, her victory pose and win line, a moment to take in the ruins
  // (the results screen then comes up over the street)
  outro: [
    { do: 'victory', s: 2.6 },
    { do: 'wait', s: 0.6 },
  ],
  'outro-final': [
    { do: 'victory', s: 2.6 },
    { do: 'card', text: 'TOUCHDOWN!', s: 2.4 },
  ],
};
