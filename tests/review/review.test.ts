import { settle, teach } from '../../src/review/coach';
import { fromChessCom } from '../../src/review/chesscom';
import { fromLichess, toChessCom } from '../../src/review/lichess';
import { ratingIn } from '../../src/review/sites';
import { gradeMove } from '../../src/review/grade';
import { ParsedGame, parsePgn } from '../../src/review/pgn';
import { winChance } from '../../src/review/score';

const only = ({ plies }: ParsedGame) => plies[plies.length - 1];
const from = (fen: string, move: string) =>
  only(parsePgn(`[FEN "${fen}"]\n\n${move}`));

describe('parsePgn', () => {
  it('reads headers, clocks and moves, and skips variations and notes', () => {
    const game = parsePgn(`[White "A"]
[TimeControl "600+5"]

1. e4 {[%clk 0:09:58]} 1... e5 $1 {[%clk 0:10:03.4]} (1... c5 2. Nf3) 2. Nf3! {[%clk 0:09:50]} 2... Nc6 1-0`);
    expect(game.headers.White).toBe('A');
    expect(game.plies.map((ply) => ply.san)).toEqual([
      'e4',
      'e5',
      'Nf3',
      'Nc6',
    ]);
    expect(game.plies[0].spent).toBe(7);
    expect(game.plies[2].spent).toBe(13);
    expect(game.plies[3].spent).toBeUndefined();
  });

  it('reads castling, promotion and disambiguation', () => {
    expect(from('4k3/P7/8/8/8/8/8/4K2R w K - 0 1', 'O-O').uci).toBe('e1g1');
    expect(from('4k3/P7/8/8/8/8/8/4K2R w K - 0 1', 'a8=N').uci).toBe('a7a8n');
    expect(from('4k3/8/8/8/8/5N2/8/1N2K3 w - - 0 1', 'Nbd2').uci).toBe('b1d2');
  });

  it('says which move is wrong', () => {
    expect(() => parsePgn('1. e4 e5 2. Ke3')).toThrow('Move 2, "Ke3"');
    expect(() => parsePgn('hello')).toThrow();
    expect(() => parsePgn('')).toThrow('no moves');
  });
});

describe('gradeMove', () => {
  it('judges by winning chances, not pawns', () => {
    expect(winChance({ cp: 0, line: [] })).toBe(50);
    const drop = (before: number, after: number) =>
      gradeMove(
        'a2a3',
        { cp: before, line: ['e2e4'] },
        { cp: -after, line: [] },
      ).grade;
    expect(drop(0, -300)).toBe('blunder');
    expect(drop(1200, 900)).toBe('good');
  });

  it('catches a missed mate even when the game is still won', () => {
    const mate = { mate: 1, line: ['h7g7'] };
    expect(gradeMove('h7f5', mate, { mate: -4, line: [] }).grade).toBe(
      'missedMate',
    );
    expect(gradeMove('h7h8', mate, { mate: 0, line: [] }).grade).toBe('good');
    expect(gradeMove('h7g7', mate, { mate: 0, line: [] }).grade).toBe('best');
  });
});

describe('teach', () => {
  // The user's own game: 18.Qf5+ was played, 18.Qg7 was mate.
  const MISSED = 'rn1qrk2/p6Q/b1p1p3/3pB1p1/3P4/3BP3/PPP2PPP/R4RK1 w - - 2 18';

  it('explains a missed mate and shows every check', () => {
    const ply = from(MISSED, 'Qf5+');
    const before = { mate: 1, line: ['h7g7'] };
    const after = { cp: 200, line: ['e6f5'] };
    const lesson = teach(ply, before, after, gradeMove(ply.uci, before, after));
    expect(lesson.headline).toBe('You missed checkmate in 1');
    expect(lesson.problem.text).toContain('you lose a queen');
    expect(lesson.think.arrows).toContainEqual({ from: 'h7', to: 'g7' });
    expect(lesson.better.steps[0].caption).toContain(
      'the bishop on e5 protects it',
    );
  });

  it('gives the mating move, and why it is mate, when yours only checks', () => {
    // From a played-out game: 1.Qf5+ let the king out to h6.
    const ply = from('8/1B6/5Q2/7k/7P/8/6K1/4B3 w - - 0 60', 'Qf5+');
    const before = { mate: 1, line: ['b7f3'] };
    const after = { mate: -2, line: ['h5h6', 'e1d2'] };
    const lesson = teach(ply, before, after, gradeMove(ply.uci, before, after));
    expect(lesson.problem.steps[1].san).toBe('Kh6');
    expect(lesson.problem.text).toContain(
      'Qf5+ is check, but not checkmate: they have Kh6.',
    );
    // Qg5 is mate as well.
    expect(lesson.think.hint).toContain('2 of them end the game.');
    expect(lesson.better.text).toBe('Bf3# ends the game.');
    expect(lesson.better.steps[0].caption).toBe(
      'Your bishop goes to f3. Checkmate. Every square around the king is covered or blocked.',
    );
  });

  it('points at the capture that costs a piece, not at a swap before it', () => {
    // 8.Nxb5 from the same game. Black swaps bishops, then takes the knight.
    const ply = from(
      'rnbq1rk1/p4ppp/2pbpn2/1p1p4/3P1B2/2NBPN2/PPP2PPP/R2Q1RK1 w - - 0 8',
      'Nxb5',
    );
    const before = { cp: 30, line: ['f4d6', 'd8d6', 'a2a3'] };
    const after = { cp: 140, line: ['d6f4', 'e3f4', 'c6b5', 'd3b5'] };
    const lesson = teach(ply, before, after, gradeMove(ply.uci, before, after));
    expect(lesson.think.arrows).toEqual([{ from: 'c6', to: 'b5' }]);
  });

  it('names a back-rank mate', () => {
    const ply = from('3r2k1/5ppp/8/8/8/8/3R1PPP/6K1 w - - 0 1', 'Rc2');
    const before = { cp: 0, line: ['d2d8'] };
    const after = { mate: 1, line: ['d8d1'] };
    const lesson = teach(ply, before, after, gradeMove(ply.uci, before, after));
    expect(lesson.theme).toBe('allowedMate');
    expect(lesson.problem.steps[1].caption).toContain('back-rank mate');
  });
});

describe('settle', () => {
  it('does not call an even swap a loss', () => {
    const { net, won, lost } = settle('4k3/2p5/3p4/4n3/8/5N2/8/4K3 w - - 0 1', [
      'f3e5',
      'd6e5',
      'e1e2',
    ]);
    expect({ net, won, lost }).toEqual({ net: 0, won: [], lost: [] });
  });
});

describe('fromChessCom', () => {
  it('works out your side and result, newest first, without variants', () => {
    const side = (username: string, result: string) => ({
      username,
      rating: 500,
      result,
    });
    const base = { pgn: '1. e4', time_class: 'rapid', rules: 'chess' };
    const games = fromChessCom(
      [
        {
          ...base,
          url: 'a',
          end_time: 1,
          white: side('Me', 'win'),
          black: side('X', 'resigned'),
        },
        {
          ...base,
          url: 'b',
          end_time: 2,
          white: side('X', 'win'),
          black: side('Me', 'checkmated'),
        },
        {
          ...base,
          url: 'c',
          end_time: 3,
          white: side('Me', 'stalemate'),
          black: side('X', 'stalemate'),
        },
        {
          ...base,
          url: 'd',
          end_time: 4,
          rules: 'chess960',
          white: side('Me', 'win'),
          black: side('X', 'lose'),
        },
      ],
      'me',
    );
    expect(
      games.map(({ id, youAre, outcome }) => [id, youAre, outcome]),
    ).toEqual([
      ['c', 'white', 'drew'],
      ['b', 'black', 'lost'],
      ['a', 'white', 'won'],
    ]);
  });
});

describe('fromLichess', () => {
  const game = (id: string, rest: object) => ({
    id,
    variant: 'standard',
    speed: 'blitz',
    createdAt: 1,
    moves: 'e4',
    pgn: '1. e4',
    players: {
      white: { user: { name: 'Me' }, rating: 1200 },
      black: { user: { name: 'X' }, rating: 1500, provisional: true },
    },
    ...rest,
  });

  it('works out your side and result, without variants or empty games', () => {
    const games = fromLichess(
      [
        game('a', { winner: 'white' }),
        game('b', { winner: 'black', speed: 'bullet' }),
        game('c', {
          speed: 'classical',
          players: {
            white: { aiLevel: 3 },
            black: { user: { name: 'me' }, rating: 1000 },
          },
        }),
        game('d', { variant: 'chess960' }),
        game('e', { moves: '' }),
      ],
      'ME',
    );
    expect(
      games.map(({ id, youAre, outcome, speed, opponent }) => [
        id,
        youAre,
        outcome,
        speed,
        opponent,
      ]),
    ).toEqual([
      ['https://lichess.org/a', 'white', 'won', 'blitz', 'X'],
      ['https://lichess.org/b', 'white', 'lost', 'bullet', 'X'],
      ['https://lichess.org/c', 'black', 'drew', 'slow', 'Stockfish level 3'],
    ]);
    // An untouched starting rating is not a real one.
    expect(games[0].opponentRating).toBeUndefined();
    expect(games[0].playerRating).toBe(toChessCom(1200, 'blitz'));
  });

  it('puts ratings on the Chess.com scale, pasted games too', () => {
    expect(toChessCom(1350, 'slow')).toBe(1055);
    expect(toChessCom(1530, 'bullet')).toBe(950);
    const headers = { WhiteElo: '1530', BlackElo: '?' };
    expect(ratingIn(headers, 'white')).toBe(1530);
    expect(ratingIn(headers, 'black')).toBeUndefined();
    expect(
      ratingIn(
        {
          ...headers,
          Site: 'https://lichess.org/abc',
          Event: 'rated bullet game',
        },
        'white',
      ),
    ).toBe(950);
  });
});
