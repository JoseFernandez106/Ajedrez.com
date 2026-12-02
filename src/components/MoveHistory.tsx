import React, { useEffect, useRef } from 'react';
import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from 'lucide-react';
import type { MoveBadgeType, MoveHistoryEntry } from '../types/chess';

interface MoveHistoryProps {
  history: MoveHistoryEntry[];
  activePly: number;
  showBadges: boolean;
  onSelectPly: (ply: number) => void;
}

const DOT_COLOR_MAP: Record<MoveBadgeType, string> = {
  brilliant: 'bg-[#06B6D4]',
  great: 'bg-[#3B82F6]',
  best: 'bg-[#10B981]',
  excellent: 'bg-[#4ADE80]',
  book: 'bg-[#A1783B]',
  inaccuracy: 'bg-[#EAB308]',
  mistake: 'bg-[#F97316]',
  miss: 'bg-[#FB7185]',
  'missed-win': 'bg-[#E11D48]',
  blunder: 'bg-[#DC2626]',
};

export const MoveHistory: React.FC<MoveHistoryProps> = ({
  history,
  activePly,
  showBadges,
  onSelectPly,
}) => {
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    activeItemRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    });
  }, [activePly]);

  const pairs: { moveNumber: number; white: MoveHistoryEntry; black?: MoveHistoryEntry }[] = [];
  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      moveNumber: Math.floor(i / 2) + 1,
      white: history[i],
      black: history[i + 1],
    });
  }

  const canGoBack = activePly > 0;
  const canGoForward = activePly < history.length;

  return (
    <div className="glass-card rounded-xl overflow-hidden flex flex-col">
      {/* Compact Header & Step Controls */}
      <div className="flex items-center justify-between px-2.5 py-1 border-b border-[#2A2F3D]/80">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-semibold text-[#E2E8F0] whitespace-nowrap">
            {activePly < history.length ? 'Revisión' : 'Jugadas'}
          </span>
          {history.length > 0 && activePly < history.length && (
            <button
              type="button"
              onClick={() => onSelectPly(history.length)}
              className="text-[11px] font-medium text-[#D4AF37] hover:underline whitespace-nowrap"
            >
              Ir al vivo
            </button>
          )}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => onSelectPly(0)}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Inicio de la partida"
          >
            <ChevronFirst className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => onSelectPly(Math.max(0, activePly - 1))}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Jugada anterior"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => onSelectPly(Math.min(history.length, activePly + 1))}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Jugada siguiente"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => onSelectPly(history.length)}
            className="min-w-[32px] min-h-[32px] flex items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-white/5 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            aria-label="Última jugada"
          >
            <ChevronLast className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Notation List */}
      {history.length === 0 ? (
        <div className="px-2.5 py-1.5 text-[11px] text-[#64748B] truncate">
          Las jugadas aparecerán aquí en tiempo real.
        </div>
      ) : (
        <>
          {/* Mobile single-line horizontal strip */}
          <div className="lg:hidden flex items-center gap-1 px-2 py-1.5 overflow-x-auto thin-scrollbar">
            {pairs.map((pair) => (
              <div key={pair.moveNumber} className="flex items-center gap-0.5 shrink-0">
                <span className="font-mono-tabular text-[10px] text-[#64748B] pl-1">
                  {pair.moveNumber}.
                </span>
                <button
                  ref={activePly === pair.white.ply ? activeItemRef : undefined}
                  type="button"
                  onClick={() => onSelectPly(pair.white.ply)}
                  className={`px-1.5 py-0.5 rounded-md font-mono-tabular text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap ${
                    activePly === pair.white.ply
                      ? 'bg-[#10B981]/25 text-[#10B981] font-semibold'
                      : 'text-[#E2E8F0] hover:bg-white/5'
                  }`}
                >
                  <span>{pair.white.san}</span>
                  {showBadges && pair.white.classification && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR_MAP[pair.white.classification.type]}`}
                    />
                  )}
                </button>
                {pair.black && (
                  <button
                    ref={activePly === pair.black.ply ? activeItemRef : undefined}
                    type="button"
                    onClick={() => onSelectPly(pair.black!.ply)}
                    className={`px-1.5 py-0.5 rounded-md font-mono-tabular text-[11px] flex items-center gap-1 transition-colors whitespace-nowrap ${
                      activePly === pair.black.ply
                        ? 'bg-[#10B981]/25 text-[#10B981] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-white/5'
                    }`}
                  >
                    <span>{pair.black.san}</span>
                    {showBadges && pair.black.classification && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${DOT_COLOR_MAP[pair.black.classification.type]}`}
                      />
                    )}
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Desktop 2-column algebraic table */}
          <div className="hidden lg:block max-h-[260px] overflow-y-auto thin-scrollbar px-2 py-1.5">
            {pairs.map((pair) => (
              <div
                key={pair.moveNumber}
                className="grid grid-cols-[34px_1fr_1fr] items-center gap-1 py-0.5 text-xs"
              >
                <span className="font-mono-tabular text-[#64748B] text-right pr-2">
                  {pair.moveNumber}.
                </span>
                <button
                  ref={activePly === pair.white.ply ? activeItemRef : undefined}
                  type="button"
                  onClick={() => onSelectPly(pair.white.ply)}
                  className={`text-left px-2 py-1 rounded-md font-mono-tabular flex items-center justify-between transition-colors ${
                    activePly === pair.white.ply
                      ? 'bg-[#10B981]/20 text-[#10B981] font-semibold'
                      : 'text-[#F1F5F9] hover:bg-white/5'
                  }`}
                >
                  <span>{pair.white.san}</span>
                  {showBadges && pair.white.classification && (
                    <span
                      className={`w-2 h-2 rounded-full ${DOT_COLOR_MAP[pair.white.classification.type]}`}
                      title={pair.white.classification.label}
                    />
                  )}
                </button>
                {pair.black ? (
                  <button
                    ref={activePly === pair.black.ply ? activeItemRef : undefined}
                    type="button"
                    onClick={() => onSelectPly(pair.black!.ply)}
                    className={`text-left px-2 py-1 rounded-md font-mono-tabular flex items-center justify-between transition-colors ${
                      activePly === pair.black.ply
                        ? 'bg-[#10B981]/20 text-[#10B981] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-white/5'
                    }`}
                  >
                    <span>{pair.black.san}</span>
                    {showBadges && pair.black.classification && (
                      <span
                        className={`w-2 h-2 rounded-full ${DOT_COLOR_MAP[pair.black.classification.type]}`}
                        title={pair.black.classification.label}
                      />
                    )}
                  </button>
                ) : (
                  <span />
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
