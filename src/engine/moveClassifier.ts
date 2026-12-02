import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js';
import { isBookPosition } from '../data/openingBook';
import type { MoveClassification } from '../types/chess';
import type { EngineAnalysisResult } from './chessEngine';

const PIECE_MAT: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

const PIECE_NAME_ES: Record<PieceSymbol, string> = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
};

function computeMaterialTotal(chess: Chess, color: Color): number {
  let total = 0;
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === color) total += PIECE_MAT[p.type];
    }
  }
  return total;
}

/**
 * Checks if the moved piece (or another piece of the mover) is left undefended and attacked by a lesser/equal piece.
 */
function detectHangingPiece(afterChess: Chess, moverColor: Color): { square: Square; type: PieceSymbol } | null {
  const oppColor: Color = moverColor === 'w' ? 'b' : 'w';
  const board = afterChess.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

  let worst: { square: Square; type: PieceSymbol; value: number } | null = null;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== moverColor || p.type === 'k' || p.type === 'p') continue;
      const sq = `${files[c]}${ranks[r]}` as Square;
      const attackers = afterChess.attackers(sq, oppColor);
      if (attackers.length === 0) continue;
      const defenders = afterChess.attackers(sq, moverColor);
      if (defenders.length === 0) {
        const val = PIECE_MAT[p.type];
        if (!worst || val > worst.value) {
          worst = { square: sq, type: p.type, value: val };
        }
      }
    }
  }

  return worst ? { square: worst.square, type: worst.type } : null;
}

/**
 * Checks if the moved piece is attacking 2+ valuable enemy pieces/king simultaneously (fork / double attack).
 */
function detectDoubleAttack(afterChess: Chess, toSquare: Square, moverColor: Color): boolean {
  const oppColor: Color = moverColor === 'w' ? 'b' : 'w';
  const board = afterChess.board();
  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

  let attackedValuableTargets = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== oppColor) continue;
      if (p.type === 'p') continue;
      const sq = `${files[c]}${ranks[r]}` as Square;
      const attackers = afterChess.attackers(sq, moverColor);
      if (attackers.includes(toSquare)) {
        attackedValuableTargets++;
      }
    }
  }
  return attackedValuableTargets >= 2;
}

export interface ClassifyMoveInput {
  fenBefore: string;
  fenAfter: string;
  move: Move;
  ply: number;
  evalBefore: EngineAnalysisResult;
  evalAfter: EngineAnalysisResult;
  prevMoveWasError?: boolean;
}

export function classifyPlayedMove(input: ClassifyMoveInput): MoveClassification {
  const { fenBefore, fenAfter, move, ply, evalBefore, evalAfter, prevMoveWasError } = input;
  const mover = move.color;
  const sign = mover === 'w' ? 1 : -1;

  // Normalize scores from mover's perspective
  const bestMoverCp = evalBefore.evalCp * sign;
  const afterMoverCp = evalAfter.evalCp * sign;
  const secondMoverCp =
    evalBefore.secondBestEvalCp !== null ? evalBefore.secondBestEvalCp * sign : null;

  const bestMateMover = evalBefore.mateIn !== null ? evalBefore.mateIn * sign : null;
  const afterMateMover = evalAfter.mateIn !== null ? evalAfter.mateIn * sign : null;

  const cpLoss = Math.max(0, bestMoverCp - afterMoverCp);

  const beforeChess = new Chess(fenBefore);
  const afterChess = new Chess(fenAfter);

  const movedUci = `${move.from}${move.to}${move.promotion ?? ''}`;
  const isEngineTop = evalBefore.bestMove === movedUci;

  // 1. Check opening book (first 14 plies)
  if (ply <= 14) {
    const bookCheck = isBookPosition(fenAfter);
    if (bookCheck.isBook) {
      return {
        type: 'book',
        symbol: '📖',
        label: 'De Libro',
        explanation: bookCheck.openingName
          ? `Teoría de apertura (${bookCheck.openingName}): desarrollo sólido y control central.`
          : 'Jugada teórica de apertura que respeta los principios de desarrollo.',
        cpLoss,
      };
    }
  }

  // 2. Checkmate delivered!
  if (afterChess.isCheckmate()) {
    return {
      type: 'best',
      symbol: '⭐',
      label: 'Jaque Mate',
      explanation: `¡Remate definitivo! Das jaque mate en ${move.to} y concluyes la partida.`,
      cpLoss: 0,
    };
  }

  // 3. Missed forced mate or decisive winning advantage (>= +300 cp or mate)
  if (
    (bestMateMover !== null && bestMateMover > 0 && (afterMateMover === null || afterMateMover <= 0) && afterMoverCp < 450) ||
    (bestMoverCp >= 320 && afterMoverCp <= 80)
  ) {
    return {
      type: 'missed-win',
      symbol: '🏆',
      label: 'Victoria Desaprovechada',
      explanation:
        bestMateMover !== null && bestMateMover > 0
          ? `Dejaste escapar un mate forzado en ${bestMateMover} jugadas que tenías disponible.`
          : 'Dejaste escapar una ventaja decisiva que aseguraba la victoria.',
      cpLoss,
    };
  }

  // 4. Blunder (>= 220 cp loss or allowed forced mate)
  if (
    (afterMateMover !== null && afterMateMover < 0 && (bestMateMover === null || bestMateMover >= 0)) ||
    cpLoss >= 220
  ) {
    const hanging = detectHangingPiece(afterChess, mover);
    let explanation = 'Error grave: pierdes ventaja significativa o entregas material clave.';
    if (afterMateMover !== null && afterMateMover < 0) {
      explanation = `Error grave: esta jugada permite mate forzado en contra en ${Math.abs(afterMateMover)} jugadas.`;
    } else if (hanging) {
      explanation = `Pieza colgada: dejaste tu ${PIECE_NAME_ES[hanging.type]} en ${hanging.square} sin defensa ante el ataque rival.`;
    }
    return {
      type: 'blunder',
      symbol: '??',
      label: 'Error Grave',
      explanation,
      cpLoss,
    };
  }

  // 5. Miss (failed to punish opponent's immediate blunder/mistake when >= +150 cp was available)
  if (prevMoveWasError && cpLoss >= 120) {
    return {
      type: 'miss',
      symbol: '✖️',
      label: 'Omisión',
      explanation: `No aprovechaste el error previo del rival; existía un golpe táctico más fuerte (${evalBefore.bestMove}).`,
      cpLoss,
    };
  }

  // 6. Mistake (110..219 cp loss)
  if (cpLoss >= 110) {
    const hanging = detectHangingPiece(afterChess, mover);
    const explanation = hanging
      ? `Cuidado táctico: tu ${PIECE_NAME_ES[hanging.type]} en ${hanging.square} queda vulnerable tras esta jugada.`
      : 'Error táctico o posicional: cedes terreno importante cuando había una continuación más sólida.';
    return {
      type: 'mistake',
      symbol: '?',
      label: 'Error',
      explanation,
      cpLoss,
    };
  }

  // 7. Inaccuracy (50..109 cp loss)
  if (cpLoss >= 50) {
    return {
      type: 'inaccuracy',
      symbol: '?!',
      label: 'Imprecisión',
      explanation:
        move.piece === 'p'
          ? 'Imprecisión: este avance de peón debilita casillas clave o retrasa el desarrollo.'
          : 'Imprecisión: jugada jugable, aunque había una opción más precisa para mantener la presión.',
      cpLoss,
    };
  }

  // 8. Brilliant ("!!"): material sacrifice or leaving a higher-value piece en prise while keeping/gaining strong advantage (cpLoss <= 20)
  const matBefore = computeMaterialTotal(beforeChess, mover) - computeMaterialTotal(beforeChess, mover === 'w' ? 'b' : 'w');
  const matAfter = computeMaterialTotal(afterChess, mover) - computeMaterialTotal(afterChess, mover === 'w' ? 'b' : 'w');
  const isSacrifice = matAfter < matBefore || Boolean(detectHangingPiece(afterChess, mover));
  const isUniqueWinner =
    secondMoverCp !== null && bestMoverCp - secondMoverCp >= 130 && afterMoverCp >= 80;

  if (cpLoss <= 22 && isSacrifice && afterMoverCp >= 40 && (isEngineTop || isUniqueWinner)) {
    return {
      type: 'brilliant',
      symbol: '!!',
      label: 'Brillante',
      explanation:
        '¡Sacrificio brillante! Entregas material con cálculo exacto para desorganizar al rival o abrir líneas al rey.',
      cpLoss,
    };
  }

  // 9. Great Move ("!"): only move / sharp critical gain
  if (
    cpLoss <= 18 &&
    ((secondMoverCp !== null && bestMoverCp - secondMoverCp >= 115 && afterMoverCp >= -20) ||
      (isEngineTop && detectDoubleAttack(afterChess, move.to, mover)))
  ) {
    const isFork = detectDoubleAttack(afterChess, move.to, mover);
    return {
      type: 'great',
      symbol: '!',
      label: 'Gran Jugada',
      explanation: isFork
        ? `¡Ataque doble en ${move.to}! Amenazas dos objetivos clave simultáneamente.`
        : 'Gran jugada: encontraste la única respuesta crítica que sostiene o dispara tu ventaja.',
      cpLoss,
    };
  }

  // 10. Best ("⭐") vs Excellent ("👍")
  if (isEngineTop || cpLoss <= 12) {
    let explanation = 'Mejor jugada del motor: optimiza la coordinación y actividad de tus piezas.';
    if (move.isKingsideCastle() || move.isQueensideCastle()) {
      explanation = 'Enroque oportuno: aseguras al rey y conectas las torres en el momento justo.';
    } else if (afterChess.inCheck()) {
      explanation = 'Jaque preciso que gana tiempos valiosos y restringe al rey enemigo.';
    } else if (ply <= 16 && (move.piece === 'n' || move.piece === 'b')) {
      explanation = 'Desarrollo rápido y activo hacia casillas centrales de control.';
    }
    return {
      type: 'best',
      symbol: '⭐',
      label: 'Mejor Jugada',
      explanation,
      cpLoss,
    };
  }

  return {
    type: 'excellent',
    symbol: '👍',
    label: 'Excelente',
    explanation: 'Jugada excelente y muy sólida; mantiene intacta la armonía de tu posición.',
    cpLoss,
  };
}
