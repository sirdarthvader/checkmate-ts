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
import { GRADES } from './grades';

export type Stage = 'problem' | 'think' | 'better';

/** A move you tried yourself while looking for the better one. */
export interface Trial {
  uci: string;
  san: string;
  fen: string;
  verdict: 'checking' | 'best' | 'fine' | 'worse' | 'unknown';
  reply?: { san: string; from: string; to: string };
}

interface LessonPanelProps {
  moveName: string;
  ply: Ply;
  grade: Grade;
  lesson: Lesson;
  stage: Stage;
  /** How many moves of the current line are on the board. */
  step: number;
  hintShown: boolean;
  trial: Trial | null;
  onStage: (stage: Stage) => void;
  onStep: (step: number) => void;
  onReplay: () => void;
  onHint: () => void;
  onRetry: () => void;
  onContinue: () => void;
  onClose: () => void;
}

const LessonPanel = ({
  moveName,
  ply,
  grade,
  lesson,
  stage,
  step,
  hintShown,
  trial,
  onStage,
  onStep,
  onReplay,
  onHint,
  onRetry,
  onContinue,
  onClose,
}: LessonPanelProps) => (
  <Stack spacing={2}>
    <div>
      <Typography sx={{ color: GRADES[grade].color, fontWeight: 700 }}>
        {GRADES[grade].label}: {moveName}
      </Typography>
      <Typography variant='h5' component='h2'>
        {lesson.headline}
      </Typography>
      {ply.spent !== undefined && ply.clock !== undefined && (
        <Typography variant='body2' color='text.secondary'>
          You spent {Math.round(ply.spent)}{' '}
          {Math.round(ply.spent) === 1 ? 'second' : 'seconds'} on it, with{' '}
          {clockText(ply.clock)} left.
        </Typography>
      )}
    </div>

    <ToggleButtonGroup
      exclusive
      fullWidth
      size='small'
      color='primary'
      value={stage}
      onChange={(_event, next: Stage | null) => next && onStage(next)}
      aria-label='Parts of this lesson'
    >
      <ToggleButton value='problem'>What went wrong</ToggleButton>
      <ToggleButton value='think'>How to think</ToggleButton>
      <ToggleButton value='better'>The better move</ToggleButton>
    </ToggleButtonGroup>

    {stage === 'problem' && (
      <>
        <Typography>{lesson.problem.text}</Typography>
        <Line steps={lesson.problem.steps} step={step} onStep={onStep} />
        <Actions>
          <Button variant='contained' onClick={() => onStage('think')}>
            How could I have seen it?
          </Button>
          <Button onClick={onReplay}>Show it again</Button>
        </Actions>
      </>
    )}

    {stage === 'think' && (
      <>
        <Typography color='text.secondary'>
          Back to your position. Before you moved, the question to ask was:
        </Typography>
        <Typography sx={{ fontSize: '1.2rem', fontWeight: 700 }}>
          {lesson.think.question}
        </Typography>
        {hintShown && <Typography>{lesson.think.hint}</Typography>}
        <Box aria-live='polite'>
          <TrialResult trial={trial} />
        </Box>
        <Actions>
          {trial &&
            trial.verdict !== 'checking' &&
            trial.verdict !== 'best' && (
              <Button variant='contained' onClick={onRetry}>
                Try another move
              </Button>
            )}
          {!hintShown && (
            <Button variant='outlined' onClick={onHint}>
              Give me a hint
            </Button>
          )}
          <Button
            variant={trial?.verdict === 'best' ? 'contained' : 'text'}
            onClick={() => onStage('better')}
          >
            Show the better move
          </Button>
        </Actions>
      </>
    )}

    {stage === 'better' && (
      <>
        <Typography>{lesson.better.text}</Typography>
        <Line steps={lesson.better.steps} step={step} onStep={onStep} />
        <Actions>
          <Button variant='contained' onClick={onContinue}>
            Continue the game
          </Button>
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

const TrialResult = ({ trial }: { trial: Trial | null }) => {
  if (!trial) {
    return <Alert severity='info'>Find a better move on the board.</Alert>;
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
          {san} is good too. The engine likes another move slightly more.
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
const Line = ({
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
            opacity: i < step ? 1 : 0.4,
            transition: 'opacity 0.3s',
            bgcolor: step === i + 1 ? '#e3e7ff' : 'transparent',
            '&:focus-visible': { outline: '2px solid #2f40cf' },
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

const Actions = ({ children }: { children: ReactNode }) => (
  <Stack direction='row' useFlexGap spacing={1} sx={{ flexWrap: 'wrap' }}>
    {children}
  </Stack>
);

const clockText = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

export default LessonPanel;
