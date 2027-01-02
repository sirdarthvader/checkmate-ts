/** A position being acted out, with a caption for each move. */
export interface Example {
  title: string;
  intro: string;
  fen: string;
  /** Moves in engine notation, each with what to notice. */
  moves: [uci: string, caption: string][];
  /** The first move is a mistake, so the board marks it as one. */
  isMistake?: boolean;
}

export interface Puzzle {
  /** Its id on Lichess: lichess.org/training/<id>. */
  id: string;
  /** The position before the opponent's last move. */
  fen: string;
  /** Their last move, your fork, their reply, and your capture. */
  moves: string;
}

export const EXAMPLES: Example[] = [
  {
    title: 'The knight fork',
    intro:
      'A fork is one piece attacking two things at once. They get one move, so they can only save one of them. Knights are the best at it, because a king, queen, rook, bishop or pawn that a knight attacks can’t take it back.',
    fen: '6k1/5ppp/2q5/3N4/8/8/5PPP/6K1 w - - 0 1',
    moves: [
      ['d5e7', 'The knight checks the king and attacks the queen.'],
      ['g8f8', 'The king must get out of check, so the queen has to wait.'],
      ['e7c6', 'You win a queen with a knight.'],
    ],
  },
  {
    title: 'The pawn fork',
    intro:
      'A pawn attacks two squares diagonally in front of it. Because it is the cheapest piece, whatever it forks is worth more than it is.',
    fen: '6k1/pp3ppp/8/2n1r3/8/5P2/PP1P2PP/R5K1 w - - 0 1',
    moves: [
      ['d2d4', 'One quiet pawn push attacks the knight and the rook.'],
      ['e5e7', 'They save the rook, which is worth more.'],
      ['d4c5', 'You take the knight.'],
    ],
  },
  {
    title: 'The queen fork',
    intro:
      'The queen sees in every direction, so she is good at checking the king and hitting a loose piece far away. Loose means that nothing protects it.',
    fen: 'r3kb1r/pp3ppp/1q6/4p3/7n/2N5/PP3PPP/R2QKB1R w KQkq - 0 1',
    moves: [
      ['d1a4', 'Check, and along the row she also attacks the loose knight.'],
      ['b6c6', 'They block the check.'],
      ['a4h4', 'The knight had nobody to protect it.'],
    ],
  },
  {
    title: 'The fork that fails',
    intro:
      'Attacking two things is not enough. If they can take your piece, there is no fork. Check the landing square before you play it.',
    fen: 'r3k2r/pp3ppp/3b4/3N4/8/8/PP3PPP/4K2R w Kkq - 0 1',
    moves: [
      ['d5c7', 'This attacks the king and the rook. It looks winning.'],
      ['d6c7', 'But the bishop was guarding that square. You lose a knight.'],
    ],
    isMistake: true,
  },
];

/** What to ask at the board, in this order. */
export const QUESTIONS = [
  'Where is their king, and which of their pieces are loose?',
  'Is there one square that attacks two of them?',
  'Is that square safe for my piece?',
];

// Puzzles come from real games, by way of the Lichess puzzle database, which
// is in the public domain (CC0): https://database.lichess.org/#puzzles

/** Solved with the targets ringed. */
export const GUIDED: Puzzle[] = [
  {
    id: '01o70',
    fen: '8/8/q7/P7/1K6/1N6/4k3/8 b - - 0 58',
    moves: 'e2d3 b3c5 d3d4 c5a6',
  },
  {
    id: '2ZtXe',
    fen: '5r1k/4N1pp/3q4/p7/PpR3p1/1P2Q3/6P1/6K1 w - - 2 31',
    moves: 'c4g4 d6d1 g1h2 d1g4',
  },
  {
    id: '2oflX',
    fen: 'r2q1rk1/ppp3p1/4p2p/3p1N1n/3P1P2/3P3K/PPQ3P1/R1B2R2 b - - 0 21',
    moves: 'f8f5 g2g4 f5f7 g4h5',
  },
  {
    id: '2oNQR',
    fen: '3rkb1r/ppp1nppp/8/4R3/2B5/5b2/PPP2PPP/RNB3K1 w k - 0 11',
    moves: 'g2f3 d8d1 g1g2 d1c1',
  },
];

/** Solved without help, easiest first. */
export const ALONE: Puzzle[] = [
  {
    id: '0gJxJ',
    fen: '8/1k1q2p1/p4p2/1pB2Q2/1P2N3/7P/5PP1/r4BK1 b - - 0 41',
    moves: 'd7f5 e4d6 b7c6 d6f5',
  },
  {
    id: '18SQC',
    fen: '2kr2nr/Bp1q2pp/2nb1p2/3Npb2/8/3P1N2/PPP1BPPP/R2Q1RK1 b - - 0 11',
    moves: 'c6a7 d5b6 c8b8 b6d7',
  },
  {
    id: '0oZ3n',
    fen: 'rn1qkb1r/1p3ppp/p2p4/3pP3/3P4/5B2/PP3PPP/R1BQK2R w KQkq - 0 11',
    moves: 'f3d5 d8a5 c1d2 a5d5',
  },
  {
    id: '1ABgf',
    fen: '7k/2R4p/5b1B/8/8/7P/P4PP1/1r4K1 w - - 1 35',
    moves: 'g1h2 f6e5 g2g3 e5c7',
  },
  {
    id: '1CzK3',
    fen: 'r5k1/1pp3pp/5p2/p2P1q2/2Pp4/PP4QP/4R1P1/7K w - - 0 28',
    moves: 'g3c7 f5f1 h1h2 f1e2',
  },
  {
    id: '2JWJq',
    fen: '8/5pkp/Rb2p1p1/3pP3/3P1P2/6K1/2rN2PP/8 w - - 2 39',
    moves: 'd2b3 c2c3 g3f2 c3b3',
  },
  {
    id: '1maAv',
    fen: '3k4/p6p/6p1/4r1N1/P3p2P/8/3r1PP1/2R2K2 b - - 0 32',
    moves: 'd2a2 g5f7 d8e7 f7e5',
  },
  {
    id: '0t9bk',
    fen: '8/5p1p/p4kp1/5p2/1nnB4/5P1P/6P1/1B4K1 b - - 1 44',
    moves: 'f6e7 d4c5 e7f6 c5b4',
  },
  {
    id: '0BmwD',
    fen: 'r2q2k1/5ppp/1p2p3/2P5/3p4/1P2PP2/P3QP1P/2R3K1 w - - 0 27',
    moves: 'e3d4 d8g5 g1f1 g5c1',
  },
  {
    id: '34Aqx',
    fen: '5r2/8/p2k4/3n1B1R/5P2/3K3P/PP6/8 w - - 7 40',
    moves: 'd3e4 d5f6 e4d4 f6h5',
  },
  {
    id: '1qmK3',
    fen: '6r1/8/3k4/8/4PKP1/1bR2P2/8/8 b - - 8 46',
    moves: 'b3d1 c3d3 d6e6 d3d1',
  },
  {
    id: '3BBpf',
    fen: 'r5k1/r1q2pp1/2n1pn1p/2P5/p2P4/4PN1P/2QN1PP1/R3R1K1 w - - 0 22',
    moves: 'a1a2 c6b4 c2b1 b4a2',
  },
  {
    id: '0WK3Z',
    fen: '2r2k2/p4pbp/1p3np1/4B1N1/4p3/1P6/1P3PPP/5RK1 b - - 0 22',
    moves: 'c8c5 e5d6 f8g8 d6c5',
  },
  {
    id: '2VFuA',
    fen: '6rr/1p1pkp2/p3pp2/2b1n3/P3P2p/2N2P1P/1PP1BP2/R4R1K b - - 0 18',
    moves: 'g8g5 f3f4 g5g6 f4e5',
  },
  {
    id: '1Gm3s',
    fen: '6k1/1p4pp/p1p1r1r1/3p4/3PpP2/1P2P1RP/P4P1K/6R1 b - - 7 28',
    moves: 'g8f7 f4f5 e6d6 f5g6',
  },
  {
    id: '1x0xI',
    fen: '1r1q1rk1/3nbppp/4p1b1/4P3/3N4/2N4P/PP2Q1P1/R1B2RK1 w - - 1 19',
    moves: 'd4c6 d8b6 g1h2 b6c6',
  },
];
