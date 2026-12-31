import { FormEvent, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  CircularProgress,
  Container,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { ChessComGame, fetchRecentGames } from '../../review/chesscom';
import { parsePgn } from '../../review/pgn';
import {
  loadUsername,
  reviewedGames,
  saveUsername,
} from '../../review/storage';
import ReviewGame, { ReviewableGame } from './ReviewGame';

const OUTCOMES = {
  won: { label: 'Won', color: 'success.main' },
  lost: { label: 'Lost', color: 'error.main' },
  drew: { label: 'Draw', color: 'text.secondary' },
};

const message = (error: unknown, fallback: string) =>
  error instanceof Error && !(error instanceof TypeError)
    ? error.message
    : fallback;

const ReviewScreen = () => {
  const [username, setUsername] = useState(loadUsername);
  /** The name whose games are listed. A new object asks for a reload. */
  const [search, setSearch] = useState(() =>
    username ? { name: username } : null,
  );
  const [games, setGames] = useState<ChessComGame[] | null>(null);
  const [error, setError] = useState('');
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  const [chosen, setChosen] = useState<ReviewableGame | null>(null);

  useEffect(() => {
    if (!search) return;
    const controller = new AbortController();
    setGames(null);
    setError('');
    fetchRecentGames(search.name, controller.signal).then(
      (found) => {
        setGames(found);
        saveUsername(search.name);
      },
      (reason) => {
        if (controller.signal.aborted) return;
        setError(
          message(reason, 'Could not reach Chess.com. Check your connection.'),
        );
      },
    );
    return () => controller.abort();
  }, [search]);

  // Look again after each review, since that may have finished one.
  useEffect(() => {
    if (chosen) return;
    reviewedGames().then(setReviewed, () => {});
  }, [chosen]);

  if (chosen) {
    return (
      <ReviewGame
        key={chosen.id}
        game={chosen}
        onBack={() => setChosen(null)}
      />
    );
  }

  const find = (event: FormEvent) => {
    event.preventDefault();
    if (username.trim()) setSearch({ name: username.trim() });
  };
  const openGame = (game: ChessComGame) => {
    try {
      const parsed = parsePgn(game.pgn);
      setError('');
      setChosen({
        id: game.id,
        title: `${OUTCOMES[game.outcome].label} against ${game.opponent}`,
        detail: [
          `You played ${game.youAre === 'white' ? 'White' : 'Black'}.`,
          openingName(parsed.headers.ECOUrl),
        ]
          .filter(Boolean)
          .join(' '),
        link: game.id,
        youAre: game.youAre,
        parsed,
      });
    } catch (reason) {
      setError(message(reason, 'This game could not be read.'));
    }
  };

  return (
    <Container maxWidth='md' sx={{ py: 4 }}>
      <Stack spacing={4}>
        <div>
          <Typography variant='h4' component='h1' gutterBottom>
            Pick a game to go through
          </Typography>
          <Typography color='text.secondary'>
            Stockfish checks every move on this computer. The replay stops where
            you went wrong and shows you how to spot it next time.
          </Typography>
        </div>

        <Stack
          component='form'
          direction='row'
          spacing={1}
          onSubmit={find}
          sx={{ maxWidth: 480 }}
        >
          <TextField
            fullWidth
            size='small'
            label='Your Chess.com username'
            value={username}
            autoComplete='off'
            onChange={(event) => setUsername(event.target.value)}
          />
          <Button type='submit' variant='contained' sx={{ flexShrink: 0 }}>
            Get games
          </Button>
        </Stack>

        {error && <Alert severity='error'>{error}</Alert>}
        {search && !games && !error && (
          <CircularProgress aria-label='Loading games' />
        )}
        {games?.length === 0 && (
          <Typography>
            No games against other people yet. Games against bots aren’t in this
            list, so paste those below.
          </Typography>
        )}
        {games && games.length > 0 && (
          <Box component='ul' sx={{ listStyle: 'none', m: 0, p: 0 }}>
            {games.map((game) => (
              <Box
                component='li'
                key={game.id}
                sx={{ borderTop: 1, borderColor: 'divider' }}
              >
                <ButtonBase
                  onClick={() => openGame(game)}
                  sx={{
                    width: '100%',
                    display: 'grid',
                    gridTemplateColumns: {
                      xs: '3.5rem 1fr auto',
                      sm: '4rem 1fr 6rem 6rem 6rem',
                    },
                    gap: 1,
                    textAlign: 'left',
                    font: 'inherit',
                    px: 1,
                    py: 1.5,
                    '&:hover, &:focus-visible': { bgcolor: '#eef0ff' },
                  }}
                >
                  <Box
                    component='strong'
                    sx={{ color: OUTCOMES[game.outcome].color }}
                  >
                    {OUTCOMES[game.outcome].label}
                  </Box>
                  <span>
                    {game.opponent} ({game.opponentRating})
                  </span>
                  <Box
                    component='span'
                    sx={{ display: { xs: 'none', sm: 'inline' } }}
                  >
                    {game.youAre === 'white' ? 'As White' : 'As Black'}
                  </Box>
                  <Box
                    component='span'
                    sx={{ display: { xs: 'none', sm: 'inline' } }}
                  >
                    {reviewed.has(game.id) ? 'Analysed' : 'New'}
                  </Box>
                  <Box component='span' sx={{ color: 'text.secondary' }}>
                    {game.playedAt.toLocaleDateString(undefined, {
                      day: 'numeric',
                      month: 'short',
                    })}
                  </Box>
                </ButtonBase>
              </Box>
            ))}
          </Box>
        )}
        <PasteGame username={username} onOpen={setChosen} />
      </Stack>
    </Container>
  );
};

/** Bot games, and games from anywhere else, come in as text. */
const PasteGame = ({
  username,
  onOpen,
}: {
  username: string;
  onOpen: (game: ReviewableGame) => void;
}) => {
  const [text, setText] = useState('');
  const [side, setSide] = useState<'white' | 'black'>('white');
  const [error, setError] = useState('');

  const change = (value: string) => {
    setText(value);
    setError('');
    // Pick your side for you when the PGN has your name in it.
    const black = value.match(/\[Black\s+"([^"]*)"\]/)?.[1];
    const white = value.match(/\[White\s+"([^"]*)"\]/)?.[1];
    const me = username.trim().toLowerCase();
    if (me && black?.toLowerCase() === me) setSide('black');
    else if (me && white?.toLowerCase() === me) setSide('white');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      const parsed = parsePgn(text);
      const { White = 'White', Black = 'Black', ECOUrl } = parsed.headers;
      onOpen({
        id: `pgn:${parsed.startFen}:${parsed.plies.map((p) => p.uci).join('')}`,
        title: `${White} against ${Black}`,
        detail: [
          `You played ${side === 'white' ? 'White' : 'Black'}.`,
          openingName(ECOUrl),
        ]
          .filter(Boolean)
          .join(' '),
        youAre: side,
        parsed,
      });
    } catch (reason) {
      setError(message(reason, 'This is not a PGN.'));
    }
  };

  return (
    <Stack component='form' spacing={1.5} onSubmit={submit}>
      <div>
        <Typography variant='h6' component='h2'>
          Or paste a game
        </Typography>
        <Typography color='text.secondary'>
          For bot games: on Chess.com, open the game, press Share, then copy the
          PGN.
        </Typography>
      </div>
      <TextField
        multiline
        minRows={3}
        maxRows={8}
        label='PGN'
        value={text}
        error={error !== ''}
        helperText={error}
        onChange={(event) => change(event.target.value)}
      />
      <Stack direction='row' spacing={1}>
        <ToggleButtonGroup
          exclusive
          size='small'
          color='primary'
          value={side}
          aria-label='The side you played'
          onChange={(_event, next: 'white' | 'black' | null) =>
            next && setSide(next)
          }
        >
          <ToggleButton value='white'>I was White</ToggleButton>
          <ToggleButton value='black'>I was Black</ToggleButton>
        </ToggleButtonGroup>
        <Button type='submit' variant='outlined' disabled={!text.trim()}>
          Go through it
        </Button>
      </Stack>
    </Stack>
  );
};

/** ".../openings/Queens-Pawn-Opening-Accelerated-London-System-2...e6-3.e3" */
function openingName(url = ''): string {
  const name = url
    .split('/openings/')[1]
    ?.replace(/-?\d+\..*$/, '')
    .replace(/-/g, ' ');
  return name ? `${name}.` : '';
}

export default ReviewScreen;
