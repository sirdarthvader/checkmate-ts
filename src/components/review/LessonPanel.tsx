import type { ReactNode } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { Lesson, Step } from '../../review/coach';
import type { Grade } from '../../review/grade';
import type { Ply } from '../../review/pgn';
import type { Threat } from '../../review/threat';
import { GRADES } from './grades';

/** You look for the move first, then see what happened, then the answer. */
export type Stage = 'think' | 'problem' | 'better';

/** Each hint gives away a little more than the one before. */
export const HINTS = ['threat', 'look', 'piece'] as const;
export type Hint = (typeof HINTS)[number];

/** A move you tried yourself while looking for the better one. */
export interface Trial {
  uci: string;
  san: string;
  fen: string;
  verdict: 'checking' | 'best' | 'fine' | 'worse' | 'unknown';
  reply?: { san: string; from: string; to: string };
}

interface LessonPanelProps {
  /** Such as "Turning point 1 of 3". */
  title: string;
  /** Whose move it was, when it was not yours. */
  player?: string;
  moveNumber: number;
  /** Their move just before, or undefined at the start. */
  theirMove?: string;
  moveName: string;
  ply: Ply;
  grade: Grade;
  lesson: Lesson;
  stage: Stage;
  /** How many moves of the current line are on the board. */
  step: number;
  hints: readonly Hint[];
  /** Undefined while it is being worked out. */
  threat?: Threat;
  trial: Trial | null;
  onStage: (stage: Stage) => void;
  onStep: (step: number) => void;
  onReplay: () => void;
  canHint: boolean;
  onHint: () => void;
  onRetry: () => void;
  /** Starts a new game from here with the given move. */
  onPlayOn: (uci: string) => void;
  onContinue: () => void;
  onClose: () => void;
}

const LessonPanel = ({
  title,
  player,
  moveNumber,
  theirMove,
  moveName,
  ply,
  grade,
  lesson,
  stage,
  step,
  hints,
  threat,
  trial,
  onStage,
  onStep,
  onReplay,
  canHint,
  onHint,
  onRetry,
  onPlayOn,
  onContinue,
  onClose,
}: LessonPanelProps) => (
  <Stack spacing={2}>
    {stage === 'think' ? (
      <div>
        <Typography sx={{ color: 'primary.main', fontWeight: 700 }}>
          {title}
        </Typography>
        <Typography variant='h5' component='h2'>
          Move {moveNumber}: what would you play?
        </Typography>
      </div>
    ) : (
      <div>
        <Typography sx={{ color: GRADES[grade].color, fontWeight: 700 }}>
          {GRADES[grade].label}: {moveName}
        </Typography>
        <Typography variant='h5' component='h2'>
          {lesson.headline}
        </Typography>
        {ply.spent !== undefined && ply.clock !== undefined && (
          <Typography variant='body2' color='text.secondary'>
            {player ?? 'You'} spent {Math.round(ply.spent)}{' '}
            {Math.round(ply.spent) === 1 ? 'second' : 'seconds'} on it, with{' '}
            {clockText(ply.clock)} left.
          </Typography>
        )}
      </div>
    )}

    <ToggleButtonGroup
      exclusive
      fullWidth
      size='small'
      color='primary'
      value={stage}
      onChange={(_event, next: Stage | null) => next && onStage(next)}
      aria-label='Parts of this lesson'
    >
      <ToggleButton value='think'>Your turn</ToggleButton>
      <ToggleButton value='problem'>
        {player ? 'What they played' : 'What you played'}
      </ToggleButton>
      <ToggleButton value='better'>The better move</ToggleButton>
    </ToggleButtonGroup>

    {stage === 'think' && (
      <>
        <Typography>
          {theirMove
            ? `They just played ${theirMove}. Before you plan anything, ask what that move attacks. Then find your move on the board.`
            : 'Find your move on the board.'}
        </Typography>
        {hints.includes('threat') && (
          <HintText title='What they want'>
            {threat ? threat.text : 'Looking at their best move…'}
          </HintText>
        )}
        {hints.includes('look') && (
          <HintText title={lesson.think.question}>{lesson.think.hint}</HintText>
        )}
        {hints.includes('piece') && (
          <HintText title='Which piece'>
            Move the ringed piece, on {lesson.better.steps[0]?.from}.
          </HintText>
        )}
        <Box aria-live='polite'>
          <TrialResult trial={trial} />
        </Box>
        <Actions>
          {isGood(trial) && (
            <Button variant='contained' onClick={() => onPlayOn(trial.uci)}>
              Play on with {trial.san}
            </Button>
          )}
          {trial && trial.verdict !== 'checking' && !isGood(trial) && (
            <Button variant='contained' onClick={onRetry}>
              Try another move
            </Button>
          )}
          {canHint && !isGood(trial) && (
            <Button variant='outlined' onClick={onHint}>
              {hints.length === 0 ? 'Give me a hint' : 'Another hint'}
            </Button>
          )}
          <Button onClick={() => onStage('problem')}>
            See what {player ?? 'I'} played
          </Button>
        </Actions>
      </>
    )}

    {stage === 'problem' && (
      <>
        <Typography>{lesson.problem.text}</Typography>
        <Line steps={lesson.problem.steps} step={step} onStep={onStep} />
        <Actions>
          <Button variant='contained' onClick={() => onStage('better')}>
            Show the better move
          </Button>
          <Button onClick={onReplay}>Show it again</Button>
        </Actions>
      </>
    )}

    {stage === 'better' && (
      <>
        <Typography>{lesson.better.text}</Typography>
        <Line steps={lesson.better.steps} step={step} onStep={onStep} />
        <Typography>
          <strong>Ask yourself next time:</strong> {lesson.think.question}
        </Typography>
        <Actions>
          {lesson.better.steps[0] && (
            <Button
              variant='contained'
              onClick={() => onPlayOn(lesson.better.uci)}
            >
              Play on with {lesson.better.steps[0].san}
            </Button>
          )}
          <Button onClick={onContinue}>Continue the game</Button>
          <Button onClick={onReplay}>Show it again</Button>
        </Actions>
      </>
    )}

    <Box>
      <Button size='small' color='inherit' onClick={onClose}>
        Close this lesson
      </Button>
    </Box>
  </Stack>
);

const isGood = (trial: Trial | null): trial is Trial =>
  trial?.verdict === 'best' || trial?.verdict === 'fine';

const HintText = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <div>
    <Typography sx={{ fontWeight: 700 }}>{title}</Typography>
    <Typography>{children}</Typography>
  </div>
);

const TrialResult = ({ trial }: { trial: Trial | null }) => {
  if (!trial) {
    return <Alert severity='info'>Drag a piece, or click it.</Alert>;
  }
  const { san, verdict, reply } = trial;
  switch (verdict) {
    case 'checking':
      return <Alert severity='info'>Checking {san}…</Alert>;
    case 'best':
      return <Alert severity='success'>Yes, {san} is the best move.</Alert>;
    case 'fine':
      return (
        <Alert severity='success'>
          {san} works too. You don’t need the engine’s favourite, just a move
          that keeps you safe.
        </Alert>
      );
    case 'worse':
      return (
        <Alert severity='warning'>
          {san} isn’t it.
          {reply && ` They would answer ${reply.san}, shown by the arrow.`}
        </Alert>
      );
    case 'unknown':
      return (
        <Alert severity='error'>
          Stockfish stopped, so {san} can’t be checked. Reload the page.
        </Alert>
      );
  }
};

/** The moves being acted out. Each one can be clicked to go back to it. */
export const Line = ({
  steps,
  step,
  onStep,
}: {
  steps: Step[];
  step: number;
  onStep: (step: number) => void;
}) => (
  <Box component='ol' sx={{ listStyle: 'none', m: 0, p: 0 }}>
    {steps.map(({ san, caption, byYou }, i) => (
      <li key={i}>
        <ButtonBase
          onClick={() => onStep(i + 1)}
          aria-current={step === i + 1 ? 'step' : undefined}
          sx={{
            width: '100%',
            display: 'grid',
            gridTemplateColumns: '4.5rem 1fr',
            textAlign: 'left',
            font: 'inherit',
            px: 1.5,
            py: 0.75,
            borderRadius: 1,
            opacity: i < step ? 1 : 0.7,
            transition: 'opacity 0.3s',
            bgcolor: step === i + 1 ? 'action.selected' : 'transparent',
            '&:focus-visible': {
              outline: '2px solid',
              outlineColor: 'primary.main',
            },
          }}
        >
          <Box
            component='strong'
            sx={{ color: byYou ? 'primary.main' : 'error.main' }}
          >
            {san}
          </Box>
          <span>{caption}</span>
        </ButtonBase>
      </li>
    ))}
  </Box>
);

export const Actions = ({ children }: { children: ReactNode }) => (
  <Stack direction='row' useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
    {children}
  </Stack>
);

const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export default LessonPanel;
