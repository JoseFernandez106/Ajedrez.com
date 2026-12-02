import React from 'react';
import { Award, BarChart2, RotateCcw, Trophy } from 'lucide-react';
import type { ChampionBot } from '../types/chess';
import { ChampionAvatar } from './ChampionAvatar';

interface VictoryModalProps {
  champion: ChampionBot;
  reasonLabel: string;
  movesCount: number;
  newlyUnlocked: boolean;
  onAnalyze: () => void;
  onRematch: () => void;
  onChooseAnother: () => void;
}

const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: `${(i * 4.7) % 96 + 2}%`,
  delay: `${(i * 0.14) % 2.1}s`,
  dur: `${2.2 + (i % 5) * 0.35}s`,
  size: i % 3 === 0 ? 'w-2.5 h-2.5' : 'w-1.5 h-1.5',
}));

export const VictoryModal: React.FC<VictoryModalProps> = ({
  champion,
  reasonLabel,
  movesCount,
  newlyUnlocked,
  onAnalyze,
  onRematch,
  onChooseAnother,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="relative glass-surface-elevated w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl overflow-hidden border border-[#D4AF37]/50">
        {/* Animated Golden Particles */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {PARTICLES.map((p) => (
            <span
              key={p.id}
              className={`gold-particle absolute top-0 rounded-sm bg-[#D4AF37] ${p.size}`}
              style={
                {
                  left: p.left,
                  '--delay': p.delay,
                  '--dur': p.dur,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#D4AF37] mb-3">
            <Trophy className="w-4 h-4" />
            <span>{newlyUnlocked ? 'Emblema desbloqueado en vitrina' : 'Victoria histórica'}</span>
          </div>

          <div className="p-2 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/40 mb-3">
            <ChampionAvatar champion={champion} size="lg" defeated />
          </div>

          <h2 className="font-display text-2xl font-bold text-white">
            ¡Derrotaste a {champion.shortName}!
          </h2>
          <p className="text-xs text-[#CBD5E1] mt-1">
            {reasonLabel} · {movesCount} jugadas · Elo {champion.peakElo}
          </p>

          <div className="mt-4 w-full rounded-xl bg-[#0F1115]/75 border border-[#2A2F3D] px-3 py-2.5 flex items-center justify-between text-xs">
            <span className="text-[#94A3B8] flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#D4AF37]" />
              Trofeo añadido
            </span>
            <span className="font-semibold text-[#10B981]">{champion.titleBadge}</span>
          </div>

          <div className="mt-5 w-full flex flex-col gap-2">
            <button
              type="button"
              onClick={onAnalyze}
              className="w-full min-h-[44px] rounded-xl bg-[#10B981] hover:bg-[#0EA572] text-[#0F1115] font-semibold text-sm flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <BarChart2 className="w-4 h-4" />
              <span>Analizar partida y revisar jugadas</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRematch}
                className="min-h-[42px] rounded-xl bg-[#0F1115]/80 hover:bg-white/5 border border-[#2A2F3D] text-xs font-medium text-[#E2E8F0] flex items-center justify-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Revancha</span>
              </button>
              <button
                type="button"
                onClick={onChooseAnother}
                className="min-h-[42px] rounded-xl bg-[#0F1115]/80 hover:bg-white/5 border border-[#2A2F3D] text-xs font-medium text-[#D4AF37] flex items-center justify-center gap-1.5 transition-colors"
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Otro campeón</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
