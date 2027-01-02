import { MAX_GAMES, OnlineGame, Site, Speed, request } from './online';

const API = 'https://api.chess.com/pub/player';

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

/** Enough to find a rarely played speed without asking for years of games. */
const MAX_MONTHS = 12;

/** Chess.com's public data. It needs no account and no key. */
export const chessCom: Site = {
  name: 'Chess.com',
  async fetchGames(username, speed, signal) {
    const get = async <T>(url: string): Promise<T> =>
      (await request('Chess.com', url, { signal })).json();
    const name = encodeURIComponent(username.trim().toLowerCase());
    const { archives } = await get<{ archives: string[] }>(
      `${API}/${name}/games/archives`,
    );
    const games: OnlineGame[] = [];
    // One archive per month. Go back until there is enough to choose from.
    for (const url of [...archives].reverse().slice(0, MAX_MONTHS)) {
      const month = await get<{ games: ApiGame[] }>(url);
      games.push(
        ...fromChessCom(month.games, username).filter(
          (game) => !speed || game.speed === speed,
        ),
      );
      if (games.length >= MAX_GAMES) break;
    }
    return games.slice(0, MAX_GAMES);
  },
};

/** Newest first, without variants such as Chess960 that have other rules. */
export function fromChessCom(games: ApiGame[], username: string): OnlineGame[] {
  const me = username.trim().toLowerCase();
  return games
    .filter((game) => game.rules === 'chess' && game.pgn)
    .map((game): OnlineGame => {
      const youAre =
        game.white.username.toLowerCase() === me ? 'white' : 'black';
      const you = game[youAre];
      const them = youAre === 'white' ? game.black : game.white;
      return {
        id: game.url,
        pgn: game.pgn ?? '',
        playedAt: new Date(game.end_time * 1000),
        speed: speedOf(game.time_class),
        player: you.username,
        playerRating: you.rating,
        youAre,
        opponent: them.username,
        opponentRating: them.rating,
        opponentShown: `${them.username} (${them.rating})`,
        outcome:
          you.result === 'win'
            ? 'won'
            : them.result === 'win'
              ? 'lost'
              : 'drew',
      };
    })
    .sort((a, b) => b.playedAt.getTime() - a.playedAt.getTime());
}

const speedOf = (timeClass: string): Speed =>
  timeClass === 'bullet' || timeClass === 'blitz' ? timeClass : 'slow';
