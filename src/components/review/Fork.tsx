import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { parseFen } from '../../rules/fen';
import { Game, playMove, startGame } from '../../rules/game';
import { teach } from '../../review/coach';
import type { RankedMove } from '../../review/engine';
import { gradeMove, stopsReplay } from '../../review/grade';
import { choices, clampRating, pickMove } from '../../review/opponent';
import { Ply, findUci } from '../../review/pgn';
import { Evaluation, winChance } from '../../review/score';
import { Threat, findThreat } from '../../review/threat';
import Board from '../Board';
import { Screen, controls } from '../Screen';
import { Actions } from './LessonPanel';
import PhaseGuide from './PhaseGuide';
import WinGraph from './WinGraph';

interface ForkProps {
  youAre: 'white' | 'black';
  /** Whose game it was, when it was not yours. */
  player?: string;
  yourRating?: number;
  opponent: string;
  opponentRating?: number;
  ratingNote?: string;
  /** The real game, and the move in it that you are replacing. */
  plies: readonly Ply[];
  index: number;
  /** What the engine thought of the position you start from. */
  before: Evaluation;
  firstMove: string;
  /** Your winning chances through the real game. */
  chances: readonly number[];
  evaluate: (fen: string) => Promise<Evaluation>;
  rank: (fen: string) => Promise<RankedMove[]>;
  onExit: () => void;
}

interface Moment {
  game: Game;
  /** The move that led here. */
  uci: string;
  evaluation?: Evaluation;
}

/** Used when a game carries no rating, such as a pasted one. */
const DEFAULT_RATING = 600;
/** Answering at once feels like a machine, and hides what moved. */
const THINKING_MS = 900;

const settled = ({ status }: Game): Evaluation | null =>
  status === 'playing'
    ? null
    : status === 'checkmate'
      ? { mate: 0, line: [] }
      : { cp: 0, line: [] };

const play = (game: Game, uci: string): Moment | null => {
  const move = findUci(parseFen(game.fen), uci);
  return move && { game: playMove(game, move), uci };
};

/** The game as it could have gone: you carry on from a better move. */
const Fork = ({
  youAre,
  player,
  yourRating,
  opponent,
  opponentRating,
  ratingNote,
  plies,
  index,
  before,
  firstMove,
  chances,
  evaluate,
  rank,
  onExit,
}: ForkProps) => {
  const startFen = plies[index].fenBefore;
  const [moments, setMoments] = useState<Moment[]>(() => {
    const game = startGame(startFen);
    const first = play(game, firstMove);
    const start = { game, uci: '', evaluation: before };
    return first ? [start, first] : [start];
  });
  const [side, setSide] = useState<'fork' | 'real'>('fork');
  /** How many moves were on the board when you chose to ignore a warning. */
  const [accepted, setAccepted] = useState(0);
  const [threat, setThreat] = useState<{ fen: string; found?: Threat }>();
  const [failed, setFailed] = useState(false);

  const rating = clampRating(opponentRating ?? DEFAULT_RATING);
  const played = moments.length - 1;
  const last = moments[played];
  const { game } = last;
  const isOver = game.status !== 'playing';
  const isYourTurn = played % 2 === 0;
  const yourChance = (evaluation: Evaluation, at: number) =>
    at % 2 === 0 ? winChance(evaluation) : 100 - winChance(evaluation);

  // Keep the graph, and the checks on your moves, up to date.
  useEffect(() => {
    if (last.evaluation || failed) return;
    let cancelled = false;
    const update = (evaluation: Evaluation) =>
      !cancelled &&
      setMoments((all) =>
        all.map((m) => (m.game === game ? { ...m, evaluation } : m)),
      );
    const known = settled(game);
    if (known) update(known);
    else evaluate(game.fen).then(update, () => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [last, game, evaluate, failed]);

  // Your latest move, when it is a mistake you have not chosen to live with.
  const warning = (() => {
    const from = moments[played - 1];
    if (isYourTurn || accepted === played) return;
    if (!from?.evaluation || !last.evaluation) return;
    const graded = gradeMove(last.uci, from.evaluation, last.evaluation);
    if (!stopsReplay(graded.grade)) return;
    const ply: Ply = {
      san: game.history[game.history.length - 1],
      uci: last.uci,
      fenBefore: from.game.fen,
      fenAfter: game.fen,
      status: game.status,
    };
    return {
      san: ply.san,
      ...teach(ply, from.evaluation, last.evaluation, graded),
    };
  })();

  const isTheirTurn =
    !isYourTurn && !isOver && !failed && !!last.evaluation && !warning;
  useEffect(() => {
    if (!isTheirTurn) return;
    let cancelled = false;
    const wait = new Promise((done) => window.setTimeout(done, THINKING_MS));
    Promise.all([rank(game.fen), wait]).then(
      ([ranked]) => {
        if (cancelled) return;
        const options = choices(game.fen, ranked, rating, last.uci.slice(2, 4));
        const reply = play(game, pickMove(options, Math.random()));
        if (reply) setMoments((all) => [...all, reply]);
      },
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, [isTheirTurn, game, last.uci, rank, rating]);

  const move = (uci: string) => {
    const next = play(game, uci);
    if (next) setMoments([...moments, next]);
  };
  const takeBack = () => {
    // Back to your turn, whoever moved last.
    setMoments(moments.slice(0, isYourTurn ? -2 : -1));
    setAccepted(0);
  };
  const showThreat = () => {
    const { fen } = game;
    setThreat({ fen });
    findThreat(fen, evaluate).then(
      (found) => setThreat((t) => (t?.fen === fen ? { fen, found } : t)),
      () => setFailed(true),
    );
  };

  const real = plies[Math.min(plies.length, index + played) - 1];
  const realEnded = index + played > plies.length;
  const forkChances = moments.flatMap(({ evaluation }, at) =>
    evaluation ? [yourChance(evaluation, at)] : [],
  );
  const now = forkChances[forkChances.length - 1];
  const then =
    chances[Math.min(chances.length - 1, index + forkChances.length - 1)];

  const shownThreat = threat?.fen === game.fen ? threat : undefined;
  const reply = warning?.problem.steps[1];
  const arrow = reply ?? shownThreat?.found?.arrow;
  const showsFork = side === 'fork';
  const moveSquares = (uci: string) => ({
    from: uci.slice(0, 2),
    to: uci.slice(2, 4),
  });
  const firstSan = moments[1]?.game.history[0];

  return (
    <Screen
      left={
        <>
          <Board
            id='fork-board'
            celebrate={showsFork && game.status === 'checkmate' && !isYourTurn}
            orientation={youAre}
            fen={showsFork ? game.fen : (real?.fenAfter ?? startFen)}
            lastMove={
              showsFork
                ? last.uci
                  ? moveSquares(last.uci)
                  : undefined
                : real && moveSquares(real.uci)
            }
            arrows={
              showsFork && arrow
                ? [{ from: arrow.from, to: arrow.to, tone: 'bad' }]
                : []
            }
            onMove={showsFork && isYourTurn && !isOver ? move : undefined}
          />
          <WinGraph
            chances={chances}
            total={Math.max(plies.length, index + played)}
            current={index + played}
            marks={[]}
            branch={{ from: index, chances: forkChances }}
          />
          <Stack direction='row' spacing={1} sx={controls}>
            <Button
              variant='contained'
              color='inherit'
              disabled={played === 0 || (played === 1 && isYourTurn)}
              onClick={takeBack}
            >
              Take back
            </Button>
            <Button variant='contained' color='secondary' onClick={onExit}>
              Back to the real game
            </Button>
          </Stack>
        </>
      }
    >
      <Stack spacing={2.5}>
        <div>
          <Typography variant='h5' component='h2'>
            What if {player ?? 'you'} had played {firstSan ?? 'something else'}?
          </Typography>
          <Typography color='text.secondary'>
            The computer plays for {opponent}, at a strength of about {rating}.
            {ratingNote && ` ${ratingNote}`}
            {opponentRating === undefined
              ? ' This game has no rating, so that is a guess.'
              : rating !== opponentRating &&
                ` Their rating was ${opponentRating}, which is outside what it can copy.`}
          </Typography>
        </div>

        <ToggleButtonGroup
          exclusive
          fullWidth
          size='small'
          color='primary'
          value={side}
          aria-label='Which game is on the board'
          onChange={(_event, next: 'fork' | 'real' | null) =>
            next && setSide(next)
          }
        >
          <ToggleButton value='fork'>What if</ToggleButton>
          <ToggleButton value='real'>What really happened</ToggleButton>
        </ToggleButtonGroup>

        {now !== undefined && then !== undefined && (
          <Typography>
            Your winning chances: <strong>{Math.round(now)}%</strong> here, on
            the yellow line.{' '}
            {realEnded
              ? 'The real game was already over by now.'
              : `In the real game: ${Math.round(then)}% at this point.`}
          </Typography>
        )}

        <Box aria-live='polite'>
          {failed ? (
            <Alert severity='error'>
              Stockfish stopped. Go back to the game and reload the page.
            </Alert>
          ) : !showsFork ? (
            <Alert severity='info'>
              {realEnded
                ? 'This is how your real game ended.'
                : 'This is your real game, the same number of moves in.'}
            </Alert>
          ) : isOver ? (
            <Alert severity={resultFor(game, isYourTurn).severity}>
              {resultFor(game, isYourTurn).text}
            </Alert>
          ) : warning ? (
            <Alert severity='warning'>
              <strong>
                Wait. {warning.san}: {lowerFirst(warning.headline)}.
              </strong>{' '}
              {warning.problem.text}
              <Box sx={{ mt: 1 }}>
                <Actions>
                  <Button size='small' variant='contained' onClick={takeBack}>
                    Take it back
                  </Button>
                  <Button
                    size='small'
                    color='inherit'
                    onClick={() => setAccepted(played)}
                  >
                    Play it anyway
                  </Button>
                </Actions>
              </Box>
            </Alert>
          ) : isYourTurn ? (
            <Alert severity='info'>
              {played > 0 && (
                <>
                  They played{' '}
                  <strong>{game.history[game.history.length - 1]}</strong>. What
                  does it attack?{' '}
                </>
              )}
              Your move.
              {shownThreat && (
                <Box sx={{ mt: 1 }}>
                  {shownThreat.found?.text ?? 'Looking at their best move…'}
                </Box>
              )}
              {!shownThreat && (
                <Box sx={{ mt: 1 }}>
                  <Button size='small' variant='outlined' onClick={showThreat}>
                    Show me their threat
                  </Button>
                </Box>
              )}
            </Alert>
          ) : (
            <Alert severity='info'>
              {last.evaluation ? 'They are thinking…' : 'Checking your move…'}
            </Alert>
          )}
        </Box>

        {showsFork && (
          <PhaseGuide
            fen={game.fen}
            youAre={youAre}
            rating={yourRating}
            askFirst
          />
        )}
      </Stack>
    </Screen>
  );
};

/** `yourTurn` is whether you are the one who would have to move. */
function resultFor(
  { status }: Game,
  yourTurn: boolean,
): { text: string; severity: 'success' | 'warning' | 'info' } {
  if (status === 'checkmate') {
    return yourTurn
      ? {
          text: 'Checkmate. They won this version. Take moves back and look for where it turned.',
          severity: 'warning',
        }
      : {
          text: 'Checkmate. You won this version of the game.',
          severity: 'success',
        };
  }
  const reasons = {
    playing: '',
    stalemate: 'The side to move has no legal move, so this is stalemate.',
    insufficientMaterial: 'Nobody has enough pieces left to checkmate.',
    fiftyMoves: 'Fifty moves passed without a capture or a pawn move.',
    repetition: 'The same position came up three times.',
  };
  return { text: `A draw. ${reasons[status]}`, severity: 'info' };
}

const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);

export default Fork;
