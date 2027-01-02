/** Puzzles attempted, and whether each was solved first time without help. */
export type Progress = Record<string, boolean>;

const KEY = 'checkmate-ts:forks';

export function loadProgress(): Progress {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return saved && typeof saved === 'object' ? (saved as Progress) : {};
  } catch {
    return {};
  }
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // Without storage, progress only lasts until the page is closed.
  }
}
