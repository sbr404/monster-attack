import type { CutsceneScript } from '../systems/Cutscene';

/**
 * Cutscenes before and after levels (which one plays is set per level in `config/levels.ts`).
 * Steps: wait, title (the level's name card), card, say (`line`: her `[id.<line>]` lines), walk, anim, victory, pan / back,
 * shake, news, sfx, fade, enter (start off-screen), pose, laugh. See `CutStep` in `systems/Cutscene.ts`. Enter skips a cutscene.
 */
// after a won level: the jingle, her victory pose and win line, a moment to take in the ruins
const OUTRO: CutsceneScript = [
  { do: 'sfx', key: 'crumble' },
  { do: 'pose', s: 1.1 },
  { do: 'say', line: 'outro1', s: 1.3 },
  { do: 'victory', s: 2.0 },
  { do: 'wait', s: 0.6 },
];

export const CUTSCENES: Record<string, CutsceneScript> = {
  // level 4: the stampede freezes, the camera closes in, she's hungry (`[<id>.snack]`), her stomach growls, fade into Stadium Snack
  'snack-in': [
    { do: 'pan', dx: 20, dy: -28, zoom: 1.4, s: 0.6 },
    { do: 'say', line: 'snack', text: 'SNACK TIME!', s: 1.3 },
    { do: 'sfx', key: 'growl' },
    { do: 'shake', trauma: 0.45 },
    { do: 'wait', s: 0.8 },
    { do: 'fade', out: true, s: 0.4 },
  ],
  // she walks in from off-screen left; lines from `[<id>.intro1a]` … `[<id>.intro1d]` in lines.txt
  'intro-1': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.6 },
    { do: 'walk', dir: 1, s: 2 },
    { do: 'pose', s: 1.0 },
    { do: 'say', line: 'intro1a', s: 1.3 },
    { do: 'say', line: 'intro1b', s: 1.3 },
    { do: 'title', s: 2.4 },
    { do: 'news', section: 'level1-intro' },
    { do: 'walk', dir: 1, s: 1.3 },
    { do: 'say', line: 'intro1c', s: 1.2 },
    { do: 'say', line: 'intro1d', s: 1.3 },
    { do: 'laugh', s: 1.0 },
    { do: 'pose', s: 1.0 },
  ],
  // Maxine's own level 1: the quiet street, the title, she stomps in; the porch retiree spots her; whip over to the
  // packed drive-in (the ticket girl); back to her face
  'intro-1.maxine': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.8 },
    { do: 'news', section: 'level1-intro' },
    { do: 'title', s: 2.4 },
    { do: 'walk', dir: 1, s: 2 },
    { do: 'face', mood: 'happy', line: 'intro1shake', s: 1.6 },
    { do: 'pose', s: 0, for: 1.6 },
    { do: 'face', mood: 'gloat', line: 'intro1huge', s: 1.6 },
    { do: 'face', who: 'retiree', mood: 'angry', line: 'intro1retiree', s: 2.0 },
    { do: 'setpiece', s: 0.8 },
    { do: 'face', who: 'ticket', mood: 'happy', line: 'intro1ticket', s: 2.4 },
    { do: 'back', s: 0.6 },
    { do: 'face', mood: 'gloat', line: 'intro1packed', s: 1.8 },
    { do: 'laugh', s: 0, for: 2.0, quiet: true },
    { do: 'face', mood: 'gloat', line: 'intro1double', s: 2.0 },
  ],
  // Maxine's own level 2: Fort Plaine bores her; whip over to the hospital (the doctor); back to her face: supplements!
  'intro-2.maxine': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.8 },
    { do: 'news', section: 'level2-intro' },
    { do: 'title', s: 2.4 },
    { do: 'walk', dir: 1, s: 2 },
    { do: 'pose', s: 0, for: 1.8 },
    { do: 'face', mood: 'gloat', line: 'intro2bored', s: 1.8 },
    { do: 'setpiece', s: 0.8 },
    { do: 'face', who: 'doctor', mood: 'happy', line: 'intro2doctor', s: 2.6 },
    { do: 'back', s: 0.6 },
    { do: 'laugh', s: 0, for: 1.6, quiet: true },
    { do: 'face', mood: 'happy', line: 'intro2hospital', s: 1.6 },
    { do: 'face', mood: 'gloat', line: 'intro2supplements', s: 2.4 },
  ],
  'intro-2': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.2 },
    { do: 'news', section: 'level2-intro' },
    { do: 'walk', dir: 1, s: 1.6 },
    { do: 'pan', dx: 150, s: 1.6 },
    { do: 'back', s: 0.5 },
    { do: 'say', line: 'intro2e', s: 1.4 },
    { do: 'say', line: 'intro2f', s: 1.3 },
    { do: 'laugh', s: 0.8 },
  ],
  // Maxine's own level 3: the big city; the police chief orders her down; whip over to the glowing goo plant; back to her: more steroids
  'intro-3.maxine': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.8 },
    { do: 'news', section: 'level3-intro' },
    { do: 'title', s: 2.4 },
    { do: 'walk', dir: 1, s: 2 },
    { do: 'pose', s: 0, for: 1.8 },
    { do: 'face', mood: 'gloat', line: 'intro3gym', s: 1.8 },
    { do: 'face', who: 'chief', mood: 'angry', line: 'intro3chief', s: 2.2 },
    { do: 'setpiece', s: 0.8 },
    { do: 'face', who: 'chief', mood: 'angry', line: 'intro3tanks', s: 2.4 },
    { do: 'back', s: 0.6 },
    { do: 'face', mood: 'happy', line: 'intro3goocorp', s: 1.6 },
    { do: 'laugh', s: 1.0, quiet: true },
    { do: 'laugh', s: 0, for: 2.0, quiet: true },
    { do: 'face', mood: 'gloat', line: 'intro3steroids', s: 2.0 },
  ],
  'intro-3': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.2 },
    { do: 'news', section: 'level3-intro' },
    { do: 'walk', dir: 1, s: 1.6 },
    { do: 'sfx', key: 'crunch' },
    { do: 'pan', dx: 150, zoom: 0.75, s: 1.8 },
    { do: 'back', s: 0.5 },
    { do: 'say', line: 'intro3h', s: 1.4 },
    { do: 'say', line: 'intro3i', s: 1.3 },
  ],
  'intro-4': [
    { do: 'enter', dx: -160 },
    { do: 'fade', out: false, s: 0.6 },
    { do: 'title', s: 2.2 },
    { do: 'news', section: 'level4-intro' },
    { do: 'walk', dir: 1, s: 1.6 },
    { do: 'sfx', key: 'boom' },
    { do: 'pan', dx: 150, zoom: 0.75, s: 1.8 },
    { do: 'back', s: 0.5 },
    { do: 'say', line: 'intro4k', s: 1.4 },
    { do: 'say', line: 'intro4l', s: 1.3 },
  ],
  // level 1's outro: the drive-in is gone (the shared outro until a giant has her own)
  'outro-1': OUTRO,
  'outro-1.maxine': [
    { do: 'news', section: 'level1-outro' },
    { do: 'sfx', key: 'crumble' },
    { do: 'pose', s: 0, for: 2.0 },
    { do: 'face', mood: 'happy', line: 'outro1power', s: 2.0 },
    { do: 'face', mood: 'gloat', line: 'outro1more', s: 2.0 },
    { do: 'wait', s: 0.6 },
  ],
  // level 2's outro: the hospital is down, she drank the isotopes
  'outro-2': OUTRO,
  'outro-2.maxine': [
    { do: 'news', section: 'level2-outro' },
    { do: 'sfx', key: 'crumble' },
    { do: 'pose', s: 0, for: 2.0 },
    { do: 'face', mood: 'happy', line: 'outro2burn', s: 2.0 },
    { do: 'face', who: 'doctor', mood: 'angry', line: 'outro2doctor', s: 2.0 },
    { do: 'wait', s: 0.6 },
  ],
  // level 3's outro: the plant burst and the street is green; the chief calls the army (level 4)
  'outro-3': OUTRO,
  'outro-3.maxine': [
    { do: 'news', section: 'level3-outro' },
    { do: 'sfx', key: 'crumble' },
    { do: 'pose', s: 0, for: 2.0 },
    { do: 'face', mood: 'happy', line: 'outro3great', s: 1.8 },
    { do: 'face', mood: 'gloat', line: 'outro3city', s: 2.2 },
    { do: 'face', who: 'chief', mood: 'angry', line: 'outro3chief', s: 2.2 },
    { do: 'wait', s: 0.6 },
  ],
  // after a won level: the jingle, her victory pose and win line, a moment to take in the ruins
  // (the results screen then comes up over the street)
  outro: OUTRO,
  'outro-final': [
    { do: 'card', text: 'GRAND FINALE', sub: 'TOUCHDOWN!', s: 1.8 },
    { do: 'sfx', key: 'fanfare' },
    { do: 'shake', trauma: 1.0 },
    { do: 'pose', s: 1.4 },
    { do: 'say', line: 'outrofinal', s: 1.5 },
    { do: 'victory', s: 2.2 },
    { do: 'fade', out: true, s: 1.0 },
  ],
};
