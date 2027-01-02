import type { Grade } from '../../review/grade';
import type { Theme } from '../../review/coach';

/** How each verdict looks and reads, everywhere it is shown. */
export const GRADES: Record<
  Grade,
  { symbol: string; label: string; color: string }
> = {
  best: { symbol: '★', label: 'Best move', color: 'var(--grade-best)' },
  good: { symbol: '✓', label: 'Good move', color: 'var(--grade-best)' },
  inaccuracy: {
    symbol: '?!',
    label: 'Inaccuracy',
    color: 'var(--grade-inaccuracy)',
  },
  mistake: { symbol: '?', label: 'Mistake', color: 'var(--grade-mistake)' },
  blunder: { symbol: '??', label: 'Blunder', color: 'var(--grade-blunder)' },
  missedMate: {
    symbol: '#',
    label: 'Missed checkmate',
    color: 'var(--grade-mate)',
  },
};

/** The habit that would have helped, for the end-of-game summary. */
export const HABITS: Record<Theme, string> = {
  missedMate:
    'Before any check, look at all your checks and see if one is mate.',
  allowedMate:
    'Before you let go of a piece, look at every check they would have.',
  stalemate: 'When you are far ahead, make sure their king can still move.',
  lostMaterial: 'Before you let go of a piece, ask what they can take.',
  missedMaterial:
    'After each of their moves, look for pieces nothing protects.',
  position: 'When nothing is under attack, improve your worst piece.',
};
