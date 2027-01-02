import { after, correct, praise, targetsOf } from '../../src/lessons/fork';
import { ALONE, EXAMPLES, GUIDED } from '../../src/lessons/forks';
import { attackersOf } from '../../src/review/facts';
import { parseFen } from '../../src/rules/fen';
import { parseSquare } from '../../src/rules/squares';

const PUZZLES = [...GUIDED, ...ALONE];

test('there are 20 different puzzles', () => {
  expect(new Set(PUZZLES.map(({ id }) => id)).size).toBe(20);
});

describe.each(PUZZLES)('puzzle $id', ({ fen, moves }) => {
  const [theirs, fork, reply, capture] = moves.split(' ');
  const start = after(fen, theirs);

  test('is a safe fork that wins one of its targets', () => {
    const targets = targetsOf(start, fork);
    expect(targets.length).toBeGreaterThanOrEqual(2);

    const forked = parseFen(after(start, fork));
    const square = parseSquare(fork.slice(2, 4));
    expect(attackersOf(forked, square, forked.turn)).toEqual([]);

    expect(capture.slice(0, 2)).toBe(fork.slice(2, 4));
    expect(targets).toContain(capture.slice(2, 4));
    expect(() =>
      after(after(after(start, fork), reply), capture),
    ).not.toThrow();
  });
});

test.each(EXAMPLES)('$title is legal and attacks two things', (example) => {
  const { fen, moves } = example;
  expect(targetsOf(fen, moves[0][0])).toHaveLength(2);
  expect(() =>
    moves.reduce((position, [uci]) => after(position, uci), fen),
  ).not.toThrow();
});

describe('feedback', () => {
  const { fen } = EXAMPLES[0];

  test('names both targets of a fork', () => {
    const text = praise(fen, 'd5e7');
    expect(text).toContain('the king on g8');
    expect(text).toContain('the queen on c6');
  });

  test('says when a move attacks nothing, or only one thing', () => {
    expect(correct(fen, 'h2h3')).toContain('doesn’t attack anything');
    expect(correct(fen, 'd5b4')).toContain('attacks the queen on c6, but');
  });

  test('warns when the forking piece can be taken', () => {
    const unsafe = EXAMPLES[3];
    expect(correct(unsafe.fen, unsafe.moves[0][0])).toContain(
      'the bishop on d6 can take it',
    );
  });
});
