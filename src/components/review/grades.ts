import type { Grade } from '../../review/grade';
import type { Theme } from '../../review/coach';
import { board } from '../../styles/theme';

/** How each verdict looks and reads, everywhere it is shown. */
export const GRADES: Record<
  Grade,
  { symbol: string; label: string; color: string }
> = {
  best: { symbol: '★', label: 'Best move', color: board.good },
  good: { symbol: '✓', label: 'Good move', color: board.good },
  inaccuracy: { symbol: '?!', label: 'Inaccuracy', color: '#9a6700' },
  mistake: { symbol: '?', label: 'Mistake', color: '#c2500a' },
  blunder: { symbol: '??', label: 'Blunder', color: board.bad },
  missedMate: { symbol: '#', label: 'Missed checkmate', color: '#7a1fa2' },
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
