/**
 * Starts Stockfish without its delay after each line of output.
 *
 * This build sleeps with setTimeout after every line, and browsers stretch
 * that to several milliseconds. Scoring every legal move prints hundreds of
 * lines, so nearly all the time went on waiting. A message to ourselves takes
 * next to no time and still lets other work in.
 *
 * Opened as "stockfish-worker.js?script=<url>#<wasm url>".
 */
const realSetTimeout = self.setTimeout.bind(self);
const channel = new MessageChannel();
const waiting = [];
channel.port1.onmessage = () => waiting.shift()();

self.setTimeout = (work, delay = 0, ...rest) => {
  if (delay > 10) return realSetTimeout(work, delay, ...rest);
  waiting.push(() => work(...rest));
  channel.port2.postMessage(null);
  return 0;
};

self.importScripts(new URLSearchParams(self.location.search).get('script'));
