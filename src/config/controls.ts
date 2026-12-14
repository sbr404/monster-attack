/** Keyboard bindings. Each action accepts any of the listed Phaser key names. */
export const Controls = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  punch: ['J'],
  jump: ['K', 'SPACE'],
  grab: ['L'],
  start: ['ENTER', 'SPACE', 'J'],
} as const;

export type Action = keyof typeof Controls;

/** Human-readable lines for the start screen. */
export const CONTROL_HELP: ReadonlyArray<[string, string]> = [
  ['ARROWS / WASD', 'MOVE'],
  ['J', 'PUNCH'],
  ['K / SPACE', 'JUMP'],
  ['DOWN + J', 'SMASH LOW'],
  ['L', 'GRAB PERSON / CAR'],
  ['L (PERSON)', 'EAT  (HEALS)'],
  ['L (CAR)', 'SQUEEZE'],
  ['J (HOLDING)', 'THROW'],
];
