import { evaluate } from '../../src/engine/evaluate';
import { MATE, search } from '../../src/engine/search';
import { START_FEN, parseFen, toFen } from '../../src/rules/fen';
import { legalMoves } from '../../src/rules/moves';
import { WHITE } from '../../src/rules/pieces';
import { Position } from '../../src/rules/position';
import { toSan } from '../../src/rules/san';

const best = (fen: string, depth: number) => {
  const position = parseFen(fen);
  const result = search(position, depth);
  expect(toFen(position)).toBe(fen);
  return { ...result, san: result.move && toSan(position, result.move) };
};

describe('evaluate', () => {
  test('is level at the start', () => {
    expect(evaluate(parseFen(START_FEN)).total).toBe(0);
  });

  test('splits the score into its reasons', () => {
    const { material, placement, total } = evaluate(
      parseFen('4k3/8/8/8/8/8/8/3QK3 w - - 0 1'),
    );
    expect(material).toBe(900);
    expect(total).toBe(material + placement);
  });

  test('is the same for both colours when the board is mirrored', () => {
    const white = evaluate(parseFen('4k3/8/2n5/8/3P4/8/8/R3K3 w - - 0 1'));
    const black = evaluate(parseFen('r3k3/8/8/3p4/8/2N5/8/4K3 b - - 0 1'));
    expect(black.total).toBe(-white.total);
  });
});

describe('search', () => {
  test('finds mate in one', () => {
    const { san, score } = best('6k1/5ppp/8/8/8/8/8/K2R4 w - - 0 1', 2);
    expect(san).toBe('Rd8#');
    expect(score).toBe(MATE - 1);
  });

  test('finds mate in two, and prefers it to anything slower', () => {
    const { score, line } = best('7k/8/8/8/8/8/R7/1R2K3 w - - 0 1', 4);
    expect(score).toBe(MATE - 3);
    expect(line).toHaveLength(3);
  });

  test('a lone king takes a queen left undefended', () => {
    const { san, score } = best('8/8/8/3k4/3Q4/8/8/K7 b - - 0 1', 4);
    expect(san).toBe('Kxd4');
    expect(score).toBeCloseTo(0);
  });

  test('has no move once the game is over', () => {
    const { move, score } = best('R5k1/5ppp/8/8/8/8/8/K7 b - - 0 1', 3);
    expect(move).toBeNull();
    expect(score).toBe(-MATE);
  });

  // Pruning may only save time. It must never change the answer.
  test.each([
    'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
    '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1',
    '8/8/8/3k4/8/8/8/K6Q b - - 0 1',
  ])('scores %s the same as plain minimax', (fen) => {
    expect(best(fen, 3).score).toBe(minimax(parseFen(fen), 3, 0));
  });
});

function minimax(position: Position, depth: number, ply: number): number {
  const moves = legalMoves(position);
  if (moves.length === 0) return position.inCheck() ? ply - MATE : 0;
  if (depth === 0) {
    const { total } = evaluate(position);
    return position.turn === WHITE ? total : -total;
  }
  return Math.max(
    ...moves.map((move) => {
      position.make(move);
      const score = -minimax(position, depth - 1, ply + 1);
      position.unmake(move);
      return score;
    }),
  );
}
