import {
  BISHOP,
  EMPTY,
  KING,
  KNIGHT,
  PAWN,
  QUEEN,
  ROOK,
  WHITE,
  colorOf,
  typeOf,
} from '../rules/pieces';
import { Position } from '../rules/position';
import { SQUARES, fileOf, rankOf } from '../rules/squares';

/**
 * A score split into its reasons, in hundredths of a pawn. Positive favours
 * White. Keeping the terms apart is what will let the coach say *why*.
 */
export interface Evaluation {
  material: number;
  /** How well placed the pieces are, from the tables below. */
  placement: number;
  total: number;
}

export const PIECE_VALUE: Record<number, number> = {
  [PAWN]: 100,
  [KNIGHT]: 320,
  [BISHOP]: 330,
  [ROOK]: 500,
  [QUEEN]: 900,
  [KING]: 0,
};

/**
 * Piece-square tables, drawn as White sees the board: a8 is top left. These
 * are Tomasz Michniewski's "Simplified Evaluation Function" values.
 * https://www.chessprogramming.org/Simplified_Evaluation_Function
 */
// prettier-ignore
const TABLES: Record<number, number[]> = {
  [PAWN]: [
     0,  0,  0,  0,  0,  0,  0,  0,
    50, 50, 50, 50, 50, 50, 50, 50,
    10, 10, 20, 30, 30, 20, 10, 10,
     5,  5, 10, 25, 25, 10,  5,  5,
     0,  0,  0, 20, 20,  0,  0,  0,
     5, -5,-10,  0,  0,-10, -5,  5,
     5, 10, 10,-20,-20, 10, 10,  5,
     0,  0,  0,  0,  0,  0,  0,  0,
  ],
  [KNIGHT]: [
    -50,-40,-30,-30,-30,-30,-40,-50,
    -40,-20,  0,  0,  0,  0,-20,-40,
    -30,  0, 10, 15, 15, 10,  0,-30,
    -30,  5, 15, 20, 20, 15,  5,-30,
    -30,  0, 15, 20, 20, 15,  0,-30,
    -30,  5, 10, 15, 15, 10,  5,-30,
    -40,-20,  0,  5,  5,  0,-20,-40,
    -50,-40,-30,-30,-30,-30,-40,-50,
  ],
  [BISHOP]: [
    -20,-10,-10,-10,-10,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5, 10, 10,  5,  0,-10,
    -10,  5,  5, 10, 10,  5,  5,-10,
    -10,  0, 10, 10, 10, 10,  0,-10,
    -10, 10, 10, 10, 10, 10, 10,-10,
    -10,  5,  0,  0,  0,  0,  5,-10,
    -20,-10,-10,-10,-10,-10,-10,-20,
  ],
  [ROOK]: [
     0,  0,  0,  0,  0,  0,  0,  0,
     5, 10, 10, 10, 10, 10, 10,  5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
    -5,  0,  0,  0,  0,  0,  0, -5,
     0,  0,  0,  5,  5,  0,  0,  0,
  ],
  [QUEEN]: [
    -20,-10,-10, -5, -5,-10,-10,-20,
    -10,  0,  0,  0,  0,  0,  0,-10,
    -10,  0,  5,  5,  5,  5,  0,-10,
     -5,  0,  5,  5,  5,  5,  0, -5,
      0,  0,  5,  5,  5,  5,  0, -5,
    -10,  5,  5,  5,  5,  5,  0,-10,
    -10,  0,  5,  0,  0,  0,  0,-10,
    -20,-10,-10, -5, -5,-10,-10,-20,
  ],
  [KING]: [
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -30,-40,-40,-50,-50,-40,-40,-30,
    -20,-30,-30,-40,-40,-30,-30,-20,
    -10,-20,-20,-20,-20,-20,-20,-10,
     20, 20,  0,  0,  0,  0, 20, 20,
     20, 30, 10,  0,  0, 10, 30, 20,
  ],
};

/** With few pieces left the king is safe in the centre, and wants to be. */
// prettier-ignore
const KING_ENDGAME = [
  -50,-40,-30,-20,-20,-30,-40,-50,
  -30,-20,-10,  0,  0,-10,-20,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 30, 40, 40, 30,-10,-30,
  -30,-10, 20, 30, 30, 20,-10,-30,
  -30,-30,  0,  0,  0,  0,-30,-30,
  -50,-30,-30,-30,-30,-30,-30,-50,
];

/** Up to roughly a queen and a minor piece (or two rooks) per side. */
const ENDGAME_MATERIAL = 2 * 1300;

export function evaluate(position: Position): Evaluation {
  let pieceMaterial = 0;
  for (const square of SQUARES) {
    const type = typeOf(position.board[square]);
    if (type !== EMPTY && type !== PAWN) pieceMaterial += PIECE_VALUE[type];
  }
  const isEndgame = pieceMaterial <= ENDGAME_MATERIAL;

  let material = 0;
  let placement = 0;
  for (const square of SQUARES) {
    const piece = position.board[square];
    if (piece === EMPTY) continue;
    const type = typeOf(piece);
    const isWhite = colorOf(piece) === WHITE;
    const table = type === KING && isEndgame ? KING_ENDGAME : TABLES[type];
    // Tables list rank 8 first; Black reads them from the other side.
    const row = isWhite ? 7 - rankOf(square) : rankOf(square);
    const sign = isWhite ? 1 : -1;
    material += sign * PIECE_VALUE[type];
    placement += sign * table[row * 8 + fileOf(square)];
  }
  return { material, placement, total: material + placement };
}
