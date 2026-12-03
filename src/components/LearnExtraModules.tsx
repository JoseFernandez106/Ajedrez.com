import React, { useCallback, useEffect, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  BookMarked,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { OPENINGS_ENCYCLOPEDIA } from '../data/openingsEncyclopedia';
import type { TacticalArrow } from '../types/chess';
import { playChessSound } from '../utils/audio';
import { ChessBoard } from './ChessBoard';

// --- 1. LIBROS DE APERTURA ---
const OPENING_BOOKS = [
  {
    id: 'tratado-abiertas',
    title: 'Tratado de Aperturas Abiertas (1.e4 e5)',
    author: 'Biblioteca Clásica de Campeones',
    chapters: OPENINGS_ENCYCLOPEDIA.filter((o) => o.category === 'Abiertas'),
  },
  {
    id: 'manual-semiabiertas',
    title: 'Manual Dinámico: Siciliana, Francesa y Caro-Kann',
    author: 'Serie Teoría Moderna',
    chapters: OPENINGS_ENCYCLOPEDIA.filter((o) => o.category === 'Semiabiertas'),
  },
  {
    id: 'gambito-indias',
    title: 'Estrategia Cerrada: Gambito de Dama e Indias',
    author: 'Compendio Posicional ECO D–E',
    chapters: OPENINGS_ENCYCLOPEDIA.filter(
      (o) => o.category === 'Cerradas' || o.category === 'Indias'
    ),
  },
];

export const OpeningBooksView: React.FC = () => {
  const [bookIdx, setBookIdx] = useState<number>(0);
  const [chapterIdx, setChapterIdx] = useState<number>(0);
  const [ply, setPly] = useState<number>(2);

  const book = OPENING_BOOKS[bookIdx] ?? OPENING_BOOKS[0];
  const chapter = book.chapters[chapterIdx] ?? book.chapters[0];

  const boardState = React.useMemo(() => {
    const chess = new Chess();
    let lastMove: { from: Square; to: Square } | null = null;
    for (let i = 0; i < Math.min(ply, chapter.steps.length); i++) {
      try {
        const mv = chess.move(chapter.steps[i].san);
        if (mv) lastMove = { from: mv.from, to: mv.to };
      } catch {
        break;
      }
    }
    return { fen: chess.fen(), lastMove };
  }, [chapter, ply]);

  const currentStep = ply > 0 ? chapter.steps[ply - 1] : null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 overflow-x-auto thin-scrollbar pb-1">
        {OPENING_BOOKS.map((b, idx) => (
          <button
            key={b.id}
            type="button"
            onClick={() => {
              setBookIdx(idx);
              setChapterIdx(0);
              setPly(2);
            }}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold whitespace-nowrap btn-micro ${
              bookIdx === idx
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                : 'glass-card text-[#CBD5E1]'
            }`}
          >
            {b.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-6 flex flex-col items-center">
          <div className="w-full max-w-[420px]">
            <ChessBoard
              fen={boardState.fen}
              flipped={chapter.recommendedSide === 'b'}
              isLive={false}
              isGameOver={false}
              lastMove={boardState.lastMove}
              arrowMode={false}
              activeArrowColor="yellow"
              arrows={[]}
              highlights={[]}
              premove={null}
              onMove={() => false}
              onSetPremove={() => {}}
              onToggleArrow={() => {}}
              onToggleHighlight={() => {}}
              onClearDrawings={() => {}}
            />
          </div>

          <div className="flex items-center gap-2 mt-3">
            <button
              type="button"
              onClick={() => setPly((p) => Math.max(0, p - 1))}
              disabled={ply === 0}
              className="min-h-[38px] px-3 rounded-xl glass-card text-xs text-white disabled:opacity-40 flex items-center gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Anterior</span>
            </button>
            <span className="font-mono-tabular text-xs text-[#94A3B8] px-2">
              {ply} / {chapter.steps.length}
            </span>
            <button
              type="button"
              onClick={() => setPly((p) => Math.min(chapter.steps.length, p + 1))}
              disabled={ply >= chapter.steps.length}
              className="min-h-[38px] px-3 rounded-xl bg-[#10B981] text-[#0F1115] font-semibold text-xs disabled:opacity-40 flex items-center gap-1"
            >
              <span>Siguiente</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3">
          <div className="premium-card rounded-2xl p-4 space-y-2">
            <div className="flex items-center gap-2 text-[#D4AF37] text-xs font-semibold">
              <BookMarked className="w-4 h-4" />
              <span>{book.author}</span>
            </div>
            <h3 className="font-display text-lg font-bold text-white">
              {chapter.eco} · {chapter.name}
            </h3>
            <p className="text-xs text-[#CBD5E1] leading-relaxed">
              {currentStep
                ? `Jugada ${currentStep.san}: ${currentStep.plan}`
                : chapter.summary}
            </p>
          </div>

          <div className="glass-card rounded-2xl p-3 space-y-1.5">
            <p className="text-[11px] text-[#94A3B8] font-medium px-1">Capítulos del libro</p>
            {book.chapters.map((ch, idx) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => {
                  setChapterIdx(idx);
                  setPly(2);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between ${
                  chapterIdx === idx
                    ? 'bg-[#10B981]/15 border-[#10B981]/60 text-white font-semibold'
                    : 'bg-[#0F1115]/55 border-[#2A2F3D] text-[#CBD5E1]'
                }`}
              >
                <span>
                  {ch.eco} · {ch.name}
                </span>
                <span className="text-[10px] text-[#94A3B8]">{ch.variation}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- 2. JUGADAS CLAVE HISTÓRICAS ---
interface CriticalGameChallenge {
  id: string;
  title: string;
  players: string;
  fen: string;
  bestUci: string;
  solutionSan: string;
  explanation: string;
  side: 'w' | 'b';
}

const CRITICAL_GAMES: CriticalGameChallenge[] = [
  {
    id: 'opera-morphy',
    title: 'La Partida de la Ópera (1858)',
    players: 'Paul Morphy vs. Duque de Brunswick',
    fen: '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 1 16',
    bestUci: 'b3b8',
    solutionSan: 'Db8+!',
    explanation:
      'Morphy sacrifica la dama para desviar al caballo de d7 y ejecutar mate con Td8#.',
    side: 'w',
  },
  {
    id: 'tal-sac',
    title: 'Ataque Relámpago en el Centro',
    players: 'Estilo Mijaíl Tal · Combinación clásica',
    fen: 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 0 7',
    bestUci: 'c1g5',
    solutionSan: 'Ag5',
    explanation:
      'Clava inmediatamente al caballo de f6 y prepara Cd5 para explotar la debilidad en las casillas oscuras.',
    side: 'w',
  },
  {
    id: 'mate-smothered',
    title: 'Red de Mate Clásica',
    players: 'Táctica de Campeonato · Última fila',
    fen: '6k1/5ppp/8/8/8/5N2/5PPP/3R2K1 w - - 0 1',
    bestUci: 'd1d8',
    solutionSan: 'Td8#',
    explanation:
      'La torre invade la octava fila aprovechando la falta de aire del enroque negro.',
    side: 'w',
  },
];

export const KeyMovesDrillView: React.FC<{ onSolved?: () => void }> = ({ onSolved }) => {
  const [idx, setIdx] = useState<number>(0);
  const current = CRITICAL_GAMES[idx];
  const [fen, setFen] = useState<string>(current.fen);
  const [solved, setSolved] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<string>(
    `Turno de ${current.side === 'w' ? 'Blancas' : 'Negras'}. Encuentra la jugada clave de la partida.`
  );
  const [arrows, setArrows] = useState<TacticalArrow[]>([]);

  const loadItem = (nextIdx: number) => {
    const item = CRITICAL_GAMES[nextIdx];
    setIdx(nextIdx);
    setFen(item.fen);
    setSolved(false);
    setArrows([]);
    setFeedback(
      `Turno de ${item.side === 'w' ? 'Blancas' : 'Negras'}. Encuentra la jugada clave de la partida.`
    );
  };

  const handleMove = (
    from: Square,
    to: Square,
    promotion?: Exclude<PieceSymbol, 'k' | 'p'>
  ): boolean => {
    if (solved) return false;
    const uci = `${from}${to}${promotion ?? ''}`;
    const chess = new Chess(fen);
    let mv;
    try {
      mv = chess.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return false;
    }
    if (!mv) return false;

    if (uci.slice(0, 4) === current.bestUci || chess.isCheckmate()) {
      playChessSound('check', true);
      setFen(chess.fen());
      setSolved(true);
      setArrows([{ from, to, color: 'green' }]);
      setFeedback(`¡Jugada Clave ${current.solutionSan}! ${current.explanation}`);
      onSolved?.();
      return true;
    }

    setFeedback(`${mv.san} no es la jugada crítica más fuerte. Sigue buscando.`);
    return false;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <div className="w-full max-w-[440px]">
          <ChessBoard
            fen={fen}
            flipped={current.side === 'b'}
            isLive={!solved}
            isGameOver={solved}
            lockedColor={current.side}
            lastMove={null}
            arrowMode={false}
            activeArrowColor="green"
            arrows={arrows}
            highlights={[]}
            premove={null}
            onMove={handleMove}
            onSetPremove={() => {}}
            onToggleArrow={() => {}}
            onToggleHighlight={() => {}}
            onClearDrawings={() => setArrows([])}
          />
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div className="premium-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#D4AF37] font-semibold">
              Jugada Clave {idx + 1} / {CRITICAL_GAMES.length}
            </span>
            <Sparkles className="w-4 h-4 text-[#10B981]" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-white">{current.title}</h3>
            <p className="text-xs text-[#94A3B8]">{current.players}</p>
          </div>
          <div
            className={`rounded-xl p-3 border text-xs leading-relaxed ${
              solved
                ? 'bg-[#10B981]/12 border-[#10B981]/45 text-white'
                : 'bg-[#0F1115]/75 border-[#2A2F3D] text-[#CBD5E1]'
            }`}
          >
            {solved && <CheckCircle2 className="w-4 h-4 text-[#10B981] inline mr-1.5" />}
            {feedback}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                setArrows([
                  {
                    from: current.bestUci.slice(0, 2) as Square,
                    to: current.bestUci.slice(2, 4) as Square,
                    color: 'yellow',
                  },
                ])
              }
              className="min-h-[38px] px-3 rounded-xl bg-[#0F1115]/85 border border-[#2A2F3D] text-xs font-medium text-[#D4AF37] flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Pista</span>
            </button>
            <button
              type="button"
              onClick={() => loadItem((idx + 1) % CRITICAL_GAMES.length)}
              className="min-h-[38px] px-4 rounded-xl bg-[#10B981] text-[#0F1115] font-semibold text-xs btn-micro"
            >
              Siguiente jugada clave
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// --- 3. VISIÓN TÁCTICA (ENTRENADOR CONTRARRELOJ 60s) ---
const VISION_DRILLS = [
  {
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 2 4',
    bestUci: 'h5f7',
    prompt: 'Detecta el mate inmediato en f7.',
  },
  {
    fen: '4k3/8/8/3q4/8/2N5/8/4K3 w - - 0 1',
    bestUci: 'c3d5',
    prompt: 'Captura la dama rival sin protección.',
  },
  {
    fen: 'r3k2r/ppp2ppp/2n5/3q4/3P4/8/PP3PPP/RN1QR1K1 w kq - 0 1',
    bestUci: 'b1c3',
    prompt: 'Desarrolla atacando a la dama centralizada.',
  },
  {
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    bestUci: 'e1e8',
    prompt: 'Mate en la última fila con la torre.',
  },
];

export const TacticalVisionView: React.FC<{ onSolved?: () => void }> = ({ onSolved }) => {
  const [running, setRunning] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(60);
  const [score, setScore] = useState<number>(0);
  const [streak, setStreak] = useState<number>(0);
  const [drillIdx, setDrillIdx] = useState<number>(0);
  const [feedback, setFeedback] = useState<string>(
    'Pulsa Iniciar para resolver golpes tácticos en 60 segundos.'
  );

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          setFeedback(`Tiempo terminado. Puntuación final: ${score} aciertos.`);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, score]);

  const startSession = () => {
    setScore(0);
    setStreak(0);
    setSecondsLeft(60);
    setDrillIdx(0);
    setRunning(true);
    setFeedback(VISION_DRILLS[0].prompt);
  };

  const current = VISION_DRILLS[drillIdx % VISION_DRILLS.length];

  const handleMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      if (!running) return false;
      const uci = `${from}${to}${promotion ?? ''}`;
      if (uci.slice(0, 4) === current.bestUci) {
        playChessSound('capture', true);
        const nextIdx = (drillIdx + 1) % VISION_DRILLS.length;
        setScore((s) => s + 1);
        setStreak((st) => st + 1);
        setDrillIdx(nextIdx);
        setFeedback(`¡Exacto! Siguiente: ${VISION_DRILLS[nextIdx].prompt}`);
        onSolved?.();
        return true;
      }
      setStreak(0);
      setFeedback(`Casi: ${current.prompt}`);
      return false;
    },
    [running, current, drillIdx, onSolved]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div className="lg:col-span-7 flex flex-col items-center">
        <div className="w-full max-w-[440px]">
          <ChessBoard
            fen={current.fen}
            flipped={false}
            isLive={running}
            isGameOver={!running}
            lockedColor="w"
            lastMove={null}
            arrowMode={false}
            activeArrowColor="green"
            arrows={[]}
            highlights={[]}
            premove={null}
            onMove={handleMove}
            onSetPremove={() => {}}
            onToggleArrow={() => {}}
            onToggleHighlight={() => {}}
            onClearDrawings={() => {}}
          />
        </div>
      </div>

      <div className="lg:col-span-5 space-y-3">
        <div className="premium-card rounded-2xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-white flex items-center gap-2">
              <Eye className="w-4 h-4 text-[#10B981]" />
              <span>Visión Táctica 60s</span>
            </h3>
            <span className="font-mono-tabular text-base font-bold text-[#D4AF37] flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {secondsLeft}s
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center">
            <div className="rounded-xl p-2.5 bg-[#0F1115]/80 border border-[#2A2F3D]">
              <p className="text-[11px] text-[#94A3B8]">Aciertos</p>
              <p className="font-mono-tabular text-xl font-bold text-[#10B981]">{score}</p>
            </div>
            <div className="rounded-xl p-2.5 bg-[#0F1115]/80 border border-[#2A2F3D]">
              <p className="text-[11px] text-[#94A3B8]">Racha</p>
              <p className="font-mono-tabular text-xl font-bold text-[#D4AF37] flex items-center justify-center gap-1">
                <Flame className="w-4 h-4" />
                {streak}
              </p>
            </div>
          </div>

          <p className="text-xs text-[#CBD5E1] leading-relaxed">{feedback}</p>

          <button
            type="button"
            onClick={startSession}
            className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs flex items-center justify-center gap-2 btn-micro"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{running ? 'Reiniciar desafío' : 'Iniciar reto de 60 segundos'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
