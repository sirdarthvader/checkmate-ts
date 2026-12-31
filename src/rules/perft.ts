import { legalMoves } from './moves';
import { Position } from './position';

/**
 * Counts the legal move sequences of length `depth`. The right answers are
 * published, so a wrong count proves a bug in move generation.
 */
export function perft(position: Position, depth: number): number {
  if (depth === 0) return 1;
  const moves = legalMoves(position);
  if (depth === 1) return moves.length;
  let count = 0;
  for (const move of moves) {
    position.make(move);
    count += perft(position, depth - 1);
    position.unmake(move);
  }
  return count;
}
