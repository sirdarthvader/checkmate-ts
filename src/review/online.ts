export type SiteId = 'chesscom' | 'lichess';
export type Speed = 'bullet' | 'blitz' | 'slow';

/** A finished game from either site, seen from the player you looked up. */
export interface OnlineGame {
  /** The game's address, which is also unique. */
  id: string;
  pgn: string;
  playedAt: Date;
  speed: Speed;
  player: string;
  /**
   * Both ratings are on Chess.com's rapid scale, so that one number means one
   * strength everywhere in the app. Undefined when the site is only guessing.
   */
  playerRating?: number;
  youAre: 'white' | 'black';
  opponent: string;
  opponentRating?: number;
  /** As the site shows it, for the list. */
  opponentShown: string;
  outcome: 'won' | 'lost' | 'drew';
}

export interface Site {
  name: string;
  fetchGames: (
    username: string,
    speed: Speed | null,
    signal?: AbortSignal,
  ) => Promise<OnlineGame[]>;
}

export const MAX_GAMES = 30;

/** Fetches, and turns the usual failures into something a person can act on. */
export async function request(
  site: string,
  url: string,
  init?: Parameters<typeof fetch>[1],
): Promise<Response> {
  const response = await fetch(url, init);
  if (response.status === 404) {
    throw new Error(`${site} has no player with that name.`);
  }
  if (!response.ok) {
    throw new Error(
      `${site} answered with an error (${response.status}). Try again in a minute.`,
    );
  }
  return response;
}
