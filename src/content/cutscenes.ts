import type { CutsceneScript } from '../systems/Cutscene';

/**
 * Cutscenes before and after levels (which one plays is set per level in `config/levels.ts`).
 * Steps: wait, title (the level's name card), card, say, walk, anim, victory, pan / back,
 * shake, news, sfx, fade. See `CutStep` in `systems/Cutscene.ts`. Enter skips a cutscene.
 */
export const CUTSCENES: Record<string, CutsceneScript> = {
  'intro-1': [
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.6 },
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
    { do: 'card', text: 'THE CAPITAL HAS FALLEN!', s: 2.4 },
  ],
};
