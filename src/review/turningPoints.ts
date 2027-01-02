import { GradedMove, hasLesson } from './grade';

const MAX_POINTS = 3;
/** A missed mate can cost no winning chances at all, yet it ends the game. */
const MISSED_MATE_COST = 25;

const cost = ({ grade, before, after }: GradedMove): number =>
  Math.max(before - after, grade === 'missedMate' ? MISSED_MATE_COST : 0);

/**
 * The few moves worth stopping for: where you first slipped, and the costliest
 * ones after that. Stopping at every mistake teaches less, not more.
 */
export function turningPoints(
  graded: readonly GradedMove[],
  isYours: (index: number) => boolean,
): number[] {
  const slips = graded.flatMap((move, index) =>
    isYours(index) && hasLesson(move.grade) ? [index] : [],
  );
  const [first, ...rest] = slips;
  if (first === undefined) return [];
  const costliest = rest
    .sort((a, b) => cost(graded[b]) - cost(graded[a]))
    .slice(0, MAX_POINTS - 1);
  return [first, ...costliest].sort((a, b) => a - b);
}
