import { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Container,
  IconButton,
  Link,
  Stack,
  Typography,
} from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import DarkMode from '@mui/icons-material/DarkMode';
import LightMode from '@mui/icons-material/LightMode';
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
    <Container maxWidth='lg' sx={{ py: 5 }}>
      <Stack spacing={5}>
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
  { id: 'review', label: 'Review', Screen: ReviewScreen },
  { id: 'lessons', label: 'Lessons', Screen: ForkLesson },
  { id: 'openings', label: 'Openings', Screen: OpeningsScreen },
  { id: 'ladder', label: 'Endgames', Screen: LadderScreen },
];

const screenFromUrl = () =>
  SCREENS.find(({ id }) => id === window.location.hash.slice(1))?.id ??
  SCREENS[0].id;

/** Follows the device until you choose for yourself. */
const ModeSwitch = () => {
  const { mode, systemMode, setMode } = useColorScheme();
  const isDark = (mode === 'system' ? systemMode : mode) === 'dark';
  return (
    <IconButton
      color='inherit'
      aria-label={isDark ? 'Use light mode' : 'Use dark mode'}
      onClick={() => setMode(isDark ? 'light' : 'dark')}
      sx={{ ml: 'auto' }}
    >
      {isDark ? <LightMode /> : <DarkMode />}
    </IconButton>
  );
};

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
          bgcolor: 'background.paper',
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          columnGap: 4,
          px: { xs: 1.5, md: 3 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, height: 56 }}>
          <img src='/icon.svg' alt='' width={28} height={28} />
          <Typography sx={{ fontWeight: 800, fontSize: '1.15rem' }}>
            Hanging Queen
          </Typography>
        </Box>
        <Box
          component='nav'
          sx={{
            display: 'flex',
            order: { xs: 1, sm: 0 },
            width: { xs: '100%', sm: 'auto' },
          }}
        >
          {SCREENS.map(({ id, label }) => (
            <Box
              key={id}
              component='a'
              href={`#${id}`}
              aria-current={current === id ? 'page' : undefined}
              sx={{
                color: current === id ? 'text.primary' : 'text.secondary',
                textDecoration: 'none',
                fontWeight: 600,
                px: { xs: 1.25, sm: 1.5 },
                height: { xs: 40, sm: 56 },
                display: 'flex',
                alignItems: 'center',
                borderBlock: '3px solid transparent',
                borderBottomColor:
                  current === id ? 'primary.main' : 'transparent',
                transition: 'color 0.15s, border-color 0.15s',
                '&:hover': { color: 'text.primary' },
                '&:focus-visible': {
                  outline: '2px solid',
                  outlineColor: 'primary.main',
                  outlineOffset: -4,
                },
              }}
            >
              {label}
            </Box>
          ))}
        </Box>
        <ModeSwitch />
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
