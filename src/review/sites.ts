import { chessCom } from './chesscom';
import { lichess, toChessCom } from './lichess';
import type { Site, SiteId } from './online';

export const SITES: Record<SiteId, Site> = {
  chesscom: chessCom,
  lichess,
};

/** The ratings written in a pasted PGN, on Chess.com's scale. */
export function ratingIn(
  headers: Record<string, string>,
  side: 'white' | 'black',
): number | undefined {
  const rating = Number(headers[side === 'white' ? 'WhiteElo' : 'BlackElo']);
  if (!(rating > 0)) return;
  return headers.Site?.includes('lichess.org')
    ? toChessCom(rating, /bullet/i.test(headers.Event) ? 'bullet' : 'slow')
    : rating;
}
