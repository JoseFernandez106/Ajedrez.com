import { Chess } from 'chess.js';
import type { EvaluationResult } from '../types/chess';
import { runAlphaBetaSearch } from './alphaBetaEngine';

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

interface PendingJob {
  resolve: (res: EngineAnalysisResult) => void;
  fen: string;
  turn: 'w' | 'b';
  depthTarget: number;
  timeoutId: number;
  pvScores: Map<number, { cp: number; mate: number | null; depth: number }>;
  bestMove: string;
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
      job.resolve({
        bestMove: move,
        evalCp: pv1?.cp ?? 0,
        secondBestEvalCp: pv2?.cp ?? null,
        mateIn: pv1?.mate ?? null,
        depth: pv1?.depth ?? job.depthTarget,
        source: 'stockfish',
      });
    }
  }

  private finishCurrentJobWithFallback(): void {
    const job = this.currentJob;
    if (!job) return;
    window.clearTimeout(job.timeoutId);
    this.currentJob = null;
    const fb = runAlphaBetaSearch(job.fen, 3, 500, 20);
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
    options: { depth?: number; movetimeMs?: number; skillLevel?: number } = {}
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
      const depth = options.depth ?? 10;
      const movetimeMs = options.movetimeMs ?? 850;
      const skillLevel = options.skillLevel ?? 20;

      if (!ready || !this.worker) {
        const fb = runAlphaBetaSearch(
          fen,
          Math.min(4, Math.max(2, Math.round(depth / 3))),
          Math.min(800, movetimeMs),
          skillLevel
        );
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
        }, movetimeMs + 900);

        this.currentJob = {
          resolve,
          fen,
          turn: chess.turn(),
          depthTarget: depth,
          timeoutId,
          pvScores: new Map(),
          bestMove: '',
        };

        worker.postMessage(`setoption name Skill Level value ${skillLevel}`);
        worker.postMessage(`position fen ${fen}`);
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

  const rawWinProb = 50 + 50 * (2 / (1 + Math.exp(-0.004 * analysis.evalCp)) - 1);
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
