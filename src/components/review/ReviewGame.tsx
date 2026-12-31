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
import { parseFen } from '../../rules/fen';
import { playMove, startGame } from '../../rules/game';
import { WHITE } from '../../rules/pieces';
import { Lesson, teach } from '../../review/coach';
import {
  GradedMove,
  gradeMove,
  hasLesson,
  settledEvaluation,
  stopsReplay,
} from '../../review/grade';
import { ParsedGame, findUci } from '../../review/pgn';
import { winChance } from '../../review/score';
import Board, { BoardArrow } from '../Board';
import { Screen, controls } from '../Screen';
import LessonPanel, { Stage, Trial } from './LessonPanel';
import MoveList from './MoveList';
import WinGraph from './WinGraph';
import { GRADES, HABITS } from './grades';
import { useAnalysis } from './useAnalysis';

export interface ReviewableGame {
  id: string;
  title: string;
  detail: string;
  link?: string;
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
  hintShown: boolean;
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
  const { evaluations, failed, evaluate } = useAnalysis(game.id, parsed);

  /** How many moves have been played on the board. */
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState<OpenLesson | null>(null);
  /** The move whose lesson was just shown, so Play doesn't show it again. */
  const [explained, setExplained] = useState<number | null>(null);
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
  const lesson = open && lessons.get(open.index);
  const lines = {
    problem: lesson?.problem.steps ?? [],
    think: [],
    better: lesson?.better.steps ?? [],
  };
  const steps = open ? lines[open.stage] : [];

  const showLesson = (index: number, stage: Stage = 'problem') => {
    trialNumber.current++;
    setCurrent(index + 1);
    setOpen({
      index,
      stage,
      // Your own move is already on the board when the lesson starts.
      step: stage === 'problem' ? 1 : 0,
      running: true,
      hintShown: false,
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

  // Play the game, stopping to explain your mistakes.
  const last = current - 1;
  const stopsHere =
    lessons.has(last) && stopsReplay(graded[last].grade) && explained !== last;
  const isWaiting =
    playing && !open && !failed && !isAnalysed && evaluations.length <= current;
  useEffect(() => {
    if (!playing || open || isWaiting) return;
    const timer = window.setTimeout(() => {
      if (stopsHere) showLesson(last);
      else if (current < plies.length) setCurrent(current + 1);
      else setPlaying(false);
    }, MOVE_MS);
    return () => window.clearTimeout(timer);
  }, [playing, open, isWaiting, stopsHere, last, current, plies.length]);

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
  }, [goTo, togglePlay, current, open]);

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
      const { trial, hintShown } = open;
      if (trial) {
        return {
          fen: trial.fen,
          lastMove: moveSquares(trial.uci),
          arrows: trial.reply && [{ ...trial.reply, tone: 'bad' }],
        };
      }
      if (!hintShown) return { fen: fenBefore };
      const tone = lesson.theme === 'missedMate' ? 'hint' : 'bad';
      return {
        fen: fenBefore,
        arrows: lesson.think.arrows.map((arrow) => ({ ...arrow, tone })),
        rings: lesson.think.rings.map((square) => ({ square, tone: 'hint' })),
      };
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
  const moveName = (index: number) => {
    const slot = index + (startsWhite ? 0 : 1);
    return `${firstNumber + Math.floor(slot / 2)}${slot % 2 ? '…' : '.'}${plies[index].san}`;
  };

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
              ◀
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
              ▶
            </Button>
          </Stack>
        </>
      }
    >
      {open && lesson ? (
        <LessonPanel
          moveName={moveName(open.index)}
          ply={plies[open.index]}
          grade={graded[open.index].grade}
          lesson={lesson}
          stage={open.stage}
          step={open.step}
          hintShown={open.hintShown}
          trial={open.trial}
          onStage={(stage) => showLesson(open.index, stage)}
          onStep={(to) => setOpen({ ...open, step: to, running: false })}
          onReplay={() => showLesson(open.index, open.stage)}
          onHint={() => {
            trialNumber.current++;
            setOpen({ ...open, hintShown: true, trial: null });
          }}
          onRetry={() => setOpen({ ...open, trial: null })}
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
                  See it on Chess.com
                </Link>
              )}
            </Typography>
          </div>
          {failed ? (
            <Alert severity='error'>
              Stockfish stopped, so some moves have no verdict. You can still
              step through the game. Reload the page to try again.
            </Alert>
          ) : isAnalysed ? (
            <Summary
              lessons={lessons}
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
          {lessons.has(last) && (
            <Button variant='contained' onClick={() => showLesson(last)}>
              Explain {moveName(last)}
            </Button>
          )}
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
  graded,
  moveName,
  onOpen,
}: {
  lessons: Map<number, Lesson>;
  graded: readonly GradedMove[];
  moveName: (index: number) => string;
  onOpen: (index: number) => void;
}) => {
  const big = [...lessons].filter(([i]) => stopsReplay(graded[i].grade));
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
          ? 'That is the habit to work on after this game.'
          : `That habit would have helped ${count} times in this game.`}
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
                  '&:hover, &:focus-visible': { bgcolor: '#eef0ff' },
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
