import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 20000,
};

const PAWN_MID_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [52, 52, 52, 55, 55, 52, 52, 52],
  [14, 14, 24, 34, 34, 24, 14, 14],
  [6, 6, 14, 28, 28, 14, 6, 6],
  [0, 0, 8, 24, 24, 8, 0, 0],
  [5, -4, -6, 2, 2, -6, -4, 5],
  [6, 12, 12, -24, -24, 12, 12, 6],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const PAWN_END_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [85, 85, 85, 85, 85, 85, 85, 85],
  [52, 52, 52, 52, 52, 52, 52, 52],
  [30, 30, 30, 30, 30, 30, 30, 30],
  [14, 14, 14, 14, 14, 14, 14, 14],
  [4, 4, 4, 4, 4, 4, 4, 4],
  [-4, -4, -4, -4, -4, -4, -4, -4],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 4, 4, 0, -20, -40],
  [-30, 4, 14, 18, 18, 14, 4, -30],
  [-30, 6, 18, 24, 24, 18, 6, -30],
  [-30, 2, 18, 24, 24, 18, 2, -30],
  [-30, 8, 14, 18, 18, 14, 8, -30],
  [-40, -20, 0, 6, 6, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 2, 0, 0, 0, 0, 2, -10],
  [-10, 0, 10, 14, 14, 10, 0, -10],
  [-10, 8, 10, 14, 14, 10, 8, -10],
  [-10, 2, 14, 14, 14, 14, 2, -10],
  [-10, 12, 10, 10, 10, 10, 12, -10],
  [-10, 8, 0, 0, 0, 0, 8, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [10, 18, 18, 18, 18, 18, 18, 10],
  [-4, 0, 0, 0, 0, 0, 0, -4],
  [-4, 0, 0, 0, 0, 0, 0, -4],
  [-4, 0, 0, 0, 0, 0, 0, -4],
  [-4, 0, 0, 0, 0, 0, 0, -4],
  [-4, 0, 0, 0, 0, 0, 0, -4],
  [0, 0, 6, 12, 12, 6, 0, 0],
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
  [20, 22, 0, 0, 0, 0, 22, 20],
  [20, 36, 14, -4, 0, 12, 36, 20],
];

const KING_END_PST = [
  [-50, -30, -20, -20, -20, -20, -30, -50],
  [-30, -15, 0, 5, 5, 0, -15, -30],
  [-20, 0, 22, 28, 28, 22, 0, -20],
  [-20, 5, 28, 36, 36, 28, 5, -20],
  [-20, 5, 28, 36, 36, 28, 5, -20],
  [-20, 0, 22, 28, 28, 22, 0, -20],
  [-30, -15, 0, 5, 5, 0, -15, -30],
  [-50, -30, -20, -20, -20, -20, -30, -50],
];

const INF = 100_000;
const MATE_SCORE = 50_000;

export function normalizeFen4(fen: string): string {
  return fen.split(' ').slice(0, 4).join(' ');
}

function getPst(
  type: PieceSymbol,
  row: number,
  col: number,
  isWhite: boolean,
  endgameWeight: number
): number {
  const r = isWhite ? row : 7 - row;
  switch (type) {
    case 'p': {
      const mid = PAWN_MID_PST[r][col];
      const end = PAWN_END_PST[r][col];
      return Math.round(mid * (1 - endgameWeight) + end * endgameWeight);
    }
    case 'n':
      return KNIGHT_PST[r][col];
    case 'b':
      return BISHOP_PST[r][col];
    case 'r':
      return ROOK_PST[r][col];
    case 'q':
      return QUEEN_PST[r][col];
    case 'k': {
      const mid = KING_MID_PST[r][col];
      const end = KING_END_PST[r][col];
      return Math.round(mid * (1 - endgameWeight) + end * endgameWeight);
    }
  }
}

/**
 * Static board evaluation from White's perspective (centipawns),
 * featuring tapered middlegame/endgame PSTs, pawn structure, open files,
 * development penalties, and king safety.
 */
export function evaluateStaticWhite(chess: Chess): number {
  const board = chess.board();
  let nonPawnMaterial = 0;
  let whiteQueens = 0;
  let blackQueens = 0;
  let whiteBishops = 0;
  let blackBishops = 0;

  const whitePawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const blackPawnsByFile = [0, 0, 0, 0, 0, 0, 0, 0];
  const whitePawnMinRow = [8, 8, 8, 8, 8, 8, 8, 8];
  const blackPawnMaxRow = [-1, -1, -1, -1, -1, -1, -1, -1];
  const rooks: { isWhite: boolean; r: number; c: number }[] = [];
  let whiteKing: { r: number; c: number } | null = null;
  let blackKing: { r: number; c: number } | null = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      if (p.type !== 'p' && p.type !== 'k') {
        nonPawnMaterial += PIECE_VALUES[p.type];
      }
      if (p.type === 'q') {
        if (p.color === 'w') whiteQueens++;
        else blackQueens++;
      } else if (p.type === 'b') {
        if (p.color === 'w') whiteBishops++;
        else blackBishops++;
      } else if (p.type === 'p') {
        if (p.color === 'w') {
          whitePawnsByFile[c]++;
          if (r < whitePawnMinRow[c]) whitePawnMinRow[c] = r;
        } else {
          blackPawnsByFile[c]++;
          if (r > blackPawnMaxRow[c]) blackPawnMaxRow[c] = r;
        }
      } else if (p.type === 'r') {
        rooks.push({ isWhite: p.color === 'w', r, c });
      } else if (p.type === 'k') {
        if (p.color === 'w') whiteKing = { r, c };
        else blackKing = { r, c };
      }
    }
  }

  // Tapered phase: 0 = full opening/middlegame (~6200 cp), 1 = endgame (<=1500 cp)
  const endgameWeight = Math.max(0, Math.min(1, (6200 - nonPawnMaterial) / 4700));
  const fullMove = chess.moveNumber();
  let score = 0;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const isWhite = p.color === 'w';
      const val = PIECE_VALUES[p.type] + getPst(p.type, r, c, isWhite, endgameWeight);
      score += isWhite ? val : -val;
    }
  }

  // Bishop pair
  if (whiteBishops >= 2) score += 32;
  if (blackBishops >= 2) score -= 32;

  // Doubled, isolated & passed pawns
  for (let c = 0; c < 8; c++) {
    if (whitePawnsByFile[c] > 1) score -= (whitePawnsByFile[c] - 1) * 14;
    if (blackPawnsByFile[c] > 1) score += (blackPawnsByFile[c] - 1) * 14;

    if (whitePawnsByFile[c] > 0) {
      const hasNeighbor =
        (c > 0 && whitePawnsByFile[c - 1] > 0) ||
        (c < 7 && whitePawnsByFile[c + 1] > 0);
      if (!hasNeighbor) score -= 14;

      const minR = whitePawnMinRow[c];
      const blockedByBlack =
        blackPawnMaxRow[c] >= 0 && blackPawnMaxRow[c] < minR;
      const leftThreat = c > 0 && blackPawnMaxRow[c - 1] >= 0 && blackPawnMaxRow[c - 1] < minR;
      const rightThreat = c < 7 && blackPawnMaxRow[c + 1] >= 0 && blackPawnMaxRow[c + 1] < minR;
      if (!blockedByBlack && !leftThreat && !rightThreat) {
        const adv = 7 - minR; // 2..6
        score += Math.round((10 + adv * adv * 2.2) * (0.65 + endgameWeight * 0.75));
      }
    }

    if (blackPawnsByFile[c] > 0) {
      const hasNeighbor =
        (c > 0 && blackPawnsByFile[c - 1] > 0) ||
        (c < 7 && blackPawnsByFile[c + 1] > 0);
      if (!hasNeighbor) score += 14;

      const maxR = blackPawnMaxRow[c];
      const blockedByWhite =
        whitePawnMinRow[c] < 8 && whitePawnMinRow[c] > maxR;
      const leftThreat = c > 0 && whitePawnMinRow[c - 1] < 8 && whitePawnMinRow[c - 1] > maxR;
      const rightThreat = c < 7 && whitePawnMinRow[c + 1] < 8 && whitePawnMinRow[c + 1] > maxR;
      if (!blockedByWhite && !leftThreat && !rightThreat) {
        const adv = maxR; // 2..6
        score -= Math.round((10 + adv * adv * 2.2) * (0.65 + endgameWeight * 0.75));
      }
    }
  }

  // Rooks on open / semi-open files & 7th rank
  for (const rk of rooks) {
    const ownPawns = rk.isWhite ? whitePawnsByFile[rk.c] : blackPawnsByFile[rk.c];
    const oppPawns = rk.isWhite ? blackPawnsByFile[rk.c] : whitePawnsByFile[rk.c];
    let bonus = 0;
    if (ownPawns === 0) {
      bonus += oppPawns === 0 ? 20 : 11;
    }
    if ((rk.isWhite && rk.r === 1) || (!rk.isWhite && rk.r === 6)) {
      bonus += 20;
    }
    score += rk.isWhite ? bonus : -bonus;
  }

  // Opening development & king safety
  if (endgameWeight < 0.55) {
    // Penalize undeveloped minor pieces on back rank
    const wUndevelopedSquares = [
      [7, 1],
      [7, 2],
      [7, 5],
      [7, 6],
    ];
    for (const [r, c] of wUndevelopedSquares) {
      const p = board[r][c];
      if (p && p.color === 'w' && (p.type === 'n' || p.type === 'b')) {
        score -= 16;
      }
    }
    const bUndevelopedSquares = [
      [0, 1],
      [0, 2],
      [0, 5],
      [0, 6],
    ];
    for (const [r, c] of bUndevelopedSquares) {
      const p = board[r][c];
      if (p && p.color === 'b' && (p.type === 'n' || p.type === 'b')) {
        score += 16;
      }
    }

    // Castling / king shield
    if (whiteKing) {
      if (whiteKing.r === 7 && (whiteKing.c === 6 || whiteKing.c === 1 || whiteKing.c === 2)) {
        score += 36;
        // Pawn shield on rank 6 (row 6)
        const shieldCols = whiteKing.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (const sc of shieldCols) {
          const sp = board[6][sc];
          if (sp && sp.color === 'w' && sp.type === 'p') score += 9;
        }
      } else if (fullMove >= 9 && blackQueens > 0 && (whiteKing.c === 4 || whiteKing.c === 3)) {
        score -= 24;
      }
    }
    if (blackKing) {
      if (blackKing.r === 0 && (blackKing.c === 6 || blackKing.c === 1 || blackKing.c === 2)) {
        score -= 36;
        const shieldCols = blackKing.c >= 5 ? [5, 6, 7] : [0, 1, 2];
        for (const sc of shieldCols) {
          const sp = board[1][sc];
          if (sp && sp.color === 'b' && sp.type === 'p') score -= 9;
        }
      } else if (fullMove >= 9 && whiteQueens > 0 && (blackKing.c === 4 || blackKing.c === 3)) {
        score += 24;
      }
    }
  }

  // Small tempo bonus
  score += chess.turn() === 'w' ? 10 : -10;
  return score;
}

export interface AlphaBetaSearchContext {
  positionHistory?: string[]; // normalized 4-field FENs from the game so far
  movesUciHistory?: string[]; // UCI moves played so far in the game
}

interface OpeningMoveTracker {
  alreadyMovedSquares: Set<Square>;
  lastOwnMove: { from: Square; to: Square; piece?: PieceSymbol } | null;
  undevelopedMinorCount: number;
  hasCastled: boolean;
}

const WHITE_MINOR_HOMES: Square[] = ['b1', 'c1', 'f1', 'g1'];
const BLACK_MINOR_HOMES: Square[] = ['b8', 'c8', 'f8', 'g8'];

/**
 * Computes which squares hold pieces that already moved earlier in the game,
 * whether the side has castled, and how many minor pieces remain undeveloped.
 */
export function buildOpeningTracker(
  chess: Chess,
  movesUciHistory?: string[]
): OpeningMoveTracker {
  const turn = chess.turn();
  const board = chess.board();
  const homeSquares = turn === 'w' ? WHITE_MINOR_HOMES : BLACK_MINOR_HOMES;
  const homeRow = turn === 'w' ? 7 : 0;
  const fileIndex: Record<string, number> = { a: 0, b: 1, c: 2, d: 3, e: 4, f: 5, g: 6, h: 7 };

  let undevelopedMinorCount = 0;
  for (const sq of homeSquares) {
    const col = fileIndex[sq[0]];
    const p = board[homeRow][col];
    if (p && p.color === turn && (p.type === 'n' || p.type === 'b')) {
      undevelopedMinorCount++;
    }
  }

  const kingCoords = (() => {
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === turn && p.type === 'k') return { r, c };
      }
    }
    return null;
  })();
  const hasCastled = Boolean(
    kingCoords &&
      kingCoords.r === homeRow &&
      (kingCoords.c === 6 || kingCoords.c === 2 || kingCoords.c === 1)
  );

  const alreadyMovedSquares = new Set<Square>();
  let lastOwnMove: { from: Square; to: Square; piece?: PieceSymbol } | null = null;

  if (movesUciHistory && movesUciHistory.length > 0) {
    // Track square occupancy forward from standard start or infer from move list
    const sim = new Chess();
    let replayValid = true;
    const movedPieceCurrentSquare = new Map<Square, number>(); // current square -> times moved

    for (const uci of movesUciHistory) {
      const from = uci.slice(0, 2) as Square;
      const to = uci.slice(2, 4) as Square;
      const promotion = uci.length >= 5 ? (uci[4] as Exclude<PieceSymbol, 'k' | 'p'>) : undefined;
      try {
        const mv = sim.move({ from, to, promotion });
        if (!mv) {
          replayValid = false;
          break;
        }
        const prevCount = movedPieceCurrentSquare.get(from) ?? 0;
        movedPieceCurrentSquare.delete(from);
        movedPieceCurrentSquare.set(to, prevCount + 1);
        if (mv.color === turn) {
          lastOwnMove = { from, to, piece: mv.piece };
        }
      } catch {
        replayValid = false;
        break;
      }
    }

    if (replayValid && normalizeFen4(sim.fen()) === normalizeFen4(chess.fen())) {
      for (const [sq, count] of movedPieceCurrentSquare.entries()) {
        if (count >= 1) alreadyMovedSquares.add(sq);
      }
    } else {
      // Custom-FEN fallback: track the last move made by `turn`
      for (let i = movesUciHistory.length - 1; i >= 0; i--) {
        const uci = movesUciHistory[i];
        const to = uci.slice(2, 4) as Square;
        const from = uci.slice(0, 2) as Square;
        const p = chess.get(to);
        if (p && p.color === turn) {
          alreadyMovedSquares.add(to);
          if (!lastOwnMove) {
            lastOwnMove = { from, to, piece: p.type };
          }
        }
      }
    }
  }

  return {
    alreadyMovedSquares,
    lastOwnMove,
    undevelopedMinorCount,
    hasCastled,
  };
}

/**
 * Evaluates domain-specific anti-repetition and opening discipline penalties
 * for a candidate root move (from the side-to-move's perspective: negative = penalty).
 */
export function evaluateMoveDisciplinePenalty(
  chessBefore: Chess,
  move: Move,
  fenAfter: string,
  staticAdvantageMoverCp: number,
  positionCounts: Map<string, number>,
  tracker: OpeningMoveTracker
): number {
  let adjustment = 0;
  const mover = chessBefore.turn();
  const oppColor: Color = mover === 'w' ? 'b' : 'w';
  const fullMove = chessBefore.moveNumber();
  const nextKey = normalizeFen4(fenAfter);
  const priorOccurrences = positionCounts.get(nextKey) ?? 0;
  const isLosingBadly = staticAdvantageMoverCp < -130;

  // 1. Position repetition penalty (avoid senseless rook/knight loops)
  if (!isLosingBadly) {
    if (priorOccurrences >= 2) {
      adjustment -= 680;
    } else if (priorOccurrences === 1) {
      adjustment -= 270;
    }
  }

  // 2. Immediate move reversal (e.g., Nf3 -> Ng1 or Ra1 -> Rb1 -> Ra1)
  if (
    tracker.lastOwnMove &&
    move.from === tracker.lastOwnMove.to &&
    move.to === tracker.lastOwnMove.from &&
    !move.captured &&
    !move.san.includes('+') &&
    !isLosingBadly
  ) {
    adjustment -= 210;
  }

  // 3. Opening discipline (first 12 full moves)
  if (fullMove <= 12) {
    const isCastle = move.isKingsideCastle() || move.isQueensideCastle();
    if (isCastle) {
      adjustment += 55;
    }

    const homeSquares = mover === 'w' ? WHITE_MINOR_HOMES : BLACK_MINOR_HOMES;
    if ((move.piece === 'n' || move.piece === 'b') && homeSquares.includes(move.from)) {
      adjustment += 30;
    }

    const needsDevelopment = tracker.undevelopedMinorCount > 0 || !tracker.hasCastled;
    if (
      needsDevelopment &&
      move.piece !== 'p' &&
      !isCastle &&
      !move.captured &&
      !move.san.includes('+')
    ) {
      const pieceUnderAttack = chessBefore.attackers(move.from, oppColor).length > 0;
      if (!pieceUnderAttack) {
        if (tracker.lastOwnMove && move.from === tracker.lastOwnMove.to) {
          // Moving the exact same piece twice in a row in the opening
          adjustment -= 160;
        } else if (tracker.alreadyMovedSquares.has(move.from)) {
          // Moving a piece a second time before finishing development/castling
          adjustment -= 115;
        }
      }
    }

    // Discourage early Queen adventures before development
    if (
      fullMove <= 8 &&
      move.piece === 'q' &&
      tracker.undevelopedMinorCount >= 2 &&
      !move.captured &&
      !move.san.includes('+')
    ) {
      adjustment -= 80;
    }
  }

  return adjustment;
}

type TTFlag = 'EXACT' | 'LOWER' | 'UPPER';

interface TTEntry {
  depth: number;
  score: number;
  flag: TTFlag;
  bestUci: string;
}

interface SearchState {
  tt: Map<string, TTEntry>;
  killers: [string, string][];
  history: Record<string, number>;
  pathCounts: Map<string, number>;
  nodes: number;
  deadline: number;
  aborted: boolean;
  rootMaximizingWhite: boolean;
}

function uciOf(m: Move): string {
  return `${m.from}${m.to}${m.promotion ?? ''}`;
}

function scoreMoveOrder(
  m: Move,
  pvUci: string | undefined,
  ply: number,
  state: SearchState
): number {
  const uci = uciOf(m);
  if (pvUci && uci === pvUci) return 1_000_000;

  let score = 0;
  if (m.captured) {
    // MVV-LVA
    score += 100_000 + 10 * PIECE_VALUES[m.captured] - PIECE_VALUES[m.piece];
  }
  if (m.promotion) {
    score += 90_000 + PIECE_VALUES[m.promotion];
  }
  const killerPair = state.killers[ply];
  if (killerPair) {
    if (killerPair[0] === uci) score += 80_000;
    else if (killerPair[1] === uci) score += 70_000;
  }
  if (m.isKingsideCastle() || m.isQueensideCastle()) {
    score += 5_000;
  }
  if (m.san.includes('+')) {
    score += 3_500;
  }
  score += state.history[`${m.color}${m.from}${m.to}`] ?? 0;
  return score;
}

function orderMoves(
  moves: Move[],
  pvUci: string | undefined,
  ply: number,
  state: SearchState
): Move[] {
  return moves.sort(
    (a, b) => scoreMoveOrder(b, pvUci, ply, state) - scoreMoveOrder(a, pvUci, ply, state)
  );
}

function quiescence(
  chess: Chess,
  alpha: number,
  beta: number,
  maximizingWhite: boolean,
  qDepth: number,
  state: SearchState
): number {
  state.nodes++;
  if ((state.nodes & 255) === 0 && Date.now() > state.deadline) {
    state.aborted = true;
    return evaluateStaticWhite(chess);
  }

  const standPat = evaluateStaticWhite(chess);
  if (qDepth <= 0) return standPat;

  if (maximizingWhite) {
    if (standPat >= beta) return beta;
    if (alpha < standPat) alpha = standPat;

    const captures = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort(
        (a, b) =>
          (b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 900) -
          (a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 900)
      );

    for (const m of captures) {
      chess.move(m);
      const score = quiescence(chess, alpha, beta, false, qDepth - 1, state);
      chess.undo();
      if (state.aborted) return alpha;
      if (score >= beta) return beta;
      if (score > alpha) alpha = score;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (beta > standPat) beta = standPat;

    const captures = chess
      .moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort(
        (a, b) =>
          (b.captured ? PIECE_VALUES[b.captured] * 10 - PIECE_VALUES[b.piece] : 900) -
          (a.captured ? PIECE_VALUES[a.captured] * 10 - PIECE_VALUES[a.piece] : 900)
      );

    for (const m of captures) {
      chess.move(m);
      const score = quiescence(chess, alpha, beta, true, qDepth - 1, state);
      chess.undo();
      if (state.aborted) return beta;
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
  state: SearchState
): number {
  state.nodes++;
  if ((state.nodes & 255) === 0 && Date.now() > state.deadline) {
    state.aborted = true;
    return evaluateStaticWhite(chess);
  }

  if (chess.isCheckmate()) {
    return maximizingWhite ? -(MATE_SCORE - ply) : MATE_SCORE - ply;
  }
  if (chess.isDraw() || chess.isStalemate()) {
    return 0;
  }

  const key = normalizeFen4(chess.fen());
  const seen = state.pathCounts.get(key) ?? 0;
  if (ply > 0 && seen >= 2) {
    // Penalize repetition inside search unless root side is worse
    return 0;
  }

  if (depth <= 0) {
    return quiescence(chess, alpha, beta, maximizingWhite, 4, state);
  }

  const ttEntry = state.tt.get(key);
  if (ttEntry && ttEntry.depth >= depth) {
    if (ttEntry.flag === 'EXACT') return ttEntry.score;
    if (ttEntry.flag === 'LOWER' && ttEntry.score > alpha) alpha = ttEntry.score;
    else if (ttEntry.flag === 'UPPER' && ttEntry.score < beta) beta = ttEntry.score;
    if (alpha >= beta) return ttEntry.score;
  }

  // Check extension (limited)
  const inCheck = chess.inCheck();
  const nextDepth = inCheck && ply < 8 ? depth : depth - 1;

  const origAlpha = alpha;
  const origBeta = beta;
  const moves = orderMoves(
    chess.moves({ verbose: true }),
    ttEntry?.bestUci,
    ply,
    state
  );

  if (moves.length === 0) {
    return 0;
  }

  state.pathCounts.set(key, seen + 1);
  let bestMoveUci = uciOf(moves[0]);
  let bestScore = maximizingWhite ? -INF : INF;

  if (maximizingWhite) {
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, nextDepth, alpha, beta, false, ply + 1, state);
      chess.undo();
      if (state.aborted) {
        state.pathCounts.set(key, seen);
        return bestScore === -INF ? evaluateStaticWhite(chess) : bestScore;
      }
      if (ev > bestScore) {
        bestScore = ev;
        bestMoveUci = uciOf(m);
      }
      if (ev > alpha) alpha = ev;
      if (beta <= alpha) {
        if (!m.captured) {
          const u = uciOf(m);
          const kp = state.killers[ply] ?? ['', ''];
          if (kp[0] !== u) state.killers[ply] = [u, kp[0]];
          const hk = `${m.color}${m.from}${m.to}`;
          state.history[hk] = (state.history[hk] ?? 0) + depth * depth * 16;
        }
        break;
      }
    }
  } else {
    for (const m of moves) {
      chess.move(m);
      const ev = alphaBeta(chess, nextDepth, alpha, beta, true, ply + 1, state);
      chess.undo();
      if (state.aborted) {
        state.pathCounts.set(key, seen);
        return bestScore === INF ? evaluateStaticWhite(chess) : bestScore;
      }
      if (ev < bestScore) {
        bestScore = ev;
        bestMoveUci = uciOf(m);
      }
      if (ev < beta) beta = ev;
      if (beta <= alpha) {
        if (!m.captured) {
          const u = uciOf(m);
          const kp = state.killers[ply] ?? ['', ''];
          if (kp[0] !== u) state.killers[ply] = [u, kp[0]];
          const hk = `${m.color}${m.from}${m.to}`;
          state.history[hk] = (state.history[hk] ?? 0) + depth * depth * 16;
        }
        break;
      }
    }
  }

  state.pathCounts.set(key, seen);

  if (state.tt.size < 45_000) {
    const flag: TTFlag =
      bestScore <= origAlpha ? 'UPPER' : bestScore >= origBeta ? 'LOWER' : 'EXACT';
    state.tt.set(key, { depth, score: bestScore, flag, bestUci: bestMoveUci });
  }

  return bestScore;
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
  skillLevel = 20,
  context?: AlphaBetaSearchContext
): AlphaBetaResult {
  const chess = new Chess(fen);
  const legalMoves = chess.moves({ verbose: true });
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
  const sign = maximizingWhite ? 1 : -1;
  const rootStaticWhite = evaluateStaticWhite(chess);
  const rootAdvantageMover = rootStaticWhite * sign;

  // Build position history counts & opening move tracker
  const positionCounts = new Map<string, number>();
  if (context?.positionHistory) {
    for (const rawKey of context.positionHistory) {
      const k = normalizeFen4(rawKey);
      positionCounts.set(k, (positionCounts.get(k) ?? 0) + 1);
    }
  }
  const tracker = buildOpeningTracker(chess, context?.movesUciHistory);

  // Depth scales up to 5-6 for GM difficulty (2400-2882) with iterative deepening
  const maxDepth =
    skillLevel >= 18
      ? Math.max(4, Math.min(6, targetDepth))
      : Math.max(2, Math.min(4, targetDepth));

  const state: SearchState = {
    tt: new Map(),
    killers: [],
    history: {},
    pathCounts: new Map(positionCounts),
    nodes: 0,
    deadline: Date.now() + timeBudgetMs,
    aborted: false,
    rootMaximizingWhite: maximizingWhite,
  };

  let completedDepth = 1;
  let lastBestScored: { uci: string; rawScore: number; disciplinedScore: number }[] = [];
  let pvUci: string | undefined;

  for (let depth = 1; depth <= maxDepth; depth++) {
    state.aborted = false;
    const orderedRoot = orderMoves([...legalMoves], pvUci, 0, state);
    const iterResults: { uci: string; rawScore: number; disciplinedScore: number }[] = [];

    for (const m of orderedRoot) {
      const uci = uciOf(m);
      chess.move(m);
      const afterFen = chess.fen();
      const rawScore = alphaBeta(
        chess,
        depth - 1,
        -INF,
        INF,
        !maximizingWhite,
        1,
        state
      );
      chess.undo();

      if (state.aborted && depth > 1) {
        break;
      }

      const penaltyMover = evaluateMoveDisciplinePenalty(
        chess,
        m,
        afterFen,
        rootAdvantageMover,
        positionCounts,
        tracker
      );
      const disciplinedScore = rawScore + penaltyMover * sign;
      iterResults.push({ uci, rawScore, disciplinedScore });
    }

    if (!state.aborted || iterResults.length === orderedRoot.length) {
      iterResults.sort((a, b) =>
        maximizingWhite
          ? b.disciplinedScore - a.disciplinedScore
          : a.disciplinedScore - b.disciplinedScore
      );
      lastBestScored = iterResults;
      pvUci = iterResults[0]?.uci;
      completedDepth = depth;
      // Stop early if forced mate is already found
      if (iterResults[0] && Math.abs(iterResults[0].rawScore) >= MATE_SCORE - 100) {
        break;
      }
    }

    if (state.aborted || Date.now() > state.deadline - 30) {
      break;
    }
  }

  // Fallback safety if iterResults never completed
  if (lastBestScored.length === 0) {
    lastBestScored = legalMoves.map((m) => ({
      uci: uciOf(m),
      rawScore: rootStaticWhite,
      disciplinedScore: rootStaticWhite,
    }));
  }

  // Optional human-like imperfection for lower skillLevel bots, still honoring discipline penalties
  let chosen = lastBestScored[0];
  if (skillLevel < 16 && lastBestScored.length > 1) {
    const maxSpread = (20 - skillLevel) * 9;
    const candidates = lastBestScored.filter((s) =>
      maximizingWhite
        ? chosen.disciplinedScore - s.disciplinedScore <= maxSpread
        : s.disciplinedScore - chosen.disciplinedScore <= maxSpread
    );
    if (candidates.length > 1 && Math.random() < 0.25) {
      chosen = candidates[Math.floor(Math.random() * Math.min(3, candidates.length))];
    }
  }

  // Report objective evalCp sorted by rawScore for eval bar accuracy
  const rawSorted = [...lastBestScored].sort((a, b) =>
    maximizingWhite ? b.rawScore - a.rawScore : a.rawScore - b.rawScore
  );
  const bestRawScore = rawSorted[0].rawScore;
  const secondScore = rawSorted[1]?.rawScore ?? null;

  let mateIn: number | null = null;
  if (Math.abs(bestRawScore) >= MATE_SCORE - 100) {
    const pliesToMate = Math.max(1, MATE_SCORE - Math.abs(bestRawScore));
    const movesToMate = Math.ceil(pliesToMate / 2);
    mateIn = bestRawScore > 0 ? movesToMate : -movesToMate;
  }

  return {
    bestMove: chosen.uci,
    evalCp: bestRawScore,
    secondBestEvalCp: secondScore,
    mateIn,
    depth: completedDepth,
  };
}
