import React, { useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Compass,
  Crown,
  Dumbbell,
  Eye,
  FileText,
  Sparkles,
  Target,
} from 'lucide-react';
import type { AnalysisLoadPayload } from '../types/analysis';
import { EndgameTacticsLabView } from './EndgameTacticsLabView';
import {
  KeyMovesDrillView,
  OpeningBooksView,
  TacticalVisionView,
} from './LearnExtraModules';
import { OpeningsEncyclopediaView } from './OpeningsEncyclopediaView';
import { PdfLibraryView } from './PdfLibraryView';

type LearnWindow =
  | 'menu'
  | 'aperturas'
  | 'libros'
  | 'finales'
  | 'puzzles'
  | 'practica'
  | 'jugadas-clave'
  | 'vision-tactica'
  | 'biblioteca-pdf';

interface LearnViewProps {
  uid: string;
  onSendToAnalyzer: (payload: AnalysisLoadPayload) => void;
  onOpeningCompleted?: (openingId: string) => void;
  onPuzzleSolved?: () => void;
  onEndgameWon?: () => void;
}

const LEARN_MENU_ITEMS: {
  id: Exclude<LearnWindow, 'menu'>;
  title: string;
  subtitle: string;
  meta: string;
  icon: React.ComponentType<{ className?: string }>;
  accent: string;
}[] = [
  {
    id: 'aperturas',
    title: 'Aperturas',
    subtitle: 'Enciclopedia ECO con estadísticas magistrales y planes.',
    meta: 'Abiertas · Semiabiertas · Indias',
    icon: Compass,
    accent: 'text-[#10B981]',
  },
  {
    id: 'libros',
    title: 'Libros de Apertura',
    subtitle: 'Tratados clásicos capítulo por capítulo sobre el tablero.',
    meta: 'Teoría comentada',
    icon: BookMarked,
    accent: 'text-[#D4AF37]',
  },
  {
    id: 'finales',
    title: 'Finales',
    subtitle: 'Lucena, Philidor, oposición y mates básicos vs Stockfish.',
    meta: 'Con pistas en vivo',
    icon: Crown,
    accent: 'text-[#D4AF37]',
  },
  {
    id: 'puzzles',
    title: 'Puzzles',
    subtitle: 'Ejercicios tácticos y generador automático desde tus errores.',
    meta: 'Extrae ? y ?? reales',
    icon: Target,
    accent: 'text-[#10B981]',
  },
  {
    id: 'practica',
    title: 'Práctica',
    subtitle: 'Entrena variantes jugada a jugada con corrección inmediata.',
    meta: 'Entrenador guiado',
    icon: Dumbbell,
    accent: 'text-[#60A5FA]',
  },
  {
    id: 'jugadas-clave',
    title: 'Jugadas Clave',
    subtitle: 'Encuentra golpes decisivos en partidas históricas.',
    meta: 'Cálculo crítico',
    icon: Sparkles,
    accent: 'text-[#D4AF37]',
  },
  {
    id: 'vision-tactica',
    title: 'Visión Táctica',
    subtitle: 'Desafío rápido de 60 segundos para afilar reflejos.',
    meta: 'Contrarreloj',
    icon: Eye,
    accent: 'text-[#10B981]',
  },
  {
    id: 'biblioteca-pdf',
    title: 'Biblioteca PDF',
    subtitle: 'Lector técnico de libros de ajedrez con filtro nocturno.',
    meta: 'Extractor FEN / PGN',
    icon: FileText,
    accent: 'text-[#CBD5E1]',
  },
];

export const LearnView: React.FC<LearnViewProps> = ({
  uid,
  onSendToAnalyzer,
  onOpeningCompleted,
  onPuzzleSolved,
  onEndgameWon,
}) => {
  const [activeWindow, setActiveWindow] = useState<LearnWindow>('menu');

  const currentMeta = LEARN_MENU_ITEMS.find((i) => i.id === activeWindow);

  if (activeWindow === 'menu') {
    return (
      <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4 animate-view-enter">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-white flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#10B981]" />
            <span>Aprender</span>
          </h1>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-1">
            Selecciona una ventana de entrenamiento especializada. Todo funciona 100% offline.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {LEARN_MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveWindow(item.id)}
                className="premium-card-interactive rounded-2xl p-4 text-left flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-[#0F1115]/90 border border-[#2A2F3D] flex items-center justify-center shrink-0">
                    <Icon className={`w-5 h-5 ${item.accent}`} />
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#94A3B8]">{item.meta}</p>
                  <h2 className="font-display text-base font-bold text-white mt-0.5">
                    {item.title}
                  </h2>
                  <p className="text-xs text-[#CBD5E1] leading-relaxed mt-1">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-5xl mx-auto px-3 sm:px-6 pt-3 pb-10 space-y-4 animate-view-enter">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setActiveWindow('menu')}
          className="min-h-[38px] px-3 rounded-xl glass-card text-xs font-semibold text-[#CBD5E1] hover:text-white flex items-center gap-1.5 btn-micro"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver a Aprender</span>
        </button>

        <div className="text-right">
          <h1 className="font-display text-lg font-bold text-white">
            {currentMeta?.title}
          </h1>
          <p className="text-[11px] text-[#94A3B8] hidden sm:block">
            {currentMeta?.meta}
          </p>
        </div>
      </div>

      {activeWindow === 'aperturas' && (
        <OpeningsEncyclopediaView onOpeningCompleted={onOpeningCompleted} />
      )}
      {activeWindow === 'libros' && <OpeningBooksView />}
      {activeWindow === 'finales' && (
        <EndgameTacticsLabView
          uid={uid}
          initialMode="finales"
          onPuzzleSolved={onPuzzleSolved}
          onEndgameWon={onEndgameWon}
        />
      )}
      {activeWindow === 'puzzles' && (
        <EndgameTacticsLabView
          uid={uid}
          initialMode="puzzles"
          onPuzzleSolved={onPuzzleSolved}
          onEndgameWon={onEndgameWon}
        />
      )}
      {activeWindow === 'practica' && (
        <OpeningsEncyclopediaView
          autoStartFirst={true}
          onOpeningCompleted={onOpeningCompleted}
        />
      )}
      {activeWindow === 'jugadas-clave' && <KeyMovesDrillView onSolved={onPuzzleSolved} />}
      {activeWindow === 'vision-tactica' && <TacticalVisionView onSolved={onPuzzleSolved} />}
      {activeWindow === 'biblioteca-pdf' && (
        <PdfLibraryView onSendToAnalyzer={onSendToAnalyzer} />
      )}
    </div>
  );
};
