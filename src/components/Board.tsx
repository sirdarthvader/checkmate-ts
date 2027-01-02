import { CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { Box, useMediaQuery } from '@mui/material';
import { Chessboard } from 'react-chessboard';
import { parseFen } from '../rules/fen';
import { legalMoves } from '../rules/moves';
import { EMPTY, QUEEN } from '../rules/pieces';
import { squareName } from '../rules/squares';
import { toUci } from '../review/pgn';
import { board as colors } from '../styles/theme';

export type Tone = 'good' | 'bad' | 'hint';

export interface BoardArrow {
  from: string;
  to: string;
  tone: Tone;
}

interface BoardProps {
  id: string;
  fen: string;
  orientation: 'white' | 'black';
  lastMove?: { from: string; to: string };
  arrows?: BoardArrow[];
  rings?: { square: string; tone: Tone }[];
  /** A verdict pinned to the corner of a square, such as "??". */
  badge?: { square: string; text: string; color: string };
  /** When given, the side to move can be played by dragging or clicking. */
  onMove?: (uci: string) => void;
  /** Drops confetti over the board. */
  celebrate?: boolean;
}

/** A chessboard that can also point at things. */
const Board = ({
  id,
  fen,
  orientation,
  lastMove,
  arrows = [],
  rings = [],
  badge,
  onMove,
  celebrate = false,
}: BoardProps) => {
  const [picked, setPicked] = useState<{ square: string; fen: string }>();
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const moves = useMemo(
    () => (onMove ? legalMoves(parseFen(fen)) : []),
    [fen, onMove],
  );
  const checked = useMemo(() => {
    const position = parseFen(fen);
    return position.inCheck()
      ? squareName(position.kingSquare(position.turn))
      : undefined;
  }, [fen]);
  const taken = useCapture(fen, lastMove?.to);
  // A piece about to be lost hangs by a thread, and looks it.
  const hanging = [
    ...arrows.filter(({ tone }) => tone === 'bad').map(({ to }) => to),
    ...rings.filter(({ tone }) => tone === 'bad').map(({ square }) => square),
  ];
  // A square picked in an earlier position no longer means anything.
  const selected = onMove && picked?.fen === fen ? picked.square : undefined;

  const tryMove = (from: string, to: string): boolean => {
    const move = moves.find(
      (m) =>
        squareName(m.from) === from &&
        squareName(m.to) === to &&
        (m.promotion === EMPTY || m.promotion === QUEEN),
    );
    if (!move) return false;
    setPicked(undefined);
    onMove?.(toUci(move));
    return true;
  };

  const pick = (square: string) => {
    if (selected && tryMove(selected, square)) return;
    const canMove = moves.some((move) => squareName(move.from) === square);
    setPicked(canMove && square !== selected ? { square, fen } : undefined);
  };

  const styles: Record<string, Record<string, string>> = {};
  if (lastMove) {
    styles[lastMove.from] = { backgroundColor: colors.lastMove };
    styles[lastMove.to] = { backgroundColor: colors.lastMove };
  }
  if (checked) styles[checked] = { backgroundColor: colors.check };
  if (selected) {
    styles[selected] = { backgroundColor: colors.selected };
    for (const move of moves) {
      if (squareName(move.from) !== selected) continue;
      const to = squareName(move.to);
      styles[to] = {
        ...styles[to],
        backgroundImage:
          'radial-gradient(circle, rgba(26, 26, 30, 0.5) 18%, transparent 20%)',
      };
    }
  }

  /** Centre of a square, with the board eight units wide. */
  const centre = (square: string) => {
    const file = square.charCodeAt(0) - 97;
    const rank = Number(square[1]) - 1;
    return orientation === 'white'
      ? { x: file + 0.5, y: 7.5 - rank }
      : { x: 7.5 - file, y: rank + 0.5 };
  };

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        ...Object.fromEntries(
          hanging.map((square) => [
            `& [data-square="${square}"] [data-piece] svg`,
            { animation: 'dangle 1.1s ease-in-out infinite' },
          ]),
        ),
        ...(selected && {
          [`& [data-square="${selected}"] [data-piece] svg`]: {
            transform: 'translateY(-6%) scale(1.08)',
          },
        }),
      }}
    >
      <Chessboard
        id={id}
        position={fen}
        boardOrientation={orientation}
        animationDuration={reducedMotion ? 0 : 300}
        arePiecesDraggable={onMove !== undefined}
        areArrowsAllowed={false}
        autoPromoteToQueen
        onPieceDragBegin={(_piece, square) => setPicked({ square, fen })}
        onPieceDrop={tryMove}
        onSquareClick={onMove && pick}
        customSquareStyles={styles}
        customLightSquareStyle={{ backgroundColor: colors.light }}
        customDarkSquareStyle={{ backgroundColor: colors.dark }}
        customBoardStyle={{ borderRadius: '4px', overflow: 'hidden' }}
        customNotationStyle={{ color: colors.ink, fontWeight: '700' }}
      />
      <Box
        component='svg'
        viewBox='0 0 8 8'
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          zIndex: 10,
          overflow: 'visible',
        }}
      >
        {rings.map(({ square, tone }) => {
          const { x, y } = centre(square);
          return (
            <circle
              key={`${fen}${square}`}
              className='ring'
              cx={x}
              cy={y}
              r={0.44}
              fill='none'
              stroke={colors[tone]}
              strokeWidth={0.08}
            />
          );
        })}
        {longestFirst(arrows).map(({ from, to, tone }) => (
          <Arrow
            key={`${fen}${from}${to}`}
            start={centre(from)}
            end={centre(to)}
            color={colors[tone]}
          />
        ))}
        {taken && <Burst key={fen} {...centre(taken)} />}
        {celebrate && <Confetti />}
        {badge && (
          <g
            key={`${fen}${badge.square}${badge.text}`}
            className='badge'
            fontWeight={800}
          >
            <circle
              cx={centre(badge.square).x + 0.38}
              cy={centre(badge.square).y - 0.38}
              r={0.24}
              fill={badge.color}
              stroke='#fff'
              strokeWidth={0.04}
            />
            <text
              x={centre(badge.square).x + 0.38}
              y={centre(badge.square).y - 0.37}
              fontSize={0.26}
              textAnchor='middle'
              dominantBaseline='central'
              fill='var(--on-grade)'
            >
              {badge.text}
            </text>
          </g>
        )}
      </Box>
    </Box>
  );
};

/** The square where a piece was just taken, if the last step took one. */
const useCapture = (fen: string, to?: string) => {
  const before = useRef(fen);
  const [taken, setTaken] = useState<{ fen: string; square: string }>();
  useEffect(() => {
    if (before.current === fen) return;
    const count = (position: string) =>
      position.split(' ')[0].replace(/[^a-z]/gi, '').length;
    // Jumping through the game changes more than one piece, and isn't a capture.
    if (to && count(before.current) === count(fen) + 1) {
      setTaken({ fen, square: to });
    }
    before.current = fen;
  }, [fen, to]);
  return taken?.fen === fen ? taken.square : undefined;
};

const SCRAPS = ['#ff8352', '#e8c34a', '#fff', '#55565e'];

/** Scraps of card flying off a captured piece. */
const Burst = ({ x, y }: Point) => (
  <g transform={`translate(${x} ${y})`}>
    {Array.from({ length: 10 }, (_, i) => {
      const angle = (i / 10) * 2 * Math.PI;
      const reach = 0.65 + (i % 3) * 0.16;
      return (
        <rect
          key={i}
          className='scrap'
          x={-0.07}
          y={-0.07}
          width={0.14}
          height={0.14}
          fill={SCRAPS[i % SCRAPS.length]}
          style={
            {
              '--x': `${Math.cos(angle) * reach}px`,
              '--y': `${Math.sin(angle) * reach}px`,
            } as CSSProperties
          }
        />
      );
    })}
  </g>
);

/** Falls from above the board, once. */
const Confetti = () => (
  <>
    {Array.from({ length: 44 }, (_, i) => (
      <rect
        key={i}
        className='confetti'
        x={((i * 37) % 80) / 10}
        y={-0.4}
        width={0.14 + (i % 3) * 0.05}
        height={0.24}
        rx={i % 2 ? 0.1 : 0.02}
        fill={SCRAPS[i % SCRAPS.length]}
        style={
          {
            '--x': `${((i * 13) % 20) / 10 - 1}px`,
            '--turn': `${360 + ((i * 71) % 540)}deg`,
            animationDelay: `${(i * 29) % 700}ms`,
            animationDuration: `${1500 + ((i * 53) % 900)}ms`,
          } as CSSProperties
        }
      />
    ))}
  </>
);

/** Short arrows go on top, or a long one along the same line hides them. */
const longestFirst = (arrows: BoardArrow[]) => {
  const length = ({ from, to }: BoardArrow) =>
    Math.hypot(
      from.charCodeAt(0) - to.charCodeAt(0),
      from.charCodeAt(1) - to.charCodeAt(1),
    );
  return [...arrows].sort((a, b) => length(b) - length(a));
};

interface Point {
  x: number;
  y: number;
}

const HEAD = 0.34;

const Arrow = ({
  start,
  end,
  color,
}: {
  start: Point;
  end: Point;
  color: string;
}) => {
  const length = Math.hypot(end.x - start.x, end.y - start.y);
  const [ux, uy] = [(end.x - start.x) / length, (end.y - start.y) / length];
  // Stop a little short of the centre, so the piece there stays readable.
  const tip = { x: end.x - ux * 0.1, y: end.y - uy * 0.1 };
  const neck = { x: tip.x - ux * HEAD, y: tip.y - uy * HEAD };
  const side = HEAD * 0.6;
  return (
    <g opacity={0.88}>
      <line
        className='arrow-shaft'
        pathLength={1}
        x1={start.x + ux * 0.25}
        y1={start.y + uy * 0.25}
        x2={neck.x}
        y2={neck.y}
        stroke={color}
        strokeWidth={0.16}
      />
      <polygon
        className='arrow-head'
        fill={color}
        stroke='#fff'
        strokeWidth={0.03}
        points={`${tip.x},${tip.y} ${neck.x - uy * side},${neck.y + ux * side} ${neck.x + uy * side},${neck.y - ux * side}`}
      />
    </g>
  );
};

export default Board;
