import React, { useState } from 'react';
import type { Color } from 'chess.js';
import { Crown, Shuffle, Sparkles, Trophy, X } from 'lucide-react';
import { CHAMPIONS_LIST } from '../data/champions';
import type { ChampionBot } from '../types/chess';
import { ChampionAvatar } from './ChampionAvatar';

interface ChampionsGalleryProps {
  open: boolean;
  onClose: () => void;
  selectedChampionId: string | null;
  defeatedIds: string[];
  onSelectChampion: (champion: ChampionBot, playerColor: Color) => void;
}

export const ChampionsGallery: React.FC<ChampionsGalleryProps> = ({
  open,
  onClose,
  selectedChampionId,
  defeatedIds,
  onSelectChampion,
}) => {
  const [preferredColor, setPreferredColor] = useState<'w' | 'b' | 'random'>('w');
  const [activeSection, setActiveSection] = useState<'all' | 'champion' | 'legend' | 'special'>('all');

  if (!open) return null;

  const officialChampions = CHAMPIONS_LIST.filter((c) => c.category === 'champion');
  const legends = CHAMPIONS_LIST.filter((c) => c.category === 'legend');
  const specials = CHAMPIONS_LIST.filter((c) => c.category === 'special');

  const resolveColor = (): Color => {
    if (preferredColor === 'random') {
      return Math.random() < 0.5 ? 'w' : 'b';
    }
    return preferredColor;
  };

  const renderCard = (bot: ChampionBot) => {
    const isSelected = selectedChampionId === bot.id;
    const isDefeated = defeatedIds.includes(bot.id);

    return (
      <button
        key={bot.id}
        type="button"
        onClick={() => {
          onSelectChampion(bot, resolveColor());
          onClose();
        }}
        className={`group text-left rounded-2xl p-3 border transition-all duration-150 flex items-center gap-3 active:scale-[0.98] ${
          isSelected
            ? 'bg-[#10B981]/15 border-[#10B981]'
            : 'bg-[#0F1115]/75 border-[#2A2F3D] hover:border-[#D4AF37]/65 hover:bg-[#181B22]'
        }`}
      >
        <ChampionAvatar champion={bot} size="md" defeated={isDefeated} />

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] font-medium text-[#D4AF37] truncate">
              {bot.titleBadge}
            </span>
            <span className="font-mono-tabular text-[11px] font-semibold text-[#F1F5F9] shrink-0">
              {bot.peakElo}
            </span>
          </div>

          <p className="font-display text-sm font-semibold text-white truncate mt-0.5">
            {bot.name}
          </p>

          <p className="text-[11px] text-[#94A3B8] truncate mt-0.5">
            {bot.styleLabel} · {bot.era}
          </p>
        </div>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-surface-elevated w-full sm:max-w-3xl rounded-t-3xl sm:rounded-2xl shadow-2xl flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Desafiar a la Historia"
      >
        {/* Sheet Header */}
        <div className="px-4 sm:px-6 pt-3 pb-3 border-b border-[#2A2F3D] shrink-0">
          <div className="sm:hidden w-10 h-1 bg-[#2A2F3D] rounded-full mx-auto mb-3" />

          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <h2 className="font-display text-lg font-bold text-white truncate">
                  Desafiar a la Historia
                </h2>
              </div>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {defeatedIds.length} de {CHAMPIONS_LIST.length} emblemas desbloqueados
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/5 transition-colors"
              aria-label="Cerrar galería"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Color Choice + Category Tabs */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D] overflow-x-auto thin-scrollbar">
              {(
                [
                  { id: 'all', label: `Todos (${CHAMPIONS_LIST.length})` },
                  { id: 'special', label: 'David 2436' },
                  { id: 'champion', label: `Campeones (${officialChampions.length})` },
                  { id: 'legend', label: `Leyendas (${legends.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveSection(tab.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    activeSection === tab.id
                      ? 'bg-[#10B981] text-[#0F1115] font-semibold'
                      : 'text-[#CBD5E1] hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0F1115]/80 border border-[#2A2F3D]">
              <button
                type="button"
                onClick={() => setPreferredColor('w')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  preferredColor === 'w'
                    ? 'bg-[#F1F5F9] text-[#0F1115] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Blancas
              </button>
              <button
                type="button"
                onClick={() => setPreferredColor('b')}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                  preferredColor === 'b'
                    ? 'bg-[#2A2F3D] text-white font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                Negras
              </button>
              <button
                type="button"
                onClick={() => setPreferredColor('random')}
                className={`px-2 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors ${
                  preferredColor === 'random'
                    ? 'bg-[#D4AF37] text-[#0F1115] font-semibold'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
                title="Color aleatorio"
              >
                <Shuffle className="w-3 h-3" />
                <span>Azar</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Champions Grid */}
        <div className="p-4 sm:p-6 overflow-y-auto thin-scrollbar space-y-5">
          {(activeSection === 'all' || activeSection === 'special') && specials.length > 0 && (
            <section>
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-[#10B981]" />
                <h3 className="font-display text-sm font-semibold text-[#10B981]">
                  Reto Especial del Creador
                </h3>
              </div>
              <div className="grid grid-cols-1 gap-2.5">
                {specials.map(renderCard)}
              </div>
            </section>
          )}

          {(activeSection === 'all' || activeSection === 'champion') && (
            <section>
              <div className="flex items-center gap-2 mb-2.5">
                <Crown className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">
                  Campeones Mundiales Oficiales y Retador 2026
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {officialChampions.map(renderCard)}
              </div>
            </section>
          )}

          {(activeSection === 'all' || activeSection === 'legend') && (
            <section>
              <div className="flex items-center gap-2 mb-2.5">
                <Sparkles className="w-4 h-4 text-[#CBD5E1]" />
                <h3 className="font-display text-sm font-semibold text-[#F1F5F9]">
                  Leyendas Inmortales
                </h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {legends.map(renderCard)}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
