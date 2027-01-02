import { useEffect, useRef } from 'react';
import { Box, ButtonBase } from '@mui/material';
import { hasLesson } from '../../review/grade';
import type { GradedMove } from '../../review/grade';
import type { Ply } from '../../review/pgn';
import { GRADES } from './grades';

interface MoveListProps {
  plies: readonly Ply[];
  graded: readonly GradedMove[];
  /** Number of moves played on the board. */
  current: number;
  firstNumber: number;
  blackStarts: boolean;
  onSelect: (index: number) => void;
}

const MoveList = ({
  plies,
  graded,
  current,
  firstNumber,
  blackStarts,
  onSelect,
}: MoveListProps) => {
  const list = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);

  // Scroll the list only. scrollIntoView would drag the whole page along.
  useEffect(() => {
    const [box, move] = [list.current, active.current];
    if (!box || !move) return;
    const top = move.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 32) {
      box.scrollTop = top - box.clientHeight / 2;
    }
  }, [current]);

  const offset = blackStarts ? 1 : 0;
  return (
    <Box
      ref={list}
      sx={{
        maxHeight: 280,
        overflowY: 'auto',
        display: 'grid',
        gridTemplateColumns: '2.5rem 1fr 1fr',
        alignItems: 'center',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {blackStarts && (
        <Box sx={{ color: 'text.secondary' }}>{firstNumber}.</Box>
      )}
      {blackStarts && <span>…</span>}
      {plies.map((ply, i) => {
        const grade = graded[i]?.grade;
        const isCurrent = current === i + 1;
        const slot = i + offset;
        return [
          slot % 2 === 0 && (
            <Box key={`n${i}`} sx={{ color: 'text.secondary' }}>
              {firstNumber + slot / 2}.
            </Box>
          ),
          <ButtonBase
            key={i}
            ref={isCurrent ? active : undefined}
            onClick={() => onSelect(i + 1)}
            aria-current={isCurrent ? 'step' : undefined}
            sx={{
              justifyContent: 'flex-start',
              gap: 0.75,
              px: 1,
              py: 0.5,
              borderRadius: 1,
              font: 'inherit',
              fontWeight: isCurrent ? 700 : 400,
              bgcolor: isCurrent ? 'action.selected' : 'transparent',
              '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
            }}
          >
            {ply.san}
            {grade && hasLesson(grade) && (
              <Box
                component='span'
                title={GRADES[grade].label}
                sx={{ color: GRADES[grade].color, fontWeight: 800 }}
              >
                {GRADES[grade].symbol}
              </Box>
            )}
          </ButtonBase>,
        ];
      })}
    </Box>
  );
};

export default MoveList;
