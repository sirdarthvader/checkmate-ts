import { linkToPlayer, playerFromLink } from '../../src/review/link';
import type { Player } from '../../src/review/storage';

const me: Player = { site: 'chesscom', name: 'Me', isMe: true };
const friend: Player = { site: 'lichess', name: 'Friend', isMe: false };

describe('links to a player', () => {
  it('survives a round trip', () => {
    const query = linkToPlayer('', friend);
    expect(query).toBe('?site=lichess&user=Friend');
    expect(playerFromLink(query, [])).toMatchObject({
      site: 'lichess',
      name: 'Friend',
    });
  });

  it('replaces the last player and keeps the rest of the address', () => {
    expect(linkToPlayer('?a=1&site=lichess&user=x', me)).toBe(
      '?a=1&site=chesscom&user=Me',
    );
  });

  it('takes a new visitor to be the player', () => {
    expect(playerFromLink('?user=someone', [])?.isMe).toBe(true);
    expect(playerFromLink('?user=someone', [friend])?.isMe).toBe(true);
    expect(playerFromLink('?user=someone', [me])?.isMe).toBe(false);
  });

  it('remembers players it already knows', () => {
    expect(playerFromLink('?user=ME', [friend, me])).toBe(me);
    expect(playerFromLink('?site=lichess&user=friend', [friend])).toBe(friend);
  });

  it('ignores a missing or impossible name', () => {
    for (const query of ['', '?user=', '?user=../x', '?user=a%20b']) {
      expect(playerFromLink(query, [])).toBeNull();
    }
  });
});
