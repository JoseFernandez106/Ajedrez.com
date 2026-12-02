import { Chess, type Move, type PieceSymbol } from 'chess.js';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [12, 12, 22, 32, 32, 22, 12, 12],
  [5, 5, 12, 26, 26, 12, 5, 5],
  [0, 0, 4, 22, 22, 4, 0, 0],
  [5, -4, -8, 0, 0, -8, -4, 5],
  [5, 10, 10, -22, -22, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 12, 16, 16, 12, 0, -30],
  [-30, 5, 16, 22, 22, 16, 5, -30],
  [-30, 0, 16, 22, 22, 16, 0, -30],
  [-30, 5, 12, 16, 16, 12, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 8, 12, 12, 8, 6, -10],
  [-10, 0, 12, 12, 12, 12, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [8, 14, 14, 14, 14, 14, 14, 8],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 4, 8, 8, 4, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 6, 6, 6, 6, 0, -10],
  [-5, 0, 6, 6, 6, 6, 0, -5],
  [0, 0, 6, 6, 6, 6, 0, -5],
  [-10, 6, 6, 6, 6, 6, 0, -10],
  [-10, 0, 5, 0, 0, 0, 0, -10],
  [-20, -10, -10, -5, -5, -10, -10, -20],
];

const KING_MID_PST = [
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-30, -40, -40, -50, -50, -40, -40, -30],
  [-20, -30, -30, -40, -40, -30, -30, -20],
  [-10, -20, -20, -20, -20, -20, -20, -10],
  [20, 20, 0, 0, 0, 0, 20, 20],
  [20, 32, 12, 0, 0, 12, 32, 20],
];

function getPst(type: PieceSymbol, row: number, col: number, isWhite: boolean): number {
  const r = isWhite ? row : 7 - row;
  switch (type) {
    case 'p':
      return PAWN_PST[r][col];
    case 'n':
      return KNIGHT_PST[r][col];
    case 'b':
      return BISHOP_PST[r][col];
    case 'r':
      return ROOK_PST[r][col];
    case 'q':
      return QUEEN_PST[r][col];
    case 'k':
      return KING_MID_PST[r][col];
  }
}

/**
 * Static board evaluation from White's perspective (centipawns).
 */
export function evaluateStaticWhite(chess: Chess): number {
  const board = chess.board();
  let score = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const isWhite = p.color === 'w';
      if (p.type === 'b') {
        if (isWhite) whiteBishops++;
        else blackBishops++;
      }
      const val = PIECE_VALUES[p.type] + getPst(p.type, r, c, isWhite);
      score += isWhite ? val : -val;
    }
  }

  if (whiteBishops >= 2) score += 28;
  if (blackBishops >= 2) score -= 28;

  // Small tempo bonus
  score += chess.turn() === 'w' ? 10 : -10;
  return score;
}

function scoreMoveOrder(m: Move): number {
  let score = 0;
  if (m.captured) {
    score += 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
  }
  if (m.promotion) {
    score += PIECE_VALUES[m.promotion];
  }
  if (m.san.includes('+')) {
    score += 45;
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    score += 65;
  }
  return score;
}

function orderMoves(moves: Move[]): Move[] {
  return moves.sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
}

const INF = 100_000;
const MATE_SCORE = 50_000;

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  qDepth: number
): number {
  const standPat = evaluateStaticWhite(chess);
  if (qDepth <= 0) return standPat;

  if (maximizingWhite) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const m of captures) {
      chess.move(m);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1);
      chess.undo();
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const captures = orderMoves(
      chess.moves({ verbose: true }).filter((m) => m.captured || m.promotion)
    );
    for (const m of captures) {
      chess.move(m);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1);
      chess.undo();
      if (score <= alpha) return alpha;
      if (score < beta) beta = score;
    }
    return beta;
  }
}

function alphaBeta(
  chess: Chess,
  depth: number,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  ply: number,
  deadline: number
): number {
  if (Date.now() > deadline) {
    return evaluateStaticWhite(chess);
  }

  if (chess.isCheckmate()) {
    return maximizingWhite ? -(MATE_SCORE - ply) : MATE_SCORE - ply;
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return 0;
  }
  if (depth <= 0) {
    return quiescence(chess, alpha, beta, maximizingWhite, 3);
  }

  const moves = orderMoves(chess.moves({ verbose: true }));

  if (maximizingWhite) {
    let maxEval = -INF;
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, depth - 1, alpha, beta, false, ply + 1, deadline);
      chess.undo();
      if (ev > maxEval) maxEval = ev;
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = INF;
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, depth - 1, alpha, beta, true, ply + 1, deadline);
      chess.undo();
      if (ev < minEval) minEval = ev;
      if (ev < beta) beta = ev;
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

export interface AlphaBetaResult {
  bestMove: string;
  evalCp: number; // White perspective
  secondBestEvalCp: number | null; // White perspective
  mateIn: number | null;
  depth: number;
}

export function runAlphaBetaSearch(
  fen: string,
  targetDepth = 3,
  timeBudgetMs = 850,
  skillLevel = 20
): AlphaBetaResult {
  const chess = new Chess(fen);
  const legalMoves = orderMoves(chess.moves({ verbose: true }));
  if (legalMoves.length === 0) {
    const evalCp = chess.isCheckmate()
      ? chess.turn() === 'w'
        ? -MATE_SCORE
        : MATE_SCORE
      : 0;
    return {
      bestMove: '',
      evalCp,
      secondBestEvalCp: null,
      mateIn: chess.isCheckmate() ? (chess.turn() === 'w' ? -1 : 1) : null,
      depth: 0,
    };
  }

  const maximizingWhite = chess.turn() === 'w';
  const deadline = Date.now() + timeBudgetMs;

  // Cap alpha-beta depth to keep UI crisp on mobile JS threads
  const effectiveDepth = Math.max(2, Math.min(4, targetDepth));

  const scored: { uci: string; score: number }[] = [];

  for (const m of legalMoves) {
    chess.move(m);
    const sc = alphaBeta(
      chess,
      effectiveDepth - 1,
      -INF,
      INF,
      !maximizingWhite,
      1,
      deadline
    );
    chess.undo();
    scored.push({
      uci: `${m.from}${m.to}${m.promotion ?? ''}`,
      score: sc,
    });
    if (Date.now() > deadline && scored.length >= 3) break;
  }

  scored.sort((a, b) => (maximizingWhite ? b.score - a.score : a.score - b.score));

  // Optional human-like imperfection for lower skillLevel bots
  let chosen = scored[0];
  if (skillLevel < 16 && scored.length > 1) {
    const maxSpread = (20 - skillLevel) * 9; // e.g. skill 10 -> up to 90 cp tolerance
    const candidates = scored.filter((s) =>
      maximizingWhite ? chosen.score - s.score <= maxSpread : s.score - chosen.score <= maxSpread
    );
    if (candidates.length > 1 && Math.random() < 0.28) {
      chosen = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
    }
  }

  const bestScore = scored[0].score;
  const secondScore = scored[1]?.score ?? null;

  let mateIn: number | null = null;
  if (Math.abs(bestScore) >= MATE_SCORE - 100) {
    const pliesToMate = Math.max(1, MATE_SCORE - Math.abs(bestScore));
    const movesToMate = Math.ceil(pliesToMate / 2);
    mateIn = bestScore > 0 ? movesToMate : -movesToMate;
  }

  return {
    bestMove: chosen.uci,
    evalCp: bestScore,
    secondBestEvalCp: secondScore,
    mateIn,
    depth: effectiveDepth,
  };
}
