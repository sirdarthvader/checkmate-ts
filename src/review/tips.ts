import {
  BISHOP,
  Color,
  EMPTY,
  KING,
  KNIGHT,
  PAWN,
  ROOK,
  WHITE,
  colorOf,
  opposite,
  typeOf,
} from '../rules/pieces';
import {
  CASTLE_BLACK_KING,
  CASTLE_BLACK_QUEEN,
  CASTLE_WHITE_KING,
  CASTLE_WHITE_QUEEN,
  Position,
} from '../rules/position';
import { fileOf, rankOf, squareName } from '../rules/squares';
import { attacksFrom, looseTargets, nameAt, piecesOf, worth } from './facts';

export type Phase = 'opening' | 'middlegame' | 'endgame';

export const PHASES: Record<Phase, string> = {
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
};

/** Both sides' pieces without pawns and kings. A full set is 62. */
const ENDGAME_MATERIAL = 26;

export function phaseOf(position: Position): Phase {
  const pieces = [WHITE, opposite(WHITE)]
    .flatMap((color) => piecesOf(position, color as Color))
    .filter((s) => ![KING, PAWN].includes(typeOf(position.board[s])));
  const material = pieces.reduce((sum, s) => sum + worth(position.board[s]), 0);
  if (material <= ENDGAME_MATERIAL) return 'endgame';
  const atHome =
    minorsAtHome(position, WHITE).length +
    minorsAtHome(position, opposite(WHITE)).length;
  const isOpening =
    position.fullmove <= 10 || (position.fullmove <= 14 && atHome >= 3);
  return isOpening ? 'opening' : 'middlegame';
}

const homeRank = (color: Color) => (color === WHITE ? 0 : 7);

const minorsAtHome = (position: Position, color: Color): number[] =>
  piecesOf(position, color).filter(
    (s) =>
      [KNIGHT, BISHOP].includes(typeOf(position.board[s])) &&
      rankOf(s) === homeRank(color),
  );

interface Level {
  /** Applies to ratings below this. */
  below: number;
  name: string;
  /** The one thing that wins most games at this level. */
  focus: string;
  tips: Record<Phase, string[]>;
}

export const LEVELS: Level[] = [
  {
    below: 600,
    name: 'under 600',
    focus:
      'Games at your level are decided by pieces left where they can be taken. Look at their last move before you think about yours.',
    tips: {
      opening: [
        'After each of their moves, ask: what does that piece attack now?',
        'Bring out your knights and bishops, then castle. Try not to move a piece twice unless it is attacked.',
        'Leave the queen at home for the first few moves. She gets chased.',
      ],
      middlegame: [
        'Before you let go of a piece, check whether they can take it on its new square.',
        'Look for pieces of theirs that nothing protects. Taking one often wins the game.',
        'No idea what to do? Find the piece that is doing the least and give it a better square.',
      ],
      endgame: [
        'When you are ahead, swap pieces, not pawns. Then push a pawn to make a queen.',
        'Bring your king out. With few pieces left, it is a strong one.',
        'Far ahead? Before each quiet move, check their king still has a move, or it is a draw by stalemate.',
      ],
    },
  },
  {
    below: 1000,
    name: '600 to 1000',
    focus:
      'You hang fewer pieces now, so games turn on short tactics. Before every move, look at checks, then captures, then threats, for both sides.',
    tips: {
      opening: [
        'Know the plan of your opening, not only its moves. Ask which pawn push it is preparing.',
        'Fight for the centre. If they hit your centre pawn, decide at once: protect, push or swap.',
        'Connect your rooks: castle, and move the queen off the back row.',
      ],
      middlegame: [
        'Look for forks, pins and two pieces on one line. Loose pieces are what make them work.',
        'Put rooks on files with no pawns in the way.',
        'Before a swap, ask who is happier afterwards. When you are ahead, it is usually you.',
      ],
      endgame: [
        'A pawn with no enemy pawn in its way should run, with your king beside it.',
        'Put your rook behind passed pawns, yours or theirs.',
        'Learn king and pawn against king. Many endgames come down to it.',
      ],
    },
  },
  {
    below: Infinity,
    name: '1000 and up',
    focus:
      'Simple tactics get seen by both sides now. Win by having a plan: find a weakness, and put your pieces on it.',
    tips: {
      opening: [
        'Learn the typical middlegame of your opening, and where each piece belongs in it.',
        'If they leave the moves you know, ask what their move gave up.',
        'Don’t grab a pawn if it costs you two moves of development.',
      ],
      middlegame: [
        'Find a pawn of theirs that no other pawn can protect, and attack it with several pieces.',
        'Ask which of your pieces is worst, and improve that one.',
        'Work out forcing lines to the end, until no checks or captures are left.',
      ],
      endgame: [
        'Create a passed pawn on the side where you have more pawns.',
        'Keep your rook active, even if it costs a pawn.',
        'Don’t rush. Improve everything first when they can do nothing.',
      ],
    },
  },
];

/** Without a rating, start from the basics. */
export const levelFor = (rating = 0): Level =>
  LEVELS.find(({ below }) => rating < below) ?? LEVELS[0];

const MAX_FACTS = 3;

/** Things to notice on this very board, most urgent first. */
export function noticeOn(position: Position, you: Color): string[] {
  const enemy = opposite(you);
  const phase = phaseOf(position);
  const facts: string[] = [];
  const names = (squares: number[]) =>
    joined(squares.map((square) => nameAt(position, square)));

  const yours = looseTargets(position, enemy);
  if (yours.length) {
    facts.push(
      `Your ${names(yours)} ${yours.length > 1 ? 'are' : 'is'} under attack. Sort that out first.`,
    );
  }
  const theirs = looseTargets(position, you);
  if (theirs.length) {
    facts.push(
      `Their ${names(theirs)} may be there to take. Check what happens after you do.`,
    );
  }

  if (phase === 'opening') {
    const home = minorsAtHome(position, you);
    if (home.length) {
      facts.push(
        `Your ${names(home)} ${home.length > 1 ? 'are' : 'is'} still at home.`,
      );
    }
    const rights =
      you === WHITE
        ? CASTLE_WHITE_KING | CASTLE_WHITE_QUEEN
        : CASTLE_BLACK_KING | CASTLE_BLACK_QUEEN;
    if (position.castling & rights) {
      facts.push('Your king is still in the middle. Plan to castle soon.');
    }
  }
  if (phase === 'middlegame') {
    const idle = idleRook(position, you);
    if (idle) facts.push(idle);
    const worst = leastActive(position, you);
    if (worst !== undefined) {
      facts.push(
        `Your ${nameAt(position, worst)} has almost nowhere to go. Could it have a better square?`,
      );
    }
  }
  if (phase === 'endgame') {
    const passed = passedPawns(position, you);
    if (passed.length) {
      facts.push(
        `No enemy pawn can stop your ${names(passed)}. Help it to the other end.`,
      );
    }
    const danger = passedPawns(position, enemy);
    if (danger.length) {
      facts.push(
        `No pawn of yours can stop their ${names(danger)}. Keep a piece ready for it.`,
      );
    }
    const king = position.kingSquare(you);
    if ([0, 7].includes(rankOf(king)) || [0, 7].includes(fileOf(king))) {
      facts.push(
        `Your king on ${squareName(king)} is on the edge. Walk it towards the centre when it is safe.`,
      );
    }
  }
  return facts.slice(0, MAX_FACTS);
}

const joined = (names: string[]): string =>
  names.length > 1
    ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
    : names[0];

const pawnsOn = (position: Position, file: number, color?: Color): number[] =>
  Array.from({ length: 8 }, (_, rank) => rank * 16 + file).filter((square) => {
    const piece = position.board[square];
    return (
      typeOf(piece) === PAWN &&
      (color === undefined || colorOf(piece) === color)
    );
  });

function idleRook(position: Position, you: Color): string | undefined {
  const rooks = piecesOf(position, you).filter(
    (s) => typeOf(position.board[s]) === ROOK,
  );
  const open = [0, 1, 2, 3, 4, 5, 6, 7].filter(
    (file) => pawnsOn(position, file).length === 0,
  );
  if (!open.length || !rooks.length) return;
  if (rooks.some((rook) => open.includes(fileOf(rook)))) return;
  return `The ${'abcdefgh'[open[0]]}-file has no pawns on it. A rook would be strong there.`;
}

/** A knight, bishop or rook with at most two squares to go to. */
function leastActive(position: Position, you: Color): number | undefined {
  const reach = (square: number) =>
    attacksFrom(position, square).filter((to) => {
      const piece = position.board[to];
      return piece === EMPTY || colorOf(piece) !== you;
    }).length;
  const [worst] = piecesOf(position, you)
    .filter((s) => [KNIGHT, BISHOP, ROOK].includes(typeOf(position.board[s])))
    .map((square) => ({ square, squares: reach(square) }))
    .sort((a, b) => a.squares - b.squares);
  return worst && worst.squares <= 2 ? worst.square : undefined;
}

function passedPawns(position: Position, color: Color): number[] {
  const ahead = (from: number, to: number) =>
    color === WHITE ? rankOf(to) > rankOf(from) : rankOf(to) < rankOf(from);
  return piecesOf(position, color).filter((square) => {
    if (typeOf(position.board[square]) !== PAWN) return false;
    const file = fileOf(square);
    return [file - 1, file, file + 1]
      .filter((f) => f >= 0 && f <= 7)
      .every((f) =>
        pawnsOn(position, f, opposite(color)).every((p) => !ahead(square, p)),
      );
  });
}
