import { Chess, type PieceSymbol } from 'chess.js';
import type { CapturedState, EvaluationResult } from '../types/chess';

const PIECE_VALUES: Record<PieceSymbol, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

const MATERIAL_POINTS: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const STARTING_COUNTS: Record<Exclude<PieceSymbol, 'k'>, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

const PIECE_ORDER: Exclude<PieceSymbol, 'k'>[] = ['q', 'r', 'b', 'n', 'p'];

// Simplified Piece-Square Tables (from White's perspective: row 0 = rank 8, row 7 = rank 1)
const PAWN_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [50, 50, 50, 50, 50, 50, 50, 50],
  [10, 10, 20, 30, 30, 20, 10, 10],
  [5, 5, 10, 25, 25, 10, 5, 5],
  [0, 0, 0, 22, 22, 0, 0, 0],
  [5, -5, -10, 0, 0, -10, -5, 5],
  [5, 10, 10, -20, -20, 10, 10, 5],
  [0, 0, 0, 0, 0, 0, 0, 0],
];

const KNIGHT_PST = [
  [-50, -40, -30, -30, -30, -30, -40, -50],
  [-40, -20, 0, 0, 0, 0, -20, -40],
  [-30, 0, 10, 15, 15, 10, 0, -30],
  [-30, 5, 15, 20, 20, 15, 5, -30],
  [-30, 0, 15, 20, 20, 15, 0, -30],
  [-30, 5, 10, 15, 15, 10, 5, -30],
  [-40, -20, 0, 5, 5, 0, -20, -40],
  [-50, -40, -30, -30, -30, -30, -40, -50],
];

const BISHOP_PST = [
  [-20, -10, -10, -10, -10, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 8, 12, 12, 8, 0, -10],
  [-10, 6, 6, 12, 12, 6, 6, -10],
  [-10, 0, 10, 12, 12, 10, 0, -10],
  [-10, 10, 10, 10, 10, 10, 10, -10],
  [-10, 6, 0, 0, 0, 0, 6, -10],
  [-20, -10, -10, -10, -10, -10, -10, -20],
];

const ROOK_PST = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [6, 12, 12, 12, 12, 12, 12, 6],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [-5, 0, 0, 0, 0, 0, 0, -5],
  [0, 0, 0, 6, 6, 0, 0, 0],
];

const QUEEN_PST = [
  [-20, -10, -10, -5, -5, -10, -10, -20],
  [-10, 0, 0, 0, 0, 0, 0, -10],
  [-10, 0, 5, 5, 5, 5, 0, -10],
  [-5, 0, 5, 5, 5, 5, 0, -5],
  [0, 0, 5, 5, 5, 5, 0, -5],
  [-10, 5, 5, 5, 5, 5, 0, -10],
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
  [20, 30, 10, 0, 0, 10, 30, 20],
];

function getPstValue(type: PieceSymbol, row: number, col: number, isWhite: boolean): number {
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
 * Evaluates a FEN position using material + positional Piece-Square Tables.
 * Structured to be replaced cleanly by a Stockfish WASM worker in a future step.
 */
export function evaluatePosition(fen: string): EvaluationResult {
  const chess = new Chess(fen);

  if (chess.isCheckmate()) {
    // Side to move is checkmated
    const whiteMates = chess.turn() === 'b';
    return {
      centipawns: whiteMates ? 10000 : -10000,
      mateIn: whiteMates ? 1 : -1,
      displayText: 'M#',
      whitePercent: whiteMates ? 100 : 0,
    };
  }

  if (chess.isDraw() || chess.isStalemate()) {
    return {
      centipawns: 0,
      mateIn: null,
      displayText: '0.0',
      whitePercent: 50,
    };
  }

  const board = chess.board();
  let scoreCp = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece) continue;
      const isWhite = piece.color === 'w';
      const val = PIECE_VALUES[piece.type] + getPstValue(piece.type, row, col, isWhite);
      scoreCp += isWhite ? val : -val;
    }
  }

  // Slight tempo bonus for the side to move
  scoreCp += chess.turn() === 'w' ? 12 : -12;

  const pawns = scoreCp / 100;
  const absPawns = Math.abs(pawns);
  const formatted =
    absPawns < 0.05
      ? '0.0'
      : `${pawns > 0 ? '+' : '-'}${absPawns >= 10 ? absPawns.toFixed(0) : absPawns.toFixed(1)}`;

  // Logistic curve converting centipawns into visual win percentage (clamped 5%..95%)
  const rawWinProb = 50 + 50 * (2 / (1 + Math.exp(-0.004 * scoreCp)) - 1);
  const whitePercent = Math.max(5, Math.min(95, rawWinProb));

  return {
    centipawns: scoreCp,
    mateIn: null,
    displayText: formatted,
    whitePercent,
  };
}

export function computeCapturedMaterial(fen: string): CapturedState {
  const chess = new Chess(fen);
  const board = chess.board();

  const onBoardWhite: Record<Exclude<PieceSymbol, 'k'>, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
  };
  const onBoardBlack: Record<Exclude<PieceSymbol, 'k'>, number> = {
    p: 0,
    n: 0,
    b: 0,
    r: 0,
    q: 0,
  };

  let whiteMaterial = 0;
  let blackMaterial = 0;

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const piece = board[row][col];
      if (!piece || piece.type === 'k') continue;
      if (piece.color === 'w') {
        onBoardWhite[piece.type]++;
        whiteMaterial += MATERIAL_POINTS[piece.type];
      } else {
        onBoardBlack[piece.type]++;
        blackMaterial += MATERIAL_POINTS[piece.type];
      }
    }
  }

  const byWhite: PieceSymbol[] = [];
  const byBlack: PieceSymbol[] = [];

  for (const type of PIECE_ORDER) {
    const missingBlack = Math.max(0, STARTING_COUNTS[type] - onBoardBlack[type]);
    for (let i = 0; i < missingBlack; i++) {
      byWhite.push(type);
    }
    const missingWhite = Math.max(0, STARTING_COUNTS[type] - onBoardWhite[type]);
    for (let i = 0; i < missingWhite; i++) {
      byBlack.push(type);
    }
  }

  return {
    byWhite,
    byBlack,
    whiteAdvantage: whiteMaterial - blackMaterial,
  };
}
