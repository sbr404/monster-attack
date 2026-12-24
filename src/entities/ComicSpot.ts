import type * as Phaser from 'phaser';
import { Depth, GROUND_Y } from '../config/game';
import { Palette as P } from '../config/palette';
import { COMIC_OCCASIONS, type ComicOccasion } from '../systems/Comics';

/**
 * Temporary: a marker on the street (`LevelDef.comic`, the test level) where a stomp (F) shows the next
 * comic page (cycling through every occasion), for trying the pages out.
 */
export class ComicSpot {
  readonly reach = 18;
  private n = 0;

  constructor(
    scene: Phaser.Scene,
    readonly x: number,
    private page?: ComicOccasion,
    high = false,
  ) {
    // (`high`: the label a row up, so close markers' labels don't overlap)
    const h = high ? 26 : 18;
    scene.add.rectangle(x, GROUND_Y - h / 2, 2, h, P.steel).setOrigin(0.5, 0.5).setDepth(Depth.props);
    scene.add.bitmapText(x, GROUND_Y - h - 6, 'font', page ? `${page.replace(/([A-Z])/g, " $1").toUpperCase()} COMIC` : 'COMIC').setOrigin(0.5).setLetterSpacing(-1).setTint(P.yellow).setDepth(Depth.props);
  }

  next(): ComicOccasion {
    return this.page ?? COMIC_OCCASIONS[this.n++ % COMIC_OCCASIONS.length];
  }
}
