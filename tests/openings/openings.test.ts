import { OPENINGS } from '../../src/openings/openings';
import { parsePgn } from '../../src/review/pgn';

const toPgn = (moves: [string, string][]) =>
  moves.map(([san]) => san).join(' ');

describe('openings', () => {
  it('has at least ten for each side, with unique ids', () => {
    const count = (side: string) =>
      OPENINGS.filter((opening) => opening.side === side).length;
    expect(count('white')).toBeGreaterThanOrEqual(10);
    expect(count('black')).toBeGreaterThanOrEqual(10);
    expect(new Set(OPENINGS.map(({ id }) => id)).size).toBe(OPENINGS.length);
  });

  it.each(OPENINGS)('$name has only legal moves', ({ moves, side }) => {
    const { plies } = parsePgn(toPgn(moves));
    expect(plies.map(({ san }) => san)).toEqual(moves.map(([san]) => san));
    // The lesson should end on a move the learner plays.
    expect(plies.length % 2).toBe(side === 'white' ? 1 : 0);
  });
});
