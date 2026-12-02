import React from 'react';
import { GraduationCap } from 'lucide-react';
import type { MoveHistoryEntry } from '../types/chess';

interface CoachPanelProps {
  visible: boolean;
  entry: MoveHistoryEntry | null;
  isReviewMode: boolean;
  isEvaluating: boolean;
}

const TEXT_COLOR_MAP: Record<string, string> = {
  brilliant: 'text-[#22D3EE]',
  great: 'text-[#60A5FA]',
  best: 'text-[#10B981]',
  excellent: 'text-[#4ADE80]',
  book: 'text-[#D4AF37]',
  inaccuracy: 'text-[#FACC15]',
  mistake: 'text-[#FB923C]',
  miss: 'text-[#FB7185]',
  'missed-win': 'text-[#F43F5E]',
  blunder: 'text-[#EF4444]',
};

export const CoachPanel: React.FC<CoachPanelProps> = ({
  visible,
  entry,
  isReviewMode,
  isEvaluating,
}) => {
  if (!visible && !isReviewMode) return null;

  const classification = entry?.classification;

  return (
    <div className="glass-card rounded-xl px-2.5 py-1.5 flex items-center gap-2 min-h-[38px]">
      <div className="w-6 h-6 rounded-lg bg-[#0F1115]/80 border border-[#2A2F3D] flex items-center justify-center shrink-0 text-[#10B981]">
        <GraduationCap className="w-3.5 h-3.5" />
      </div>

      {isEvaluating && !classification ? (
        <p className="text-[11px] text-[#94A3B8] truncate">
          Entrenador calculando jugada...
        </p>
      ) : classification && entry ? (
        <div className="min-w-0 flex-1 flex items-center gap-1.5">
          <span
            className={`font-mono-tabular text-[11px] font-bold shrink-0 ${
              TEXT_COLOR_MAP[classification.type] ?? 'text-white'
            }`}
          >
            {entry.san} · {classification.label}
          </span>
          <span className="text-[11px] text-[#CBD5E1] truncate">
            — {classification.explanation}
          </span>
        </div>
      ) : (
        <p className="text-[11px] text-[#94A3B8] truncate">
          Entrenador activo: realiza una jugada para recibir evaluación e insignia táctica.
        </p>
      )}
    </div>
  );
};
