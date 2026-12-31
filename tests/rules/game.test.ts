import { Chess } from 'chess.js';
import { START_FEN, parseFen, toFen } from '../../src/rules/fen';
import { Game, playMove, startGame } from '../../src/rules/game';
import { legalMoves } from '../../src/rules/moves';
import { toSan } from '../../src/rules/san';

/** Plays moves given in standard notation. */
function play(game: Game, ...sans: string[]): Game {
  return sans.reduce((current, san) => {
    const position = parseFen(current.fen);
    const move = legalMoves(position).find((m) => toSan(position, m) === san);
    if (!move) throw new Error(`${san} is not legal in ${current.fen}`);
    return playMove(current, move);
  }, game);
}

describe('game status', () => {
  test("fool's mate is checkmate", () => {
    const game = play(startGame(START_FEN), 'f3', 'e5', 'g4', 'Qh4#');
    expect(game.status).toBe('checkmate');
    expect(game.history).toEqual(['f3', 'e5', 'g4', 'Qh4#']);
  });

  test('no legal move without check is stalemate', () => {
    const game = play(startGame('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1'), 'Qf7');
    expect(game.status).toBe('stalemate');
  });

  test('returning to a position twice is a draw by repetition', () => {
    const shuffle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
    const once = play(startGame(START_FEN), ...shuffle);
    expect(once.status).toBe('playing');
    expect(play(once, ...shuffle).status).toBe('repetition');
  });

  test('100 half-moves without progress is a draw', () => {
    const game = startGame('7k/8/8/8/8/8/8/KQ6 w - - 99 80');
    expect(game.status).toBe('playing');
    expect(play(game, 'Qb2+').status).toBe('fiftyMoves');
  });

  test('checkmate on the 100th half-move still wins', () => {
    const game = startGame('7k/8/6K1/8/8/8/8/Q7 w - - 99 80');
    expect(play(game, 'Qa8#').status).toBe('checkmate');
  });

  test.each([
    ['bare kings', '7k/8/8/8/8/8/8/K7 w - - 0 1', true],
    ['a lone knight', '7k/8/8/8/8/8/8/KN6 w - - 0 1', true],
    ['same-shade bishops', '5b1k/8/8/8/8/8/8/K1B5 w - - 0 1', true],
    ['opposite-shade bishops', '2b4k/8/8/8/8/8/8/K1B5 w - - 0 1', false],
    ['a pawn', '7k/8/8/8/8/8/P7/K7 w - - 0 1', false],
  ])('insufficient material: %s', (_name, fen, drawn) => {
    expect(startGame(fen).status).toBe(
      drawn ? 'insufficientMaterial' : 'playing',
    );
  });
});

describe('FEN', () => {
  test.each([
    ['too few ranks', '8/8 w - - 0 1'],
    ['an unknown piece', '7k/x7/8/8/8/8/8/K7 w - - 0 1'],
    ['a rank that is too long', '7k/8p/8/8/8/8/8/K7 w - - 0 1'],
    ['a missing king', '8/8/8/8/8/8/8/K7 w - - 0 1'],
    ['castling without a rook', '4k3/8/8/8/8/8/8/4K3 w K - 0 1'],
  ])('rejects %s', (_name, fen) => {
    expect(() => parseFen(fen)).toThrow('Invalid FEN');
  });
});

test('agrees with chess.js throughout random games', () => {
  // Small seeded generator, so that a failure can be reproduced.
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

  for (let round = 0; round < 15; round++) {
    let game = startGame(START_FEN);
    const reference = new Chess();
    for (let ply = 0; ply < 120 && game.status === 'playing'; ply++) {
      const position = parseFen(game.fen);
      const moves = legalMoves(position);
      const sans = moves.map((move) => toSan(position, move));
      expect([...sans].sort()).toEqual([...reference.moves()].sort());

      const pick = Math.floor(random() * moves.length);
      game = playMove(game, moves[pick]);
      reference.move(sans[pick]);
      expect(toFen(parseFen(game.fen)).split(' ')[0]).toBe(
        reference.fen().split(' ')[0],
      );
    }
  }
});
