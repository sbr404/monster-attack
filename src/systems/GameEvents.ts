import * as Phaser from 'phaser';

/** Typed gameplay event bus shared by systems & entities within GameScene. */
export interface GameEventMap {
  /** Points scored at a world position (for popups). */
  score: [points: number, x: number, y: number];
  /** Something big happened: civilians within `radius` panic. */
  quake: [x: number, y: number, radius: number];
  /** A person falls out of a broken window / collapsing floor. */
  eject: [x: number, y: number, dir: number];
  /** Monster HP changed. */
  hp: [hp: number, max: number];
}

export class GameEvents extends Phaser.Events.EventEmitter {
  emitT<K extends keyof GameEventMap>(event: K, ...args: GameEventMap[K]): boolean {
    return super.emit(event, ...args);
  }

  onT<K extends keyof GameEventMap>(event: K, fn: (...args: GameEventMap[K]) => void, ctx?: unknown): this {
    return super.on(event, fn as (...a: unknown[]) => void, ctx);
  }
}
