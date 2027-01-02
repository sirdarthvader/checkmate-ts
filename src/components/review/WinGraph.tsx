import type { MouseEvent } from 'react';
import { Box } from '@mui/material';

interface WinGraphProps {
  /** Your winning chances after each move, from the start position on. */
  chances: readonly number[];
  total: number;
  current: number;
  marks: { index: number; color: string }[];
  /** A "what if" line that leaves the real game at move `from`. */
  branch?: { from: number; chances: readonly number[] };
  /** Without this the graph is only there to look at. */
  onSelect?: (index: number) => void;
}

/** The whole game at a glance: up is good for you. Click to jump there. */
const WinGraph = ({
  chances,
  total,
  current,
  marks,
  branch,
  onSelect,
}: WinGraphProps) => {
  const x = (index: number) => (index / Math.max(1, total)) * 100;
  const points = chances.map((chance, i) => `${x(i)},${100 - chance}`);
  const jump = (event: MouseEvent<HTMLElement>) => {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = Math.round(((event.clientX - left) / width) * total);
    onSelect?.(Math.max(0, Math.min(total, at)));
  };
  return (
    <Box
      onClick={jump}
      role='img'
      aria-label='Graph of your winning chances during the game'
      sx={{
        position: 'relative',
        height: 72,
        bgcolor: 'var(--graph-field)',
        borderRadius: 1,
        cursor: onSelect && 'pointer',
      }}
    >
      <Box
        component='svg'
        viewBox='0 0 100 100'
        preserveAspectRatio='none'
        sx={{
          display: 'block',
          width: '100%',
          height: '100%',
          borderRadius: 1,
        }}
      >
        {points.length > 1 && (
          <polygon
            fill='var(--graph-area)'
            points={`0,100 ${points.join(' ')} ${x(points.length - 1)},100`}
          />
        )}
        <line
          x1={0}
          x2={100}
          y1={50}
          y2={50}
          stroke='var(--graph-middle)'
          strokeDasharray='4 4'
          vectorEffect='non-scaling-stroke'
        />
        {branch && branch.chances.length > 1 && (
          <polyline
            fill='none'
            stroke='var(--graph-branch)'
            strokeWidth={4}
            strokeLinejoin='round'
            vectorEffect='non-scaling-stroke'
            points={branch.chances
              .map((chance, i) => `${x(branch.from + i)},${100 - chance}`)
              .join(' ')}
          />
        )}
        <line
          x1={x(current)}
          x2={x(current)}
          y1={0}
          y2={100}
          stroke='#ff6a33'
          strokeWidth={3}
          vectorEffect='non-scaling-stroke'
        />
      </Box>
      {marks.map(({ index, color }) => (
        <Box
          key={index}
          sx={{
            position: 'absolute',
            left: `${x(index)}%`,
            top: `${Math.min(90, Math.max(10, 100 - (chances[index] ?? 50)))}%`,
            width: 12,
            height: 12,
            borderRadius: '50%',
            border: '2px solid #fff',
            bgcolor: color,
            transform: 'translate(-50%, -50%)',
            animation: 'mark-drop 0.5s cubic-bezier(0.3, 1.6, 0.6, 1)',
          }}
        />
      ))}
    </Box>
  );
};

export default WinGraph;
