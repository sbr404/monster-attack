/** Keyboard bindings. Each action accepts any of the listed Phaser key names. */
export const Controls = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['SPACE', 'K'],
  punch: ['CTRL', 'J'],
  sprint: ['SHIFT'],
  eat: ['E', 'L'],
  throw: ['R'],
  super: ['Q'],
  stomp: ['F'],
  grow: ['G'],
  mute: ['M'],
  menu: ['ESC'],
  start: ['ENTER', 'SPACE'],
} as const;

export type Action = keyof typeof Controls;

/** Human-readable lines for the start screen. */
export const CONTROL_HELP: ReadonlyArray<[string, string]> = [
  ['A / D', 'MOVE   (+SHIFT: RUN)'],
  ['SPACE', 'JUMP   (+A/D: LEAP)'],
  ['W / S', 'CLIMB A BUILDING'],
  ['CTRL', 'PUNCH  (S+CTRL: LOW)'],
  ['F', 'STOMP'],
  ['E', 'GRAB / EAT / SQUEEZE'],
  ['R', 'THROW'],
  ['Q', 'SUPER ATTACK'],
  ['G + 1..9', 'GROW'],
  ['M / ESC', 'MUTE / MENU'],
];
