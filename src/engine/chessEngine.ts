import { Chess, type PieceSymbol, type Square } from 'chess.js';
import type { EvaluationResult } from '../types/chess';
import {
  buildOpeningTracker,
  evaluateMoveDisciplinePenalty,
  evaluateStaticWhite,
  normalizeFen4,
  runAlphaBetaSearch,
} from './alphaBetaEngine';

const STOCKFISH_CDN_URL =
  'https://cdn.jsdelivr.net/npm/stockfish.js@10.0.2/stockfish.js';
const ENGINE_CACHE_NAME = 'ajedrez-stockfish-cache-v1';

export interface EngineAnalysisResult {
  bestMove: string;
  evalCp: number; // White's perspective
  secondBestEvalCp: number | null; // White's perspective
  mateIn: number | null; // White's perspective (+ White mates, - Black mates)
  depth: number;
  source: 'stockfish' | 'alphabeta';
}

export interface AnalyzePositionOptions {
  depth?: number;
  movetimeMs?: number;
  skillLevel?: number;
  positionHistory?: string[];
  startFen?: string;
  movesUciHistory?: string[];
  championElo?: number;
}

interface PendingJob {
  resolve: (res: EngineAnalysisResult) => void;
  fen: string;
  turn: 'w' | 'b';
  depthTarget: number;
  skillLevel: number;
  options: AnalyzePositionOptions;
  timeoutId: number;
  pvScores: Map<number, { cp: number; mate: number | null; depth: number }>;
  bestMove: string;
}

function buildStockfishPositionCommand(
  fen: string,
  startFen?: string,
  movesUciHistory?: string[]
): string {
  if (!startFen || !movesUciHistory || movesUciHistory.length === 0) {
    return `position fen ${fen}`;
  }
  try {
    const verify = new Chess(startFen);
    for (const uci of movesUciHistory) {
      const from = uci.slice(0, 2) as Square;
      const to = uci.slice(2, 4) as Square;
      const promotion =
        uci.length >= 5 ? (uci[4] as Exclude<PieceSymbol, 'k' | 'p'>) : undefined;
      if (!verify.move({ from, to, promotion })) {
        return `position fen ${fen}`;
      }
    }
    if (normalizeFen4(verify.fen()) === normalizeFen4(fen)) {
      return `position fen ${startFen} moves ${movesUciHistory.join(' ')}`;
    }
  } catch {
    // Fallback safely to standalone FEN
  }
  return `position fen ${fen}`;
}

class ChessEngineManager {
  private worker: Worker | null = null;
  private status: 'idle' | 'initializing' | 'ready' | 'failed' = 'idle';
  private initPromise: Promise<boolean> | null = null;
  private currentJob: PendingJob | null = null;
  private queue: Promise<void> = Promise.resolve();

  public getSource(): 'stockfish' | 'alphabeta' {
    return this.status === 'ready' ? 'stockfish' : 'alphabeta';
  }

  private async loadStockfishScript(): Promise<string | null> {
    try {
      // 1. Check CacheStorage first for 100% offline reuse
      if ('caches' in window) {
        const cache = await caches.open(ENGINE_CACHE_NAME);
        const cached = await cache.match(STOCKFISH_CDN_URL);
        if (cached) {
          return await cached.text();
        }
      }

      // 2. Fetch from CORS-enabled jsDelivr CDN
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3500);
      const response = await fetch(STOCKFISH_CDN_URL, {
        mode: 'cors',
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (!response.ok) return null;
      const scriptText = await response.text();

      // Cache for subsequent offline use
      if ('caches' in window) {
        caches
          .open(ENGINE_CACHE_NAME)
          .then((cache) => {
            cache.put(
              STOCKFISH_CDN_URL,
              new Response(scriptText, {
                headers: { 'Content-Type': 'application/javascript' },
              })
            );
          })
          .catch(() => {});
      }

      return scriptText;
    } catch {
      return null;
    }
  }

  public async init(): Promise<boolean> {
    if (this.status === 'ready') return true;
    if (this.status === 'failed') return false;
    if (this.initPromise) return this.initPromise;

    this.status = 'initializing';
    this.initPromise = new Promise<boolean>(async (resolve) => {
      try {
        const script = await this.loadStockfishScript();
        if (!script) {
          this.status = 'failed';
          resolve(false);
          return;
        }

        const blob = new Blob([script], { type: 'application/javascript' });
        const blobUrl = URL.createObjectURL(blob);
        const worker = new Worker(blobUrl);
        URL.revokeObjectURL(blobUrl);

        let settled = false;
        const initTimeout = window.setTimeout(() => {
          if (!settled) {
            settled = true;
            worker.terminate();
            this.status = 'failed';
            resolve(false);
          }
        }, 3000);

        worker.onerror = () => {
          if (!settled) {
            settled = true;
            window.clearTimeout(initTimeout);
            worker.terminate();
            this.status = 'failed';
            resolve(false);
          } else if (this.currentJob) {
            this.finishCurrentJobWithFallback();
          }
        };

        worker.onmessage = (event: MessageEvent<string>) => {
          const line = typeof event.data === 'string' ? event.data : String(event.data);
          if (!settled && line.includes('uciok')) {
            settled = true;
            window.clearTimeout(initTimeout);
            this.worker = worker;
            this.status = 'ready';
            worker.postMessage('setoption name MultiPV value 2');
            worker.postMessage('setoption name Contempt value 24');
            worker.postMessage('isready');
            resolve(true);
            return;
          }
          this.handleWorkerLine(line);
        };

        worker.postMessage('uci');
      } catch {
        this.status = 'failed';
        resolve(false);
      }
    });

    return this.initPromise;
  }

  private applyAntiRepetitionGuard(
    job: PendingJob,
    rawResult: EngineAnalysisResult
  ): EngineAnalysisResult {
    const { positionHistory, movesUciHistory } = job.options;
    if (!rawResult.bestMove || (!positionHistory?.length && !movesUciHistory?.length)) {
      return rawResult;
    }

    try {
      const chessBefore = new Chess(job.fen);
      const from = rawResult.bestMove.slice(0, 2) as Square;
      const to = rawResult.bestMove.slice(2, 4) as Square;
      const promotion =
        rawResult.bestMove.length >= 5
          ? (rawResult.bestMove[4] as Exclude<PieceSymbol, 'k' | 'p'>)
          : undefined;
      const mv = chessBefore.move({ from, to, promotion });
      if (!mv) return rawResult;

      const afterFen = chessBefore.fen();
      chessBefore.undo();

      const positionCounts = new Map<string, number>();
      if (positionHistory) {
        for (const key of positionHistory) {
          const k = normalizeFen4(key);
          positionCounts.set(k, (positionCounts.get(k) ?? 0) + 1);
        }
      }

      const sign = job.turn === 'w' ? 1 : -1;
      const advantageMover = rawResult.evalCp * sign;
      const tracker = buildOpeningTracker(chessBefore, movesUciHistory);
      const penalty = evaluateMoveDisciplinePenalty(
        chessBefore,
        mv,
        afterFen,
        advantageMover,
        positionCounts,
        tracker
      );

      // Only override Stockfish when it chose an unnecessary repetition, reversal, or unprovoked double-move
      if (penalty <= -110 && advantageMover >= -130) {
        const alt = runAlphaBetaSearch(
          job.fen,
          job.skillLevel >= 18 ? 5 : 4,
          650,
          job.skillLevel,
          { positionHistory, movesUciHistory }
        );
        if (alt.bestMove && alt.bestMove !== rawResult.bestMove) {
          const altAdvantageMover = alt.evalCp * sign;
          // Accept disciplined move as long as it doesn't blunder away the position
          if (advantageMover - altAdvantageMover <= 95 || altAdvantageMover >= -50) {
            return {
              ...rawResult,
              bestMove: alt.bestMove,
              evalCp: Math.abs(rawResult.evalCp) > 0 ? rawResult.evalCp : alt.evalCp,
            };
          }
        }
      }
    } catch {
      // Keep original engine move on unexpected parsing edge case
    }
    return rawResult;
  }

  private handleWorkerLine(line: string): void {
    const job = this.currentJob;
    if (!job) return;

    if (line.startsWith('info ')) {
      const depthMatch = line.match(/\bdepth (\d+)/);
      const pvMatch = line.match(/\bmultipv (\d+)/);
      const cpMatch = line.match(/\bscore cp (-?\d+)/);
      const mateMatch = line.match(/\bscore mate (-?\d+)/);

      if (cpMatch || mateMatch) {
        const depth = depthMatch ? parseInt(depthMatch[1], 10) : job.depthTarget;
        const pvIdx = pvMatch ? parseInt(pvMatch[1], 10) : 1;
        const sign = job.turn === 'w' ? 1 : -1;

        if (mateMatch) {
          const rawMate = parseInt(mateMatch[1], 10);
          const whiteMate = rawMate * sign;
          const cp = whiteMate > 0 ? 10000 - Math.abs(rawMate) : -(10000 - Math.abs(rawMate));
          job.pvScores.set(pvIdx, { cp, mate: whiteMate, depth });
        } else if (cpMatch) {
          const rawCp = parseInt(cpMatch[1], 10);
          job.pvScores.set(pvIdx, { cp: rawCp * sign, mate: null, depth });
        }
      }
    } else if (line.startsWith('bestmove ')) {
      const parts = line.split(' ');
      const move = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
      job.bestMove = move;
      window.clearTimeout(job.timeoutId);

      const pv1 = job.pvScores.get(1);
      const pv2 = job.pvScores.get(2);

      this.currentJob = null;
      const result = this.applyAntiRepetitionGuard(job, {
        bestMove: move,
        evalCp: pv1?.cp ?? evaluateStaticWhite(new Chess(job.fen)),
        secondBestEvalCp: pv2?.cp ?? null,
        mateIn: pv1?.mate ?? null,
        depth: pv1?.depth ?? job.depthTarget,
        source: 'stockfish',
      });
      job.resolve(result);
    }
  }

  private finishCurrentJobWithFallback(): void {
    const job = this.currentJob;
    if (!job) return;
    window.clearTimeout(job.timeoutId);
    this.currentJob = null;
    const fb = runAlphaBetaSearch(
      job.fen,
      job.skillLevel >= 18 ? 5 : 4,
      650,
      job.skillLevel,
      {
        positionHistory: job.options.positionHistory,
        movesUciHistory: job.options.movesUciHistory,
      }
    );
    job.resolve({
      bestMove: fb.bestMove,
      evalCp: fb.evalCp,
      secondBestEvalCp: fb.secondBestEvalCp,
      mateIn: fb.mateIn,
      depth: fb.depth,
      source: 'alphabeta',
    });
  }

  public analyzePosition(
    fen: string,
    options: AnalyzePositionOptions = {}
  ): Promise<EngineAnalysisResult> {
    const run = async (): Promise<EngineAnalysisResult> => {
      const chess = new Chess(fen);
      if (chess.isCheckmate()) {
        const whiteMates = chess.turn() === 'b';
        return {
          bestMove: '',
          evalCp: whiteMates ? 10000 : -10000,
          secondBestEvalCp: null,
          mateIn: whiteMates ? 1 : -1,
          depth: 0,
          source: this.getSource(),
        };
      }
      if (chess.isDraw() || chess.isStalemate()) {
        return {
          bestMove: '',
          evalCp: 0,
          secondBestEvalCp: null,
          mateIn: null,
          depth: 0,
          source: this.getSource(),
        };
      }

      const ready = await this.init();
      const rawSkill = options.skillLevel ?? 20;
      // Enforce Stockfish Skill Level 20 & deep search for GM / max difficulty (2400 - 2882)
      const isGrandmasterTier =
        rawSkill >= 18 || (options.championElo !== undefined && options.championElo >= 2400 && rawSkill >= 17);
      const skillLevel = isGrandmasterTier ? 20 : rawSkill;
      const depth = isGrandmasterTier
        ? Math.max(options.depth ?? 13, 13)
        : options.depth ?? 10;
      const movetimeMs = isGrandmasterTier
        ? Math.max(options.movetimeMs ?? 1000, 950)
        : options.movetimeMs ?? 850;

      if (!ready || !this.worker) {
        const abDepth = isGrandmasterTier
          ? 5
          : Math.min(4, Math.max(2, Math.round(depth / 3)));
        const abBudget = isGrandmasterTier
          ? Math.max(950, Math.min(1250, movetimeMs))
          : Math.min(800, movetimeMs);
        const fb = runAlphaBetaSearch(fen, abDepth, abBudget, skillLevel, {
          positionHistory: options.positionHistory,
          movesUciHistory: options.movesUciHistory,
        });
        return {
          bestMove: fb.bestMove,
          evalCp: fb.evalCp,
          secondBestEvalCp: fb.secondBestEvalCp,
          mateIn: fb.mateIn,
          depth: fb.depth,
          source: 'alphabeta',
        };
      }

      return new Promise<EngineAnalysisResult>((resolve) => {
        const worker = this.worker!;
        const timeoutId = window.setTimeout(() => {
          worker.postMessage('stop');
          window.setTimeout(() => {
            if (this.currentJob) {
              this.finishCurrentJobWithFallback();
            }
          }, 150);
        }, movetimeMs + 950);

        this.currentJob = {
          resolve,
          fen,
          turn: chess.turn(),
          depthTarget: depth,
          skillLevel,
          options,
          timeoutId,
          pvScores: new Map(),
          bestMove: '',
        };

        const positionCmd = buildStockfishPositionCommand(
          fen,
          options.startFen,
          options.movesUciHistory
        );

        worker.postMessage(`setoption name Skill Level value ${skillLevel}`);
        worker.postMessage(positionCmd);
        worker.postMessage(`go depth ${depth} movetime ${movetimeMs}`);
      });
    };

    const resultPromise = this.queue.then(run, run);
    this.queue = resultPromise.then(
      () => undefined,
      () => undefined
    );
    return resultPromise;
  }
}

export const chessEngine = new ChessEngineManager();

export function engineAnalysisToEvalResult(
  analysis: Pick<EngineAnalysisResult, 'evalCp' | 'mateIn' | 'depth' | 'source'>
): EvaluationResult {
  if (analysis.mateIn !== null) {
    const whiteWinning = analysis.mateIn > 0;
    return {
      centipawns: whiteWinning ? 10000 : -10000,
      mateIn: analysis.mateIn,
      displayText: `#${Math.abs(analysis.mateIn)}`,
      whitePercent: whiteWinning ? 98 : 2,
      depth: analysis.depth,
      source: analysis.source,
    };
  }

  const pawns = analysis.evalCp / 100;
  const absPawns = Math.abs(pawns);
  const displayText =
    absPawns < 0.05
      ? '0.0'
      : `${pawns > 0 ? '+' : '-'}${absPawns >= 10 ? absPawns.toFixed(0) : absPawns.toFixed(1)}`;

  const rawWinProb = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * analysis.evalCp)) - 1);
  const whitePercent = Math.max(4, Math.min(96, rawWinProb));

  return {
    centipawns: analysis.evalCp,
    mateIn: null,
    displayText,
    whitePercent,
    depth: analysis.depth,
    source: analysis.source,
  };
}
