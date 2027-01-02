/**
 * How strongly each feature of a move (see featuresOf) draws a player to it:
 * [at a rating of 800, change for every 400 points above that].
 *
 * Fitted by maximum likelihood to about 4,900 moves from 620 rated Chess.com
 * rapid games played in December 2026, rated from about 150 to 1900, with
 * every legal move scored by Stockfish as in Engine.rank. Changing the
 * features or the depth there means fitting these again.
 */
export const WEIGHTS: readonly (readonly [number, number])[] = [
  [-1.057, -0.317], // winning chances given up
  [-1.126, -0.081], // material given up
  [0.896, 0.069], // takes something
  [1.636, -0.219], // takes back
  [0.873, 0.013], // gives check
  [1.719, 0.795], // is checkmate
  [1.191, 0.152], // moves a piece that is under attack
  [1.949, 0.152], // castles
  [0.521, 0.122], // brings out a knight or bishop
  [0.299, -0.038], // pawn move
  [-0.076, -0.075], // king move
  [0.226, 0.025], // towards the centre
  [-0.154, -0.06], // backwards
];

/** The first features are about danger, which people sometimes don't see. */
export const DANGER_FEATURES = 2;

/** How often they don't see it, as log-odds in the same form as above. */
export const BLINDNESS: readonly [number, number] = [-1.863, -0.549];
