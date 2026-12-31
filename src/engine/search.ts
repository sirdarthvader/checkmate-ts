import { hasInsufficientMaterial } from '../rules/game';
import { legalMoves } from '../rules/moves';
import { EMPTY, WHITE, typeOf } from '../rules/pieces';
import { Move, Position } from '../rules/position';
import { Evaluation, PIECE_VALUE, evaluate } from './evaluate';

/** Scores beyond any material balance mean "forced mate". */
export const MATE = 100_000;

export interface SearchResult {
  /** Null only when the game is already over. */
  move: Move | null;
  /** For the side to move, in hundredths of a pawn; MATE - n is mate in n plies. */
  score: number;
  /** Best play for both sides, starting with `move`. */
  line: Move[];
  /** Why: the evaluation at the end of that line, from White's side. */
  evaluation: Evaluation;
}

/** Looks `depth` half-moves ahead and picks the best move. */
export function search(position: Position, depth: number): SearchResult {
  const { score, line } = negamax(position, depth, 0, -Infinity, Infinity);
  for (const move of line) position.make(move);
  const evaluation = evaluate(position);
  for (const move of [...line].reverse()) position.unmake(move);
  return { move: line[0] ?? null, score, line, evaluation };
}

interface Node {
  score: number;
  line: Move[];
}

/**
 * Minimax written once for both sides: my score is minus your best score.
 *
 * `alpha` is what the side to move can already get elsewhere in the tree, and
 * `beta` is what the opponent can already hold them to. Once a move scores
 * `beta` or more, the opponent would never allow this position, so its other
 * moves need no look. That cut is alpha-beta pruning.
 */
function negamax(
  position: Position,
  depth: number,
  ply: number,
  alpha: number,
  beta: number,
): Node {
  const moves = legalMoves(position);
  if (moves.length === 0) {
    // Adding `ply` makes a side prefer quick mates and delay its own.
    return { score: position.inCheck() ? ply - MATE : 0, line: [] };
  }
  // The root must still produce a move, even in a drawn position.
  const isDrawn =
    position.halfmoveClock >= 100 || hasInsufficientMaterial(position);
  if (ply > 0 && isDrawn) return { score: 0, line: [] };
  if (depth === 0) {
    const { total } = evaluate(position);
    return { score: position.turn === WHITE ? total : -total, line: [] };
  }

  let best: Node = { score: -Infinity, line: [] };
  for (const move of orderMoves(moves)) {
    position.make(move);
    const reply = negamax(position, depth - 1, ply + 1, -beta, -alpha);
    position.unmake(move);

    if (-reply.score > best.score) {
      best = { score: -reply.score, line: [move, ...reply.line] };
    }
    alpha = Math.max(alpha, best.score);
    if (alpha >= beta) break;
  }
  return best;
}

/** Promising moves first, because pruning works best when they are. */
const orderMoves = (moves: Move[]): Move[] =>
  moves.sort((a, b) => promise(b) - promise(a));

/** Taking a big piece with a small one is the most promising of all. */
function promise(move: Move): number {
  const gain = move.promotion ? PIECE_VALUE[move.promotion] : 0;
  if (move.captured === EMPTY) return gain;
  const victim = PIECE_VALUE[typeOf(move.captured)];
  return gain + 10 * victim - PIECE_VALUE[typeOf(move.piece)];
}
