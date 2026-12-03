import React from 'react';
import { getCountryDisplay } from '../services/userService';

interface AnimatedFlagProps {
  code: string;
  size?: 'sm' | 'md' | 'lg';
  showName?: boolean;
}

const FLAG_SVG_COLORS: Record<string, { type: 'h3' | 'v3' | 'es' | 'ar' | 'br' | 'cl' | 'cu' | 'uy'; colors: string[] }> = {
  CO: { type: 'h3', colors: ['#FCD116', '#003893', '#CE1126'] },
  VE: { type: 'h3', colors: ['#FCD116', '#003893', '#CE1126'] },
  EC: { type: 'h3', colors: ['#FFD100', '#034EA2', '#ED1C24'] },
  AR: { type: 'ar', colors: ['#74ACDF', '#FFFFFF', '#74ACDF'] },
  ES: { type: 'es', colors: ['#AA151B', '#F1BF00', '#AA151B'] },
  MX: { type: 'v3', colors: ['#006847', '#FFFFFF', '#CE1126'] },
  PE: { type: 'v3', colors: ['#D91023', '#FFFFFF', '#D91023'] },
  CL: { type: 'cl', colors: ['#0039A6', '#FFFFFF', '#D52B1E'] },
  BO: { type: 'h3', colors: ['#D52B1E', '#F9E300', '#007934'] },
  PY: { type: 'h3', colors: ['#D52B1E', '#FFFFFF', '#0038A8'] },
  UY: { type: 'uy', colors: ['#FFFFFF', '#0038A8'] },
  BR: { type: 'br', colors: ['#009C3B', '#FFDF00', '#002776'] },
  CR: { type: 'h3', colors: ['#002B7F', '#FFFFFF', '#CE1126'] },
  HN: { type: 'h3', colors: ['#00BCE4', '#FFFFFF', '#00BCE4'] },
  SV: { type: 'h3', colors: ['#0F47AF', '#FFFFFF', '#0F47AF'] },
  NI: { type: 'h3', colors: ['#0067C6', '#FFFFFF', '#0067C6'] },
  GT: { type: 'v3', colors: ['#4997D0', '#FFFFFF', '#4997D0'] },
  CU: { type: 'cu', colors: ['#002A8F', '#FFFFFF', '#CF142B'] },
  PR: { type: 'cu', colors: ['#ED0000', '#FFFFFF', '#0050F0'] },
  DO: { type: 'h3', colors: ['#002D62', '#FFFFFF', '#CE1126'] },
  PA: { type: 'h3', colors: ['#FFFFFF', '#005293', '#D21034'] },
};

export const AnimatedFlag: React.FC<AnimatedFlagProps> = ({
  code,
  size = 'md',
  showName = false,
}) => {
  const info = getCountryDisplay(code);
  const spec = FLAG_SVG_COLORS[code];

  const dimClass =
    size === 'sm' ? 'w-6 h-4' : size === 'lg' ? 'w-10 h-6' : 'w-8 h-5';

  return (
    <span className="inline-flex items-center gap-1.5 shrink-0">
      <span
        className={`relative inline-flex items-center justify-center rounded-[4px] overflow-hidden border border-white/20 shadow-sm animate-flag-wave ${dimClass}`}
        title={info.name}
      >
        {spec ? (
          <svg viewBox="0 0 36 24" className="w-full h-full" aria-hidden="true">
            {spec.type === 'h3' && (
              <>
                <rect width="36" height="8" y="0" fill={spec.colors[0]} />
                <rect width="36" height="8" y="8" fill={spec.colors[1]} />
                <rect width="36" height="8" y="16" fill={spec.colors[2]} />
              </>
            )}
            {spec.type === 'v3' && (
              <>
                <rect width="12" height="24" x="0" fill={spec.colors[0]} />
                <rect width="12" height="24" x="12" fill={spec.colors[1]} />
                <rect width="12" height="24" x="24" fill={spec.colors[2]} />
              </>
            )}
            {spec.type === 'es' && (
              <>
                <rect width="36" height="6" y="0" fill="#AA151B" />
                <rect width="36" height="12" y="6" fill="#F1BF00" />
                <rect width="36" height="6" y="18" fill="#AA151B" />
                <circle cx="11" cy="12" r="2.2" fill="#AA151B" />
              </>
            )}
            {spec.type === 'ar' && (
              <>
                <rect width="36" height="8" y="0" fill="#74ACDF" />
                <rect width="36" height="8" y="8" fill="#FFFFFF" />
                <rect width="36" height="8" y="16" fill="#74ACDF" />
                <circle cx="18" cy="12" r="2.4" fill="#F6B40E" />
              </>
            )}
            {spec.type === 'cl' && (
              <>
                <rect width="36" height="12" y="0" fill="#FFFFFF" />
                <rect width="12" height="12" x="0" y="0" fill="#0039A6" />
                <rect width="36" height="12" y="12" fill="#D52B1E" />
                <circle cx="6" cy="6" r="2.1" fill="#FFFFFF" />
              </>
            )}
            {spec.type === 'br' && (
              <>
                <rect width="36" height="24" fill="#009C3B" />
                <polygon points="18,3 32,12 18,21 4,12" fill="#FFDF00" />
                <circle cx="18" cy="12" r="4.5" fill="#002776" />
              </>
            )}
            {spec.type === 'uy' && (
              <>
                <rect width="36" height="24" fill="#FFFFFF" />
                <rect width="36" height="3" y="4" fill="#0038A8" />
                <rect width="36" height="3" y="10" fill="#0038A8" />
                <rect width="36" height="3" y="16" fill="#0038A8" />
                <rect width="12" height="12" fill="#FFFFFF" />
                <circle cx="6" cy="6" r="2.8" fill="#FCD116" />
              </>
            )}
            {spec.type === 'cu' && (
              <>
                <rect width="36" height="24" fill={spec.colors[0]} />
                <rect width="36" height="4.8" y="4.8" fill={spec.colors[1]} />
                <rect width="36" height="4.8" y="14.4" fill={spec.colors[1]} />
                <polygon points="0,0 16,12 0,24" fill={spec.colors[2]} />
                <circle cx="5.5" cy="12" r="2" fill="#FFFFFF" />
              </>
            )}
            {/* Sutil brillo textil de onda */}
            <rect
              width="36"
              height="24"
              fill="url(#flagSheen)"
              opacity="0.28"
            />
            <defs>
              <linearGradient id="flagSheen" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#000" stopOpacity="0.25" />
                <stop offset="45%" stopColor="#fff" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#000" stopOpacity="0.2" />
              </linearGradient>
            </defs>
          </svg>
        ) : (
          <span className="text-sm leading-none">{info.flag}</span>
        )}
      </span>
      {showName && (
        <span className="text-xs text-[#CBD5E1] font-medium">{info.name}</span>
      )}
    </span>
  );
};
