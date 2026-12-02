import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { chessEngine } from './chessEngine';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

const PIECE_ES: Record<PieceSymbol, string> = {
  p: 'peón',
  n: 'caballo',
  b: 'alfil',
  r: 'torre',
  q: 'dama',
  k: 'rey',
};

const PIECE_VAL: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 99,
};

function findPins(chess: Chess, defenderColor: Color): string[] {
  const board = chess.board();
  const attackerColor: Color = defenderColor === 'w' ? 'b' : 'w';

  let kingR = -1;
  let kingC = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && p.color === defenderColor && p.type === 'k') {
        kingR = r;
        kingC = c;
      }
    }
  }
  if (kingR < 0) return [];

  const pins: string[] = [];
  const dirs: [number, number, ('b' | 'r' | 'q')[]][] = [
    [-1, 0, ['r', 'q']],
    [1, 0, ['r', 'q']],
    [0, -1, ['r', 'q']],
    [0, 1, ['r', 'q']],
    [-1, -1, ['b', 'q']],
    [-1, 1, ['b', 'q']],
    [1, -1, ['b', 'q']],
    [1, 1, ['b', 'q']],
  ];

  for (const [dr, df, sliders] of dirs) {
    let blocker: { r: number; c: number; type: PieceSymbol } | null = null;
    for (let step = 1; step < 8; step++) {
      const rr = kingR + dr * step;
      const cc = kingC + df * step;
      if (rr < 0 || rr > 7 || cc < 0 || cc > 7) break;
      const p = board[rr][cc];
      if (!p) continue;
      if (p.color === defenderColor) {
        if (blocker) break; // Two friendly pieces -> not a single pin
        blocker = { r: rr, c: cc, type: p.type };
      } else {
        if (blocker && sliders.includes(p.type as 'b' | 'r' | 'q')) {
          const sq = `${FILES[blocker.c]}${RANKS[blocker.r]}`;
          const pinnerSq = `${FILES[cc]}${RANKS[rr]}`;
          pins.push(
            `clavada sobre el ${PIECE_ES[blocker.type]} en ${sq} por la pieza en ${pinnerSq}`
          );
        }
        break;
      }
    }
  }

  return pins;
}

function findHangingPieces(chess: Chess, targetColor: Color): string[] {
  const opp: Color = targetColor === 'w' ? 'b' : 'w';
  const board = chess.board();
  const res: string[] = [];

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== targetColor || p.type === 'k') continue;
      const sq = `${FILES[c]}${RANKS[r]}` as Square;
      const attackers = chess.attackers(sq, opp);
      if (attackers.length === 0) continue;
      const defenders = chess.attackers(sq, targetColor);
      if (defenders.length === 0 && PIECE_VAL[p.type] >= 3) {
        res.push(`${PIECE_ES[p.type]} en ${sq} sin defensa`);
      }
    }
  }
  return res;
}

function findDoubleAttacksOnBoard(chess: Chess, moverColor: Color): string[] {
  const opp: Color = moverColor === 'w' ? 'b' : 'w';
  const board = chess.board();
  const forkSources = new Map<Square, string[]>();

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || p.color !== opp || p.type === 'p') continue;
      const sq = `${FILES[c]}${RANKS[r]}` as Square;
      const attackers = chess.attackers(sq, moverColor);
      for (const attSq of attackers) {
        const list = forkSources.get(attSq) ?? [];
        list.push(`${PIECE_ES[p.type]} en ${sq}`);
        forkSources.set(attSq, list);
      }
    }
  }

  const out: string[] = [];
  for (const [attSq, targets] of forkSources.entries()) {
    if (targets.length >= 2) {
      out.push(`ataque doble desde ${attSq} hacia ${targets.slice(0, 2).join(' y ')}`);
    }
  }
  return out;
}

export async function generateOfflineCoachReply(
  fen: string,
  question: string,
  evalText: string
): Promise<string> {
  const chess = new Chess(fen);
  const turn = chess.turn();
  const side = turn === 'w' ? 'Blancas' : 'Negras';
  const oppSide = turn === 'w' ? 'Negras' : 'Blancas';

  if (chess.isCheckmate()) {
    return `La partida ha finalizado por jaque mate a favor de ${oppSide}. No quedan jugadas legales.`;
  }

  const analysis = await chessEngine.analyzePosition(fen, {
    depth: 9,
    movetimeMs: 420,
    skillLevel: 20,
  });

  let bestSan = analysis.bestMove;
  if (analysis.bestMove.length >= 4) {
    try {
      const clone = new Chess(fen);
      const mv = clone.move({
        from: analysis.bestMove.slice(0, 2) as Square,
        to: analysis.bestMove.slice(2, 4) as Square,
        promotion:
          analysis.bestMove.length >= 5
            ? (analysis.bestMove[4] as Exclude<PieceSymbol, 'k' | 'p'>)
            : undefined,
      });
      if (mv) bestSan = mv.san;
    } catch {
      // keep UCI
    }
  }

  const pinsWhite = findPins(chess, 'w');
  const pinsBlack = findPins(chess, 'b');
  const hangingTurn = findHangingPieces(chess, turn);
  const hangingOpp = findHangingPieces(chess, turn === 'w' ? 'b' : 'w');
  const forks = findDoubleAttacksOnBoard(chess, turn);

  const observations: string[] = [];

  if (analysis.mateIn !== null) {
    const mateWinner = analysis.mateIn > 0 ? 'Blancas' : 'Negras';
    observations.push(
      `Existe una red de mate forzado en ${Math.abs(analysis.mateIn)} jugadas para ${mateWinner}.`
    );
  } else {
    observations.push(
      `Evaluación actual ${evalText} con turno para ${side}.`
    );
  }

  if (hangingOpp.length > 0) {
    observations.push(`Pieza vulnerable rival: ${hangingOpp[0]}.`);
  }
  if (hangingTurn.length > 0) {
    observations.push(`Alerta defensiva: tienes ${hangingTurn[0]}.`);
  }
  if (pinsWhite.length > 0 || pinsBlack.length > 0) {
    observations.push(`Motivo táctico detectado: ${(pinsWhite[0] ?? pinsBlack[0])}.`);
  }
  if (forks.length > 0) {
    observations.push(`Presión activa: ${forks[0]}.`);
  }

  if (bestSan) {
    const qLower = question.toLowerCase();
    if (qLower.includes('plan') || qLower.includes('mejor') || qLower.includes('jugar')) {
      observations.push(`La continuación más precisa del motor es ${bestSan}.`);
    } else {
      observations.push(`Recomendación del motor: ${bestSan}.`);
    }
  }

  return observations.slice(0, 3).join(' ');
}

export async function askCoachQuestion(params: {
  fen: string;
  pgn: string;
  lastMoveSan: string | null;
  evalText: string;
  bestMove: string;
  question: string;
}): Promise<{ reply: string; source: 'gemini' | 'offline' }> {
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 7500);
      const res = await fetch('/api/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: controller.signal,
      });
      window.clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        if (typeof data.reply === 'string' && data.reply.trim()) {
          return { reply: data.reply.trim(), source: 'gemini' };
        }
      }
    } catch {
      // Fall through cleanly to offline tactical coach
    }
  }

  const offlineReply = await generateOfflineCoachReply(
    params.fen,
    params.question,
    params.evalText
  );
  return { reply: offlineReply, source: 'offline' };
}
