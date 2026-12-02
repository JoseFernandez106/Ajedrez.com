import React from 'react';
import type { EvaluationResult } from '../types/chess';

interface EvalBarProps {
  evaluation: EvaluationResult;
  flipped: boolean;
  visible: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = ({ evaluation, flipped, visible }) => {
  if (!visible) return null;

  const whitePercent = evaluation.whitePercent;
  const whiteAdv = evaluation.centipawns >= 0;
  const topIsWhite = flipped;
  const topFillPercent = topIsWhite ? whitePercent : 100 - whitePercent;

  return (
    <div
      className="relative w-4 sm:w-5 h-full rounded-md overflow-hidden border border-[#2A2F3D] bg-[#EAECEF] select-none shrink-0 flex flex-col"
      title={`Evaluación (${evaluation.source === 'stockfish' ? 'Stockfish' : 'Motor táctico'}): ${evaluation.displayText}`}
      aria-label={`Evaluación: ${evaluation.displayText}`}
    >
      <div
        className={`w-full transition-all duration-500 ease-out ${
          topIsWhite ? 'bg-[#EAECEF]' : 'bg-[#181B22]'
        }`}
        style={{ height: `${topFillPercent}%` }}
      />

      <div
        className={`w-full flex-1 transition-all duration-500 ease-out ${
          topIsWhite ? 'bg-[#181B22]' : 'bg-[#EAECEF]'
        }`}
      />

      <div className="absolute left-0 right-0 top-1/2 h-px bg-[#10B981]/55 pointer-events-none" />

      <span
        className={`absolute left-0 right-0 text-center font-mono-tabular text-[8px] sm:text-[9px] font-bold leading-none pointer-events-none tracking-tighter ${
          whiteAdv
            ? flipped
              ? 'top-1 text-[#0F1115]'
              : 'bottom-1 text-[#0F1115]'
            : flipped
              ? 'bottom-1 text-[#F1F5F9]'
              : 'top-1 text-[#F1F5F9]'
        }`}
      >
        {evaluation.displayText}
      </span>
    </div>
  );
};
