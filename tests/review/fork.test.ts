import { parseFen } from '../../src/rules/fen';
import { BLACK, WHITE } from '../../src/rules/pieces';
import type { GradedMove } from '../../src/review/grade';
import type { RankedMove } from '../../src/review/engine';
import { choices, clampRating, pickMove } from '../../src/review/opponent';
import { describeThreat, passedFen } from '../../src/review/threat';
import { levelFor, noticeOn, phaseOf } from '../../src/review/tips';
import { turningPoints } from '../../src/review/turningPoints';

/** White's bishop on f4 has just been hit by the e5 pawn. */
const HIT =
  'r1bqkb1r/ppp3pp/2n2p2/3pp3/3P1Bn1/2P1P3/PP1N1PPP/RN1QKB1R w KQkq - 0 7';

describe('turningPoints', () => {
  const move = (
    grade: GradedMove['grade'],
    before: number,
    after: number,
  ): GradedMove => ({ grade, before, after });
  const yours = (index: number) => index % 2 === 0;

  it('keeps the first slip and the two costliest, in order', () => {
    const graded = [
      move('inaccuracy', 57, 50),
      move('blunder', 90, 10),
      move('mistake', 50, 34),
      move('good', 50, 50),
      move('inaccuracy', 33, 26),
      move('good', 50, 50),
      move('mistake', 38, 18),
    ];
    expect(turningPoints(graded, yours)).toEqual([0, 2, 6]);
  });

  it('counts a missed mate even when the game stays won', () => {
    const graded = [
      move('inaccuracy', 57, 50),
      move('good', 50, 50),
      move('inaccuracy', 50, 42),
      move('good', 50, 50),
      move('inaccuracy', 50, 41),
      move('good', 50, 50),
      move('missedMate', 100, 100),
    ];
    expect(turningPoints(graded, yours)).toEqual([0, 4, 6]);
  });

  it('finds none in a clean game', () => {
    expect(turningPoints([move('best', 50, 50)], yours)).toEqual([]);
  });
});

describe('threats', () => {
  it('names what the other side would win with a free move', () => {
    const fen = passedFen(HIT);
    expect(fen).toContain(' b KQkq - ');
    const threat = describeThreat(fen ?? '', {
      cp: 204,
      line: ['e5f4', 'e3f4', 'd8d6'],
    });
    expect(threat.isReal).toBe(true);
    expect(threat.text).toBe(
      'They threaten exf4, taking your bishop. After the best replies they win a bishop for a pawn.',
    );
    expect(threat.arrow).toEqual({ from: 'e5', to: 'f4' });
  });

  it('says when there is no threat', () => {
    const before =
      'r1bqkb1r/ppp1p1pp/2n2p2/3p4/3P1Bn1/2P1PN2/PP3PPP/RN1QKB1R w KQkq - 0 6';
    const { isReal, text } = describeThreat(passedFen(before) ?? '', {
      cp: -36,
      line: ['e7e5', 'f4g3'],
    });
    expect(isReal).toBe(false);
    expect(text).toContain('Their pawn goes to e5');
    expect(text).toContain('your bishop on f4');
  });

  it('does not skip a turn in check', () => {
    expect(passedFen('4k3/8/8/8/8/8/4r3/4K3 w - - 0 1')).toBeNull();
  });
});

describe('the rated opponent', () => {
  const ranked: RankedMove[] = [
    { uci: 'f4g3', evaluation: { cp: 0, line: [] } },
    { uci: 'f4g5', evaluation: { cp: -150, line: [] } },
    { uci: 'a2a3', evaluation: { cp: -250, line: [] } },
    { uci: 'd1g4', evaluation: { cp: -800, line: [] } },
  ];
  const chanceOf = (uci: string, rating: number) =>
    choices(HIT, ranked, rating).find((c) => c.uci === uci)?.probability ?? 0;

  it('gives every move a share, adding up to one', () => {
    const total = choices(HIT, ranked, 424).reduce(
      (sum, { probability }) => sum + probability,
      0,
    );
    expect(total).toBeCloseTo(1);
  });

  it('finds the best move more often the higher the rating', () => {
    expect(chanceOf('f4g3', 1300)).toBeGreaterThan(chanceOf('f4g3', 700));
    expect(chanceOf('f4g3', 700)).toBeGreaterThan(chanceOf('f4g3', 350));
  });

  it('plays the nearest rating it can copy', () => {
    expect(clampRating(100)).toBe(150);
    expect(clampRating(424)).toBe(424);
    expect(clampRating(2800)).toBe(1800);
  });

  it('picks in proportion', () => {
    const options = [
      { uci: 'a', probability: 0.7 },
      { uci: 'b', probability: 0.3 },
    ];
    expect(pickMove(options, 0)).toBe('a');
    expect(pickMove(options, 0.69)).toBe('a');
    expect(pickMove(options, 0.71)).toBe('b');
    expect(pickMove(options, 0.9999999999)).toBe('b');
  });
});

describe('tips', () => {
  it('tells the parts of the game apart', () => {
    expect(phaseOf(parseFen(HIT))).toBe('opening');
    expect(
      phaseOf(
        parseFen('r2q1rk1/ppp2ppp/2n2n2/8/8/2N2N2/PPP2PPP/R2Q1RK1 w - - 0 16'),
      ),
    ).toBe('middlegame');
    expect(phaseOf(parseFen('4k3/8/8/P7/8/8/5p2/4K3 w - - 0 50'))).toBe(
      'endgame',
    );
  });

  it('puts the attacked piece first', () => {
    expect(noticeOn(parseFen(HIT), WHITE)[0]).toContain('bishop on f4');
  });

  it('notices passed pawns and a king on the edge', () => {
    const facts = noticeOn(
      parseFen('4k3/8/8/P7/8/8/5p2/4K3 w - - 0 50'),
      WHITE,
    );
    expect(facts[0]).toContain('your pawn on a5');
    expect(facts[1]).toContain('their pawn on f2');
    expect(facts[2]).toContain('king on e1');
  });

  it('never points at a rook file that does not exist for Black', () => {
    expect(noticeOn(parseFen(HIT), BLACK).join(' ')).not.toContain('undefined');
  });

  it('picks tips by rating, and the basics without one', () => {
    expect(levelFor(331).name).toBe('under 600');
    expect(levelFor(600).name).toBe('600 to 1000');
    expect(levelFor(1500).name).toBe('1000 and up');
    expect(levelFor().name).toBe('under 600');
  });
});
