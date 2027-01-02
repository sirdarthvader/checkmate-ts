import type { SiteId } from './online';
import type { Evaluation } from './score';

/**
 * Finished analyses, so a game opens at once the second time. This is its own
 * database because nothing in it is precious: it can always be worked out
 * again, unlike the ladder results.
 */
const STORE = 'evaluations';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('checkmate-ts-reviews', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: 'readonly' | 'readwrite',
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const loadEvaluations = (
  gameId: string,
): Promise<Evaluation[] | undefined> =>
  run('readonly', (store) => store.get(gameId));

export const saveEvaluations = (
  gameId: string,
  evaluations: Evaluation[],
): Promise<unknown> =>
  run('readwrite', (store) => store.put(evaluations, gameId));

export const reviewedGames = async (): Promise<Set<string>> =>
  new Set((await run('readonly', (store) => store.getAllKeys())).map(String));

/** Someone whose games you have looked up. */
export interface Player {
  site: SiteId;
  name: string;
  isMe: boolean;
}

const PLAYERS = 'checkmate-ts:players';
const MY_RATING = 'checkmate-ts:my-rating';

export const isSamePlayer = (a: Player, b: Player): boolean =>
  a.site === b.site && a.name.toLowerCase() === b.name.toLowerCase();

/** Most recently looked up first. */
export function loadPlayers(): Player[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PLAYERS) ?? 'null');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

export function savePlayers(players: Player[]): void {
  write(PLAYERS, JSON.stringify(players));
}

/** Your latest known rating, so tips fit you when you study someone else. */
export function loadMyRating(): number | undefined {
  return readMyRating()?.rating;
}

/** Keeps the rating from your most recent game, whichever site it was on. */
export function saveMyRating(rating: number, playedAt: Date): void {
  const at = playedAt.getTime();
  if (at < (readMyRating()?.at ?? 0)) return;
  write(MY_RATING, JSON.stringify({ rating, at }));
}

function readMyRating(): { rating: number; at: number } | null {
  try {
    return JSON.parse(localStorage.getItem(MY_RATING) ?? 'null');
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Without storage it just has to be typed again next time.
  }
}
