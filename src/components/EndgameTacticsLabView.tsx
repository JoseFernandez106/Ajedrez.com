import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Chess, type PieceSymbol, type Square } from 'chess.js';
import {
  CheckCircle2,
  Cpu,
  HelpCircle,
  RotateCcw,
  Sparkles,
  Swords,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { ENDGAME_DRILLS, STARTER_MISTAKE_PUZZLES, type EndgameDrill } from '../data/endgameLab';
import { chessEngine } from '../engine/chessEngine';
import { extractMistakePuzzlesFromSavedGames } from '../services/savedGamesService';
import type { TacticalArrow } from '../types/chess';
import type { MistakePuzzleItem } from '../types/profile';
import { playChessSound } from '../utils/audio';
import { ChessBoard } from './ChessBoard';

type LabMode = 'finales' | 'puzzles';

interface EndgameTacticsLabViewProps {
  uid: string;
  initialMode?: LabMode;
  onPuzzleSolved?: () => void;
  onEndgameWon?: () => void;
}

export const EndgameTacticsLabView: React.FC<EndgameTacticsLabViewProps> = ({
  uid,
  initialMode = 'finales',
  onPuzzleSolved,
  onEndgameWon,
}) => {
  const [labMode, setLabMode] = useState<LabMode>(initialMode);

  // --- Finales State ---
  const [activeDrill, setActiveDrill] = useState<EndgameDrill>(ENDGAME_DRILLS[0]);
  const [drillFen, setDrillFen] = useState<string>(ENDGAME_DRILLS[0].fen);
  const [drillLastMove, setDrillLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [drillStatus, setDrillStatus] = useState<'playing' | 'won' | 'draw' | 'lost'>('playing');
  const [drillHintIdx, setDrillHintIdx] = useState<number>(0);
  const [drillFeedback, setDrillFeedback] = useState<string>(ENDGAME_DRILLS[0].summary);
  const [drillArrows, setDrillArrows] = useState<TacticalArrow[]>([]);
  const [engineThinking, setEngineThinking] = useState<boolean>(false);
  const drillChessRef = useRef<Chess>(new Chess(ENDGAME_DRILLS[0].fen));

  // --- Puzzles desde Errores State ---
  const [puzzles, setPuzzles] = useState<MistakePuzzleItem[]>(STARTER_MISTAKE_PUZZLES);
  const [fromUserGamesCount, setFromUserGamesCount] = useState<number>(0);
  const [puzzleIdx, setPuzzleIdx] = useState<number>(0);
  const [puzzleFen, setPuzzleFen] = useState<string>(STARTER_MISTAKE_PUZZLES[0].fenBefore);
  const [puzzleSolved, setPuzzleSolved] = useState<boolean>(false);
  const [puzzleFeedback, setPuzzleFeedback] = useState<string>(
    'Encuentra la mejor jugada para corregir el error o rematar la posición.'
  );
  const [puzzleArrows, setPuzzleArrows] = useState<TacticalArrow[]>([]);
  const [generatingPuzzles, setGeneratingPuzzles] = useState<boolean>(false);

  const loadDrill = useCallback((drill: EndgameDrill) => {
    drillChessRef.current = new Chess(drill.fen);
    setActiveDrill(drill);
    setDrillFen(drill.fen);
    setDrillLastMove(null);
    setDrillStatus('playing');
    setDrillHintIdx(0);
    setDrillArrows([]);
    setEngineThinking(false);
    setDrillFeedback(drill.summary);
  }, []);

  const checkDrillOutcome = useCallback(
    (chess: Chess, drill: EndgameDrill) => {
      if (chess.isCheckmate()) {
        const winner = chess.turn() === 'w' ? 'b' : 'w';
        if (winner === drill.studentColor) {
          setDrillStatus('won');
          setDrillFeedback('¡Jaque mate técnico perfecto! Dominaste este final.');
          playChessSound('gameEnd', true);
          onEndgameWon?.();
        } else {
          setDrillStatus('lost');
          setDrillFeedback('El motor encontró jaque mate. Pulsa Reiniciar para intentarlo de nuevo.');
          playChessSound('gameEnd', true);
        }
        return true;
      }
      if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition() || chess.isInsufficientMaterial()) {
        if (drill.goal === 'draw') {
          setDrillStatus('won');
          setDrillFeedback('¡Tablas conseguidas! Aplicaste la técnica defensiva exacta.');
          playChessSound('gameEnd', true);
          onEndgameWon?.();
        } else {
          setDrillStatus('draw');
          setDrillFeedback('Tablas (ahogado o material insuficiente). En este final buscábamos la victoria.');
          playChessSound('gameEnd', true);
        }
        return true;
      }
      return false;
    },
    [onEndgameWon]
  );

  // Stockfish response for Endgames
  useEffect(() => {
    if (labMode !== 'finales' || drillStatus !== 'playing') return;
    const chess = drillChessRef.current;
    if (chess.turn() === activeDrill.studentColor) return;

    let cancelled = false;
    setEngineThinking(true);
    const fen = chess.fen();

    chessEngine
      .analyzePosition(fen, { depth: 10, movetimeMs: 600, skillLevel: 18 })
      .then((res) => {
        if (cancelled || !res.bestMove || res.bestMove.length < 4) return;
        const from = res.bestMove.slice(0, 2) as Square;
        const to = res.bestMove.slice(2, 4) as Square;
        const promo =
          res.bestMove.length >= 5
            ? (res.bestMove[4] as Exclude<PieceSymbol, 'k' | 'p'>)
            : 'q';
        try {
          const move = drillChessRef.current.move({ from, to, promotion: promo });
          if (move) {
            playChessSound(move.captured ? 'capture' : 'move', true);
            setDrillFen(drillChessRef.current.fen());
            setDrillLastMove({ from: move.from, to: move.to });
            setDrillArrows([]);
            checkDrillOutcome(drillChessRef.current, activeDrill);
          }
        } catch {
          // Ignore invalid engine move
        }
      })
      .finally(() => {
        if (!cancelled) setEngineThinking(false);
      });

    return () => {
      cancelled = true;
    };
  }, [labMode, drillFen, drillStatus, activeDrill, checkDrillOutcome]);

  const handleDrillMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      if (drillStatus !== 'playing' || engineThinking) return false;
      const chess = drillChessRef.current;
      if (chess.turn() !== activeDrill.studentColor) return false;

      try {
        const move = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!move) return false;
        playChessSound(chess.inCheck() ? 'check' : move.captured ? 'capture' : 'move', true);
        setDrillFen(chess.fen());
        setDrillLastMove({ from: move.from, to: move.to });
        setDrillArrows([]);
        checkDrillOutcome(chess, activeDrill);
        return true;
      } catch {
        return false;
      }
    },
    [drillStatus, engineThinking, activeDrill, checkDrillOutcome]
  );

  const handleAskEndgameHint = async () => {
    if (drillStatus !== 'playing') return;
    const tip = activeDrill.hints[drillHintIdx % activeDrill.hints.length];
    setDrillHintIdx((i) => i + 1);
    setDrillFeedback(`Pista del entrenador: ${tip}`);
    try {
      const res = await chessEngine.analyzePosition(drillFen, {
        depth: 10,
        movetimeMs: 420,
        skillLevel: 20,
      });
      if (res.bestMove && res.bestMove.length >= 4) {
        setDrillArrows([
          {
            from: res.bestMove.slice(0, 2) as Square,
            to: res.bestMove.slice(2, 4) as Square,
            color: 'yellow',
          },
        ]);
      }
    } catch {
      // Ignore hint failure
    }
  };

  // --- Mistakes Puzzle Generator ---
  const loadPuzzleAt = useCallback((list: MistakePuzzleItem[], idx: number) => {
    const safeIdx = Math.max(0, Math.min(idx, list.length - 1));
    const item = list[safeIdx];
    setPuzzleIdx(safeIdx);
    setPuzzleFen(item.fenBefore);
    setPuzzleSolved(false);
    setPuzzleArrows([]);
    setPuzzleFeedback(item.hintText);
  }, []);

  const handleGenerateFromUserMistakes = async () => {
    setGeneratingPuzzles(true);
    try {
      const extracted = await extractMistakePuzzlesFromSavedGames(uid);
      if (extracted.length > 0) {
        setPuzzles(extracted);
        setFromUserGamesCount(extracted.length);
        loadPuzzleAt(extracted, 0);
      } else {
        setPuzzles(STARTER_MISTAKE_PUZZLES);
        setFromUserGamesCount(0);
        loadPuzzleAt(STARTER_MISTAKE_PUZZLES, 0);
        setPuzzleFeedback(
          'Aún no hay errores (? o ??) guardados en tus partidas. Juega una partida o analiza una en la pestaña Analizar y vuelve a pulsar este botón. Mientras tanto, practica con estos patrones base.'
        );
      }
    } finally {
      setGeneratingPuzzles(false);
    }
  };

  const currentPuzzle = puzzles[puzzleIdx] ?? STARTER_MISTAKE_PUZZLES[0];

  const handlePuzzleMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      if (puzzleSolved) return false;
      const uci = `${from}${to}${promotion ?? ''}`;
      const expectedBase = currentPuzzle.bestMoveUci.slice(0, 4);

      const chess = new Chess(puzzleFen);
      let moveObj;
      try {
        moveObj = chess.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!moveObj) return false;

      if (uci.slice(0, 4) === expectedBase || chess.isCheckmate()) {
        playChessSound('check', true);
        setPuzzleFen(chess.fen());
        setPuzzleSolved(true);
        setPuzzleArrows([{ from, to, color: 'green' }]);
        setPuzzleFeedback(
          `¡Correcto! ${moveObj.san} era la solución precisa en lugar de ${currentPuzzle.playedSan}.`
        );
        onPuzzleSolved?.();
        return true;
      }

      setPuzzleArrows([]);
      setPuzzleFeedback(
        `${moveObj.san} no es la mejor continuación aquí. Intenta otra jugada o solicita una pista.`
      );
      return false;
    },
    [puzzleSolved, currentPuzzle, puzzleFen, onPuzzleSolved]
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 glass-card rounded-xl">
          <button
            type="button"
            onClick={() => setLabMode('finales')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              labMode === 'finales'
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>Finales Teóricos</span>
          </button>
          <button
            type="button"
            onClick={() => setLabMode('puzzles')}
            className={`min-h-[38px] px-3.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
              labMode === 'puzzles'
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Puzzles desde Errores</span>
          </button>
        </div>

        {labMode === 'puzzles' && (
          <button
            type="button"
            onClick={handleGenerateFromUserMistakes}
            disabled={generatingPuzzles}
            className="min-h-[40px] px-3.5 rounded-xl bg-[#D4AF37] hover:bg-[#C29E2D] text-[#0F1115] font-semibold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            <Zap className="w-3.5 h-3.5" />
            <span>
              {generatingPuzzles
                ? 'Extrayendo errores...'
                : 'Generar Puzzles desde mis errores'}
            </span>
          </button>
        )}
      </div>

      {labMode === 'finales' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[440px]">
              <ChessBoard
                fen={drillFen}
                flipped={activeDrill.studentColor === 'b'}
                isLive={drillStatus === 'playing'}
                isGameOver={drillStatus !== 'playing'}
                lockedColor={activeDrill.studentColor}
                lastMove={drillLastMove}
                arrowMode={false}
                activeArrowColor="yellow"
                arrows={drillArrows}
                highlights={[]}
                premove={null}
                onMove={handleDrillMove}
                onSetPremove={() => {}}
                onToggleArrow={() => {}}
                onToggleHighlight={() => {}}
                onClearDrawings={() => setDrillArrows([])}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            {/* Selector rápido de los 5 finales teóricos */}
            <div className="glass-card rounded-2xl p-3 space-y-1.5">
              <p className="text-[11px] font-medium text-[#94A3B8] px-1">
                Posiciones teóricas esenciales
              </p>
              {ENDGAME_DRILLS.map((drill) => {
                const selected = drill.id === activeDrill.id;
                return (
                  <button
                    key={drill.id}
                    type="button"
                    onClick={() => loadDrill(drill)}
                    className={`w-full text-left px-3 py-2 rounded-xl border transition-colors flex items-center justify-between gap-2 ${
                      selected
                        ? 'bg-[#10B981]/12 border-[#10B981]/50 text-white'
                        : 'bg-[#0F1115]/50 border-[#2A2F3D]/70 text-[#CBD5E1] hover:border-[#3B4254]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{drill.title}</p>
                      <p className="text-[10px] text-[#94A3B8]">
                        {drill.difficulty} · Juegas con{' '}
                        {drill.studentColor === 'w' ? 'Blancas' : 'Negras'}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono-tabular text-[#D4AF37] shrink-0">
                      {drill.goal === 'win' ? 'Ganar' : 'Tablas'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Panel del Entrenador contra Stockfish */}
            <div className="glass-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Cpu className="w-4 h-4 text-[#10B981]" />
                  <span>{activeDrill.title}</span>
                </span>
                {drillStatus === 'won' && <Trophy className="w-4 h-4 text-[#D4AF37]" />}
              </div>
              <p className="text-[11px] text-[#D4AF37] font-medium">{activeDrill.goalText}</p>
              <p className="text-xs text-[#CBD5E1] leading-relaxed">{drillFeedback}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleAskEndgameHint}
                  className="min-h-[38px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Pista del entrenador</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadDrill(activeDrill)}
                  className="min-h-[38px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#CBD5E1] hover:text-white flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[440px]">
              <ChessBoard
                fen={puzzleFen}
                flipped={currentPuzzle.color === 'b'}
                isLive={!puzzleSolved}
                isGameOver={puzzleSolved}
                lockedColor={currentPuzzle.color}
                lastMove={null}
                arrowMode={false}
                activeArrowColor="green"
                arrows={puzzleArrows}
                highlights={[]}
                premove={null}
                onMove={handlePuzzleMove}
                onSetPremove={() => {}}
                onToggleArrow={() => {}}
                onToggleHighlight={() => {}}
                onClearDrawings={() => setPuzzleArrows([])}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="glass-card rounded-2xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono-tabular text-[#D4AF37]">
                  {fromUserGamesCount > 0
                    ? `Extraído de tus partidas (${puzzleIdx + 1}/${puzzles.length})`
                    : `Ejercicio base (${puzzleIdx + 1}/${puzzles.length})`}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#94A3B8]">
                  Turno: {currentPuzzle.color === 'w' ? 'Blancas' : 'Negras'}
                </span>
              </div>

              <h3 className="font-display text-base font-bold text-white">
                {currentPuzzle.sourceGameTitle}
              </h3>

              <div
                className={`rounded-xl p-3 border text-xs leading-relaxed ${
                  puzzleSolved
                    ? 'bg-[#10B981]/12 border-[#10B981]/40 text-[#E2E8F0]'
                    : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-1.5 font-semibold text-white mb-1">
                  {puzzleSolved ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  )}
                  <span>
                    {puzzleSolved
                      ? '¡Ejercicio resuelto!'
                      : `Jugada original: ${currentPuzzle.playedSan} (${
                          currentPuzzle.badgeType === 'blunder' ? '??' : '?'
                        })`}
                  </span>
                </div>
                <p>{puzzleFeedback}</p>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const b = currentPuzzle.bestMoveUci;
                    if (b.length >= 4) {
                      setPuzzleArrows([
                        { from: b.slice(0, 2) as Square, to: b.slice(2, 4) as Square, color: 'yellow' },
                      ]);
                    }
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 flex items-center gap-1.5"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Mostrar pieza clave</span>
                </button>
                <button
                  type="button"
                  onClick={() => loadPuzzleAt(puzzles, (puzzleIdx + 1) % puzzles.length)}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs"
                >
                  Siguiente ejercicio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
