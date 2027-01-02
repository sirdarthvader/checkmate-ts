import { parseFen } from '../rules/fen';
import { describeMove, listPieces, settle } from './coach';
import { pieceName } from './facts';
import { findUci } from './pgn';
import type { Evaluation } from './score';

export interface Threat {
  text: string;
  arrow?: { from: string; to: string };
  /** Whether ignoring it costs something. */
  isReal: boolean;
}

/** Longer mates than this are not something to ask a person to see coming. */
const MATE_WORTH_FEARING = 3;

/**
 * Finds what the other side would do with a free move, which is what people
 * mean by a threat. Null when the side to move is in check: the threat is then
 * the check itself, and skipping a turn would not be legal.
 */
export function passedFen(fen: string): string | null {
  if (parseFen(fen).inCheck()) return null;
  const [board, turn, castling, , clock, number] = fen.split(' ');
  return [board, turn === 'w' ? 'b' : 'w', castling, '-', clock, number].join(
    ' ',
  );
}

export async function findThreat(
  fen: string,
  evaluate: (fen: string) => Promise<Evaluation>,
): Promise<Threat> {
  const passed = passedFen(fen);
  if (passed === null) {
    return {
      text: 'You are in check. You can move the king, block, or take the piece giving check.',
      isReal: true,
    };
  }
  return describeThreat(passed, await evaluate(passed));
}

/** `fen` has the side that threatens to move. */
export function describeThreat(fen: string, evaluation: Evaluation): Threat {
  const { mate, line } = evaluation;
  const isMate = mate !== undefined && mate > 0 && mate <= MATE_WORTH_FEARING;
  const { steps, won, lost, net } = settle(fen, line, isMate);
  const [first] = steps;
  if (!first) return { text: 'They have no threat.', isReal: false };
  const arrow = { from: first.from, to: first.to };
  if (isMate) {
    return {
      text:
        mate === 1
          ? `They threaten ${first.san}, which is checkmate.`
          : `They threaten checkmate, starting with ${first.san}.`,
      arrow,
      isReal: true,
    };
  }
  if (net > 0) {
    const gain = `win ${listPieces(won)}${
      lost.length ? ` for ${listPieces(lost)}` : ''
    }`;
    return {
      text: first.captured
        ? `They threaten ${first.san}, taking your ${pieceName(first.captured)}. After the best replies they ${gain}.`
        : `They threaten ${first.san}. After the best replies they ${gain}.`,
      arrow,
      isReal: true,
    };
  }
  const position = parseFen(fen);
  const move = findUci(position, line[0]);
  return {
    text: `They aren't about to win anything, but the move they would like next is ${first.san}. ${
      move ? describeMove(position, move, false) : ''
    }`.trim(),
    arrow,
    isReal: false,
  };
}
