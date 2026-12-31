# CheckmateTS

Learn chess backwards. Most courses go from openings to a full game, and people
get lost in the middle. Here you start near the end, so every session finishes
a game. The opponent is a chess engine written from scratch in this repo.

## What it does

- **Review a game.** Type your Chess.com username, pick a game, and watch it
  replay move by move. Stockfish checks every move on your own computer. The
  replay stops at your mistakes, shows what they allowed, asks the question that
  finds the better move, and lets you try it on the board. No export needed:
  games come from Chess.com's public API. Bot games aren't in it, so paste their
  PGN.
- **Openings.** Ten for White and ten for Black, with the idea behind each move
  and a mode to practise from memory.
- **Endgame ladder.** Practise finishing won games.

Finished analyses and your username are saved in this browser only.

## Run it

```bash
npm install
npm run dev
```

`npm test`, `npm run lint` and `npm run build` check it.

## How it fits together

| Folder           | Job                                                         |
| ---------------- | ----------------------------------------------------------- |
| `src/rules`      | Board, legal moves, draws, FEN and move notation            |
| `src/engine`     | Evaluation and alpha-beta search, run in a Web Worker       |
| `src/ladder`     | The rungs, when one is cleared, and saved progress          |
| `src/review`     | Reading PGNs, grading moves, and writing the lessons        |
| `src/openings`   | The openings and their explanations                         |
| `src/components` | React UI                                                    |

`rules` and `engine` use no chess library. `chess.js` appears only in the tests,
as a second opinion on which moves are legal. The ladder opponent is the engine
in `src/engine`. Game review uses Stockfish 16 (GPLv3), which is far stronger.

## Roadmap

- [x] Rules, matching the published perft counts
- [x] Basic engine and rung 1: checkmate a lone king
- [x] Game review with lessons, and the openings
- [ ] Use it for a week, and fix the format before adding anything
- [ ] Coach: quiescence search, blunder gate, rungs 2 to 4
- [ ] Full game: transposition tables, iterative deepening, planned mistakes,
      rungs 5 and 6
- [ ] Share it with three friends
