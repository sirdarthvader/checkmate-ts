import { MAX_GAMES, OnlineGame, Site, Speed, request } from './online';

interface ApiSide {
  user?: { name: string };
  rating?: number;
  provisional?: boolean;
  /** Set instead of a user when playing the computer. */
  aiLevel?: number;
}

export interface LichessGame {
  id: string;
  variant: string;
  speed: string;
  createdAt: number;
  players: { white: ApiSide; black: ApiSide };
  winner?: 'white' | 'black';
  moves?: string;
  pgn?: string;
}

const PERFS: Record<Speed, string> = {
  bullet: 'ultraBullet,bullet',
  blitz: 'blitz',
  slow: 'rapid,classical,correspondence',
};

/** Lichess's public games. They need no account and no key. */
export const lichess: Site = {
  name: 'Lichess',
  async fetchGames(username, speed, signal) {
    const query = new URLSearchParams({
      max: String(MAX_GAMES),
      pgnInJson: 'true',
      clocks: 'true',
      opening: 'true',
      perfType: speed ? PERFS[speed] : Object.values(PERFS).join(),
    });
    const name = encodeURIComponent(username.trim());
    const response = await request(
      'Lichess',
      `https://lichess.org/api/games/user/${name}?${query}`,
      { signal, headers: { Accept: 'application/x-ndjson' } },
    );
    // One game per line.
    const lines = (await response.text()).split('\n').filter(Boolean);
    return fromLichess(
      lines.map((line) => JSON.parse(line)),
      username,
    );
  },
};

export function fromLichess(
  games: LichessGame[],
  username: string,
): OnlineGame[] {
  const me = username.trim().toLowerCase();
  return games
    .filter((game) => game.variant === 'standard' && game.pgn && game.moves)
    .map((game): OnlineGame => {
      const youAre =
        game.players.white.user?.name.toLowerCase() === me ? 'white' : 'black';
      const they = youAre === 'white' ? 'black' : 'white';
      const you = game.players[youAre];
      const them = game.players[they];
      const speed = speedOf(game.speed);
      const opponent =
        them.user?.name ??
        (them.aiLevel ? `Stockfish level ${them.aiLevel}` : 'Anonymous');
      return {
        id: `https://lichess.org/${game.id}`,
        pgn: game.pgn ?? '',
        playedAt: new Date(game.createdAt),
        speed,
        player: you.user?.name ?? username,
        playerRating: ratingOf(you, speed),
        youAre,
        opponent,
        opponentRating: ratingOf(them, speed),
        opponentShown: them.rating ? `${opponent} (${them.rating})` : opponent,
        outcome: !game.winner
          ? 'drew'
          : game.winner === youAre
            ? 'won'
            : 'lost',
      };
    });
}

const speedOf = (speed: string): Speed =>
  speed === 'blitz'
    ? 'blitz'
    : speed === 'bullet' || speed === 'ultraBullet'
      ? 'bullet'
      : 'slow';

/** Everyone starts here, so an untouched 1500 says nothing about a player. */
const STARTING_RATING = 1500;

function ratingOf(
  { rating, provisional }: ApiSide,
  speed: Speed,
): number | undefined {
  if (!rating || (provisional && rating === STARTING_RATING)) return;
  return toChessCom(rating, speed);
}

/**
 * The Chess.com rapid rating whose players make moves of the same quality.
 *
 * Measured with the model in opponent.ts: 5,400 moves from 675 rated Lichess
 * games of November 2026, rated 600 to 2100, were each given the rating that
 * explains them best, and a line was fitted for bullet and one for the rest.
 * It can be off by 150 or so, which is the spread those estimates had.
 */
export const toChessCom = (rating: number, speed: Speed): number =>
  Math.round(speed === 'bullet' ? 0.5 * rating + 185 : 0.8 * rating - 25);
