import React from 'react';
import { Crown, Flame, Gem, Sparkles, User } from 'lucide-react';
import type { AvatarFrameId, NameEffectId, ProfileBadgeId } from '../types/profile';
import { AVATAR_FRAMES, NAME_EFFECTS } from '../utils/proCustomization';

interface FramedAvatarProps {
  src?: string | null;
  alt?: string;
  frame?: AvatarFrameId;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const SIZE_MAP = {
  xs: { outer: 'w-8 h-8 p-[2px]', icon: 'w-4 h-4' },
  sm: { outer: 'w-10 h-10 p-[2px]', icon: 'w-5 h-5' },
  md: { outer: 'w-16 h-16 p-[3px]', icon: 'w-7 h-7' },
  lg: { outer: 'w-20 h-20 p-[3px]', icon: 'w-9 h-9' },
};

export const FramedAvatar: React.FC<FramedAvatarProps> = ({
  src,
  alt = 'Avatar',
  frame = 'none',
  size = 'md',
}) => {
  const dims = SIZE_MAP[size];
  const meta = AVATAR_FRAMES.find((f) => f.id === frame) ?? AVATAR_FRAMES[0];

  return (
    <div className={`relative inline-flex items-center justify-center rounded-full shrink-0 ${dims.outer}`}>
      {frame !== 'none' && (
        <span
          className={`absolute inset-0 rounded-full ${meta.previewRingClass}`}
          aria-hidden="true"
        />
      )}
      <div
        className={`relative z-10 w-full h-full rounded-full overflow-hidden bg-[#0F1115] flex items-center justify-center ${
          frame === 'none' ? 'border border-[#2A2F3D]' : 'border-2 border-[#0F1115]'
        }`}
      >
        {src ? (
          <img src={src} alt={alt} className="w-full h-full object-cover" />
        ) : (
          <User className={`${dims.icon} text-[#10B981]`} />
        )}
      </div>
    </div>
  );
};

export const ProBadgeIcon: React.FC<{
  badge?: ProfileBadgeId;
  className?: string;
}> = ({ badge = 'none', className = 'w-4 h-4' }) => {
  switch (badge) {
    case 'corona-pro':
      return <Crown className={`${className} text-[#D4AF37] shrink-0`} aria-label="Corona PRO" />;
    case 'estrella-diamante':
      return <Gem className={`${className} text-[#38BDF8] shrink-0`} aria-label="Estrella Diamante" />;
    case 'rey-dorado':
      return <Sparkles className={`${className} text-[#F59E0B] shrink-0`} aria-label="Rey Dorado" />;
    case 'llama-tactica':
      return <Flame className={`${className} text-[#10B981] shrink-0`} aria-label="Llama Táctica" />;
    default:
      return null;
  }
};

export function getNameEffectClass(effect?: NameEffectId): string {
  return NAME_EFFECTS.find((e) => e.id === effect)?.className ?? 'text-white';
}
