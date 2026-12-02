import React from 'react';
import { BookOpen, Check, Star, Trophy, X } from 'lucide-react';
import type { MoveBadgeType, MoveClassification } from '../types/chess';

interface MoveBadgeProps {
  classification: MoveClassification;
}

const BADGE_STYLE: Record<
  MoveBadgeType,
  { bg: string; border: string; text: string; shadow: string }
> = {
  brilliant: {
    bg: 'bg-[#06B6D4]',
    border: 'border-[#A5F3FC]',
    text: 'text-[#082F49]',
    shadow: 'shadow-[0_2px_8px_rgba(6,182,212,0.55)]',
  },
  great: {
    bg: 'bg-[#3B82F6]',
    border: 'border-[#BFDBFE]',
    text: 'text-white',
    shadow: 'shadow-[0_2px_8px_rgba(59,130,246,0.5)]',
  },
  best: {
    bg: 'bg-[#10B981]',
    border: 'border-[#A7F3D0]',
    text: 'text-[#022C22]',
    shadow: 'shadow-[0_2px_8px_rgba(16,185,129,0.5)]',
  },
  excellent: {
    bg: 'bg-[#4ADE80]',
    border: 'border-[#DCFCE7]',
    text: 'text-[#052E16]',
    shadow: 'shadow-[0_2px_8px_rgba(74,222,128,0.45)]',
  },
  book: {
    bg: 'bg-[#A1783B]',
    border: 'border-[#FDE68A]',
    text: 'text-[#FEF3C7]',
    shadow: 'shadow-[0_2px_8px_rgba(161,120,59,0.5)]',
  },
  inaccuracy: {
    bg: 'bg-[#EAB308]',
    border: 'border-[#FEF08A]',
    text: 'text-[#422006]',
    shadow: 'shadow-[0_2px_8px_rgba(234,179,8,0.48)]',
  },
  mistake: {
    bg: 'bg-[#F97316]',
    border: 'border-[#FED7AA]',
    text: 'text-white',
    shadow: 'shadow-[0_2px_8px_rgba(249,115,22,0.5)]',
  },
  miss: {
    bg: 'bg-[#FB7185]',
    border: 'border-[#FECDD3]',
    text: 'text-[#4C0519]',
    shadow: 'shadow-[0_2px_8px_rgba(251,113,133,0.48)]',
  },
  'missed-win': {
    bg: 'bg-[#E11D48]',
    border: 'border-[#FDA4AF]',
    text: 'text-white',
    shadow: 'shadow-[0_2px_8px_rgba(225,29,72,0.55)]',
  },
  blunder: {
    bg: 'bg-[#DC2626]',
    border: 'border-[#FCA5A5]',
    text: 'text-white',
    shadow: 'shadow-[0_2px_10px_rgba(220,38,38,0.65)]',
  },
};

export const MoveBadge: React.FC<MoveBadgeProps> = ({ classification }) => {
  const style = BADGE_STYLE[classification.type];
  const isBlunder = classification.type === 'blunder';

  const renderGlyph = () => {
    switch (classification.type) {
      case 'brilliant':
        return <span className="font-mono-tabular font-extrabold text-[85%] leading-none tracking-tighter">!!</span>;
      case 'great':
        return <span className="font-mono-tabular font-extrabold text-[95%] leading-none">!</span>;
      case 'best':
        return <Star className="w-[62%] h-[62%] fill-current" strokeWidth={2.4} />;
      case 'excellent':
        return <Check className="w-[64%] h-[64%]" strokeWidth={3} />;
      case 'book':
        return <BookOpen className="w-[58%] h-[58%]" strokeWidth={2.4} />;
      case 'inaccuracy':
        return <span className="font-mono-tabular font-extrabold text-[78%] leading-none tracking-tighter">?!</span>;
      case 'mistake':
        return <span className="font-mono-tabular font-extrabold text-[95%] leading-none">?</span>;
      case 'miss':
        return <X className="w-[64%] h-[64%]" strokeWidth={3} />;
      case 'missed-win':
        return (
          <div className="relative flex items-center justify-center w-full h-full">
            <Trophy className="w-[56%] h-[56%]" strokeWidth={2.2} />
            <span className="absolute w-[75%] h-[1.5px] bg-white rotate-45 rounded-full" />
          </div>
        );
      case 'blunder':
        return <span className="font-mono-tabular font-extrabold text-[82%] leading-none tracking-tighter">??</span>;
    }
  };

  return (
    <div
      key={`${classification.type}-${classification.cpLoss}`}
      className={`absolute top-[3%] right-[3%] z-30 w-[26%] h-[26%] min-w-[14px] min-h-[14px] rounded-full border flex items-center justify-center pointer-events-none select-none ${
        style.bg
      } ${style.border} ${style.text} ${style.shadow} ${
        isBlunder ? 'animate-badge-blunder' : 'animate-badge-pop'
      }`}
      title={`${classification.label}: ${classification.explanation}`}
      aria-label={classification.label}
    >
      {renderGlyph()}
    </div>
  );
};
