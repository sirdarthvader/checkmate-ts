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

const USERNAME = 'checkmate-ts:chess-com-name';

export function loadUsername(): string {
  try {
    return localStorage.getItem(USERNAME) ?? '';
  } catch {
    return '';
  }
}

export function saveUsername(name: string): void {
  try {
    localStorage.setItem(USERNAME, name);
  } catch {
    // Without storage the name just has to be typed again next time.
  }
}
