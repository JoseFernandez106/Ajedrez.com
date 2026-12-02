import React from 'react';
import { Check, Crown, Sparkles } from 'lucide-react';
import type { ChampionBot } from '../types/chess';

interface ChampionAvatarProps {
  champion: ChampionBot;
  size?: 'sm' | 'md' | 'lg';
  defeated?: boolean;
}

export const ChampionAvatar: React.FC<ChampionAvatarProps> = ({
  champion,
  size = 'md',
  defeated = false,
}) => {
  const sizeClass =
    size === 'sm'
      ? 'w-8 h-8 text-[11px]'
      : size === 'lg'
        ? 'w-16 h-16 text-lg'
        : 'w-11 h-11 text-xs';

  const ringColor =
    champion.frameTier === 'platinum'
      ? 'border-[#10B981] bg-gradient-to-br from-[#132A24] via-[#151921] to-[#0D1015] shadow-[0_0_12px_rgba(16,185,129,0.28)]'
      : champion.frameTier === 'gold'
        ? 'border-[#D4AF37] bg-gradient-to-br from-[#2B2312] via-[#181B22] to-[#0F1115] shadow-[0_0_10px_rgba(212,175,55,0.22)]'
        : 'border-[#94A3B8] bg-gradient-to-br from-[#232934] via-[#161920] to-[#0F1115] shadow-[0_0_10px_rgba(148,163,184,0.18)]';

  const textColor =
    champion.frameTier === 'platinum'
      ? 'text-[#A7F3D0]'
      : champion.frameTier === 'gold'
        ? 'text-[#F3E19F]'
        : 'text-[#E2E8F0]';

  return (
    <div className="relative inline-flex shrink-0">
      <div
        className={`relative rounded-full border-2 flex flex-col items-center justify-center font-display font-bold tracking-tight select-none overflow-hidden ${sizeClass} ${ringColor} ${textColor}`}
      >
        {/* Subtle engraved inner arc */}
        <svg
          viewBox="0 0 64 64"
          className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
          aria-hidden="true"
        >
          <circle
            cx="32"
            cy="32"
            r="26"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <path d="M16 46 Q32 38 48 46" fill="none" stroke="currentColor" strokeWidth="1.2" />
        </svg>

        {size !== 'sm' && (
          <div className="opacity-80 mb-0.5">
            {champion.category === 'champion' ? (
              <Crown className={size === 'lg' ? 'w-4 h-4' : 'w-2.5 h-2.5'} />
            ) : (
              <Sparkles className={size === 'lg' ? 'w-4 h-4' : 'w-2.5 h-2.5'} />
            )}
          </div>
        )}
        <span className="leading-none relative z-10">{champion.monogram}</span>
      </div>

      {defeated && (
        <span
          className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#10B981] border border-[#0F1115] flex items-center justify-center text-[#0F1115]"
          title="Campeón derrotado"
        >
          <Check className="w-2.5 h-2.5" strokeWidth={3} />
        </span>
      )}
    </div>
  );
};
