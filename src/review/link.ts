import type { SiteId } from './online';
import { Player, isSamePlayer } from './storage';

/** The player named in a link such as "?site=lichess&user=someone". */
export function playerFromLink(
  query: string,
  known: readonly Player[],
): Player | null {
  const params = new URLSearchParams(query);
  const name = params.get('user')?.trim() ?? '';
  // Both sites only allow these characters.
  if (!/^[\w-]{1,30}$/.test(name)) return null;
  const site: SiteId =
    params.get('site')?.toLowerCase() === 'lichess' ? 'lichess' : 'chesscom';
  // Links are mostly sent to the player they name. So on a first visit it is
  // you, but not if this browser already knows you under another name.
  const player = { site, name, isMe: !known.some(({ isMe }) => isMe) };
  return known.find((other) => isSamePlayer(other, player)) ?? player;
}

/** The query to put in the address, keeping anything else already there. */
export function linkToPlayer(
  query: string,
  { site, name }: Pick<Player, 'site' | 'name'>,
): string {
  const params = new URLSearchParams(query);
  params.set('site', site);
  params.set('user', name);
  return `?${params}`;
}
