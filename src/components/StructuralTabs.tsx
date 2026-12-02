import React, { useState } from 'react';
import { BookOpen, Compass, FileText, Target } from 'lucide-react';
import type { AnalysisLoadPayload } from '../types/analysis';
import { EndgameTacticsLabView } from './EndgameTacticsLabView';
import { OpeningsEncyclopediaView } from './OpeningsEncyclopediaView';
import { PdfLibraryView } from './PdfLibraryView';

type LearnSection = 'aperturas' | 'finales' | 'biblioteca';

interface LearnViewProps {
  uid: string;
  onSendToAnalyzer: (payload: AnalysisLoadPayload) => void;
  onOpeningCompleted?: (openingId: string) => void;
  onPuzzleSolved?: () => void;
  onEndgameWon?: () => void;
}

export const LearnView: React.FC<LearnViewProps> = ({
  uid,
  onSendToAnalyzer,
  onOpeningCompleted,
  onPuzzleSolved,
  onEndgameWon,
}) => {
  const [section, setSection] = useState<LearnSection>('aperturas');

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#10B981]" />
            <span>Aprender</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Enciclopedia ECO offline, laboratorio de finales vs Stockfish y biblioteca PDF.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 glass-card rounded-xl overflow-x-auto thin-scrollbar">
          <button
            type="button"
            onClick={() => setSection('aperturas')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'aperturas'
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Aperturas ECO</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('finales')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'finales'
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Finales y Puzzles</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('biblioteca')}
            className={`min-h-[38px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap ${
              section === 'biblioteca'
                ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                : 'text-[#CBD5E1] hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Biblioteca PDF</span>
          </button>
        </div>
      </div>

      {section === 'aperturas' && (
        <OpeningsEncyclopediaView onOpeningCompleted={onOpeningCompleted} />
      )}
      {section === 'finales' && (
        <EndgameTacticsLabView
          uid={uid}
          onPuzzleSolved={onPuzzleSolved}
          onEndgameWon={onEndgameWon}
        />
      )}
      {section === 'biblioteca' && (
        <PdfLibraryView onSendToAnalyzer={onSendToAnalyzer} />
      )}
    </div>
  );
};
