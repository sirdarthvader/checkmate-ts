import { parseFen } from '../rules/fen';
import { legalMoves } from '../rules/moves';
import {
  BISHOP,
  KING,
  KNIGHT,
  PAWN,
  WHITE,
  opposite,
  typeOf,
} from '../rules/pieces';
import type { Move, Position } from '../rules/position';
import { fileOf, parseSquare, rankOf } from '../rules/squares';
import type { RankedMove } from './engine';
import { looseTargets, worth } from './facts';
import { toUci } from './pgn';
import { Evaluation, winChance } from './score';
import { BLINDNESS, DANGER_FEATURES, WEIGHTS } from './opponentWeights';

/**
 * An opponent that plays like a person of a given rating.
 *
 * Engines turned down by depth play strong moves and then absurd ones. This
 * instead scores every legal move on how bad it is and on how tempting it is
 * to a person, then picks at random in proportion. Now and then it doesn't see
 * the danger at all, as people don't. How much each of those counts at each
 * rating was fitted to real Chess.com rapid games.
 */

/** The ratings there was enough data for. Outside them it plays the nearest. */
export const RATING_RANGE = { min: 150, max: 1800 };

export const clampRating = (rating: number): number =>
  Math.min(RATING_RANGE.max, Math.max(RATING_RANGE.min, Math.round(rating)));

/** What a person might notice about a move. The order matches WEIGHTS. */
export function featuresOf(
  position: Position,
  move: Move,
  evaluation: Evaluation,
  best: Evaluation,
  /** Where the other side just moved to, if known. */
  lastTo: string | undefined,
  threatened: ReadonlySet<number>,
): number[] {
  const type = typeOf(move.piece);
  const homeRank = position.turn === WHITE ? 0 : 7;
  const minor = type === KNIGHT || type === BISHOP;
  const centrality = (square: number) =>
    3.5 -
    Math.max(Math.abs(fileOf(square) - 3.5), Math.abs(rankOf(square) - 3.5));
  const forward =
    (rankOf(move.to) - rankOf(move.from)) * (homeRank === 0 ? 1 : -1);
  position.make(move);
  const check = position.inCheck();
  const isMate = check && legalMoves(position).length === 0;
  position.unmake(move);
  return [
    (winChance(best) - winChance(evaluation)) / 10,
    // Winning chances barely move once a game is decided, but people still
    // don't give pieces away, so count the plain material swing as well.
    Math.sqrt(Math.max(0, pawns(best) - pawns(evaluation))),
    worth(move.captured) / 3,
    lastTo !== undefined && move.captured && move.to === parseSquare(lastTo)
      ? 1
      : 0,
    check ? 1 : 0,
    isMate ? 1 : 0,
    threatened.has(move.from) ? 1 : 0,
    move.kind === 'castle' ? 1 : 0,
    minor && rankOf(move.from) === homeRank ? 1 : 0,
    type === PAWN ? 1 : 0,
    type === KING && move.kind !== 'castle' ? 1 : 0,
    centrality(move.to) - centrality(move.from),
    forward < 0 ? 1 : 0,
  ];
}

/** In pawns, and never more than ten: nobody feels the difference beyond. */
const pawns = ({ cp = 0, mate }: Evaluation): number =>
  mate !== undefined
    ? mate > 0
      ? 10
      : -10
    : Math.max(-10, Math.min(10, cp / 100));

export interface Choice {
  uci: string;
  probability: number;
}

/** How likely a player of this rating is to play each move. */
export function choices(
  fen: string,
  ranked: readonly RankedMove[],
  rating: number,
  lastTo?: string,
): Choice[] {
  const position = parseFen(fen);
  const moves = new Map(legalMoves(position).map((m) => [toUci(m), m]));
  const threatened = new Set(looseTargets(position, opposite(position.turn)));
  const scale = (clampRating(rating) - 800) / 400;
  const at = ([base, slope]: readonly [number, number]) => base + slope * scale;

  const candidates = ranked.flatMap(({ uci, evaluation }) => {
    const move = moves.get(uci);
    if (!move) return [];
    const features = featuresOf(
      position,
      move,
      evaluation,
      ranked[0].evaluation,
      lastTo,
      threatened,
    );
    return [{ uci, appeals: features.map((f, i) => f * at(WEIGHTS[i])) }];
  });
  const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
  const seeing = shares(candidates.map(({ appeals }) => sum(appeals)));
  const blind = shares(
    candidates.map(({ appeals }) => sum(appeals.slice(DANGER_FEATURES))),
  );
  const blindness = 1 / (1 + Math.exp(-at(BLINDNESS)));
  return candidates.map(({ uci }, i) => ({
    uci,
    probability: seeing[i] * (1 - blindness) + blind[i] * blindness,
  }));
}

/** Turns scores into probabilities that add up to one. */
function shares(scores: number[]): number[] {
  const top = Math.max(...scores);
  const weights = scores.map((score) => Math.exp(score - top));
  const total = weights.reduce((a, b) => a + b, 0);
  return weights.map((weight) => weight / total);
}

/** Picks a move the way that player might. `random` is from 0 up to 1. */
export function pickMove(options: readonly Choice[], random: number): string {
  let left = random;
  for (const { uci, probability } of options) {
    left -= probability;
    if (left < 0) return uci;
  }
  return options[options.length - 1].uci;
}
