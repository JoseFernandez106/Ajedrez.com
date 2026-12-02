import { Chess, type PieceSymbol } from 'chess.js';
import type {
  AccuracyBreakdown,
  KeyMoment,
} from '../types/analysis';
import type { MoveBadgeType, MoveHistoryEntry } from '../types/chess';
import { evaluatePosition } from '../utils/evaluation';
import { chessEngine, type EngineAnalysisResult } from './chessEngine';
import { classifyPlayedMove } from './moveClassifier';

const INITIAL_FEN = new Chess().fen();

export function createEmptyBadgeCounts(): Record<MoveBadgeType, number> {
  return {
    brilliant: 0,
    great: 0,
    best: 0,
    excellent: 0,
    book: 0,
    inaccuracy: 0,
    mistake: 0,
    miss: 0,
    'missed-win': 0,
    blunder: 0,
  };
}

function getPiecePointsForPhase(fen: string): number {
  const mat: Record<PieceSymbol, number> = { p: 0, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const c = new Chess(fen);
  let sum = 0;
  for (const row of c.board()) {
    for (const p of row) {
      if (p) sum += mat[p.type];
    }
  }
  return sum;
}

function cpLossToAccuracy(avgLoss: number): number {
  const raw = 103.1668 * Math.exp(-0.04354 * (avgLoss / 10)) - 3.1668;
  return Math.max(8, Math.min(99.8, Number(raw.toFixed(1))));
}

export function computeAccuracyBreakdown(entries: MoveHistoryEntry[]): AccuracyBreakdown {
  const wCounts = createEmptyBadgeCounts();
  const bCounts = createEmptyBadgeCounts();

  const losses = {
    w: { all: [] as number[], opening: [] as number[], middlegame: [] as number[], endgame: [] as number[] },
    b: { all: [] as number[], opening: [] as number[], middlegame: [] as number[], endgame: [] as number[] },
  };

  for (const entry of entries) {
    const cls = entry.classification;
    const targetCounts = entry.color === 'w' ? wCounts : bCounts;
    if (cls) {
      targetCounts[cls.type] = (targetCounts[cls.type] ?? 0) + 1;
    }

    const loss = Math.min(600, cls?.cpLoss ?? 15);
    const bucket = entry.color === 'w' ? losses.w : losses.b;
    bucket.all.push(loss);

    const totalMat = getPiecePointsForPhase(entry.fen);
    if (entry.ply <= 16 && totalMat >= 54) {
      bucket.opening.push(loss);
    } else if (totalMat <= 24 || entry.ply >= 56) {
      bucket.endgame.push(loss);
    } else {
      bucket.middlegame.push(loss);
    }
  }

  const avg = (arr: number[]) =>
    arr.length === 0 ? null : cpLossToAccuracy(arr.reduce((a, b) => a + b, 0) / arr.length);

  return {
    whiteOverall: avg(losses.w.all) ?? 100,
    blackOverall: avg(losses.b.all) ?? 100,
    phases: {
      opening: { white: avg(losses.w.opening), black: avg(losses.b.opening) },
      middlegame: { white: avg(losses.w.middlegame), black: avg(losses.b.middlegame) },
      endgame: { white: avg(losses.w.endgame), black: avg(losses.b.endgame) },
    },
    counts: {
      white: wCounts,
      black: bCounts,
    },
  };
}

export function extractKeyMoments(
  initialFen: string,
  entries: MoveHistoryEntry[]
): KeyMoment[] {
  const candidates: (KeyMoment & { score: number })[] = [];

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const prevFen = i === 0 ? initialFen : entries[i - 1].fen;
    const prevEval = i === 0 ? 15 : entries[i - 1].evalScore;
    const swing = Math.abs(entry.evalScore - prevEval);
    const badge = entry.classification?.type;

    let priority = swing;
    if (badge === 'blunder' || badge === 'missed-win') priority += 180;
    else if (badge === 'brilliant' || badge === 'great') priority += 160;
    else if (badge === 'mistake' || badge === 'miss') priority += 100;

    if (priority >= 120) {
      const sideLabel = entry.color === 'w' ? 'Blancas' : 'Negras';
      const promptText =
        badge === 'brilliant' || badge === 'great'
          ? `Momento brillante (${entry.moveNumber}${entry.color === 'w' ? '.' : '...'}): ¿Puedes encontrar la jugada ganadora de ${sideLabel}?`
          : `Punto crítico (${entry.moveNumber}${entry.color === 'w' ? '.' : '...'}): En la partida se jugó ${entry.san}. Encuentra una mejor continuación o la jugada clave para ${sideLabel}.`;

      candidates.push({
        ply: entry.ply,
        moveNumber: entry.moveNumber,
        color: entry.color,
        san: entry.san,
        fenBefore: prevFen,
        bestMoveUci: entry.uci,
        evalSwingCp: swing,
        promptText,
        solved: false,
        score: priority,
      });
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .sort((a, b) => a.ply - b.ply)
    .map(({ score: _s, ...rest }) => rest);
}

export function parsePgnOrFen(rawText: string): {
  initialFen: string;
  entries: MoveHistoryEntry[];
  headers: Record<string, string>;
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Pega un texto PGN o FEN válido.');
  }

  // 1. Try FEN directly
  const parts = trimmed.split(/\s+/);
  if (parts.length >= 4 && parts[0].includes('/')) {
    try {
      const c = new Chess(trimmed);
      return {
        initialFen: c.fen(),
        entries: [],
        headers: {},
      };
    } catch {
      // Not a FEN, continue to PGN
    }
  }

  // 2. Try PGN
  const loader = new Chess();
  loader.loadPgn(trimmed);
  const headers = loader.getHeaders();
  const verboseMoves = loader.history({ verbose: true });

  const startFen = headers.FEN ? new Chess(headers.FEN).fen() : INITIAL_FEN;
  const replay = new Chess(startFen);

  const entries: MoveHistoryEntry[] = verboseMoves.map((mv, idx) => {
    const res = replay.move(mv);
    const fen = replay.fen();
    const quick = evaluatePosition(fen);
    return {
      ply: idx + 1,
      moveNumber: Math.floor(idx / 2) + 1,
      color: res.color,
      san: res.san,
      uci: `${res.from}${res.to}${res.promotion ?? ''}`,
      from: res.from,
      to: res.to,
      fen,
      captured: res.captured,
      isCheck: replay.inCheck(),
      isCheckmate: replay.isCheckmate(),
      evalScore: quick.centipawns,
      mateIn: quick.mateIn,
    };
  });

  return {
    initialFen: startFen,
    entries,
    headers,
  };
}

export async function runFullGameEvaluation(
  initialFen: string,
  entries: MoveHistoryEntry[],
  onProgress: (done: number, total: number, updated: MoveHistoryEntry[]) => void,
  signal?: { cancelled: boolean }
): Promise<{ entries: MoveHistoryEntry[]; keyMoments: KeyMoment[] }> {
  if (entries.length === 0) {
    return { entries: [], keyMoments: [] };
  }

  const working = entries.map((e) => ({ ...e }));
  const total = working.length;

  let evalBefore: EngineAnalysisResult = await chessEngine.analyzePosition(initialFen, {
    depth: 9,
    movetimeMs: 220,
    skillLevel: 20,
  });

  const bestMovesByPly = new Map<number, string>();

  for (let i = 0; i < total; i++) {
    if (signal?.cancelled) break;

    const entry = working[i];
    const fenBefore = i === 0 ? initialFen : working[i - 1].fen;

    const evalAfter = await chessEngine.analyzePosition(entry.fen, {
      depth: 9,
      movetimeMs: 220,
      skillLevel: 20,
    });

    if (signal?.cancelled) break;

    const replay = new Chess(fenBefore);
    const moveObj = replay.move({
      from: entry.from,
      to: entry.to,
      promotion:
        entry.uci.length >= 5
          ? (entry.uci[4] as Exclude<PieceSymbol, 'k' | 'p'>)
          : undefined,
    });

    const prevWasError =
      i > 0 &&
      ['blunder', 'mistake', 'missed-win'].includes(
        working[i - 1]?.classification?.type ?? ''
      );

    const classification = classifyPlayedMove({
      fenBefore,
      fenAfter: entry.fen,
      move: moveObj,
      ply: entry.ply,
      evalBefore,
      evalAfter,
      prevMoveWasError: prevWasError,
    });

    bestMovesByPly.set(entry.ply, evalBefore.bestMove || entry.uci);

    working[i] = {
      ...entry,
      evalScore: evalAfter.evalCp,
      mateIn: evalAfter.mateIn,
      bestMoveBefore: evalBefore.bestMove || entry.uci,
      classification,
    };

    evalBefore = evalAfter;
    onProgress(i + 1, total, [...working]);
  }

  const keyMoments = extractKeyMoments(initialFen, working).map((km) => ({
    ...km,
    bestMoveUci: bestMovesByPly.get(km.ply) ?? km.bestMoveUci,
  }));

  return { entries: working, keyMoments };
}
