import scriptUrl from 'stockfish/src/stockfish-nnue-16-single.js?url';
import wasmUrl from 'stockfish/src/stockfish-nnue-16-single.wasm?url';
import type { Evaluation } from './score';

export const DEPTH = 16;

/** Enough to see short tactics, and quick even when every move is scored. */
const RANK_DEPTH = 8;

/** One legal move and what the engine thinks of it, for the side to move. */
export interface RankedMove {
  uci: string;
  evaluation: Evaluation;
}

/** Stockfish 16 in a Web Worker. Requests are answered one at a time. */
export class Engine {
  private readonly worker: Worker;
  private queue: Promise<unknown> = Promise.resolve();
  private fail: (error: Error) => void = () => {};
  private readonly failed: Promise<never>;

  constructor() {
    // This build reads where its .wasm file is from the URL's hash.
    const wasm = encodeURIComponent(new URL(wasmUrl, location.href).href);
    const script = encodeURIComponent(new URL(scriptUrl, location.href).href);
    this.worker = new Worker(
      `${import.meta.env.BASE_URL}stockfish-worker.js?script=${script}#${wasm}`,
    );
    this.failed = new Promise((_resolve, reject) => {
      this.fail = reject;
    });
    this.failed.catch(() => {});
    this.worker.onerror = () => this.fail(new Error('Stockfish stopped'));
    this.worker.postMessage('uci');
    this.worker.postMessage('setoption name Hash value 64');
  }

  /** The position must have at least one legal move. */
  evaluate(fen: string): Promise<Evaluation> {
    return this.enqueue(() => this.search(fen));
  }

  /** Scores every legal move, best first, with a shallower look at each. */
  rank(fen: string): Promise<RankedMove[]> {
    return this.enqueue(() => this.searchAll(fen));
  }

  dispose(): void {
    this.worker.terminate();
    this.fail(new Error('Stockfish was closed'));
  }

  private enqueue<T>(work: () => Promise<T>): Promise<T> {
    const answer = this.queue.then(() => Promise.race([work(), this.failed]));
    this.queue = answer.catch(() => {});
    return answer;
  }

  private searchAll(fen: string): Promise<RankedMove[]> {
    return new Promise((resolve) => {
      const lines = new Map<string, Evaluation>();
      this.worker.onmessage = ({ data }: MessageEvent<string>) => {
        const info = parseInfo(data);
        if (info) lines.set(info.line[0], info);
        else if (data.startsWith('bestmove')) {
          this.worker.postMessage('setoption name MultiPV value 1');
          resolve(
            [...lines]
              .map(([uci, evaluation]) => ({ uci, evaluation }))
              .sort((a, b) => value(b.evaluation) - value(a.evaluation)),
          );
        }
      };
      this.worker.postMessage('setoption name MultiPV value 250');
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${RANK_DEPTH} movetime 3000`);
    });
  }

  private search(fen: string): Promise<Evaluation> {
    return new Promise((resolve) => {
      let latest: Evaluation = { cp: 0, line: [] };
      this.worker.onmessage = ({ data }: MessageEvent<string>) => {
        const info = parseInfo(data);
        if (info) latest = info;
        else if (data.startsWith('bestmove')) resolve(latest);
      };
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${DEPTH} movetime 3000`);
    });
  }
}

/** Reads a line of engine output, or null when it holds no exact score. */
function parseInfo(data: string): Evaluation | null {
  const info = data.match(/ score (cp|mate) (-?\d+) .*? pv (.+)$/);
  // Bounds are half-finished guesses, so only exact scores count.
  if (!info || / (upper|lower)bound /.test(data)) return null;
  const [, unit, number, line] = info;
  return { [unit]: Number(number), line: line.trim().split(' ') };
}

/** For sorting only: any mate beats any score, and quicker mates come first. */
const value = ({ cp = 0, mate }: Evaluation): number =>
  mate === undefined ? cp : mate > 0 ? 1e6 - mate : -1e6 - mate;
