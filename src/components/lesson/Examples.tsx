import { ReactNode, useEffect, useMemo, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { EXAMPLES, QUESTIONS } from '../../lessons/forks';
import { after, targetsOf } from '../../lessons/fork';
import { board as colors } from '../../styles/theme';
import Board from '../Board';
import { Screen, controls } from '../Screen';

/** Long enough to read a caption before the next move. */
const STEP_MS = 2800;

/** Shows each example acted out on the board. */
const Examples = ({
  heading,
  onDone,
}: {
  heading: ReactNode;
  onDone: () => void;
}) => {
  const [index, setIndex] = useState(0);
  const [step, setStep] = useState(0);
  const { title, intro, fen, moves, isMistake } = EXAMPLES[index];
  const isLast = index === EXAMPLES.length - 1;

  const fens = useMemo(
    () =>
      moves.reduce(
        (all, [uci]) => [...all, after(all[all.length - 1], uci)],
        [fen],
      ),
    [fen, moves],
  );

  useEffect(() => {
    if (step >= moves.length) return;
    const timer = window.setTimeout(() => setStep(step + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [index, step, moves.length]);

  const show = (next: number) => {
    setIndex(next);
    setStep(0);
  };

  const [fork] = moves[0];
  const square = fork.slice(2, 4);
  return (
    <Screen
      left={
        <>
          <Board
            id='example-board'
            fen={fens[step]}
            orientation='white'
            lastMove={step > 0 ? squaresOf(moves[step - 1][0]) : undefined}
            arrows={
              step === 0
                ? [{ ...squaresOf(fork), tone: 'hint' }]
                : step === 1
                  ? targetsOf(fen, fork).map((to) => ({
                      from: square,
                      to,
                      tone: isMistake ? 'hint' : 'good',
                    }))
                  : []
            }
            badge={
              isMistake && step === moves.length
                ? { square, text: '✕', color: colors.bad }
                : undefined
            }
          />
          <Stack direction='row' spacing={1} sx={controls}>
            <Button
              variant='contained'
              color='inherit'
              disabled={index === 0}
              onClick={() => show(index - 1)}
            >
              Back
            </Button>
            <Button
              variant='contained'
              color='inherit'
              onClick={() => setStep(0)}
            >
              Show it again
            </Button>
            <Button
              variant='contained'
              color='secondary'
              onClick={() => (isLast ? onDone() : show(index + 1))}
            >
              {isLast ? 'Now you try' : 'Next example'}
            </Button>
          </Stack>
        </>
      }
    >
      <Stack spacing={2.5}>
        {heading}
        <div>
          <Typography variant='body2' color='text.secondary'>
            Example {index + 1} of {EXAMPLES.length}
          </Typography>
          <Typography variant='h6' component='h2' gutterBottom>
            {title}
          </Typography>
          <Typography>{intro}</Typography>
        </div>
        <Box component='ol' sx={{ m: 0, pl: 3 }}>
          {moves.map(([uci, caption], i) => (
            <Box
              component='li'
              key={uci}
              aria-current={step === i + 1 ? 'step' : undefined}
              sx={{
                py: 0.5,
                opacity: i < step ? 1 : 0.4,
                fontWeight: step === i + 1 ? 700 : 400,
                transition: 'opacity 0.3s',
              }}
            >
              {caption}
            </Box>
          ))}
        </Box>
        {isLast && (
          <div>
            <Typography variant='h6' component='h2'>
              How to find one
            </Typography>
            <Questions />
          </div>
        )}
      </Stack>
    </Screen>
  );
};

export const Questions = () => (
  <Box component='ol' sx={{ m: 0, pl: 3, '& li': { py: 0.5 } }}>
    {QUESTIONS.map((question) => (
      <li key={question}>{question}</li>
    ))}
  </Box>
);

export const squaresOf = (uci: string) => ({
  from: uci.slice(0, 2),
  to: uci.slice(2, 4),
});

export default Examples;
