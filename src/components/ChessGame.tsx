import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import type { SearchResult } from '../engine/search';
import type { SearchRequest } from '../engine/worker';
import type { Rung } from '../ladder/rungs';
import { parseFen } from '../rules/fen';
import { GameStatus, playMove, startGame } from '../rules/game';
import { WHITE } from '../rules/pieces';
import type { Move } from '../rules/position';
import { squareName } from '../rules/squares';
import { findUci } from '../review/pgn';
import Board from './Board';
import MoveHistory from './MoveHistory';

interface ChessGameProps {
  play: NonNullable<Rung['play']>;
  /** Called once per game, when it ends. */
  onFinish: (won: boolean) => void;
}

/** Long enough to see your own move land before the reply. */
const REPLY_DELAY_MS = 400;

const DRAW_REASONS: Partial<Record<GameStatus, string>> = {
  stalemate:
    'Stalemate: the king is not in check, but it has no legal move. Before a quiet move, check that it still has a square to go to.',
  insufficientMaterial:
    'Draw: there are not enough pieces left to give checkmate.',
  fiftyMoves: 'Draw: 50 moves each without a capture or a pawn move.',
  repetition: 'Draw: the same position came up three times.',
};

const ChessGame = ({ play, onFinish }: ChessGameProps) => {
  const [game, setGame] = useState(() => startGame(play.createFen()));
  const [gaveUp, setGaveUp] = useState(false);
  const [engineFailed, setEngineFailed] = useState(false);

  const position = useMemo(() => parseFen(game.fen), [game.fen]);
  const isOver = gaveUp || game.status !== 'playing';
  const isMyTurn = !isOver && position.turn === WHITE;
  const isThinking = !isOver && !isMyTurn;
  const won = game.status === 'checkmate' && position.turn !== WHITE;

  const advance = (move: Move) => {
    const next = playMove(game, move);
    setGame(next);
    if (next.status !== 'playing') {
      onFinish(next.status === 'checkmate' && move.piece < 8);
    }
  };

  useEffect(() => {
    if (!isThinking) return;
    const worker = new Worker(new URL('../engine/worker.ts', import.meta.url), {
      type: 'module',
    });
    let timer: number | undefined;
    const startedAt = performance.now();
    worker.onmessage = ({ data }: MessageEvent<SearchResult>) => {
      const { move } = data;
      if (!move) return;
      const elapsed = performance.now() - startedAt;
      timer = window.setTimeout(() => advance(move), REPLY_DELAY_MS - elapsed);
    };
    worker.onerror = () => setEngineFailed(true);
    const request: SearchRequest = { fen: game.fen, depth: play.depth };
    worker.postMessage(request);
    return () => {
      window.clearTimeout(timer);
      worker.terminate();
    };
    // `advance` only depends on `game`, whose every change alters the FEN.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isThinking, game.fen, play.depth]);

  const tryMove = (uci: string) => {
    const move = findUci(position, uci);
    if (move) advance(move);
  };

  const giveUp = () => {
    setGaveUp(true);
    onFinish(false);
  };

  const startNext = () => {
    setGame(startGame(play.createFen()));
    setGaveUp(false);
    setEngineFailed(false);
  };

  return (
    <Stack direction={{ xs: 'column', md: 'row' }} spacing={3}>
      <Box sx={{ width: '100%', maxWidth: 520 }}>
        <Board
          id='rung-board'
          fen={game.fen}
          orientation='white'
          lastMove={
            game.lastMove
              ? {
                  from: squareName(game.lastMove.from),
                  to: squareName(game.lastMove.to),
                }
              : undefined
          }
          onMove={isMyTurn ? tryMove : undefined}
          celebrate={won}
        />
      </Box>
      <Stack spacing={2} sx={{ flex: 1, minWidth: 220 }}>
        <Typography>{play.goal}</Typography>
        <Box aria-live='polite'>
          {engineFailed ? (
            <Alert severity='error'>
              The opponent stopped working. Reload the page to try again.
            </Alert>
          ) : won ? (
            <Alert severity='success'>
              Checkmate! You won on move {Math.ceil(game.history.length / 2)}.
            </Alert>
          ) : isOver ? (
            <Alert severity='warning'>
              {DRAW_REASONS[game.status] ??
                'You gave up this one. Try a new position.'}
            </Alert>
          ) : (
            <Typography color='text.secondary'>
              {isMyTurn
                ? 'Your move. You play White.'
                : 'Your opponent is thinking…'}
            </Typography>
          )}
        </Box>
        <Box>
          {isOver ? (
            <Button variant='contained' onClick={startNext}>
              Next position
            </Button>
          ) : (
            <Button variant='outlined' onClick={giveUp}>
              Give up
            </Button>
          )}
        </Box>
        <MoveHistory moves={game.history} />
      </Stack>
    </Stack>
  );
};

export default ChessGame;
