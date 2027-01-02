import { ReactNode, useState } from 'react';
import {
  Box,
  Button,
  ButtonBase,
  Container,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ALONE, GUIDED } from '../../lessons/forks';
import { loadProgress, saveProgress } from '../../lessons/progress';
import Examples from './Examples';
import PuzzleScreen from './PuzzleScreen';

type Part = 'see' | 'guided' | 'alone' | 'use';

const PARTS: { id: Part; label: string }[] = [
  { id: 'see', label: 'See it' },
  { id: 'guided', label: 'Try it' },
  { id: 'alone', label: 'On your own' },
  { id: 'use', label: 'In your games' },
];

/** The first lesson of the course, and the trial of its format. */
const ForkLesson = () => {
  const [part, setPart] = useState<Part>('see');
  const [progress, setProgress] = useState(loadProgress);
  const [guidedIndex, setGuidedIndex] = useState(0);
  const firstNew = ALONE.findIndex(({ id }) => !(id in progress));
  const [index, setIndex] = useState(Math.max(0, firstNew));
  /** Puzzles being tried again, or null on the way through all of them. */
  const [retrying, setRetrying] = useState<number[] | null>(null);
  /** Counts visits, so that coming back to a puzzle starts it afresh. */
  const [visit, setVisit] = useState(0);

  const missed = ALONE.flatMap(({ id }, i) =>
    progress[id] === false ? i : [],
  );
  const solved = ALONE.filter(({ id }) => progress[id]).length;

  const open = (next: number) => {
    setIndex(next);
    setVisit(visit + 1);
    setPart('alone');
  };
  const choosePart = (next: Part) => {
    setRetrying(null);
    setVisit(visit + 1);
    setPart(next);
  };
  const record = (clean: boolean) => {
    const next = { ...progress, [ALONE[index].id]: clean };
    setProgress(next);
    saveProgress(next);
  };

  const heading = (extra?: ReactNode) => (
    <Stack spacing={2}>
      <div>
        <Typography variant='h5' component='h1'>
          Forks
        </Typography>
        <Typography color='text.secondary'>
          Attack two things at once, and win one of them.
        </Typography>
      </div>
      <ToggleButtonGroup
        exclusive
        fullWidth
        size='small'
        color='primary'
        value={part}
        onChange={(_event, next: Part | null) => next && choosePart(next)}
        aria-label='Parts of this lesson'
      >
        {PARTS.map(({ id, label }) => (
          <ToggleButton key={id} value={id} sx={{ lineHeight: 1.2 }}>
            {label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      {extra}
    </Stack>
  );

  if (part === 'see') {
    return <Examples heading={heading()} onDone={() => choosePart('guided')} />;
  }

  if (part === 'guided') {
    const isLast = guidedIndex === GUIDED.length - 1;
    return (
      <PuzzleScreen
        key={`${guidedIndex}-${visit}`}
        puzzle={GUIDED[guidedIndex]}
        guided
        heading={heading(
          <Typography color='text.secondary'>
            With help, {guidedIndex + 1} of {GUIDED.length}
          </Typography>,
        )}
        nextLabel={isLast ? 'Now without help' : 'Next puzzle'}
        onSolved={() => {}}
        onNext={() => {
          setGuidedIndex(isLast ? 0 : guidedIndex + 1);
          if (isLast) choosePart('alone');
        }}
      />
    );
  }

  if (part === 'alone') {
    const later = retrying
      ? retrying.filter((i) => i > index)
      : index + 1 < ALONE.length
        ? [index + 1]
        : [];
    return (
      <PuzzleScreen
        key={`${index}-${visit}`}
        puzzle={ALONE[index]}
        heading={heading(
          <PuzzleDots progress={progress} current={index} onOpen={open} />,
        )}
        nextLabel={later.length > 0 ? 'Next puzzle' : 'See how you did'}
        onSolved={record}
        onNext={() => (later.length > 0 ? open(later[0]) : choosePart('use'))}
      />
    );
  }

  return (
    <Container maxWidth='sm' sx={{ py: 4 }}>
      <Stack spacing={4}>
        {heading()}
        <div>
          <Typography variant='h6' component='h2'>
            You solved {solved} of {ALONE.length} without help
          </Typography>
          <Typography color='text.secondary' sx={{ mb: 1.5 }}>
            {solved === ALONE.length
              ? 'Every one, without help. Now look for them in real games.'
              : missed.length > 0
                ? 'Do the missed ones again tomorrow as well. Coming back to them is what makes them stick.'
                : 'Work through the puzzles on your own to fill this in.'}
          </Typography>
          {missed.length > 0 ? (
            <Button
              variant='contained'
              onClick={() => {
                setRetrying(missed);
                open(missed[0]);
              }}
            >
              Retry what you missed ({missed.length})
            </Button>
          ) : (
            solved < ALONE.length && (
              <Button variant='contained' onClick={() => open(index)}>
                Go to the puzzles
              </Button>
            )
          )}
        </div>
        <div>
          <Typography variant='h6' component='h2'>
            In your next game
          </Typography>
          <Box component='ul' sx={{ m: 0, pl: 3, '& li': { py: 0.5 } }}>
            <li>
              After each of their moves, look for loose pieces. They are what
              forks win.
            </li>
            <li>
              Before each of yours, ask whether a knight or pawn can fork you.
            </li>
            <li>See a fork? Check that the square is safe, then play it.</li>
          </Box>
        </div>
        <div>
          <Typography variant='h6' component='h2'>
            After the game
          </Typography>
          <Typography sx={{ mb: 1.5 }}>
            Go through it here, and look for a fork that either of you missed.
          </Typography>
          <Button variant='outlined' href='#review'>
            Review a game
          </Button>
        </div>
      </Stack>
    </Container>
  );
};

/** Every puzzle at a glance. Any of them can be opened. */
const PuzzleDots = ({
  progress,
  current,
  onOpen,
}: {
  progress: Record<string, boolean>;
  current: number;
  onOpen: (index: number) => void;
}) => (
  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
    {ALONE.map(({ id }, i) => {
      const result = progress[id];
      const state =
        result === undefined ? 'not tried' : result ? 'solved' : 'missed';
      return (
        <ButtonBase
          key={id}
          onClick={() => onOpen(i)}
          aria-label={`Puzzle ${i + 1}, ${state}`}
          aria-current={i === current ? 'step' : undefined}
          sx={{
            width: 34,
            height: 34,
            borderRadius: 1,
            font: 'inherit',
            fontWeight: 700,
            border: '2px solid',
            borderColor: i === current ? 'text.primary' : 'divider',
            color: result === undefined ? 'text.primary' : 'var(--on-grade)',
            bgcolor:
              result === undefined
                ? 'transparent'
                : result
                  ? 'success.main'
                  : 'error.main',
            '&:focus-visible': {
              outline: '3px solid',
              outlineColor: 'primary.main',
            },
          }}
        >
          {i + 1}
        </ButtonBase>
      );
    })}
  </Box>
);

export default ForkLesson;
