# Hanging Queen

Learn chess backwards. Most courses go from openings to a full game, and people
get lost in the middle. Here you start near the end, so every session finishes
a game. The opponent is a chess engine written from scratch in this repo.

## What it does

- **Review a game.** Type a Chess.com or Lichess username, yours or
  a friend's, pick a game, and watch it
  replay move by move. Stockfish checks every move on your own computer. The
  replay stops just before up to three turning points and asks what you would
  play, with hints that start from what the other side threatens. No export
  needed: games come from both sites' public APIs. Chess.com leaves out bot
  games, so paste their PGN.
- **Send someone their games.** The address always names the player on screen, as
  in `?site=lichess&user=someone`. `site` is `chesscom` or `lichess`.
- **Play the other version.** From a better move you can carry on the game
  yourself. The computer answers at your opponent's rating, warns you before a
  mistake sticks, and a second line on the graph compares it with the real game.
- **Tips for each part of the game.** Opening, middlegame and endgame advice
  for your rating, plus what to notice on the board in front of you.
- **Lessons.** The first is on forks: watch it, try it with help, then solve 16
  puzzles alone. It is a trial of the format for a full, step-by-step course.
- **Openings.** Ten for White and ten for Black, with the idea behind each move
  and a mode to practise from memory.
- **Endgame ladder.** Practise finishing won games.

Lesson progress, finished analyses and your username are saved in this browser only.

## Run it

```bash
npm install
npm run dev
```

`npm test`, `npm run lint` and `npm run build` check it.

## Put it online

The app is plain files with no server. In Cloudflare, create a Worker from this
GitHub repo with `npm run build` as the build command and `npx wrangler deploy`
as the deploy command. Each push to `main` then updates the site. Its name and
folder are in `wrangler.jsonc`.

## How it fits together

| Folder           | Job                                                   |
| ---------------- | ----------------------------------------------------- |
| `src/rules`      | Board, legal moves, draws, FEN and move notation      |
| `src/engine`     | Evaluation and alpha-beta search, run in a Web Worker |
| `src/ladder`     | The rungs, when one is cleared, and saved progress    |
| `src/review`     | Reading PGNs, grading moves, and writing the lessons  |
| `src/lessons`    | Lesson content, puzzles, and feedback on your answers |
| `src/openings`   | The openings and their explanations                   |
| `src/components` | React UI                                              |

`rules` and `engine` use no chess library. `chess.js` appears only in the tests,
as a second opinion on which moves are legal. The ladder opponent is the engine
in `src/engine`. Game review uses Stockfish 16 (GPLv3), which is far stronger.

The rated opponent (`src/review/opponent.ts`) uses Stockfish to score every legal
move, then picks one the way a person of that rating might. How tempting each
kind of move is was fitted to 620 public Chess.com rapid games. Its mistakes
match real players' closely on average, but its exact rating is an estimate.
Lichess ratings are first converted to Chess.com's scale (`src/review/lichess.ts`),
using 675 games from the [Lichess database](https://database.lichess.org) (CC0).

The lesson puzzles are from the [Lichess puzzle database](https://database.lichess.org/#puzzles),
which is in the public domain (CC0).

## Licence

GPLv3, the same as Stockfish, which the app includes. See `LICENSE`.

## Roadmap

- [x] Rules, matching the published perft counts
- [x] Basic engine and rung 1: checkmate a lone king
- [x] Game review with lessons, and the openings
- [ ] Use it for a week, and fix the format before adding anything
- [ ] Coach: quiescence search, blunder gate, rungs 2 to 4
- [ ] Full game: transposition tables, iterative deepening, planned mistakes,
      rungs 5 and 6
- [ ] Share it with three friends
