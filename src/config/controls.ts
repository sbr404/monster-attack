/** Keyboard bindings. Each action accepts any of the listed Phaser key names. */
export const Controls = {
  left: ['LEFT', 'A'],
  right: ['RIGHT', 'D'],
  up: ['UP', 'W'],
  down: ['DOWN', 'S'],
  jump: ['SPACE'],
  punch: ['ALT', 'K'],
  sprint: ['SHIFT'],
  eat: ['E', 'J'],
  throw: ['R', 'U'],
  super: ['Q'],
  stomp: ['F', 'L'],
  /** The one button every mini-game uses (she is locked in them, so SPACE does not jump). */
  mini: ['F', 'SPACE'],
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
  ['ALT / K', 'PUNCH  (+S: LOW)'],
  ['F / L', 'STOMP'],
  ['E / J', 'GRAB / EAT / SQUEEZE'],
  ['R / U', 'THROW'],
  ['Q', 'SUPER ATTACK'],
  ['G + 1..0', 'GROW'],
  ['M / ESC', 'MUTE / MENU'],
];
