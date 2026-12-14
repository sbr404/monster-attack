/** Keyboard bindings. Each action accepts any of the listed Phaser key names. */
export const Controls = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['W', 'UP', 'K'],
  /** Jump off a wall while climbing (W/Up climb, so they can't double as this). */
  leap: ['K'],
  punch: ['SPACE', 'J'],
  eat: ['E', 'L'],
  throw: ['R'],
  super: ['Q'],
  menu: ['ESC'],
  start: ['ENTER', 'SPACE'],
} as const;

export type Action = keyof typeof Controls;

/** Human-readable lines for the start screen. */
export const CONTROL_HELP: ReadonlyArray<[string, string]> = [
  ['A / D', 'MOVE'],
  ['W', 'JUMP  (STOMPS ON LANDING)'],
  ['SPACE', 'PUNCH'],
  ['S + SPACE', 'SMASH LOW'],
  ['E', 'GRAB PERSON / CAR'],
  ['E (HOLDING)', 'EAT / SQUEEZE  (HEALS)'],
  ['R (HOLDING)', 'THROW'],
  ['Q (CHARGED)', 'SUPER ATTACK'],
  ['ESC', 'BACK TO MENU'],
];
