import { useEffect, useState } from 'react';
import { Alert, Box, Container, Link, Stack, Typography } from '@mui/material';
import ChessGame from './components/ChessGame';
import ForkLesson from './components/lesson/ForkLesson';
import Ladder from './components/Ladder';
import OpeningsScreen from './components/OpeningsScreen';
import ReviewScreen from './components/review/ReviewScreen';
import type { Result } from './ladder/progress';
import { RUNGS } from './ladder/rungs';
import { loadResults, saveResult } from './ladder/storage';

const LadderScreen = () => {
  const [results, setResults] = useState<Result[]>([]);
  const [storageFailed, setStorageFailed] = useState(false);
  // Rung 1 is the only one that can be played so far.
  const [rung] = RUNGS;

  useEffect(() => {
    let ignore = false;
    loadResults().then(
      (saved) => !ignore && setResults((current) => [...saved, ...current]),
      () => !ignore && setStorageFailed(true),
    );
    return () => {
      ignore = true;
    };
  }, []);

  const handleFinish = (won: boolean) => {
    const result = { rung: rung.number, won };
    setResults((current) => [...current, result]);
    saveResult(result).catch(() => setStorageFailed(true));
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack spacing={4}>
        <div>
          <Typography variant='h4' component='h1' gutterBottom>
            Practise finishing games
          </Typography>
          <Typography color='text.secondary'>
            Learn chess backwards: finish games first, then work back to the
            start.
          </Typography>
        </div>
        {storageFailed && (
          <Alert severity='warning'>
            Your browser blocked storage, so progress is lost when you close
            this page.
          </Alert>
        )}
        {rung.play && <ChessGame play={rung.play} onFinish={handleFinish} />}
        <Ladder results={results} />
      </Stack>
    </Container>
  );
};

const SOURCE = 'https://github.com/sirdarthvader/hanging-queen';

const SCREENS = [
  { id: 'review', label: 'Review a game', Screen: ReviewScreen },
  { id: 'lessons', label: 'Lessons', Screen: ForkLesson },
  { id: 'openings', label: 'Openings', Screen: OpeningsScreen },
  { id: 'ladder', label: 'Endgame ladder', Screen: LadderScreen },
];

const screenFromUrl = () =>
  SCREENS.find(({ id }) => id === window.location.hash.slice(1))?.id ??
  SCREENS[0].id;

const App = () => {
  const [current, setCurrent] = useState(screenFromUrl);

  // The screen lives in the URL, so reload and the back button both work.
  useEffect(() => {
    const update = () => setCurrent(screenFromUrl());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  return (
    <>
      <Box
        component='header'
        sx={{
          bgcolor: 'primary.main',
          color: '#fff',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 4,
          px: { xs: 2, md: 3 },
          borderBottom: '1px solid rgba(255, 255, 255, 0.25)',
        }}
      >
        <Typography sx={{ fontWeight: 800, fontSize: '1.2rem', py: 1 }}>
          Hanging Queen
        </Typography>
        <Box component='nav' sx={{ display: 'flex' }}>
          {SCREENS.map(({ id, label }) => (
            <Box
              key={id}
              component='a'
              href={`#${id}`}
              aria-current={current === id ? 'page' : undefined}
              sx={{
                color: 'inherit',
                textDecoration: 'none',
                fontWeight: 600,
                px: { xs: 1, sm: 1.5 },
                py: 1.75,
                borderBottom: '4px solid',
                borderColor: current === id ? 'secondary.main' : 'transparent',
                '&:focus-visible': { outline: '2px solid #fff' },
              }}
            >
              {label}
            </Box>
          ))}
        </Box>
      </Box>
      <main>
        {SCREENS.map(({ id, Screen }) => id === current && <Screen key={id} />)}
      </main>
      <Box component='footer' sx={{ px: 2, py: 3, textAlign: 'center' }}>
        <Typography variant='body2' color='text.secondary'>
          Free software under the GPLv3, with analysis by{' '}
          <Link href='https://github.com/nmrugg/stockfish.js'>
            Stockfish.js 16
          </Link>
          . <Link href={SOURCE}>Source and licence</Link>
        </Typography>
      </Box>
    </>
  );
};

export default App;
