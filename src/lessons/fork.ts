import { attackersOf, attacksFrom, nameAt, worth } from '../review/facts';
import { findUci } from '../review/pgn';
import { parseFen, toFen } from '../rules/fen';
import { EMPTY, KING, PAWN, colorOf, opposite, typeOf } from '../rules/pieces';
import type { Position } from '../rules/position';
import { parseSquare, squareName } from '../rules/squares';

/**
 * What the piece on `square` attacks and could profit from taking: the king,
 * a piece nothing guards, or a piece worth more than itself. Two or more of
 * these at once make a fork. Pawns are left out as too small a prize.
 */
export function forkTargets(position: Position, square: number): number[] {
  const { board } = position;
  const enemy = opposite(colorOf(board[square]));
  return attacksFrom(position, square).filter((target) => {
    const piece = board[target];
    if (piece === EMPTY || colorOf(piece) !== enemy) return false;
    if (typeOf(piece) === KING) return true;
    if (typeOf(piece) === PAWN) return false;
    return (
      worth(piece) > worth(board[square]) ||
      attackersOf(position, target, enemy).length === 0
    );
  });
}

/** The position after a move in engine notation, which must be legal. */
export function after(fen: string, uci: string): string {
  const position = parseFen(fen);
  const move = findUci(position, uci);
  if (!move) throw new Error(`${uci} is not legal in ${fen}`);
  position.make(move);
  return toFen(position);
}

/** The squares a move would attack at once, by name. */
export function targetsOf(fen: string, uci: string): string[] {
  const position = parseFen(after(fen, uci));
  return forkTargets(position, parseSquare(uci.slice(2, 4))).map(squareName);
}

/** "the king on g8 and the queen on c6" */
const listTargets = (position: Position, squares: number[]): string => {
  const names = squares.map((square) => `the ${nameAt(position, square)}`);
  return names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : names[0];
};

/** What a right answer did: "Your knight on e7 attacks ...". */
export function praise(fen: string, uci: string): string {
  const position = parseFen(after(fen, uci));
  const square = parseSquare(uci.slice(2, 4));
  const targets = forkTargets(position, square);
  const why = position.inCheck()
    ? 'They must deal with the check first.'
    : 'They can only save one.';
  return `Your ${nameAt(position, square)} attacks ${listTargets(position, targets)}. ${why}`;
}

/** Why a wrong answer is not the fork, using only what the board shows. */
export function correct(fen: string, uci: string): string {
  const position = parseFen(after(fen, uci));
  const square = parseSquare(uci.slice(2, 4));
  const mover = nameAt(position, square);
  const targets = forkTargets(position, square);
  if (targets.length === 0) {
    return `Your ${mover} doesn’t attack anything worth winning. Look for a square that hits two targets.`;
  }
  const list = listTargets(position, targets);
  if (targets.length === 1) {
    return `Your ${mover} attacks ${list}, but nothing else worth winning. They can just deal with that. Look for two targets.`;
  }
  const takers = attackersOf(position, square, position.turn);
  return takers.length > 0
    ? `Your ${mover} attacks ${list}, but check whether the ${nameAt(position, takers[0])} can take it.`
    : `Your ${mover} attacks ${list}, but they have a good answer. Look for something stronger.`;
}
