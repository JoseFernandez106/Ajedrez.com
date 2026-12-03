import { Chess, type PieceSymbol } from 'chess.js';
import type {
  AccuracyBreakdown,
  KeyMoment,
} from '../types/analysis';
import type { MoveBadgeType, MoveHistoryEntry } from '../types/chess';
import { evaluatePosition } from '../utils/evaluation';
import { chessEngine, type EngineAnalysisResult } from './chessEngine';
import {
  centipawnsToWinPercent,
  classifyPlayedMove,
  winPctLossToMoveAccuracy,
} from './moveClassifier';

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

interface MoveSample {
  accuracy: number;
  winPctLoss: number;
  difficulty: number;
}

function aggregateSampleAccuracy(samples: MoveSample[]): number | null {
  if (samples.length === 0) return null;
  const meanAcc = samples.reduce((s, x) => s + x.accuracy, 0) / samples.length;

  // Volatility-weighted average gives slightly higher weight to sharper/critical moves
  let weightedSum = 0;
  let weightTotal = 0;
  for (const sample of samples) {
    const w = 1 + sample.difficulty * 0.45;
    weightedSum += sample.accuracy * w;
    weightTotal += w;
  }
  const weightedAcc = weightTotal > 0 ? weightedSum / weightTotal : meanAcc;
  const blended = 0.65 * meanAcc + 0.35 * weightedAcc;
  return Math.max(8, Math.min(99.9, Number(blended.toFixed(1))));
}

/**
 * Estimates a Chess.com-style Performance Elo from:
 * - Overall Win%-calibrated accuracy (0..99.9%)
 * - Average move difficulty/sharpness
 * - Opponent's base Elo (when known)
 * Always produces organic, realistic, non-round Elo figures (e.g. 1543, 1687, 2114, 2436).
 */
function estimatePerformanceElo(
  accuracy: number,
  samples: MoveSample[],
  opponentRating: number | null | undefined,
  counts: Record<MoveBadgeType, number>
): number {
  if (samples.length === 0) {
    return opponentRating ? Math.round(opponentRating) : 1487;
  }

  // Smooth nonlinear mapping from accuracy (50%..99.9%) to skill Elo (~700..2980)
  const clampedAcc = Math.max(35, Math.min(99.9, accuracy));
  const norm = Math.max(0, (clampedAcc - 45) / 55); // 0..1
  const accElo = 680 + 2320 * Math.pow(norm, 1.38);

  // Average difficulty bonus (-35 to +90)
  const avgDiff = samples.reduce((s, x) => s + x.difficulty, 0) / samples.length;
  const tacticalBonus = (counts.brilliant * 28 + counts.great * 14) / Math.max(4, samples.length) * 10;
  const difficultyAdj = (avgDiff - 0.52) * 115 + Math.min(45, tacticalBonus);

  let rawElo = accElo + difficultyAdj;

  // Blend with opponent rating when available (Chess.com style opponent calibration)
  if (opponentRating && opponentRating >= 400) {
    const oppAligned = opponentRating + (clampedAcc - 79) * 13.5 + (avgDiff - 0.5) * 60;
    rawElo = 0.68 * rawElo + 0.32 * oppAligned;
  }

  // Add subtle deterministic organic micro-variance derived from exact winPctLoss & move count
  const avgWinLoss = samples.reduce((s, x) => s + x.winPctLoss, 0) / samples.length;
  const signature = Math.round(
    (clampedAcc * 13.7 + avgWinLoss * 19.3 + samples.length * 7.1) % 19
  ); // 0..18
  let rounded = Math.round(rawElo + (signature - 9));

  // Ensure realistic organic ratings (never artificial multiples of 100 or 50)
  if (rounded % 100 === 0) {
    rounded += signature % 2 === 0 ? 13 : -14;
  } else if (rounded % 50 === 0) {
    rounded += signature % 2 === 0 ? 7 : -8;
  }

  return Math.max(420, Math.min(3120, rounded));
}

export function computeAccuracyBreakdown(
  entries: MoveHistoryEntry[],
  context?: { whiteRating?: number | null; blackRating?: number | null }
): AccuracyBreakdown {
  const wCounts = createEmptyBadgeCounts();
  const bCounts = createEmptyBadgeCounts();

  const samples = {
    w: { all: [] as MoveSample[], opening: [] as MoveSample[], middlegame: [] as MoveSample[], endgame: [] as MoveSample[] },
    b: { all: [] as MoveSample[], opening: [] as MoveSample[], middlegame: [] as MoveSample[], endgame: [] as MoveSample[] },
  };

  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const prevEval = i === 0 ? 15 : entries[i - 1].evalScore;
    const prevMate = i === 0 ? null : entries[i - 1].mateIn;
    const sign = entry.color === 'w' ? 1 : -1;

    const cls = entry.classification;
    const targetCounts = entry.color === 'w' ? wCounts : bCounts;
    if (cls) {
      targetCounts[cls.type] = (targetCounts[cls.type] ?? 0) + 1;
    }

    // Use Win%-calibrated moveAccuracy when available; otherwise derive from Win% delta
    let winPctLoss = cls?.winPctLoss;
    if (winPctLoss === undefined) {
      const wpBefore = centipawnsToWinPercent(
        prevEval * sign,
        prevMate !== null ? prevMate * sign : null
      );
      const wpAfter = centipawnsToWinPercent(
        entry.evalScore * sign,
        entry.mateIn !== null ? entry.mateIn * sign : null
      );
      winPctLoss = Math.max(0, wpBefore - wpAfter);
    }

    const moveAcc =
      cls?.moveAccuracy ??
      winPctLossToMoveAccuracy(winPctLoss, cls?.type === 'book' || cls?.type === 'best');

    // Measure position complexity / move difficulty (0..1)
    const isBalancedSharp = Math.abs(prevEval) <= 220 ? 0.35 : Math.abs(prevEval) <= 500 ? 0.15 : 0.05;
    const tacticalFactor =
      (entry.captured ? 0.2 : 0) +
      (entry.isCheck ? 0.15 : 0) +
      (cls?.type === 'brilliant' || cls?.type === 'great' ? 0.3 : 0) +
      (cls?.type === 'book' ? -0.15 : 0);
    const difficulty = Math.max(0.15, Math.min(1, 0.38 + isBalancedSharp + tacticalFactor));

    const sample: MoveSample = {
      accuracy: moveAcc,
      winPctLoss,
      difficulty,
    };

    const bucket = entry.color === 'w' ? samples.w : samples.b;
    bucket.all.push(sample);

    const totalMat = getPiecePointsForPhase(entry.fen);
    if (entry.ply <= 16 && totalMat >= 54) {
      bucket.opening.push(sample);
    } else if (totalMat <= 24 || entry.ply >= 56) {
      bucket.endgame.push(sample);
    } else {
      bucket.middlegame.push(sample);
    }
  }

  const whiteOverall = aggregateSampleAccuracy(samples.w.all) ?? 99.2;
  const blackOverall = aggregateSampleAccuracy(samples.b.all) ?? 99.2;

  return {
    whiteOverall,
    blackOverall,
    performanceElo: {
      white: estimatePerformanceElo(
        whiteOverall,
        samples.w.all,
        context?.blackRating,
        wCounts
      ),
      black: estimatePerformanceElo(
        blackOverall,
        samples.b.all,
        context?.whiteRating,
        bCounts
      ),
    },
    phases: {
      opening: {
        white: aggregateSampleAccuracy(samples.w.opening),
        black: aggregateSampleAccuracy(samples.b.opening),
      },
      middlegame: {
        white: aggregateSampleAccuracy(samples.w.middlegame),
        black: aggregateSampleAccuracy(samples.b.middlegame),
      },
      endgame: {
        white: aggregateSampleAccuracy(samples.w.endgame),
        black: aggregateSampleAccuracy(samples.b.endgame),
      },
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
    depth: 10,
    movetimeMs: 240,
    skillLevel: 20,
  });

  const bestMovesByPly = new Map<number, string>();

  for (let i = 0; i < total; i++) {
    if (signal?.cancelled) break;

    const entry = working[i];
    const fenBefore = i === 0 ? initialFen : working[i - 1].fen;

    const evalAfter = await chessEngine.analyzePosition(entry.fen, {
      depth: 10,
      movetimeMs: 240,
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
