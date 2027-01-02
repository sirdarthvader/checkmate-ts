import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  LinearProgress,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { parseFen } from '../../rules/fen';
import { playMove, startGame } from '../../rules/game';
import { WHITE } from '../../rules/pieces';
import { Lesson, teach } from '../../review/coach';
import {
  GradedMove,
  gradeMove,
  hasLesson,
  settledEvaluation,
} from '../../review/grade';
import { ParsedGame, findUci } from '../../review/pgn';
import { winChance } from '../../review/score';
import { Threat, findThreat } from '../../review/threat';
import { Phase, PHASES, levelFor, phaseOf } from '../../review/tips';
import { turningPoints } from '../../review/turningPoints';
import Board, { BoardArrow } from '../Board';
import { Screen, controls } from '../Screen';
import Fork from './Fork';
import LessonPanel, { HINTS, Hint, Stage, Trial } from './LessonPanel';
import MoveList from './MoveList';
import PhaseGuide from './PhaseGuide';
import WinGraph from './WinGraph';
import { GRADES, HABITS } from './grades';
import { useAnalysis } from './useAnalysis';

export interface ReviewableGame {
  id: string;
  title: string;
  detail: string;
  /** Where to see it online, and what that site is called. */
  link?: string;
  siteName?: string;
  /** Set when these are someone else's moves, and you sit in their seat. */
  player?: string;
  /** Your own rating, which decides the tips. */
  yourRating?: number;
  opponent: string;
  opponentRating?: number;
  /** Anything worth saying about how that rating was worked out. */
  ratingNote?: string;
  youAre: 'white' | 'black';
  parsed: ParsedGame;
}

interface OpenLesson {
  /** Index of the move being explained. */
  index: number;
  stage: Stage;
  step: number;
  /** Whether the line is playing by itself. */
  running: boolean;
  hints: readonly Hint[];
  threat?: Threat;
  trial: Trial | null;
}

const MOVE_MS = 1000;
/** Lines are slower than the game, to leave time to read each caption. */
const STEP_MS = 2200;

const ReviewGame = ({
  game,
  onBack,
}: {
  game: ReviewableGame;
  onBack: () => void;
}) => {
  const { parsed, youAre } = game;
  const { plies, startFen } = parsed;
  const { evaluations, failed, evaluate, rank } = useAnalysis(game.id, parsed);

  /** How many moves have been played on the board. */
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState<OpenLesson | null>(null);
  /** The move whose lesson was just shown, so Play doesn't show it again. */
  const [explained, setExplained] = useState<number | null>(null);
  /** The game being played out from a different move. */
  const [fork, setFork] = useState<{ index: number; uci: string } | null>(null);
  const trialNumber = useRef(0);

  const startsWhite = useMemo(
    () => parseFen(startFen).turn === WHITE,
    [startFen],
  );
  const isWhiteAt = useCallback(
    (index: number) => (index % 2 === 0) === startsWhite,
    [startsWhite],
  );
  const isYours = useCallback(
    (index: number) => isWhiteAt(index) === (youAre === 'white'),
    [isWhiteAt, youAre],
  );

  const graded = useMemo(
    () =>
      evaluations
        .slice(1)
        .map(
          (after, i): GradedMove =>
            gradeMove(plies[i].uci, evaluations[i], after),
        ),
    [evaluations, plies],
  );
  const lessons = useMemo(() => {
    const found = new Map<number, Lesson>();
    graded.forEach((move, i) => {
      if (!isYours(i) || !hasLesson(move.grade)) return;
      found.set(i, teach(plies[i], evaluations[i], evaluations[i + 1], move));
    });
    return found;
  }, [graded, evaluations, plies, isYours]);
  const chances = useMemo(
    () =>
      evaluations.map((evaluation, i) =>
        isYours(i) ? winChance(evaluation) : 100 - winChance(evaluation),
      ),
    [evaluations, isYours],
  );

  const isAnalysed = evaluations.length === plies.length + 1;
  // Which moves cost the most is only known once all of them are checked.
  const turning = useMemo(
    () => (isAnalysed ? turningPoints(graded, isYours) : []),
    [isAnalysed, graded, isYours],
  );
  const lesson = open && lessons.get(open.index);
  const lines = {
    think: [],
    problem: lesson?.problem.steps ?? [],
    better: lesson?.better.steps ?? [],
  };
  const steps = open ? lines[open.stage] : [];

  const showLesson = (index: number, stage: Stage = 'think') => {
    trialNumber.current++;
    // Before you answer, the board must not show what you played.
    setCurrent(stage === 'think' ? index : index + 1);
    setPlaying(false);
    setOpen({
      index,
      stage,
      // Your own move is already on the board when the lesson starts.
      step: stage === 'problem' ? 1 : 0,
      running: true,
      hints: [],
      trial: null,
    });
  };
  const goTo = useCallback(
    (index: number) => {
      setPlaying(false);
      setOpen(null);
      setExplained(null);
      setCurrent(Math.max(0, Math.min(plies.length, index)));
    },
    [plies.length],
  );
  const togglePlay = useCallback(() => {
    if (!playing && current === plies.length) {
      setCurrent(0);
      setExplained(null);
    }
    setPlaying(!playing);
  }, [playing, current, plies.length]);
  const continueGame = () => {
    setExplained(open?.index ?? null);
    setOpen(null);
    setPlaying(current < plies.length);
  };
  const nextHint = (() => {
    if (!open || !lesson) return;
    const { hints, threat } = open;
    const [arrow] = lesson.think.arrows;
    const isSameArrow =
      threat?.arrow &&
      arrow?.from === threat.arrow.from &&
      arrow.to === threat.arrow.to;
    return HINTS.find((hint) => {
      if (hints.includes(hint)) return false;
      // Skip a hint that would only repeat the one before it.
      if (hint === 'look') return !isSameArrow;
      if (hint === 'piece') return lesson.theme !== 'position';
      return true;
    });
  })();
  const giveHint = () => {
    if (!open || !nextHint) return;
    trialNumber.current++;
    const { index } = open;
    const next = nextHint;
    setOpen({ ...open, hints: [...open.hints, next], trial: null });
    if (next !== 'threat') return;
    findThreat(plies[index].fenBefore, evaluate).then(
      (found) =>
        setOpen((o) => (o?.index === index ? { ...o, threat: found } : o)),
      () => {},
    );
  };

  // Play the game, stopping just before each turning point.
  const last = current - 1;
  const stopsHere = turning.includes(current) && explained !== current;
  const isWaiting = playing && !failed && !isAnalysed;
  useEffect(() => {
    if (!playing || open || isWaiting) return;
    const timer = window.setTimeout(() => {
      if (stopsHere) showLesson(current);
      else if (current < plies.length) setCurrent(current + 1);
      else setPlaying(false);
    }, MOVE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, open, isWaiting, stopsHere, current, plies.length]);

  // Act out the line of the open lesson.
  const running = open?.running && open.step < steps.length;
  const step = open?.step ?? 0;
  useEffect(() => {
    if (!running) return;
    const timer = window.setTimeout(
      () => setOpen((o) => o && { ...o, step: o.step + 1 }),
      STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [running, step, open?.stage]);

  useEffect(() => {
    if (fork) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea') || event.metaKey || event.altKey) {
        return;
      }
      if (event.key === 'ArrowLeft') goTo(current - 1);
      else if (event.key === 'ArrowRight') goTo(current + 1);
      // Space on a button already presses that button.
      else if (event.key === ' ' && !open && !target.closest('button')) {
        togglePlay();
      } else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goTo, togglePlay, current, open, fork]);

  const tryMove = async (uci: string) => {
    if (!open) return;
    const { index } = open;
    const { fenBefore } = plies[index];
    const move = findUci(parseFen(fenBefore), uci);
    if (!move) return;
    const next = playMove(startGame(fenBefore), move);
    const trial: Trial = {
      uci,
      san: next.history[0],
      fen: next.fen,
      verdict: 'checking',
    };
    const number = ++trialNumber.current;
    const show = (update: Partial<Trial>) => {
      // Ignore answers about a move that has since been taken back.
      if (number !== trialNumber.current) return;
      setOpen((o) => o && { ...o, trial: { ...trial, ...update } });
    };
    show({});
    if (uci === evaluations[index].line[0]) return show({ verdict: 'best' });
    try {
      const after =
        settledEvaluation({ ...plies[index], status: next.status }, true) ??
        (await evaluate(next.fen));
      const { grade } = gradeMove(uci, evaluations[index], after);
      if (!hasLesson(grade)) return show({ verdict: 'fine' });
      const answer =
        after.line[0] && findUci(parseFen(next.fen), after.line[0]);
      if (!answer) return show({ verdict: 'worse' });
      const reply = after.line[0];
      show({
        verdict: 'worse',
        reply: {
          san: playMove(startGame(next.fen), answer).history[0],
          from: reply.slice(0, 2),
          to: reply.slice(2, 4),
        },
      });
    } catch {
      show({ verdict: 'unknown' });
    }
  };

  const view = ((): {
    fen: string;
    lastMove?: { from: string; to: string };
    arrows?: BoardArrow[];
    rings?: { square: string; tone: 'hint' }[];
    badge?: { square: string; text: string; color: string };
  } => {
    const badgeFor = (index: number) => {
      const move = graded[index];
      // Only verdicts worth stopping for. A tick on every move is noise.
      if (!move || !(hasLesson(move.grade) || move.grade === 'best')) return;
      const { symbol, color } = GRADES[move.grade];
      return { square: plies[index].uci.slice(2, 4), text: symbol, color };
    };
    if (!open || !lesson) {
      const ply = plies[current - 1];
      return {
        fen: ply?.fenAfter ?? startFen,
        lastMove: ply && moveSquares(ply.uci),
        badge: badgeFor(current - 1),
      };
    }
    const { fenBefore } = plies[open.index];
    if (open.stage === 'think') {
      const { trial, hints, threat } = open;
      if (trial) {
        return {
          fen: trial.fen,
          lastMove: moveSquares(trial.uci),
          arrows: trial.reply && [{ ...trial.reply, tone: 'bad' }],
          badge:
            trial.verdict === 'best'
              ? {
                  square: trial.uci.slice(2, 4),
                  text: GRADES.best.symbol,
                  color: GRADES.best.color,
                }
              : undefined,
        };
      }
      const lastMove = plies[open.index - 1];
      const shown = {
        fen: fenBefore,
        lastMove: lastMove && moveSquares(lastMove.uci),
      };
      // Only the newest hint is drawn, so the board stays readable.
      switch (hints[hints.length - 1]) {
        case 'threat':
          return {
            ...shown,
            arrows: threat?.arrow && [
              { ...threat.arrow, tone: threat.isReal ? 'bad' : 'hint' },
            ],
          };
        case 'look': {
          const tone = lesson.theme === 'missedMate' ? 'hint' : 'bad';
          return {
            ...shown,
            arrows: lesson.think.arrows.map((arrow) => ({ ...arrow, tone })),
            rings: lesson.think.rings.map((square) => ({
              square,
              tone: 'hint',
            })),
          };
        }
        case 'piece':
          return {
            ...shown,
            rings: [{ square: lesson.better.uci.slice(0, 2), tone: 'hint' }],
          };
        default:
          return shown;
      }
    }
    const shown = steps[step - 1];
    const next = steps[step];
    const tone = (byYou: boolean) =>
      open.stage === 'better'
        ? byYou
          ? 'good'
          : 'hint'
        : byYou
          ? 'hint'
          : 'bad';
    return {
      fen: shown?.fenAfter ?? fenBefore,
      lastMove: shown,
      // Point first, then move: the arrow is the thought before the move.
      arrows: next && [{ ...next, tone: tone(next.byYou) }],
      badge:
        open.stage === 'problem' && step === 1
          ? badgeFor(open.index)
          : undefined,
    };
  })();

  const firstNumber = Number(startFen.split(' ')[5]);
  const moveNumber = (index: number) =>
    firstNumber + Math.floor((index + (startsWhite ? 0 : 1)) / 2);
  const moveName = (index: number) => {
    const slot = index + (startsWhite ? 0 : 1);
    return `${moveNumber(index)}${slot % 2 ? '…' : '.'}${plies[index].san}`;
  };

  const { player, yourRating } = game;
  const costliest = useMemo(() => {
    const found: Partial<Record<Phase, { index: number; cost: number }>> = {};
    graded.forEach(({ before, after }, index) => {
      if (!lessons.has(index)) return;
      const phase = phaseOf(parseFen(plies[index].fenBefore));
      const cost = before - after;
      if (cost > (found[phase]?.cost ?? 0)) found[phase] = { index, cost };
    });
    return found;
  }, [graded, lessons, plies]);
  const costliestText = Object.fromEntries(
    Object.entries(costliest).map(([phase, { index }]) => [
      phase,
      `${player ? `${player}’s` : 'Your'} costliest ${PHASES[phase as Phase].toLowerCase()} move was ${moveName(index)}: from ${Math.round(graded[index].before)}% to ${Math.round(graded[index].after)}%.`,
    ]),
  );

  if (fork) {
    return (
      <Fork
        youAre={youAre}
        player={player}
        yourRating={yourRating}
        opponent={game.opponent}
        opponentRating={game.opponentRating}
        ratingNote={game.ratingNote}
        plies={plies}
        index={fork.index}
        before={evaluations[fork.index]}
        firstMove={fork.uci}
        chances={chances}
        evaluate={evaluate}
        rank={rank}
        onExit={() => setFork(null)}
      />
    );
  }

  const point = open ? turning.indexOf(open.index) : -1;
  return (
    <Screen
      left={
        <>
          <Board
            id='review-board'
            orientation={youAre}
            onMove={
              open?.stage === 'think' && !open.trial ? tryMove : undefined
            }
            {...view}
          />
          <WinGraph
            chances={chances}
            total={plies.length}
            current={current}
            marks={[...lessons.keys()].map((index) => ({
              index: index + 1,
              color: GRADES[graded[index].grade].color,
            }))}
            onSelect={goTo}
          />
          <Stack direction='row' spacing={1} sx={controls}>
            <Button
              variant='contained'
              color='inherit'
              aria-label='Previous move'
              disabled={current === 0}
              onClick={() => goTo(current - 1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant='contained'
              color='secondary'
              onClick={open ? continueGame : togglePlay}
              sx={{ width: 180 }}
            >
              {open ? 'Continue the game' : playing ? 'Pause' : 'Play the game'}
            </Button>
            <Button
              variant='contained'
              color='inherit'
              aria-label='Next move'
              disabled={current === plies.length}
              onClick={() => goTo(current + 1)}
            >
              <ChevronRight />
            </Button>
          </Stack>
        </>
      }
    >
      {open && lesson ? (
        <LessonPanel
          title={
            point >= 0
              ? `Turning point ${point + 1} of ${turning.length}`
              : 'A move to look at again'
          }
          player={player}
          moveNumber={moveNumber(open.index)}
          theirMove={plies[open.index - 1]?.san}
          moveName={moveName(open.index)}
          ply={plies[open.index]}
          grade={graded[open.index].grade}
          lesson={lesson}
          stage={open.stage}
          step={open.step}
          hints={open.hints}
          threat={open.threat}
          trial={open.trial}
          onStage={(stage) => showLesson(open.index, stage)}
          onStep={(to) => setOpen({ ...open, step: to, running: false })}
          onReplay={() => showLesson(open.index, open.stage)}
          canHint={nextHint !== undefined}
          onHint={giveHint}
          onRetry={() => setOpen({ ...open, trial: null })}
          onPlayOn={(uci) => setFork({ index: open.index, uci })}
          onContinue={continueGame}
          onClose={() => {
            setPlaying(false);
            setExplained(open.index);
            setOpen(null);
          }}
        />
      ) : (
        <Stack spacing={2.5}>
          <div>
            <Button size='small' onClick={onBack} sx={{ ml: -0.75 }}>
              All games
            </Button>
            <Typography variant='h5' component='h2'>
              {game.title}
            </Typography>
            <Typography color='text.secondary'>
              {game.detail}{' '}
              {game.link && (
                <Link href={game.link} target='_blank' rel='noreferrer'>
                  See it on {game.siteName}
                </Link>
              )}
            </Typography>
            {player && (
              <Typography sx={{ mt: 1 }}>
                You are in {player}’s seat. At each turning point, try to find a
                better move than {player} did.
              </Typography>
            )}
          </div>
          {failed ? (
            <Alert severity='error'>
              Stockfish stopped, so some moves have no verdict. You can still
              step through the game. Reload the page to try again.
            </Alert>
          ) : isAnalysed ? (
            <Summary
              lessons={lessons}
              points={turning}
              focus={levelFor(yourRating).focus}
              graded={graded}
              moveName={moveName}
              onOpen={showLesson}
            />
          ) : (
            <Box aria-live='polite'>
              <Typography gutterBottom>
                {isWaiting
                  ? 'Waiting for Stockfish to catch up…'
                  : 'Stockfish is checking every move…'}
              </Typography>
              <LinearProgress
                variant='determinate'
                value={(evaluations.length / (plies.length + 1)) * 100}
              />
            </Box>
          )}
          {turning.includes(current) ? (
            <Alert
              severity='warning'
              action={
                <Button color='inherit' onClick={() => showLesson(current)}>
                  Try it
                </Button>
              }
            >
              <strong>Turning point.</strong> What would you play here?
            </Alert>
          ) : (
            lessons.has(last) && (
              <Button variant='contained' onClick={() => showLesson(last)}>
                Try again from before {moveName(last)}
              </Button>
            )
          )}
          <PhaseGuide
            fen={view.fen}
            youAre={youAre}
            rating={yourRating}
            costliest={costliestText}
          />
          <MoveList
            plies={plies}
            graded={graded}
            current={current}
            firstNumber={firstNumber}
            blackStarts={!startsWhite}
            onSelect={goTo}
          />
        </Stack>
      )}
    </Screen>
  );
};

/** What to take away from the game: one habit, then the moments behind it. */
const Summary = ({
  lessons,
  points,
  focus,
  graded,
  moveName,
  onOpen,
}: {
  lessons: Map<number, Lesson>;
  points: readonly number[];
  /** What matters most at your rating. */
  focus: string;
  graded: readonly GradedMove[];
  moveName: (index: number) => string;
  onOpen: (index: number) => void;
}) => {
  const big = points.flatMap((index) => {
    const lesson = lessons.get(index);
    return lesson ? [[index, lesson] as const] : [];
  });
  if (big.length === 0) {
    return (
      <Alert severity='success'>
        No mistakes big enough to stop for. Well played.
      </Alert>
    );
  }
  const counts = new Map<Lesson['theme'], number>();
  for (const [, { theme }] of big) {
    counts.set(theme, (counts.get(theme) ?? 0) + 1);
  }
  const [[theme, count]] = [...counts].sort((a, b) => b[1] - a[1]);
  return (
    <div>
      <Typography sx={{ fontSize: '1.2rem', fontWeight: 700 }}>
        {HABITS[theme]}
      </Typography>
      <Typography color='text.secondary' sx={{ mb: 1.5 }}>
        {count === 1
          ? focus
          : `That habit would have helped at ${count} of these turning points. ${focus}`}
      </Typography>
      <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
        {big.map(([index, { headline }]) => {
          const { symbol, color, label } = GRADES[graded[index].grade];
          return (
            <Box
              component='li'
              key={index}
              sx={{ borderTop: 1, borderColor: 'divider' }}
            >
              <ButtonBase
                onClick={() => onOpen(index)}
                sx={{
                  width: '100%',
                  display: 'grid',
                  gridTemplateColumns: '1.75rem 5.5rem 1fr',
                  textAlign: 'left',
                  font: 'inherit',
                  py: 1,
                  '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
                }}
              >
                <Box
                  component='span'
                  title={label}
                  sx={{ color, fontWeight: 800 }}
                >
                  {symbol}
                </Box>
                <strong>{moveName(index)}</strong>
                <span>{headline}</span>
              </ButtonBase>
            </Box>
          );
        })}
      </Box>
    </div>
  );
};

const moveSquares = (uci: string) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
});

export default ReviewGame;
