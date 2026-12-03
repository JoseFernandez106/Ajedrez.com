import React from 'react';
import type { Color, PieceSymbol } from 'chess.js';
import { Clock } from 'lucide-react';
import type { ChampionBot } from '../types/chess';
import type { FideTitle, ProCustomization } from '../types/profile';
import { AnimatedFlag } from './AnimatedFlag';
import { ChampionAvatar } from './ChampionAvatar';
import { ChessPiece } from './ChessPiece';
import { FramedAvatar, getNameEffectClass, ProBadgeIcon } from './FramedAvatar';

interface PlayerPanelProps {
  color: Color;
  label: string;
  champion?: ChampionBot | null;
  avatarDataUrl?: string | null;
  countryCode?: string;
  playerElo?: number;
  fideTitle?: FideTitle;
  proActive?: boolean;
  proCustomization?: ProCustomization;
  triumphEntrance?: boolean;
  isThinking?: boolean;
  isActiveTurn: boolean;
  isClockRunning: boolean;
  timeMs: number;
  isUnlimited: boolean;
  capturedPieces: PieceSymbol[];
  materialAdvantage: number;
  hasPremove?: boolean;
}

function formatClock(ms: number): string {
  const clamped = Math.max(0, ms);
  if (clamped < 10000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `00:0${secs}.${tenths}`;
  }
  const totalSeconds = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  color,
  label,
  champion = null,
  avatarDataUrl = null,
  countryCode,
  playerElo,
  fideTitle,
  proActive = false,
  proCustomization,
  triumphEntrance = false,
  isThinking = false,
  isActiveTurn,
  isClockRunning,
  timeMs,
  isUnlimited,
  capturedPieces,
  materialAdvantage,
  hasPremove = false,
}) => {
  const isLowTime = !isUnlimited && timeMs > 0 && timeMs < 15000;
  const isOutOfTime = !isUnlimited && timeMs <= 0;
  const capturedPieceColor: Color = color === 'w' ? 'b' : 'w';

  const activeFrame = !champion && proActive ? (proCustomization?.avatarFrame ?? 'none') : 'none';
  const activeBadge = !champion && proActive ? (proCustomization?.badge ?? 'none') : 'none';
  const activeNameEffect = !champion && proActive ? (proCustomization?.nameEffect ?? 'none') : 'none';

  return (
    <div
      className={`glass-card rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors duration-200 ${
        triumphEntrance ? 'animate-triumph-entrance border-[#D4AF37]/70' : ''
      } ${
        isActiveTurn ? 'border-[#10B981]/60 bg-[#181B22]/95' : 'border-[#2A2F3D]'
      }`}
    >
      {/* Left: Avatar / Color Swatch + Animated Flag + Name + Elo + Captures */}
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {champion ? (
          <ChampionAvatar champion={champion} size="sm" />
        ) : avatarDataUrl || activeFrame !== 'none' ? (
          <FramedAvatar src={avatarDataUrl} alt={label} frame={activeFrame} size="xs" />
        ) : (
          <div
            className={`w-7 h-7 rounded-lg shrink-0 flex items-center justify-center border ${
              color === 'w'
                ? 'bg-[#F1F5F9] border-[#CBD5E1]'
                : 'bg-[#12151C] border-[#334155]'
            }`}
            aria-hidden="true"
          >
            <ChessPiece type="k" color={color} className="w-5 h-5" />
          </div>
        )}

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {!champion && fideTitle && fideTitle !== 'Ninguno' && (
              <span className="text-[10px] font-mono-tabular font-bold text-[#D4AF37] shrink-0">
                {fideTitle}
              </span>
            )}
            <span
              className={`text-xs sm:text-sm font-semibold truncate ${
                activeNameEffect !== 'none' ? getNameEffectClass(activeNameEffect) : 'text-[#F1F5F9]'
              }`}
            >
              {champion ? champion.name : label}
            </span>

            {!champion && activeBadge !== 'none' && (
              <ProBadgeIcon badge={activeBadge} className="w-3.5 h-3.5" />
            )}

            {(champion?.country || countryCode) && (
              <AnimatedFlag code={champion?.country ?? countryCode ?? 'CO'} size="sm" />
            )}

            {(champion?.peakElo || playerElo) && (
              <span className="font-mono-tabular text-[10px] text-[#D4AF37] shrink-0">
                {champion ? champion.peakElo : playerElo}
              </span>
            )}

            {isThinking ? (
              <span className="text-[10px] font-medium text-[#10B981] whitespace-nowrap">
                Pensando...
              </span>
            ) : isActiveTurn ? (
              <span className="text-[10px] font-medium text-[#10B981] whitespace-nowrap">
                Turno
              </span>
            ) : hasPremove ? (
              <span className="text-[10px] font-medium text-amber-400 whitespace-nowrap">
                Premove
              </span>
            ) : null}
          </div>

          <div className="flex items-center gap-1 min-h-[15px] overflow-hidden">
            {capturedPieces.length > 0 ? (
              <div className="flex items-center -space-x-1">
                {capturedPieces.map((p, idx) => (
                  <div key={`${p}-${idx}`} className="w-3.5 h-3.5 shrink-0">
                    <ChessPiece type={p} color={capturedPieceColor} />
                  </div>
                ))}
              </div>
            ) : (
              <span className="text-[10px] text-[#64748B] truncate">
                {champion ? champion.styleLabel : 'Sin capturas'}
              </span>
            )}
            {materialAdvantage > 0 && (
              <span className="ml-1 font-mono-tabular text-[10px] font-semibold text-[#D4AF37] shrink-0">
                +{materialAdvantage}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Right: Compact Tabular Clock */}
      <div
        className={`shrink-0 px-2.5 py-1 rounded-lg border flex items-center gap-1 transition-colors duration-150 ${
          isOutOfTime
            ? 'bg-red-950/70 border-red-500/70 text-red-300'
            : isActiveTurn && isClockRunning
              ? isLowTime
                ? 'bg-red-950/50 border-red-500/60 text-red-200'
                : 'bg-[#10B981]/15 border-[#10B981]/60 text-[#F8FAFC]'
              : isActiveTurn
                ? 'bg-[#0F1115]/90 border-[#10B981]/40 text-[#E2E8F0]'
                : 'bg-[#0F1115]/60 border-[#2A2F3D] text-[#94A3B8]'
        }`}
      >
        <Clock className="w-3 h-3 opacity-75 shrink-0" />
        <span className="font-mono-tabular text-sm sm:text-base font-semibold tracking-tight leading-none">
          {isUnlimited ? '∞' : formatClock(timeMs)}
        </span>
      </div>
    </div>
  );
};
