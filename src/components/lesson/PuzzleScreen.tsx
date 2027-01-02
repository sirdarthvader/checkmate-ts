import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import { after, correct, praise, targetsOf } from '../../lessons/fork';
import type { Puzzle } from '../../lessons/forks';
import { pieceName } from '../../review/facts';
import { parseFen } from '../../rules/fen';
import { WHITE } from '../../rules/pieces';
import { parseSquare } from '../../rules/squares';
import Board from '../Board';
import { Screen } from '../Screen';
import { Questions, squaresOf } from './Examples';

const REPLY_MS = 900;

/** How many of the puzzle's four moves are on the board at each point. */
const BEFORE_FORK = 1;
const AFTER_FORK = 2;
const BEFORE_CAPTURE = 3;
const SOLVED = 4;

/** One puzzle: they move, you fork, they reply, you take. */
const PuzzleScreen = ({
  puzzle,
  guided = false,
  heading,
  nextLabel,
  onSolved,
  onNext,
}: {
  puzzle: Puzzle;
  /** Rings the targets from the start. */
  guided?: boolean;
  heading: ReactNode;
  nextLabel: string;
  /** `clean` means first time, without help. */
  onSolved: (clean: boolean) => void;
  onNext: () => void;
}) => {
  const moves = useMemo(() => puzzle.moves.split(' '), [puzzle]);
  const fens = useMemo(
    () =>
      moves.reduce(
        (all, uci) => [...all, after(all[all.length - 1], uci)],
        [puzzle.fen],
      ),
    [puzzle, moves],
  );
  const [played, setPlayed] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const [slipped, setSlipped] = useState(false);
  const [ringed, setRinged] = useState(guided);
  const [arrowed, setArrowed] = useState(false);

  const isTheirTurn = played === 0 || played === AFTER_FORK;
  useEffect(() => {
    if (!isTheirTurn) return;
    const timer = window.setTimeout(() => setPlayed(played + 1), REPLY_MS);
    return () => window.clearTimeout(timer);
  }, [isTheirTurn, played]);

  const fen = fens[played];
  const next = moves[played];
  const fork = moves[BEFORE_FORK];
  const forkFen = fens[BEFORE_FORK];
  const isWhite = parseFen(forkFen).turn === WHITE;
  const isFinding = played === BEFORE_FORK;

  const tryMove = (uci: string) => {
    if (uci !== next) {
      setWrong(uci);
      setSlipped(true);
      return;
    }
    setArrowed(false);
    setPlayed(played + 1);
    if (played + 1 === SOLVED) onSolved(!slipped);
  };
  const help = () => {
    setSlipped(true);
    if (ringed || !isFinding) setArrowed(true);
    else setRinged(true);
  };

  const targets = targetsOf(forkFen, fork);
  const prize = pieceName(
    parseFen(fens[BEFORE_CAPTURE]).board[
      parseSquare(moves[BEFORE_CAPTURE].slice(2, 4))
    ],
  );
  const last = wrong ?? moves[played - 1];
  return (
    <Screen
      left={
        <Board
          id='puzzle-board'
          celebrate={played === SOLVED}
          fen={wrong ? after(fen, wrong) : fen}
          orientation={isWhite ? 'white' : 'black'}
          lastMove={last ? squaresOf(last) : undefined}
          onMove={
            !wrong && !isTheirTurn && played < SOLVED ? tryMove : undefined
          }
          rings={
            isFinding && ringed && !wrong
              ? targets.map((square) => ({ square, tone: 'bad' }))
              : []
          }
          arrows={
            played === AFTER_FORK
              ? targets.map((to) => ({
                  from: fork.slice(2, 4),
                  to,
                  tone: 'good',
                }))
              : arrowed && !wrong
                ? [{ ...squaresOf(next), tone: 'good' }]
                : []
          }
        />
      }
    >
      <Stack spacing={2.5}>
        {heading}
        <Typography variant='h6' component='h2'>
          You play {isWhite ? 'White' : 'Black'}. Find the fork.
        </Typography>
        {guided && (
          <div>
            <Typography>
              The targets are ringed. Ask yourself, in this order:
            </Typography>
            <Questions />
          </div>
        )}
        <Box aria-live='polite'>
          {wrong ? (
            <Alert severity='warning'>
              {isFinding
                ? correct(fen, wrong)
                : 'Your fork is still on. Use the forking piece to take what they left behind.'}
            </Alert>
          ) : played === SOLVED ? (
            <Alert severity='success'>Solved. Your fork won the {prize}.</Alert>
          ) : played === AFTER_FORK ? (
            <Alert severity='success'>{praise(forkFen, fork)}</Alert>
          ) : played === BEFORE_CAPTURE ? (
            <Alert severity='info'>Now collect. Take your prize.</Alert>
          ) : played === 0 ? (
            <Alert severity='info'>They are moving…</Alert>
          ) : (
            <Alert severity='info'>Your move. Play it on the board.</Alert>
          )}
        </Box>
        <Stack direction='row' useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
          {wrong ? (
            <Button variant='contained' onClick={() => setWrong(null)}>
              Take it back
            </Button>
          ) : played === SOLVED ? (
            <Button variant='contained' onClick={onNext}>
              {nextLabel}
            </Button>
          ) : (
            <Button
              variant='outlined'
              disabled={isTheirTurn || arrowed}
              onClick={help}
            >
              {ringed || !isFinding ? 'Show me the move' : 'Show the targets'}
            </Button>
          )}
        </Stack>
      </Stack>
    </Screen>
  );
};

export default PuzzleScreen;
