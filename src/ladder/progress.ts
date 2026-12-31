export interface Result {
  rung: number;
  won: boolean;
}

export const WINS_NEEDED = 3;
export const WINDOW = 4;

/** Cleared by winning 3 of any 4 games in a row. Once cleared, it stays so. */
export function isCleared(results: readonly Result[], rung: number): boolean {
  const games = results.filter((result) => result.rung === rung);
  return games.some((_, end) => {
    const recent = games.slice(Math.max(0, end + 1 - WINDOW), end + 1);
    return recent.filter(({ won }) => won).length >= WINS_NEEDED;
  });
}

/** The latest games on a rung, oldest first. */
export const recentResults = (
  results: readonly Result[],
  rung: number,
): Result[] => results.filter((result) => result.rung === rung).slice(-WINDOW);
