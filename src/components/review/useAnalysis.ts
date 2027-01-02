import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, RankedMove } from '../../review/engine';
import { settledEvaluation } from '../../review/grade';
import type { ParsedGame } from '../../review/pgn';
import type { Evaluation } from '../../review/score';
import { loadEvaluations, saveEvaluations } from '../../review/storage';

/**
 * Evaluates every position of a game, in order. Entry 0 is the start position
 * and entry n is the position after move n, so the list grows as it goes.
 */
export function useAnalysis(gameId: string, game: ParsedGame) {
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [failed, setFailed] = useState(false);
  const engine = useRef<Engine | null>(null);

  useEffect(() => {
    let cancelled = false;
    const stockfish = new Engine();
    engine.current = stockfish;
    setEvaluations([]);
    setFailed(false);

    const analyse = async () => {
      const { plies, startFen } = game;
      // Reading the cache is only a shortcut, so carry on without it.
      const saved = await loadEvaluations(gameId).catch(() => undefined);
      if (cancelled) return;
      if (saved?.length === plies.length + 1) {
        setEvaluations(saved);
        return;
      }
      const results: Evaluation[] = [];
      for (let i = 0; i <= plies.length; i++) {
        const settled =
          i > 0 ? settledEvaluation(plies[i - 1], i === plies.length) : null;
        const fen = i === 0 ? startFen : plies[i - 1].fenAfter;
        results.push(settled ?? (await stockfish.evaluate(fen)));
        if (cancelled) return;
        setEvaluations([...results]);
      }
      await saveEvaluations(gameId, results).catch(() => undefined);
    };
    analyse().catch(() => !cancelled && setFailed(true));

    return () => {
      cancelled = true;
      stockfish.dispose();
    };
  }, [gameId, game]);

  const evaluate = useCallback((fen: string): Promise<Evaluation> => {
    if (!engine.current) return Promise.reject(new Error('No engine'));
    return engine.current.evaluate(fen);
  }, []);

  const rank = useCallback((fen: string): Promise<RankedMove[]> => {
    if (!engine.current) return Promise.reject(new Error('No engine'));
    return engine.current.rank(fen);
  }, []);

  return { evaluations, failed, evaluate, rank };
}
