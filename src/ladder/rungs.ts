import { parseFen, toFen } from '../rules/fen';
import { legalMoves } from '../rules/moves';
import { BLACK, EMPTY, KING, QUEEN, ROOK, WHITE } from '../rules/pieces';
import { Move, Position } from '../rules/position';
import { SQUARES } from '../rules/squares';

export interface Rung {
  number: number;
  title: string;
  lesson: string;
  /** Missing on rungs that are planned but not built yet. */
  play?: {
    goal: string;
    /** How many half-moves the opponent looks ahead. */
    depth: number;
    /** A fresh starting position, with the learner as White to move. */
    createFen: (random?: () => number) => string;
  };
}

export const RUNGS: Rung[] = [
  {
    number: 1,
    title: 'Queen or two rooks vs a lone king',
    lesson: 'Checkmate',
    play: {
      goal: 'Trap the black king against an edge of the board, then checkmate it.',
      depth: 4,
      createFen: loneKingFen,
    },
  },
  { number: 2, title: 'King and pawn endings', lesson: 'Promoting a pawn' },
  { number: 3, title: 'A big lead, few pieces', lesson: 'Converting a win' },
  { number: 4, title: 'One piece up in a middlegame', lesson: 'Trading down' },
  {
    number: 5,
    title: 'An equal middlegame',
    lesson: 'Not losing pieces for free',
  },
  { number: 6, title: 'The normal starting position', lesson: 'A whole game' },
];

/** Queen or two rooks against a bare king, scattered at random. */
function loneKingFen(random: () => number = Math.random): string {
  const pieces = random() < 0.5 ? [QUEEN] : [ROOK, ROOK];
  for (;;) {
    const position = new Position();
    for (const piece of [KING | BLACK, KING | WHITE, ...pieces]) {
      const empty = SQUARES.filter((s) => position.board[s] === EMPTY);
      position.put(piece, empty[Math.floor(random() * empty.length)]);
    }
    if (isFairStart(position)) return toFen(position);
  }
}

/** Legal, with nothing already under attack and no instant win. */
function isFairStart(position: Position): boolean {
  if (position.inCheck(BLACK) || position.inCheck(WHITE)) return false;
  const blackToMove = parseFen(toFen(position));
  blackToMove.turn = BLACK;
  const replies = legalMoves(blackToMove);
  if (replies.length === 0 || replies.some((m) => m.captured !== EMPTY)) {
    return false;
  }
  return !legalMoves(position).some((move) => isCheckmate(position, move));
}

function isCheckmate(position: Position, move: Move): boolean {
  position.make(move);
  const isMate = position.inCheck() && legalMoves(position).length === 0;
  position.unmake(move);
  return isMate;
}
