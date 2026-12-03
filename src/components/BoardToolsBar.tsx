import React from 'react';
import {
  ArrowUpDown,
  Eraser,
  Lightbulb,
  Loader2,
  Navigation,
} from 'lucide-react';
import type { ArrowColor } from '../types/chess';

const COLOR_SWATCHES: { id: ArrowColor; label: string; bgClass: string }[] = [
  { id: 'green', label: 'Verde', bgClass: 'bg-[#10B981]' },
  { id: 'red', label: 'Rojo', bgClass: 'bg-[#EF4444]' },
  { id: 'blue', label: 'Azul', bgClass: 'bg-[#3B82F6]' },
  { id: 'yellow', label: 'Amarillo', bgClass: 'bg-[#EAB308]' },
];

interface BoardToolsBarProps {
  arrowMode: boolean;
  onToggleArrowMode: () => void;
  activeColor: ArrowColor;
  onSelectColor: (color: ArrowColor) => void;
  alwaysShowColors?: boolean;
  hasDrawings: boolean;
  onClearDrawings: () => void;
  onFlipBoard: () => void;
  showHintButton?: boolean;
  hintLoading?: boolean;
  coachName?: string;
  onRequestHint?: () => void;
  hintMessage?: string | null;
}

export const BoardToolsBar: React.FC<BoardToolsBarProps> = ({
  arrowMode,
  onToggleArrowMode,
  activeColor,
  onSelectColor,
  alwaysShowColors = false,
  hasDrawings,
  onClearDrawings,
  onFlipBoard,
  showHintButton = true,
  hintLoading = false,
  coachName = 'Entrenador',
  onRequestHint,
  hintMessage = null,
}) => {
  const showColors = alwaysShowColors || arrowMode;

  return (
    <div className="space-y-1.5">
      <div className="premium-card rounded-xl px-2 py-1.5 flex items-center justify-between gap-1.5 flex-wrap">
        {/* Herramientas / Flecha + Selector de 4 colores */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={onToggleArrowMode}
            className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border transition-all btn-micro ${
              arrowMode
                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FDE68A]'
                : 'bg-[#0F1115]/70 border-[#2A2F3D] text-[#CBD5E1] hover:text-white'
            }`}
            title="Activar o desactivar dibujo de flechas y casillas"
          >
            <Navigation className="w-3.5 h-3.5" />
            <span>{arrowMode ? 'Flechas ON' : 'Flechas'}</span>
          </button>

          {showColors && (
            <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-[#0F1115]/75 border border-[#2A2F3D]">
              {COLOR_SWATCHES.map((c) => {
                const selected = activeColor === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectColor(c.id)}
                    aria-label={`Flecha color ${c.label}`}
                    title={`Color ${c.label}`}
                    className={`w-6 h-6 rounded-md flex items-center justify-center border transition-transform ${
                      selected
                        ? 'border-white scale-105 bg-white/10'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${c.bgClass}`} />
                  </button>
                );
              })}
            </div>
          )}

          {hasDrawings && (
            <button
              type="button"
              onClick={onClearDrawings}
              className="min-h-[34px] px-2 rounded-lg bg-[#0F1115]/70 border border-[#2A2F3D] text-[#94A3B8] hover:text-white text-[11px] flex items-center gap-1 btn-micro"
              title="Limpiar todas las flechas y resaltados"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Limpiar</span>
            </button>
          )}
        </div>

        {/* Acciones rápidas: Voltear tablero + Pista del Entrenador */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onFlipBoard}
            className="min-h-[34px] px-2.5 rounded-lg bg-[#0F1115]/70 border border-[#2A2F3D] text-[#CBD5E1] hover:text-white text-[11px] font-medium flex items-center gap-1.5 btn-micro"
            title="Voltear tablero"
          >
            <ArrowUpDown className="w-3.5 h-3.5" />
            <span>Voltear</span>
          </button>

          {showHintButton && onRequestHint && (
            <button
              type="button"
              onClick={onRequestHint}
              disabled={hintLoading}
              className="min-h-[34px] px-2.5 rounded-lg bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 border border-[#3B82F6]/50 text-[#93C5FD] text-[11px] font-semibold flex items-center gap-1.5 btn-micro disabled:opacity-50"
              title={`Pedir pista a ${coachName}`}
            >
              {hintLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Lightbulb className="w-3.5 h-3.5 text-[#60A5FA]" />
              )}
              <span>Pista</span>
            </button>
          )}
        </div>
      </div>

      {hintMessage && (
        <div className="rounded-xl px-3 py-1.5 bg-[#3B82F6]/12 border border-[#3B82F6]/35 text-[11px] text-[#BFDBFE] flex items-center gap-2">
          <Lightbulb className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" />
          <span>{hintMessage}</span>
        </div>
      )}
    </div>
  );
};
