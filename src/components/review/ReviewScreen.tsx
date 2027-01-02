import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Chip,
  CircularProgress,
  Container,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import type { OnlineGame, SiteId, Speed } from '../../review/online';
import { linkToPlayer, playerFromLink } from '../../review/link';
import { SITES, ratingIn } from '../../review/sites';
import { parsePgn } from '../../review/pgn';
import {
  Player,
  isSamePlayer,
  loadMyRating,
  loadPlayers,
  reviewedGames,
  saveMyRating,
  savePlayers,
} from '../../review/storage';
import Board from '../Board';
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

const SPEEDS: Record<Speed, string> = {
  bullet: 'Bullet',
  blitz: 'Blitz',
  slow: 'Rapid and slower',
};

const MAX_PLAYERS = 8;

const ReviewScreen = () => {
  const [players, setPlayers] = useState(loadPlayers);
  /** A link can name the player. Otherwise it is whoever you last looked up. */
  const [first] = useState<Player | undefined>(
    () => playerFromLink(window.location.search, players) ?? players[0],
  );
  /** What is typed in the form. */
  const [draft, setDraft] = useState<Player>(
    () => first ?? { site: 'chesscom', name: '', isMe: true },
  );
  /** Whose games are listed. A new object asks for a reload. */
  const [search, setSearch] = useState<{
    player: Player;
    speed: Speed | null;
  } | null>(() => (first ? { player: first, speed: null } : null));
  const [games, setGames] = useState<OnlineGame[] | null>(null);
  const [error, setError] = useState('');
  const [reviewed, setReviewed] = useState<Set<string>>(new Set());
  /** The game whose last position is shown beside the list. */
  const [pointed, setPointed] = useState<string>();
  const [chosen, setChosen] = useState<ReviewableGame | null>(null);

  useEffect(() => {
    if (!search) return;
    const { player, speed } = search;
    const site = SITES[player.site];
    const controller = new AbortController();
    setGames(null);
    setError('');
    // Keep the address ready to copy and send.
    window.history.replaceState(
      null,
      '',
      linkToPlayer(window.location.search, player) + window.location.hash,
    );
    site.fetchGames(player.name, speed, controller.signal).then(
      (found) => {
        if (controller.signal.aborted) return;
        setGames(found);
        setPlayers((known) => {
          const others = known.filter((other) => !isSamePlayer(other, player));
          const next = [player, ...others].slice(0, MAX_PLAYERS);
          savePlayers(next);
          return next;
        });
        const rated = found.find((game) => game.playerRating !== undefined);
        if (player.isMe && rated?.playerRating) {
          saveMyRating(rated.playerRating, rated.playedAt);
        }
      },
      (reason) => {
        if (controller.signal.aborted) return;
        setError(
          message(
            reason,
            `Could not reach ${site.name}. Check your connection.`,
          ),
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
    const name = draft.name.trim();
    if (name) setSearch({ player: { ...draft, name }, speed: null });
  };
  const showPlayer = (player: Player) => {
    setDraft(player);
    setSearch({ player, speed: null });
  };
  const forget = (player: Player) => {
    const left = players.filter((other) => !isSamePlayer(other, player));
    setPlayers(left);
    savePlayers(left);
  };
  const openGame = (game: OnlineGame) => {
    if (!search) return;
    try {
      const parsed = parsePgn(game.pgn);
      const { isMe, site } = search.player;
      const siteName = SITES[site].name;
      const who = isMe ? 'You' : game.player;
      const result = OUTCOMES[game.outcome].label;
      setError('');
      setChosen({
        id: game.id,
        title: isMe
          ? `${result} against ${game.opponent}`
          : `${game.player} against ${game.opponent}: ${result.toLowerCase()}`,
        detail: [
          `${who} played ${game.youAre === 'white' ? 'White' : 'Black'}.`,
          openingName(parsed.headers),
        ]
          .filter(Boolean)
          .join(' '),
        link: game.id,
        siteName,
        player: isMe ? undefined : game.player,
        yourRating: (isMe ? game.playerRating : undefined) ?? loadMyRating(),
        opponent: game.opponent,
        opponentRating: game.opponentRating,
        ratingNote:
          site === 'lichess' && game.opponentRating
            ? `That is about what ${game.opponentShown} on Lichess would be on Chess.com, where ratings run lower.`
            : undefined,
        youAre: game.youAre,
        parsed,
      });
    } catch (reason) {
      setError(message(reason, 'This game could not be read.'));
    }
  };
  const preview = games?.find(({ id }) => id === pointed) ?? games?.[0];
  const onlyBullet =
    !!games?.length && games.every(({ speed }) => speed === 'bullet');

  return (
    <Container maxWidth='lg' sx={{ py: 4 }}>
      <Typography variant='h4' component='h1' gutterBottom>
        Find the move that cost you
      </Typography>
      <Typography color='text.secondary' sx={{ mb: 3, maxWidth: 620 }}>
        Stockfish checks every move on this computer. The replay stops where you
        went wrong and shows you how to spot it next time.
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gap: 5,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: 'minmax(0, 1fr) 320px',
          },
          alignItems: 'start',
        }}
      >
        <Stack spacing={3}>
          <Stack
            component='form'
            spacing={1.5}
            onSubmit={find}
            sx={{
              bgcolor: 'background.paper',
              border: 1,
              borderColor: 'divider',
              borderRadius: 1.5,
              p: 2,
            }}
          >
            <Stack direction='row' useFlexGap spacing={1} flexWrap='wrap'>
              <ToggleButtonGroup
                exclusive
                size='small'
                color='primary'
                value={draft.site}
                aria-label='Where the games were played'
                onChange={(_event, site: SiteId | null) =>
                  site && setDraft({ ...draft, site })
                }
              >
                <ToggleButton value='chesscom'>Chess.com</ToggleButton>
                <ToggleButton value='lichess'>Lichess</ToggleButton>
              </ToggleButtonGroup>
              <ToggleButtonGroup
                exclusive
                size='small'
                color='primary'
                value={draft.isMe}
                aria-label='Whose games they are'
                onChange={(_event, isMe: boolean | null) =>
                  isMe !== null && setDraft({ ...draft, isMe })
                }
              >
                <ToggleButton value={true}>My games</ToggleButton>
                <ToggleButton value={false}>Someone else’s</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
            <Stack direction='row' spacing={1} sx={{ maxWidth: 480 }}>
              <TextField
                fullWidth
                size='small'
                label={`${draft.isMe ? 'Your' : 'Their'} ${SITES[draft.site].name} username`}
                value={draft.name}
                autoComplete='off'
                onChange={(event) =>
                  setDraft({ ...draft, name: event.target.value })
                }
              />
              <Button type='submit' variant='contained' sx={{ flexShrink: 0 }}>
                Get games
              </Button>
            </Stack>
            {players.length > 0 && (
              <Stack direction='row' useFlexGap spacing={1} flexWrap='wrap'>
                {players.map((player) => (
                  <Chip
                    key={`${player.site}:${player.name.toLowerCase()}`}
                    label={`${player.name}, ${SITES[player.site].name}${player.isMe ? ' (you)' : ''}`}
                    color={
                      search && isSamePlayer(search.player, player)
                        ? 'primary'
                        : 'default'
                    }
                    onClick={() => showPlayer(player)}
                    onDelete={() => forget(player)}
                  />
                ))}
              </Stack>
            )}
          </Stack>
          {search && (
            <ToggleButtonGroup
              exclusive
              size='small'
              color='primary'
              value={search.speed ?? 'all'}
              aria-label='Speed of the games'
              onChange={(_event, next: Speed | 'all' | null) =>
                next &&
                setSearch({ ...search, speed: next === 'all' ? null : next })
              }
              sx={{ flexWrap: 'wrap' }}
            >
              <ToggleButton value='all'>All</ToggleButton>
              {(Object.keys(SPEEDS) as Speed[]).map((speed) => (
                <ToggleButton key={speed} value={speed}>
                  {SPEEDS[speed]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          )}
          {onlyBullet && (
            <Alert severity='info'>
              These are all bullet games, with a minute or two each. Many
              mistakes in them come from the clock, so slower games teach you
              more.
            </Alert>
          )}

          {error && <Alert severity='error'>{error}</Alert>}
          {search && !games && !error && (
            <CircularProgress aria-label='Loading games' />
          )}
          {games?.length === 0 && (
            <Typography>
              No games found{search?.speed ? ' at this speed' : ''}.
              {search?.player.site === 'chesscom' &&
                ' Games against bots aren’t in this list, so paste those below.'}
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
                    onMouseEnter={() => setPointed(game.id)}
                    onFocus={() => setPointed(game.id)}
                    sx={{
                      width: '100%',
                      display: 'grid',
                      gridTemplateColumns: {
                        xs: '3.5rem 1fr auto',
                        sm: '4rem 1fr 5rem 5rem 5rem 6rem',
                      },
                      gap: 1.5,
                      alignItems: 'center',
                      textAlign: 'left',
                      font: 'inherit',
                      px: 1,
                      py: 1.5,
                      '&:hover, &:focus-visible': { bgcolor: 'action.hover' },
                    }}
                  >
                    <Box
                      component='strong'
                      sx={{ color: OUTCOMES[game.outcome].color }}
                    >
                      {OUTCOMES[game.outcome].label}
                    </Box>
                    <span>{game.opponentShown}</span>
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
                      {game.speed === 'slow' ? 'Rapid' : SPEEDS[game.speed]}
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
                        year:
                          game.playedAt.getFullYear() ===
                          new Date().getFullYear()
                            ? undefined
                            : 'numeric',
                      })}
                    </Box>
                  </ButtonBase>
                </Box>
              ))}
            </Box>
          )}
          <PasteGame players={players} onOpen={setChosen} />
        </Stack>
        {preview && <LastPosition game={preview} />}
      </Box>
    </Container>
  );
};

/** How a game ended, to help you recognise it in the list. */
const LastPosition = ({ game }: { game: OnlineGame }) => {
  const last = useMemo(() => {
    try {
      return parsePgn(game.pgn).plies.at(-1);
    } catch {
      return undefined;
    }
  }, [game.pgn]);
  if (!last) return null;
  return (
    <Box
      aria-hidden
      sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 24 }}
    >
      <Board
        id='last-position'
        fen={last.fenAfter}
        orientation={game.youAre}
        lastMove={{ from: last.uci.slice(0, 2), to: last.uci.slice(2, 4) }}
      />
      <Typography sx={{ mt: 1.5, fontWeight: 700 }}>
        {OUTCOMES[game.outcome].label} against {game.opponentShown}
      </Typography>
      <Typography variant='body2' color='text.secondary'>
        How the game ended
      </Typography>
    </Box>
  );
};

/** Bot games, and games from anywhere else, come in as text. */
const PasteGame = ({
  players,
  onOpen,
}: {
  players: readonly Player[];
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
    const isMe = (name?: string) =>
      players.some(
        (player) =>
          player.isMe && player.name.toLowerCase() === name?.toLowerCase(),
      );
    if (isMe(black)) setSide('black');
    else if (isMe(white)) setSide('white');
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    try {
      const parsed = parsePgn(text);
      const { White = 'White', Black = 'Black' } = parsed.headers;
      const they = side === 'white' ? 'black' : 'white';
      onOpen({
        id: `pgn:${parsed.startFen}:${parsed.plies.map((p) => p.uci).join('')}`,
        title: `${White} against ${Black}`,
        detail: [
          `You played ${side === 'white' ? 'White' : 'Black'}.`,
          openingName(parsed.headers),
        ]
          .filter(Boolean)
          .join(' '),
        youAre: side,
        yourRating: ratingIn(parsed.headers, side) ?? loadMyRating(),
        opponent: they === 'white' ? White : Black,
        opponentRating: ratingIn(parsed.headers, they),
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

/**
 * Lichess names the opening. Chess.com only links to it, as in
 * ".../openings/Queens-Pawn-Opening-Accelerated-London-System-2...e6-3.e3".
 */
function openingName({ Opening, ECOUrl = '' }: Record<string, string>): string {
  const name =
    Opening ??
    ECOUrl.split('/openings/')[1]
      ?.replace(/-?\d+\..*$/, '')
      .replace(/-/g, ' ');
  return name && name !== '?' ? `${name}.` : '';
}

export default ReviewScreen;
