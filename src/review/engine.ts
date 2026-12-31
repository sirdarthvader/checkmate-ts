import scriptUrl from 'stockfish/src/stockfish-nnue-16-single.js?url';
import wasmUrl from 'stockfish/src/stockfish-nnue-16-single.wasm?url';
import type { Evaluation } from './score';

export const DEPTH = 16;

/** Stockfish 16 in a Web Worker. Requests are answered one at a time. */
export class Engine {
  private readonly worker: Worker;
  private queue: Promise<unknown> = Promise.resolve();
  private fail: (error: Error) => void = () => {};
  private readonly failed: Promise<never>;

  constructor() {
    // This build reads where its .wasm file is from the URL's hash.
    const wasm = encodeURIComponent(new URL(wasmUrl, location.href).href);
    this.worker = new Worker(`${scriptUrl}#${wasm}`);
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
    const answer = this.queue.then(() =>
      Promise.race([this.search(fen), this.failed]),
    );
    this.queue = answer.catch(() => {});
    return answer;
  }

  dispose(): void {
    this.worker.terminate();
    this.fail(new Error('Stockfish was closed'));
  }

  private search(fen: string): Promise<Evaluation> {
    return new Promise((resolve) => {
      let latest: Evaluation = { cp: 0, line: [] };
      this.worker.onmessage = ({ data }: MessageEvent<string>) => {
        const info = data.match(/ score (cp|mate) (-?\d+) .*? pv (.+)$/);
        // Bounds are half-finished guesses, so only exact scores count.
        if (info && !/ (upper|lower)bound /.test(data)) {
          const [, unit, value, line] = info;
          latest = { [unit]: Number(value), line: line.trim().split(' ') };
        } else if (data.startsWith('bestmove')) {
          resolve(latest);
        }
      };
      this.worker.postMessage(`position fen ${fen}`);
      this.worker.postMessage(`go depth ${DEPTH} movetime 3000`);
    });
  }
}
