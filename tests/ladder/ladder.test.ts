import { MATE, search } from '../../src/engine/search';
import { isCleared, recentResults } from '../../src/ladder/progress';
import { RUNGS } from '../../src/ladder/rungs';
import { parseFen } from '../../src/rules/fen';
import { startGame } from '../../src/rules/game';
import { BLACK } from '../../src/rules/pieces';

const games = (pattern: string, rung = 1) =>
  [...pattern].map((char) => ({ rung, won: char === 'W' }));

describe('clearing a rung', () => {
  test.each([
    ['', false],
    ['WW', false],
    ['WWW', true],
    ['WLWW', true],
    ['WLWLW', false],
    ['LLLLWWLW', true],
    ['WWWLLLL', true],
  ])('%s -> %s', (pattern, cleared) => {
    expect(isCleared(games(pattern), 1)).toBe(cleared);
  });

  test('ignores games from other rungs', () => {
    const results = [...games('WW'), ...games('W', 2)];
    expect(isCleared(results, 1)).toBe(false);
    expect(recentResults(results, 1)).toHaveLength(2);
  });
});

test('rung 1 always starts from a fair, playable position', () => {
  const createFen = RUNGS[0].play!.createFen;
  for (let i = 0; i < 300; i++) {
    const fen = createFen();
    expect(fen).toMatch(/ w - - 0 1$/);
    expect(startGame(fen).status).toBe('playing');
    expect(parseFen(fen).inCheck(BLACK)).toBe(false);
    const { score } = search(parseFen(fen), 2);
    expect(score).toBeLessThan(MATE - 1);
    expect(fen.split(' ')[0].replace(/[^a-z]/gi, '')).toMatch(
      /^(?=.*K)(?=.*k)(.*Q.*|.*R.*R.*)$/,
    );
  }
});
