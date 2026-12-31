/** Chess.com's public data. It needs no account and no key. */
const API = 'https://api.chess.com/pub/player';

export interface ChessComGame {
  id: string;
  pgn: string;
  playedAt: Date;
  speed: string;
  youAre: 'white' | 'black';
  opponent: string;
  opponentRating: number;
  outcome: 'won' | 'lost' | 'drew';
}

interface ApiSide {
  username: string;
  rating: number;
  result: string;
}

export interface ApiGame {
  url: string;
  pgn?: string;
  end_time: number;
  time_class: string;
  rules: string;
  white: ApiSide;
  black: ApiSide;
}

const MAX_GAMES = 30;

/** The player's latest games, newest first. */
export async function fetchRecentGames(
  username: string,
  signal?: AbortSignal,
): Promise<ChessComGame[]> {
  const name = encodeURIComponent(username.trim().toLowerCase());
  const { archives } = await get<{ archives: string[] }>(
    `${API}/${name}/games/archives`,
    signal,
  );
  const games: ChessComGame[] = [];
  // One archive per month. Go back until there is enough to choose from.
  for (const url of [...archives].reverse()) {
    const month = await get<{ games: ApiGame[] }>(url, signal);
    games.push(...toGames(month.games, username));
    if (games.length >= MAX_GAMES) break;
  }
  return games.slice(0, MAX_GAMES);
}

/** Newest first, without variants such as Chess960 that have other rules. */
export function toGames(games: ApiGame[], username: string): ChessComGame[] {
  const me = username.trim().toLowerCase();
  return games
    .filter((game) => game.rules === 'chess' && game.pgn)
    .map((game): ChessComGame => {
      const youAre =
        game.white.username.toLowerCase() === me ? 'white' : 'black';
      const them = youAre === 'white' ? game.black : game.white;
      return {
        id: game.url,
        pgn: game.pgn ?? '',
        playedAt: new Date(game.end_time * 1000),
        speed: game.time_class,
        youAre,
        opponent: them.username,
        opponentRating: them.rating,
        outcome:
          game[youAre].result === 'win'
            ? 'won'
            : them.result === 'win'
              ? 'lost'
              : 'drew',
      };
    })
    .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
}

async function get<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (response.status === 404) {
    throw new Error('Chess.com has no player with that name.');
  }
  if (!response.ok) {
    throw new Error(
      `Chess.com answered with an error (${response.status}). Try again in a minute.`,
    );
  }
  return response.json();
}
