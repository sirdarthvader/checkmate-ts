import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { OPENINGS, Opening } from '../openings/openings';
import { START_FEN } from '../rules/fen';
import { parsePgn } from '../review/pgn';
import Board from './Board';
import { Screen, controls } from './Screen';

const GROUPS = [
  { title: 'When you play White', side: 'white', against: undefined },
  { title: 'As Black, against 1.e4', side: 'black', against: 'e4' },
  { title: 'As Black, against 1.d4', side: 'black', against: 'd4' },
] as const;

const OpeningsScreen = () => {
  const [chosen, setChosen] = useState<Opening | null>(null);
  if (chosen) {
    return (
      <OpeningTrainer
        key={chosen.id}
        opening={chosen}
        onBack={() => setChosen(null)}
      />
    );
  }
  return (
    <Container maxWidth='lg' sx={{ py: 4 }}>
      <Typography variant='h4' component='h1' gutterBottom>
        Twenty openings worth knowing
      </Typography>
      <Typography color='text.secondary' sx={{ mb: 4, maxWidth: 640 }}>
        You only need three to start: one as White, one against 1.e4 and one
        against 1.d4. The marked ones are the easiest to begin with.
      </Typography>
      <Stack spacing={5}>
        {GROUPS.map(({ title, side, against }) => (
          <section key={title}>
            <Typography variant='h5' component='h2' sx={{ mb: 2 }}>
              {title}
            </Typography>
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
                columnGap: 4,
                rowGap: 5,
                alignItems: 'start',
              }}
            >
              {OPENINGS.filter(
                (o) => o.side === side && o.against === against,
              ).map((opening) => (
                <OpeningTile
                  key={opening.id}
                  opening={opening}
                  onOpen={() => setChosen(opening)}
                />
              ))}
            </Box>
          </section>
        ))}
      </Stack>
    </Container>
  );
};

const OpeningTile = ({
  opening,
  onOpen,
}: {
  opening: Opening;
  onOpen: () => void;
}) => {
  const plies = usePlies(opening);
  return (
    <ButtonBase
      onClick={onOpen}
      sx={{
        display: 'block',
        textAlign: 'left',
        font: 'inherit',
        borderRadius: 1,
        '&:hover h3, &:focus-visible h3': { textDecoration: 'underline' },
        '&:focus-visible': {
          outline: '3px solid',
          outlineColor: 'primary.main',
          outlineOffset: 4,
        },
      }}
    >
      <Box sx={{ pointerEvents: 'none' }} aria-hidden>
        <Board
          id={`tile-${opening.id}`}
          fen={plies[plies.length - 1].fenAfter}
          orientation={opening.side}
        />
      </Box>
      <Typography variant='h6' component='h3' sx={{ mt: 1.25 }}>
        {opening.name}
      </Typography>
      {opening.goodFirstChoice && (
        <Chip size='small' color='secondary' label='Good first choice' />
      )}
      <Typography variant='body2' color='text.secondary' sx={{ mt: 0.5 }}>
        {opening.summary}
      </Typography>
    </ButtonBase>
  );
};

const STEP_MS = 2600;
const REPLY_MS = 700;

const OpeningTrainer = ({
  opening,
  onBack,
}: {
  opening: Opening;
  onBack: () => void;
}) => {
  const plies = usePlies(opening);
  const [current, setCurrent] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [practising, setPractising] = useState(false);
  /** The last wrong move in practice, and whether help is showing. */
  const [missed, setMissed] = useState(false);

  const isOver = current === plies.length;
  const isYourTurn = (current % 2 === 0) === (opening.side === 'white');
  const next = plies[current];

  useEffect(() => {
    if (isOver || (practising ? isYourTurn : !playing)) return;
    const timer = window.setTimeout(
      () => setCurrent(current + 1),
      practising || current === 0 ? REPLY_MS : STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [current, isOver, isYourTurn, playing, practising]);

  const goTo = (index: number) => {
    setPlaying(false);
    setMissed(false);
    setCurrent(index);
  };
  const start = (practice: boolean) => {
    setPractising(practice);
    setPlaying(!practice);
    setMissed(false);
    setCurrent(0);
  };
  const tryMove = useCallback(
    (uci: string) => {
      const right = uci === next?.uci;
      setMissed(!right);
      if (right) setCurrent((c) => c + 1);
    },
    [next],
  );

  const shown = plies[current - 1];
  const arrow = next && {
    from: next.uci.slice(0, 2),
    to: next.uci.slice(2, 4),
  };
  const showsArrow = practising ? missed : !isOver;

  return (
    <Screen
      left={
        <>
          <Board
            id='opening-board'
            celebrate={practising && isOver}
            fen={shown?.fenAfter ?? START_FEN}
            orientation={opening.side}
            lastMove={
              shown && {
                from: shown.uci.slice(0, 2),
                to: shown.uci.slice(2, 4),
              }
            }
            arrows={
              arrow && showsArrow
                ? [{ ...arrow, tone: isYourTurn ? 'good' : 'hint' }]
                : []
            }
            onMove={practising && isYourTurn && !isOver ? tryMove : undefined}
          />
          {!practising && (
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
                sx={{ width: 160 }}
                onClick={() => (isOver ? start(false) : setPlaying(!playing))}
              >
                {isOver ? 'Play it again' : playing ? 'Pause' : 'Play'}
              </Button>
              <Button
                variant='contained'
                color='inherit'
                aria-label='Next move'
                disabled={isOver}
                onClick={() => goTo(current + 1)}
              >
                <ChevronRight />
              </Button>
            </Stack>
          )}
        </>
      }
    >
      <Stack spacing={2.5}>
        <div>
          <Button size='small' onClick={onBack} sx={{ ml: -0.75 }}>
            All openings
          </Button>
          <Typography variant='h5' component='h1'>
            {opening.name}
          </Typography>
          <Typography color='text.secondary'>{opening.summary}</Typography>
        </div>

        {practising ? (
          <>
            <Box aria-live='polite'>
              {isOver ? (
                <Alert severity='success'>
                  You played the whole opening. Try it in your next game.
                </Alert>
              ) : missed ? (
                <Alert severity='warning'>
                  Not this time. The arrow shows {next.san}:{' '}
                  {opening.moves[current][1]}
                </Alert>
              ) : (
                <Alert severity='info'>
                  {isYourTurn
                    ? 'Your move. Play it on the board.'
                    : 'They are moving…'}
                </Alert>
              )}
            </Box>
            {shown && (
              <Typography>
                <strong>{shown.san}</strong> {opening.moves[current - 1][1]}
              </Typography>
            )}
            <Stack direction='row' spacing={1}>
              <Button
                variant={isOver ? 'contained' : 'outlined'}
                onClick={() => start(true)}
              >
                {isOver ? 'Practise again' : 'Start over'}
              </Button>
              <Button onClick={() => start(false)}>Back to the moves</Button>
            </Stack>
          </>
        ) : (
          <>
            <Box component='ol' sx={{ listStyle: 'none', m: 0, p: 0 }}>
              {opening.moves.map(([san, idea], i) => (
                <li key={i}>
                  <ButtonBase
                    onClick={() => goTo(i + 1)}
                    aria-current={current === i + 1 ? 'step' : undefined}
                    sx={{
                      width: '100%',
                      display: 'grid',
                      gridTemplateColumns: '2rem 4rem 1fr',
                      textAlign: 'left',
                      font: 'inherit',
                      px: 1,
                      py: 0.5,
                      borderRadius: 1,
                      bgcolor:
                        current === i + 1 ? 'action.selected' : 'transparent',
                      '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Box component='span' sx={{ color: 'text.secondary' }}>
                      {i % 2 === 0 ? `${i / 2 + 1}.` : ''}
                    </Box>
                    <Box
                      component='strong'
                      sx={{
                        color:
                          (i % 2 === 0) === (opening.side === 'white')
                            ? 'primary.main'
                            : 'text.secondary',
                      }}
                    >
                      {san}
                    </Box>
                    <span>{idea}</span>
                  </ButtonBase>
                </li>
              ))}
            </Box>
            <Box>
              <Button variant='contained' onClick={() => start(true)}>
                Practise it from memory
              </Button>
            </Box>
          </>
        )}

        {(!practising || isOver) && (
          <>
            <div>
              <Typography variant='h6' component='h2'>
                What to do next
              </Typography>
              <Box component='ul' sx={{ m: 0, pl: 2.5 }}>
                {opening.plan.map((idea) => (
                  <li key={idea}>{idea}</li>
                ))}
              </Box>
            </div>
            <div>
              <Typography variant='h6' component='h2'>
                Watch out
              </Typography>
              <Typography>{opening.watchOut}</Typography>
            </div>
          </>
        )}
      </Stack>
    </Screen>
  );
};

const usePlies = (opening: Opening) =>
  useMemo(
    () => parsePgn(opening.moves.map(([san]) => san).join(' ')).plies,
    [opening],
  );

export default OpeningsScreen;
