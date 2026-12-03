import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  GraduationCap,
  HelpCircle,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  OPENINGS_ENCYCLOPEDIA,
  type EcoCategory,
  type OpeningEncyclopediaEntry,
} from '../data/openingsEncyclopedia';
import type { TacticalArrow } from '../types/chess';
import { playChessSound } from '../utils/audio';
import { ChessBoard } from './ChessBoard';

const ECO_CATEGORIES: { id: 'Todas' | EcoCategory; label: string }[] = [
  { id: 'Todas', label: 'Todas (ECO)' },
  { id: 'Abiertas', label: 'Abiertas (C)' },
  { id: 'Semiabiertas', label: 'Semiabiertas (B)' },
  { id: 'Cerradas', label: 'Cerradas (D)' },
  { id: 'Indias', label: 'Indias (E)' },
  { id: 'Flanco', label: 'Flanco (A)' },
];

interface OpeningsEncyclopediaViewProps {
  autoStartFirst?: boolean;
  onOpeningCompleted?: (openingId: string) => void;
}

export const OpeningsEncyclopediaView: React.FC<OpeningsEncyclopediaViewProps> = ({
  autoStartFirst = false,
  onOpeningCompleted,
}) => {
  const [category, setCategory] = useState<'Todas' | EcoCategory>('Todas');
  const [selectedOpening, setSelectedOpening] = useState<OpeningEncyclopediaEntry | null>(() =>
    autoStartFirst ? OPENINGS_ENCYCLOPEDIA[0] : null
  );
  const [practiceSide, setPracticeSide] = useState<Color>('w');
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [boardFen, setBoardFen] = useState<string>(() => new Chess().fen());
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [coachMessage, setCoachMessage] = useState<string>(() =>
    autoStartFirst
      ? `Practicando ${OPENINGS_ENCYCLOPEDIA[0].name} (${OPENINGS_ENCYCLOPEDIA[0].eco}). ${OPENINGS_ENCYCLOPEDIA[0].summary}`
      : ''
  );
  const [coachTone, setCoachTone] = useState<'neutral' | 'success' | 'warn'>('neutral');
  const [hintArrows, setHintArrows] = useState<TacticalArrow[]>([]);
  const [completed, setCompleted] = useState<boolean>(false);

  const gameRef = useRef<Chess>(new Chess());

  const filteredOpenings = useMemo(
    () =>
      category === 'Todas'
        ? OPENINGS_ENCYCLOPEDIA
        : OPENINGS_ENCYCLOPEDIA.filter((o) => o.category === category),
    [category]
  );

  const startPractice = useCallback((opening: OpeningEncyclopediaEntry, side?: Color) => {
    const chosenSide = side ?? opening.recommendedSide;
    const chess = new Chess();
    gameRef.current = chess;
    setSelectedOpening(opening);
    setPracticeSide(chosenSide);
    setStepIndex(0);
    setBoardFen(chess.fen());
    setLastMove(null);
    setHintArrows([]);
    setCompleted(false);
    setCoachTone('neutral');
    setCoachMessage(
      `Practicando ${opening.name} (${opening.eco}) con ${
        chosenSide === 'w' ? 'Blancas' : 'Negras'
      }. ${opening.summary}`
    );
  }, []);

  // Auto-play opponent theory moves when it's not student's turn
  useEffect(() => {
    if (!selectedOpening || completed) return;
    if (stepIndex >= selectedOpening.steps.length) {
      setCompleted(true);
      setCoachTone('success');
      setCoachMessage(
        `¡Línea completada! Dominaste las ideas clave de ${selectedOpening.name}.`
      );
      onOpeningCompleted?.(selectedOpening.id);
      return;
    }

    const chess = gameRef.current;
    if (chess.turn() === practiceSide) return;

    const timer = window.setTimeout(() => {
      const theoryStep = selectedOpening.steps[stepIndex];
      if (!theoryStep) return;
      try {
        const move = chess.move(theoryStep.san);
        if (move) {
          playChessSound(move.captured ? 'capture' : 'move', true);
          setBoardFen(chess.fen());
          setLastMove({ from: move.from, to: move.to });
          setHintArrows([]);
          setCoachTone('neutral');
          setCoachMessage(`Rival juega ${move.san}: ${theoryStep.plan}`);
          const nextIdx = stepIndex + 1;
          setStepIndex(nextIdx);
          if (nextIdx >= selectedOpening.steps.length) {
            setCompleted(true);
            setCoachTone('success');
            setCoachMessage(
              `¡Variante teórica completada! Ya conoces el esquema de ${selectedOpening.name}.`
            );
            onOpeningCompleted?.(selectedOpening.id);
          }
        }
      } catch {
        // Ignore invalid step
      }
    }, 450);

    return () => window.clearTimeout(timer);
  }, [selectedOpening, stepIndex, practiceSide, completed, onOpeningCompleted]);

  const handleStudentMove = useCallback(
    (from: Square, to: Square, promotion?: Exclude<PieceSymbol, 'k' | 'p'>): boolean => {
      if (!selectedOpening || completed) return false;
      const expected = selectedOpening.steps[stepIndex];
      if (!expected) return false;

      const chess = gameRef.current;
      if (chess.turn() !== practiceSide) return false;

      const probe = new Chess(chess.fen());
      let attempted;
      try {
        attempted = probe.move({ from, to, promotion: promotion ?? 'q' });
      } catch {
        return false;
      }
      if (!attempted) return false;

      if (attempted.san === expected.san) {
        const move = chess.move({ from, to, promotion: promotion ?? 'q' });
        if (!move) return false;
        playChessSound(move.captured ? 'capture' : 'move', true);
        setBoardFen(chess.fen());
        setLastMove({ from: move.from, to: move.to });
        setHintArrows([]);
        setCoachTone('success');
        setCoachMessage(`✓ ${move.san} (Teoría): ${expected.plan}`);
        const nextIdx = stepIndex + 1;
        setStepIndex(nextIdx);
        if (nextIdx >= selectedOpening.steps.length) {
          setCompleted(true);
          onOpeningCompleted?.(selectedOpening.id);
        }
        return true;
      }

      // Student deviated from theory -> guide & highlight expected move
      const hintProbe = new Chess(chess.fen());
      try {
        const expectedMoveObj = hintProbe.move(expected.san);
        if (expectedMoveObj) {
          setHintArrows([
            { from: expectedMoveObj.from, to: expectedMoveObj.to, color: 'yellow' },
          ]);
        }
      } catch {
        // Ignore
      }

      setCoachTone('warn');
      setCoachMessage(
        `Te saliste de la teoría con ${attempted.san}. Aquí el plan recomienda ${expected.san}: ${expected.plan}`
      );
      return false;
    },
    [selectedOpening, completed, stepIndex, practiceSide, onOpeningCompleted]
  );

  const handleShowHint = () => {
    if (!selectedOpening || completed) return;
    const expected = selectedOpening.steps[stepIndex];
    if (!expected) return;
    const chess = new Chess(boardFen);
    try {
      const m = chess.move(expected.san);
      if (m) {
        setHintArrows([{ from: m.from, to: m.to, color: 'green' }]);
        setCoachTone('neutral');
        setCoachMessage(`Pista del entrenador: juega ${expected.san}. ${expected.plan}`);
      }
    } catch {
      // Ignore
    }
  };

  if (selectedOpening) {
    const progressPct = Math.round((stepIndex / selectedOpening.steps.length) * 100);

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSelectedOpening(null)}
            className="min-h-[38px] px-3 rounded-xl glass-card text-xs font-medium text-[#CBD5E1] hover:text-white flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al catálogo ECO</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="font-mono-tabular text-xs font-semibold text-[#D4AF37]">
              {selectedOpening.eco} · {progressPct}%
            </span>
            <button
              type="button"
              onClick={() => startPractice(selectedOpening, practiceSide)}
              className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs text-[#CBD5E1] hover:text-white flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-7 flex flex-col items-center">
            <div className="w-full max-w-[440px]">
              <ChessBoard
                fen={boardFen}
                flipped={practiceSide === 'b'}
                isLive={!completed}
                isGameOver={completed}
                lockedColor={practiceSide}
                lastMove={lastMove}
                arrowMode={false}
                activeArrowColor="yellow"
                arrows={hintArrows}
                highlights={[]}
                premove={null}
                onMove={handleStudentMove}
                onSetPremove={() => {}}
                onToggleArrow={() => {}}
                onToggleHighlight={() => {}}
                onClearDrawings={() => setHintArrows([])}
              />
            </div>
          </div>

          <div className="lg:col-span-5 space-y-3">
            <div className="glass-card rounded-2xl p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono-tabular text-[#D4AF37]">
                    {selectedOpening.eco} · {selectedOpening.category}
                  </p>
                  <h2 className="font-display text-lg font-bold text-white mt-0.5">
                    {selectedOpening.name}
                  </h2>
                  <p className="text-xs text-[#94A3B8]">{selectedOpening.variation}</p>
                </div>
                <GraduationCap className="w-5 h-5 text-[#10B981] shrink-0" />
              </div>

              {/* Barra estadística de resultados magistrales */}
              <div className="mt-3">
                <div className="flex justify-between text-[11px] font-mono-tabular text-[#CBD5E1] mb-1">
                  <span>Blancas {selectedOpening.stats.whiteWin}%</span>
                  <span>Tablas {selectedOpening.stats.draw}%</span>
                  <span>Negras {selectedOpening.stats.blackWin}%</span>
                </div>
                <div className="h-2 w-full rounded-full overflow-hidden flex bg-[#0F1115]">
                  <div
                    className="bg-[#E2E8F0]"
                    style={{ width: `${selectedOpening.stats.whiteWin}%` }}
                  />
                  <div
                    className="bg-[#64748B]"
                    style={{ width: `${selectedOpening.stats.draw}%` }}
                  />
                  <div
                    className="bg-[#1E293B]"
                    style={{ width: `${selectedOpening.stats.blackWin}%` }}
                  />
                </div>
                <p className="text-[10px] text-[#94A3B8] mt-1">
                  Base de referencia: {selectedOpening.stats.gamesLabel}
                </p>
              </div>
            </div>

            {/* Cuadro del Entrenador */}
            <div
              className={`rounded-2xl p-4 border ${
                coachTone === 'success'
                  ? 'bg-[#10B981]/10 border-[#10B981]/40'
                  : coachTone === 'warn'
                    ? 'bg-[#FB923C]/10 border-[#FB923C]/40'
                    : 'glass-card'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  {completed ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10B981]" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                  )}
                  <span>Entrenador Offline</span>
                </span>
                <span className="font-mono-tabular text-[11px] text-[#94A3B8]">
                  Jugada {Math.min(stepIndex, selectedOpening.steps.length)} /{' '}
                  {selectedOpening.steps.length}
                </span>
              </div>
              <p className="text-xs text-[#E2E8F0] leading-relaxed">{coachMessage}</p>

              {!completed && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleShowHint}
                    className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#D4AF37] hover:border-[#D4AF37]/60 flex items-center gap-1.5"
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                    <span>Pista en tablero</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      startPractice(selectedOpening, practiceSide === 'w' ? 'b' : 'w')
                    }
                    className="min-h-[36px] px-3 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] text-xs font-medium text-[#CBD5E1] hover:text-white"
                  >
                    Practicar con {practiceSide === 'w' ? 'Negras' : 'Blancas'}
                  </button>
                </div>
              )}
            </div>

            {/* Línea principal e ideas */}
            <div className="glass-card rounded-2xl p-4">
              <p className="text-xs font-semibold text-white mb-2">Secuencia teórica</p>
              <div className="flex flex-wrap gap-1.5 font-mono-tabular text-xs">
                {selectedOpening.steps.map((s, idx) => {
                  const played = idx < stepIndex;
                  const current = idx === stepIndex;
                  return (
                    <span
                      key={`${s.san}-${idx}`}
                      className={`px-2 py-0.5 rounded-md border ${
                        played
                          ? 'bg-[#10B981]/15 border-[#10B981]/40 text-[#10B981]'
                          : current
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37]/50 text-[#D4AF37]'
                            : 'bg-[#0F1115]/60 border-[#2A2F3D] text-[#64748B]'
                      }`}
                    >
                      {idx % 2 === 0 ? `${Math.floor(idx / 2) + 1}. ` : ''}
                      {played || idx < stepIndex ? s.san : '?'}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-1.5 p-1 glass-card rounded-xl overflow-x-auto thin-scrollbar">
        {ECO_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              category === cat.id
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white hover:bg-white/5'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {filteredOpenings.map((opening) => (
          <div
            key={opening.id}
            className="glass-card rounded-2xl p-4 flex flex-col justify-between hover:border-[#3B4254] transition-colors"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono-tabular text-[11px] text-[#D4AF37]">
                    ECO {opening.eco} · {opening.category}
                  </p>
                  <h3 className="font-display text-base font-bold text-white mt-0.5">
                    {opening.name}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">{opening.variation}</p>
                </div>
                <div className="w-8 h-8 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] flex items-center justify-center text-[#10B981] shrink-0">
                  <Compass className="w-4 h-4" />
                </div>
              </div>

              <p className="text-xs text-[#CBD5E1] leading-relaxed mt-2.5">{opening.summary}</p>

              {/* Stats bar */}
              <div className="mt-3">
                <div className="flex justify-between text-[10px] font-mono-tabular text-[#94A3B8] mb-1">
                  <span>B: {opening.stats.whiteWin}%</span>
                  <span>Tablas: {opening.stats.draw}%</span>
                  <span>N: {opening.stats.blackWin}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-[#0F1115]">
                  <div
                    className="bg-[#E2E8F0]"
                    style={{ width: `${opening.stats.whiteWin}%` }}
                  />
                  <div
                    className="bg-[#64748B]"
                    style={{ width: `${opening.stats.draw}%` }}
                  />
                  <div
                    className="bg-[#1E293B]"
                    style={{ width: `${opening.stats.blackWin}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-[#2A2F3D]/80 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#94A3B8]">
                Lado ideal: {opening.recommendedSide === 'w' ? 'Blancas' : 'Negras'}
              </span>
              <button
                type="button"
                onClick={() => startPractice(opening)}
                className="min-h-[38px] px-3.5 rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                <span>Practicar con el Entrenador</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
